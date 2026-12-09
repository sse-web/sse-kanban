import "dotenv/config";
import http from "http";
import crypto from "crypto";
import { Server } from "socket.io";

const PORT = Number(process.env.PORT || 10000);
const HOST = "0.0.0.0";
const LOCK_TTL_MS = Math.max(5_000, Number(process.env.LOCK_TTL_MS || 20_000));
const SOCKET_AUTH_SECRET = (process.env.SOCKET_AUTH_SECRET || "").trim();
const REQUIRE_AUTH =
  String(process.env.REQUIRE_AUTH || "false").toLowerCase() === "true";

const allowedOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);

function isOriginAllowed(origin) {
  if (!origin) return true;
  if (allowedOrigins.length === 0 || allowedOrigins.includes("*")) return true;
  const clean = origin.trim().replace(/\/+$/, "");
  if (allowedOrigins.includes(clean)) return true;
  if (/^https:\/\/sse-kanban[a-z0-9-]*\.vercel\.app$/i.test(clean)) {
    return true;
  }
  return false;
}

function verifySocketToken(token) {
  if (!token || typeof token !== "string" || !SOCKET_AUTH_SECRET) return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const data = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!data || !sig) return null;

  const expected = crypto
    .createHmac("sha256", SOCKET_AUTH_SECRET)
    .update(data)
    .digest("base64url");

  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
    if (typeof payload.exp === "number" && Date.now() > payload.exp) {
      return null;
    }
    return {
      id: String(payload.sub || ""),
      name: String(payload.name || "Collaborator"),
      email: payload.email ? String(payload.email) : null,
      image: payload.image ? String(payload.image) : null,
      role: payload.role ? String(payload.role) : "member",
    };
  } catch {
    return null;
  }
}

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

function releaseRoomLock(io, topicId, expectedSocketId = null) {
  const room = rooms.get(topicId);
  if (!room || !room.lock) return false;
  if (expectedSocketId && room.lock.socketId !== expectedSocketId) return false;
  if (room.lock.timer) clearTimeout(room.lock.timer);
  room.lock = null;
  io.to(`kanban:${topicId}`).emit("kanban:sync-lock", {
    topicId,
    isLocked: false,
    lockedBy: null,
    lockedByName: null,
  });
  return true;
}

const startedAt = Date.now();

const httpServer = http.createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];
  const origin = req.headers.origin;
  if (origin && isOriginAllowed(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  if (urlPath === "/health" || urlPath === "/healthz" || urlPath === "/") {
    let activeLocks = 0;
    for (const r of rooms.values()) {
      if (r.lock) activeLocks += 1;
    }
    res.writeHead(200, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(
      JSON.stringify({
        ok: true,
        service: "sse-kanban-socket",
        uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
        connectedSockets: io.engine.clientsCount,
        activeRooms: rooms.size,
        activeLocks,
        timestamp: new Date().toISOString(),
      })
    );
    return;
  }

  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "Not found" }));
});

const io = new Server(httpServer, {
  path: "/socket.io",
  transports: ["websocket", "polling"],
  pingInterval: 25_000,
  pingTimeout: 20_000,
  maxHttpBufferSize: 5 * 1024 * 1024,
  connectionStateRecovery: {
    maxDisconnectionDuration: 2 * 60 * 1000,
    skipMiddlewares: false,
  },
  cors: {
    origin: (origin, callback) => {
      if (isOriginAllowed(origin)) callback(null, true);
      else callback(new Error(`Origin not allowed: ${origin}`));
    },
    credentials: true,
    methods: ["GET", "POST"],
  },
});

io.use((socket, next) => {
  const verified = verifySocketToken(socket.handshake.auth?.token);
  if (REQUIRE_AUTH && SOCKET_AUTH_SECRET && !verified) {
    return next(new Error("UNAUTHORIZED_SOCKET"));
  }
  socket.data.user = verified || {
    id: socket.handshake.auth?.userId
      ? String(socket.handshake.auth.userId)
      : socket.id,
    name: socket.handshake.auth?.name
      ? String(socket.handshake.auth.name)
      : "Collaborator",
    image: socket.handshake.auth?.image
      ? String(socket.handshake.auth.image)
      : null,
    role: "member",
  };
  socket.data.joinedTopics = new Set();
  next();
});

io.on("connection", (socket) => {
  const user = socket.data.user;
  console.log(`[socket] connected ${socket.id} (${user.name})`);

  const leaveTopic = (topicId) => {
    if (!topicId || typeof topicId !== "string") return;
    socket.leave(`kanban:${topicId}`);
    socket.data.joinedTopics.delete(topicId);

    const room = rooms.get(topicId);
    if (!room) return;
    room.members.delete(socket.id);
    releaseRoomLock(io, topicId, socket.id);

    io.to(`kanban:${topicId}`).emit("kanban:presence", {
      topicId,
      ...serializePresence(room),
    });
    cleanupRoomIfEmpty(topicId);
  };

  socket.on("kanban:join", (rawPayload, ack) => {
    const topicId =
      typeof rawPayload === "string" ? rawPayload : rawPayload?.topicId;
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
    io.to(`kanban:${topicId}`).emit("kanban:presence", { topicId, ...presence });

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
    const topicId =
      typeof rawPayload === "string" ? rawPayload : rawPayload?.topicId;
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
        console.warn(`[socket] auto-releasing stale lock on kanban:${topicId}`);
        releaseRoomLock(io, topicId, socket.id);
      }, LOCK_TTL_MS);

      room.lock = { socketId: socket.id, user, acquiredAt: Date.now(), timer };
      socket.to(`kanban:${topicId}`).emit("kanban:sync-lock", {
        topicId,
        isLocked: true,
        lockedBy: socket.id,
        lockedByName: user.name,
      });
    } else {
      releaseRoomLock(io, topicId, socket.id);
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
    releaseRoomLock(io, topicId, socket.id);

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
    console.log(`[socket] disconnected ${socket.id} (${user.name}): ${reason}`);
    for (const topicId of Array.from(socket.data.joinedTopics)) {
      leaveTopic(topicId);
    }
  });
});

httpServer.listen(PORT, HOST, () => {
  console.log(
    `[sse-kanban-socket] listening on http://${HOST}:${PORT} (health: /health)`
  );
});

function shutdown(signal) {
  console.log(`[sse-kanban-socket] received ${signal}, closing connections...`);
  io.close(() => {
    httpServer.close(() => process.exit(0));
  });
  setTimeout(() => process.exit(0), 10_000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
