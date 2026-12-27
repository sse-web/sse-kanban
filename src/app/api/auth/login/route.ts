import { NextRequest, NextResponse } from "next/server";
import {
  OAUTH_STATE_COOKIE_NAME,
  createOAuthStateCookieValue,
  generatePkcePair,
  getOAuthConfig,
  isSecureCookie,
  sanitizeReturnTo,
} from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const cfg = getOAuthConfig(req);
  if (!cfg.clientId) {
    return NextResponse.json(
      {
        error:
          "SSE_CLIENT_ID is not configured. Register SSE Kanban in SSE Accounts -> Developers -> OAuth Apps.",
      },
      { status: 500 }
    );
  }

  const returnTo = sanitizeReturnTo(
    req.nextUrl.searchParams.get("returnTo") ||
      req.nextUrl.searchParams.get("next")
  );
  const { codeVerifier, codeChallenge, state } = generatePkcePair();

  const authUrl = new URL(cfg.authorizeEndpoint);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("client_id", cfg.clientId);
  authUrl.searchParams.set("redirect_uri", cfg.redirectUri);
  authUrl.searchParams.set("scope", cfg.scopes);
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("code_challenge", codeChallenge);
  authUrl.searchParams.set("code_challenge_method", "S256");

  const stateCookie = createOAuthStateCookieValue({
    state,
    codeVerifier,
    redirectUri: cfg.redirectUri,
    returnTo,
    createdAt: Date.now(),
  });

  const res = NextResponse.redirect(authUrl.toString());
  res.headers.set(
    "Cache-Control",
    "private, no-store, no-cache, must-revalidate, max-age=0"
  );
  res.cookies.set(OAUTH_STATE_COOKIE_NAME, stateCookie, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie(req),
    path: "/",
    maxAge: 60 * 10,
  });
  return res;
}
