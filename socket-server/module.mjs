export const id = "kanban";
export const namespace = "/kanban";

/**
 * Registers all SSE Kanban real-time handlers on a Socket.io namespace (or root io).
 * Loaded automatically by sse-socket.io, and also used by local socket-server/server.mjs.
 */
export function register(nsp, { env = process.env } = {}) {
  const LOCK_TTL_MS = Math.max(5_000, Number(env.LOCK_TTL_MS || 20_000));
  const rooms = new Map();

  function getOrCreateRoom(topicId) {
    let room = rooms.get(topicId);
    if (!room) {
      room = { members: new Map(), lock: null, revision: 0 };
      rooms.set(topicId, room);
    }
    return room;
  }

  function cleanupRoomIfEmpty(topicId) {
    const room = rooms.get(topicId);
    if (!room) return;
    if (room.members.size === 0) {
      if (room.lock?.timer) clearTimeout(room.lock.timer);
      rooms.delete(topicId);
    }
  }

  function serializePresence(room) {
    const seen = new Map();
    for (const m of room.members.values()) {
      const key = m.userId || m.socketId;
      if (!seen.has(key)) {
        seen.set(key, { userId: m.userId, name: m.name, image: m.image });
      }
    }
    return { count: room.members.size, users: Array.from(seen.values()) };
  }

  function releaseRoomLock(topicId, expectedSocketId = null) {
    const room = rooms.get(topicId);
    if (!room || !room.lock) return false;
    if (expectedSocketId && room.lock.socketId !== expectedSocketId) return false;
    if (room.lock.timer) clearTimeout(room.lock.timer);
    room.lock = null;
    nsp.to(`kanban:${topicId}`).emit("kanban:sync-lock", {
      topicId,
      isLocked: false,
      lockedBy: null,
      lockedByName: null,
    });
    return true;
  }

  nsp.on("connection", (socket) => {
    const user = socket.data.user || { id: socket.id, name: "Collaborator", image: null, role: "member" };
    socket.data.joinedTopics = new Set();
    console.log(`[kanban] connected ${socket.id} (${user.name})`);

    const leaveTopic = (topicId) => {
      if (!topicId || typeof topicId !== "string") return;
      socket.leave(`kanban:${topicId}`);
      socket.data.joinedTopics.delete(topicId);

      const room = rooms.get(topicId);
      if (!room) return;
      room.members.delete(socket.id);
      releaseRoomLock(topicId, socket.id);

      nsp.to(`kanban:${topicId}`).emit("kanban:presence", {
        topicId,
        ...serializePresence(room),
      });
      cleanupRoomIfEmpty(topicId);
    };

    socket.on("kanban:join", (rawPayload, ack) => {
      const topicId = typeof rawPayload === "string" ? rawPayload : rawPayload?.topicId;
      if (!topicId || typeof topicId !== "string") {
        if (typeof ack === "function") ack({ ok: false, error: "Invalid topicId" });
        return;
      }

      for (const prev of Array.from(socket.data.joinedTopics)) {
        if (prev !== topicId) leaveTopic(prev);
      }

      const room = getOrCreateRoom(topicId);
      socket.join(`kanban:${topicId}`);
      socket.data.joinedTopics.add(topicId);

      room.members.set(socket.id, {
        socketId: socket.id,
        userId: user.id,
        name: user.name,
        image: user.image,
        joinedAt: Date.now(),
      });

      const presence = serializePresence(room);
      nsp.to(`kanban:${topicId}`).emit("kanban:presence", { topicId, ...presence });

      if (room.lock && room.lock.socketId !== socket.id) {
        socket.emit("kanban:sync-lock", {
          topicId,
          isLocked: true,
          lockedBy: room.lock.socketId,
          lockedByName: room.lock.user?.name || "Another user",
        });
      }

      if (typeof ack === "function") {
        ack({
          ok: true,
          topicId,
          revision: room.revision,
          presence,
          locked: Boolean(room.lock && room.lock.socketId !== socket.id),
        });
      }
    });

    socket.on("kanban:leave", (rawPayload) => {
      const topicId = typeof rawPayload === "string" ? rawPayload : rawPayload?.topicId;
      leaveTopic(topicId);
    });

    socket.on("kanban:sync-lock", (payload) => {
      const topicId = payload?.topicId;
      const isLocked = Boolean(payload?.isLocked);
      if (!topicId || typeof topicId !== "string") return;

      const room = getOrCreateRoom(topicId);
      if (isLocked) {
        if (room.lock && room.lock.socketId !== socket.id) {
          socket.emit("kanban:sync-lock", {
            topicId,
            isLocked: true,
            lockedBy: room.lock.socketId,
            lockedByName: room.lock.user?.name || "Another user",
          });
          return;
        }
        if (room.lock?.timer) clearTimeout(room.lock.timer);
        const timer = setTimeout(() => {
          console.warn(`[kanban] auto-releasing stale lock on kanban:${topicId}`);
          releaseRoomLock(topicId, socket.id);
        }, LOCK_TTL_MS);

        room.lock = { socketId: socket.id, user, acquiredAt: Date.now(), timer };
        socket.to(`kanban:${topicId}`).emit("kanban:sync-lock", {
          topicId,
          isLocked: true,
          lockedBy: socket.id,
          lockedByName: user.name,
        });
      } else {
        releaseRoomLock(topicId, socket.id);
      }
    });

    socket.on("kanban:preview", (payload) => {
      const topicId = payload?.topicId;
      const delta = payload?.delta;
      const columns = payload?.columns;
      if (!topicId || (!delta && !Array.isArray(columns))) return;
      const room = rooms.get(topicId);
      if (room?.lock && room.lock.socketId !== socket.id) return;

      socket.to(`kanban:${topicId}`).emit("kanban:preview", {
        topicId,
        ...(delta ? { delta } : { columns }),
        seq: typeof payload?.seq === "number" ? payload.seq : Date.now(),
        by: user.name,
      });
    });

    socket.on("kanban:commit", (payload, ack) => {
      const topicId = payload?.topicId;
      const delta = payload?.delta;
      const columns = payload?.columns;
      if (!topicId || (!delta && !Array.isArray(columns))) {
        if (typeof ack === "function") ack({ ok: false });
        return;
      }
      const room = getOrCreateRoom(topicId);
      room.revision += 1;

      socket.to(`kanban:${topicId}`).emit("kanban:commit", {
        topicId,
        ...(delta ? { delta } : { columns }),
        revision: room.revision,
        by: user.name,
      });
      releaseRoomLock(topicId, socket.id);

      if (typeof ack === "function") ack({ ok: true, revision: room.revision });
    });

    socket.on("kanban:mutate", (payload) => {
      const topicId = payload?.topicId;
      const action = payload?.action;
      if (!topicId || typeof topicId !== "string") return;

      const room = getOrCreateRoom(topicId);
      room.revision += 1;

      socket.to(`kanban:${topicId}`).emit("kanban:remote-refresh", {
        topicId,
        action: typeof action === "string" ? action : "update",
        ...(payload?.entity !== undefined ? { entity: payload.entity } : {}),
        revision: room.revision,
        by: user.name,
        timestamp: Date.now(),
      });
    });

    socket.on("disconnect", (reason) => {
      console.log(`[kanban] disconnected ${socket.id} (${user.name}): ${reason}`);
      for (const topicId of Array.from(socket.data.joinedTopics)) {
        leaveTopic(topicId);
      }
    });
  });

  return {
    stats() {
      let activeLocks = 0;
      for (const r of rooms.values()) if (r.lock) activeLocks += 1;
      return { activeRooms: rooms.size, activeLocks };
    },
  };
}
