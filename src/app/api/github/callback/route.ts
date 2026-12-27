import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAppOrigin, getServerSession, sanitizeReturnTo } from "@/lib/auth";
import {
  GITHUB_STATE_COOKIE_NAME,
  getGitHubInstallationDetails,
  readGitHubStateCookie,
} from "@/lib/github-app";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getServerSession(req);
  const installationId = (
    req.nextUrl.searchParams.get("installation_id") || ""
  ).trim();
  const stateParam = req.nextUrl.searchParams.get("state");
  const cookieState = req.cookies.get(GITHUB_STATE_COOKIE_NAME)?.value;
  const savedState =
    readGitHubStateCookie(cookieState) || readGitHubStateCookie(stateParam);

  const returnPath = sanitizeReturnTo(savedState?.returnTo || "/");
  const redirectUrl = new URL(returnPath, getAppOrigin(req));

  if (!session?.user.id) {
    const loginUrl = new URL("/api/auth/login", getAppOrigin(req));
    loginUrl.searchParams.set("returnTo", req.nextUrl.pathname + req.nextUrl.search);
    return NextResponse.redirect(loginUrl.toString());
  }

  if (!installationId) {
    redirectUrl.searchParams.set("githubError", "missing_installation_id");
    const res = NextResponse.redirect(redirectUrl.toString());
    res.cookies.delete(GITHUB_STATE_COOKIE_NAME);
    return res;
  }

  try {
    const details = await getGitHubInstallationDetails(installationId);

    await db.githubInstallation.upsert({
      where: { installationId: details.installationId },
      create: {
        installationId: details.installationId,
        accountLogin: details.accountLogin,
        accountAvatar: details.accountAvatar,
        accountType: details.accountType,
        userId: session.user.id,
      },
      update: {
        accountLogin: details.accountLogin,
        accountAvatar: details.accountAvatar,
        accountType: details.accountType,
        userId: session.user.id,
      },
    });

    redirectUrl.searchParams.set("githubConnected", "1");
    redirectUrl.searchParams.set("installationId", details.installationId);
    const res = NextResponse.redirect(redirectUrl.toString());
    res.cookies.delete(GITHUB_STATE_COOKIE_NAME);
    return res;
  } catch (err) {
    console.error("GitHub callback error:", err);
    redirectUrl.searchParams.set("githubError", "install_verify_failed");
    const res = NextResponse.redirect(redirectUrl.toString());
    res.cookies.delete(GITHUB_STATE_COOKIE_NAME);
    return res;
  }
}
