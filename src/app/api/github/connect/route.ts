import { NextRequest, NextResponse } from "next/server";
import { getServerSession, isSecureCookie, sanitizeReturnTo } from "@/lib/auth";
import { resolveBoardAccess } from "@/lib/board-access";
import {
  GITHUB_STATE_COOKIE_NAME,
  getGitHubAppConfig,
  signGitHubStateCookie,
} from "@/lib/github-app";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getServerSession(req);
  if (!session?.user.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const cfg = getGitHubAppConfig();
  if (!cfg.isConfigured) {
    return NextResponse.json(
      {
        error:
          "GitHub App is not configured. Set GITHUB_APP_ID, GITHUB_APP_SLUG, and GITHUB_APP_PRIVATE_KEY.",
      },
      { status: 500 }
    );
  }

  const boardId = (req.nextUrl.searchParams.get("boardId") || "").trim();
  const topicId = (req.nextUrl.searchParams.get("topicId") || "").trim() || null;
  const returnTo = sanitizeReturnTo(
    req.nextUrl.searchParams.get("returnTo") ||
      (boardId && topicId ? `/kanban/${boardId}/${topicId}` : "/")
  );

  if (boardId) {
    const access = await resolveBoardAccess(boardId, session.user);
    if (!access?.canManage) {
      return NextResponse.json(
        { error: "Only the board owner can connect GitHub." },
        { status: 403 }
      );
    }
  }

  const stateToken = signGitHubStateCookie({
    boardId,
    topicId,
    userId: session.user.id,
    returnTo,
    createdAt: Date.now(),
  });

  const installUrl = new URL(cfg.installUrl);
  installUrl.searchParams.set("state", stateToken);

  const res = NextResponse.redirect(installUrl.toString());
  res.cookies.set(GITHUB_STATE_COOKIE_NAME, stateToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie(req),
    path: "/",
    maxAge: 60 * 15,
  });
  return res;
}
