# SSE Kanban Socket Server (Render)

Standalone Socket.IO v4 backend extracted from Next.js for persistent WebSocket hosting on **Render**.

## Deploy to Render

1. Create a new **Web Service** on Render pointing to this repository.
2. Set **Root Directory** to `socket-server` (or deploy the `socket-server/` folder as its own repo).
3. **Build Command:** `npm install`
4. **Start Command:** `npm start`
5. **Health Check Path:** `/health`
6. Configure Environment Variables:
   - `CORS_ORIGINS`: `https://sse-kanban.vercel.app,http://localhost:3000`
   - `SOCKET_AUTH_SECRET`: same secret as `SOCKET_AUTH_SECRET` (or `SESSION_SECRET`) in Vercel
   - `REQUIRE_AUTH`: `true` (optional once `SOCKET_AUTH_SECRET` is configured on both sides)
7. Set `NEXT_PUBLIC_SOCKET_URL` on Vercel to your Render service URL (e.g. `https://sse-kanban-socket.onrender.com`).
8. Point UptimeRobot at `https://<your-render-service>.onrender.com/health` to keep the Render free tier awake.
