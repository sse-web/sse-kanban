# SSE Kanban Web + Render Socket Backend

Real-time Kanban board powered by **SSE Accounts OAuth 2.1 / OIDC SSO**, **Next.js 16 + Prisma (MongoDB)**, and a standalone **Socket.IO backend** ready for **Render**.

## 1. Setup SSE Accounts SSO

1. Open **SSE Accounts → Developers → OAuth Apps → Register New OAuth App**.
2. Set Callback / Redirect URI to:
   - Production: `https://<your-kanban-domain>/api/auth/callback/sse`
   - Local: `http://localhost:3000/api/auth/callback/sse`
3. Copy `.env.example` to `.env` and fill in `DATABASE_URL`, `SSE_CLIENT_ID`, `SSE_CLIENT_SECRET`, `SESSION_SECRET`, `NEXT_PUBLIC_SOCKET_URL`, and `SOCKET_AUTH_SECRET`.

## 2. Delete All Previous Boards (One Command or UI)

- **CLI:** `npm run clear-boards`
- **UI:** Sign in on `/` and click **Delete All Boards** (admins/heads wipe all boards; regular users wipe their own).

## 3. Deploy Real-Time Socket Server on Render

See `socket-server/README.md` (includes `socket-server/render.yaml`).
Set `NEXT_PUBLIC_SOCKET_URL` on Vercel to your Render service URL.
