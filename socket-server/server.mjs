import "dotenv/config";
import http from "node:http";
import crypto from "node:crypto";
import { Server } from "socket.io";
import { namespace, register } from "./module.mjs";

const PORT = Number(process.env.PORT || 10000);
const HOST = "0.0.0.0";
const SOCKET_AUTH_SECRET = (process.env.SOCKET_AUTH_SECRET || "").trim();
const REQUIRE_AUTH = String(process.env.REQUIRE_AUTH || "false").toLowerCase() === "true";

const allowedOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);

function isOriginAllowed(origin) {
  if (!origin) return true;
  if (allowedOrigins.length === 0 || allowedOrigins.includes("*")) return true;
  const clean = origin.trim().replace(/\/+$/, "");
  return allowedOrigins.includes(clean) || /^https:\/\/sse-kanban[a-z0-9-]*\.vercel\.app$/i.test(clean);
}

function verifySocketToken(token) {
  if (!token || typeof token !== "string" || !SOCKET_AUTH_SECRET) return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const data = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = crypto.createHmac("sha256", SOCKET_AUTH_SECRET).update(data).digest("base64url");
  const a = Buffer.from(sig), b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
    if (typeof payload.exp === "number" && Date.now() > payload.exp) return null;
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

const startedAt = Date.now();
let modStats = () => ({});

const httpServer = http.createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];
  if (urlPath === "/health" || urlPath === "/healthz" || urlPath === "/") {
    res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    res.end(JSON.stringify({
      ok: true,
      service: "sse-kanban-socket-local",
      namespace,
      uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
      connectedSockets: io.engine.clientsCount,
      ...modStats(),
    }));
    return;
  }
  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "Not found" }));
});

const io = new Server(httpServer, {
  path: "/socket.io",
  transports: ["websocket", "polling"],
  cors: {
    origin: (origin, cb) => (isOriginAllowed(origin) ? cb(null, true) : cb(new Error(`Origin not allowed: ${origin}`))),
    credentials: true,
  },
});

const nsp = io.of(namespace);
nsp.use((socket, next) => {
  const verified = verifySocketToken(socket.handshake.auth?.token);
  if (REQUIRE_AUTH && SOCKET_AUTH_SECRET && !verified) return next(new Error("UNAUTHORIZED_SOCKET"));
  socket.data.user = verified || {
    id: socket.handshake.auth?.userId ? String(socket.handshake.auth.userId) : socket.id,
    name: socket.handshake.auth?.name ? String(socket.handshake.auth.name) : "Collaborator",
    image: socket.handshake.auth?.image ? String(socket.handshake.auth.image) : null,
    role: "member",
  };
  next();
});

const handle = register(nsp, { io, env: process.env });
if (handle?.stats) modStats = handle.stats;

httpServer.listen(PORT, HOST, () => {
  console.log(`[sse-kanban-socket] local dev listening on http://${HOST}:${PORT}${namespace}`);
});
