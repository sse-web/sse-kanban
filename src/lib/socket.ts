"use client";

import { io, type Socket } from "socket.io-client";

export interface SocketAuthMeta {
  token?: string | null;
  userId?: string | null;
  name?: string | null;
  image?: string | null;
}

export interface KanbanMutationOptions {
  topicId?: string | null;
  entity?: unknown;
}

let socket: Socket | null = null;
let currentAuthKey = "";
let activeTopicId: string | null = null;

export function getSocketUrl(): string {
  const base = (process.env.NEXT_PUBLIC_SOCKET_URL || "").trim().replace(/\/+$/, "");
  if (!base) return "";
  // Automatically target the /kanban namespace on the global sse-socket.io hub
  return base.endsWith("/kanban") ? base : `${base}/kanban`;
}

export function setActiveSocketTopic(topicId: string | null) {
  activeTopicId = topicId;
}

export function getSocket(auth?: SocketAuthMeta): Socket {
  const url = getSocketUrl();
  const nextAuthKey = JSON.stringify({
    token: auth?.token || "",
    userId: auth?.userId || "",
    name: auth?.name || "",
  });

  if (!socket) {
    const opts = {
      path: "/socket.io",
      transports: ["websocket", "polling"] as Array<"websocket" | "polling">,
      autoConnect: Boolean(url),
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 800,
      reconnectionDelayMax: 8000,
      timeout: 12000,
      auth: {
        token: auth?.token || undefined,
        userId: auth?.userId || undefined,
        name: auth?.name || undefined,
        image: auth?.image || undefined,
      },
    };
    socket = url ? io(url, opts) : io(opts);
    currentAuthKey = nextAuthKey;
    return socket;
  }

  if (auth && nextAuthKey !== currentAuthKey) {
    currentAuthKey = nextAuthKey;
    socket.auth = {
      token: auth.token || undefined,
      userId: auth.userId || undefined,
      name: auth.name || undefined,
      image: auth.image || undefined,
    };
    if (url) {
      if (socket.connected) socket.disconnect();
      socket.connect();
    }
  } else if (url && !socket.connected && !socket.active) {
    socket.connect();
  }

  return socket;
}

export function emitKanbanMutation(
  action: string,
  topicIdOrOpts?: string | null | KanbanMutationOptions
) {
  const opts: KanbanMutationOptions =
    typeof topicIdOrOpts === "string" || topicIdOrOpts == null
      ? { topicId: topicIdOrOpts }
      : topicIdOrOpts;

  const targetTopic = opts.topicId || activeTopicId;
  if (!targetTopic || !socket || !socket.connected) return;
  socket.emit("kanban:mutate", {
    topicId: targetTopic,
    action,
    ...(opts.entity !== undefined ? { entity: opts.entity } : {}),
  });
}
