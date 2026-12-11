import crypto from "crypto";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import type { Session, SseUser, SseSessionInfo, OrganizationRole } from "./auth-types";

export type { Session, SseUser, SseSessionInfo, OrganizationRole };

export const SESSION_COOKIE_NAME = "sse_kanban_session";
export const OAUTH_STATE_COOKIE_NAME = "sse_kanban_oauth_state";

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 14;

interface StoredSessionPayload {
  user: SseUser;
  accessToken?: string;
  refreshToken?: string;
  tokenExpiresAt?: number;
  expiresAt: number;
}

interface OAuthStatePayload {
  state: string;
  codeVerifier: string;
  redirectUri: string;
  returnTo: string;
  createdAt: number;
}

export function getSseAccountsOrigin(): string {
  const raw = (
    process.env.SSE_ISSUER_URL ||
    process.env.SSE_ACCOUNTS_URL ||
    process.env.NEXT_PUBLIC_SSE_ACCOUNTS_URL ||
    "https://sse-account.vercel.app"
  ).trim();
  return (/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).replace(/\/+$/, "");
}

export function getAppOrigin(req?: NextRequest | Request): string {
  if (req) {
    try {
      const forwardedProto = req.headers.get("x-forwarded-proto");
      const forwardedHost = req.headers.get("x-forwarded-host");
      if (forwardedHost) {
        const proto = (forwardedProto || "https").split(",")[0].trim();
        const host = forwardedHost.split(",")[0].trim();
        return `${proto}://${host}`.replace(/\/+$/, "");
      }
      const url = new URL(req.url);
      if (url.origin && url.origin !== "null") {
        return url.origin.replace(/\/+$/, "");
      }
    } catch {
      /* fallback */
    }
  }
  const raw = (
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "") ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "") ||
    "http://localhost:3000"
  ).trim();
  return (/^https?:\/\//i.test(raw) ? raw : `https://${raw}`).replace(/\/+$/, "");
}

export function getOAuthConfig(req?: NextRequest | Request) {
  const accountsUrl = getSseAccountsOrigin();
  const appOrigin = getAppOrigin(req);
  const clientId = (
    process.env.SSE_CLIENT_ID ||
    process.env.SSE_OAUTH_CLIENT_ID ||
    ""
  ).trim();
  const clientSecret = (
    process.env.SSE_CLIENT_SECRET ||
    process.env.SSE_OAUTH_CLIENT_SECRET ||
    ""
  ).trim();
  const scopes = (
    process.env.SSE_OAUTH_SCOPES ||
    "openid profile email offline_access sse:roles"
  ).trim();

  return {
    accountsUrl,
    appOrigin,
    redirectUri: `${appOrigin}/api/auth/callback/sse`,
    authorizeEndpoint: `${accountsUrl}/api/auth/oauth2/authorize`,
    tokenEndpoint: `${accountsUrl}/api/auth/oauth2/token`,
    userinfoEndpoint: `${accountsUrl}/api/auth/oauth2/userinfo`,
    clientId,
    clientSecret,
    scopes,
  };
}

function getSessionSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.BETTER_AUTH_SECRET ||
    process.env.SSE_CLIENT_SECRET ||
    process.env.SSE_OAUTH_CLIENT_SECRET ||
    "sse-kanban-dev-secret-please-set-SESSION_SECRET"
  ).trim();
}

function getSocketAuthSecret(): string {
  return (
    process.env.SOCKET_AUTH_SECRET ||
    process.env.SESSION_SECRET ||
    process.env.SSE_CLIENT_SECRET ||
    "sse-kanban-dev-socket-secret"
  );
}

function signToken<T extends object>(payload: T, secret: string): string {
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(data).digest("base64url");
  return `${data}.${sig}`;
}

function verifyToken<T>(token: string | undefined | null, secret: string): T | null {
  if (!token || typeof token !== "string") return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const data = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!data || !sig) return null;

  const expected = crypto.createHmac("sha256", secret).update(data).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    return JSON.parse(Buffer.from(data, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

export function generatePkcePair() {
  const codeVerifier = crypto.randomBytes(32).toString("base64url");
  const codeChallenge = crypto
    .createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");
  const state = crypto.randomBytes(24).toString("base64url");
  return { codeVerifier, codeChallenge, state };
}

export function sanitizeReturnTo(raw?: string | null): string {
  if (!raw) return "/";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return "/";
  if (trimmed.startsWith("/api/auth")) return "/";
  return trimmed;
}

export function createOAuthStateCookieValue(payload: OAuthStatePayload): string {
  return signToken(payload, getSessionSecret());
}

export function readOAuthStateCookieValue(raw?: string | null): OAuthStatePayload | null {
  const parsed = verifyToken<OAuthStatePayload>(raw, getSessionSecret());
  if (!parsed) return null;
  if (Date.now() - parsed.createdAt > 10 * 60 * 1000) return null;
  return parsed;
}

export function createSessionCookieValue(input: {
  user: SseUser;
  accessToken?: string;
  refreshToken?: string;
  expiresIn?: number;
}) {
  const now = Date.now();
  const expiresAt = now + SESSION_MAX_AGE_SECONDS * 1000;
  const payload: StoredSessionPayload = {
    user: input.user,
    accessToken: input.accessToken,
    refreshToken: input.refreshToken,
    tokenExpiresAt: input.expiresIn ? now + input.expiresIn * 1000 : undefined,
    expiresAt,
  };
  return {
    value: signToken(payload, getSessionSecret()),
    maxAge: SESSION_MAX_AGE_SECONDS,
    expiresAt,
  };
}

export function createSocketAuthToken(user: SseUser): string {
  return signToken(
    {
      sub: user.id,
      name: user.name,
      email: user.email,
      image: user.image,
      role: user.role,
      exp: Date.now() + 1000 * 60 * 60 * 12,
    },
    getSocketAuthSecret()
  );
}

function parseSessionCookie(raw?: string | null): Session | null {
  const payload = verifyToken<StoredSessionPayload>(raw, getSessionSecret());
  if (!payload || !payload.user?.id) return null;
  if (typeof payload.expiresAt === "number" && Date.now() > payload.expiresAt) {
    return null;
  }
  return {
    user: payload.user,
    session: {
      userId: payload.user.id,
      expiresAt: new Date(payload.expiresAt).toISOString(),
      provider: "sse-accounts",
    },
  };
}

function extractCookieFromHeader(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

export async function getServerSession(req?: NextRequest | Request): Promise<Session | null> {
  if (req) {
    const nextCookie =
      "cookies" in req && typeof req.cookies?.get === "function"
        ? req.cookies.get(SESSION_COOKIE_NAME)?.value
        : extractCookieFromHeader(req.headers.get("cookie"), SESSION_COOKIE_NAME);
    return parseSessionCookie(nextCookie);
  }
  try {
    const cookieStore = await cookies();
    return parseSessionCookie(cookieStore.get(SESSION_COOKIE_NAME)?.value);
  } catch {
    return null;
  }
}

export function isSecureCookie(req?: NextRequest | Request): boolean {
  if (process.env.NODE_ENV === "production") return true;
  if (req) return getAppOrigin(req).startsWith("https://");
  return false;
}
