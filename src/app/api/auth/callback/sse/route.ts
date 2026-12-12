import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { fetchSsePublicProfile, normalizeUsername } from "@/lib/board-access";
import {
  OAUTH_STATE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  createSessionCookieValue,
  getAppOrigin,
  getOAuthConfig,
  getServerSession,
  isSecureCookie,
  readOAuthStateCookieValue,
  sanitizeReturnTo,
  type SseUser,
} from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface CompletedOAuthCallback {
  cookieValue: string;
  maxAge: number;
  returnTo: string;
  expiresAt: number;
}

declare global {
  // eslint-disable-next-line no-var
  var _sseKanbanOAuthCompleted:
    | Map<string, CompletedOAuthCallback>
    | undefined;
  // eslint-disable-next-line no-var
  var _sseKanbanOAuthInflight:
    | Map<string, Promise<CompletedOAuthCallback | null>>
    | undefined;
}

function getCompletedOAuthMap() {
  if (!globalThis._sseKanbanOAuthCompleted) {
    globalThis._sseKanbanOAuthCompleted = new Map();
  }
  const now = Date.now();
  for (const [k, v] of globalThis._sseKanbanOAuthCompleted.entries()) {
    if (v.expiresAt <= now) globalThis._sseKanbanOAuthCompleted.delete(k);
  }
  return globalThis._sseKanbanOAuthCompleted;
}

function getInflightOAuthMap() {
  if (!globalThis._sseKanbanOAuthInflight) {
    globalThis._sseKanbanOAuthInflight = new Map();
  }
  return globalThis._sseKanbanOAuthInflight;
}

function buildSuccessRedirect(
  req: NextRequest,
  done: CompletedOAuthCallback
): NextResponse {
  const destination = new URL(
    sanitizeReturnTo(done.returnTo),
    getAppOrigin(req)
  );
  const res = NextResponse.redirect(destination.toString());
  res.headers.set(
    "Cache-Control",
    "private, no-store, no-cache, must-revalidate, max-age=0"
  );
  res.cookies.delete(OAUTH_STATE_COOKIE_NAME);
  res.cookies.set(SESSION_COOKIE_NAME, done.cookieValue, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie(req),
    path: "/",
    maxAge: done.maxAge,
  });
  return res;
}

interface TokenExchangeAttempt {
  ok: boolean;
  status: number;
  data: {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    error?: string;
    error_description?: string;
    message?: string;
  } | null;
  rawText: string;
}

async function exchangeOAuthToken(params: {
  tokenEndpoint: string;
  code: string;
  redirectUri: string;
  codeVerifier: string;
  clientId: string;
  clientSecret: string;
  authMethod: "basic" | "post" | "none";
}): Promise<TokenExchangeAttempt> {
  const form = new URLSearchParams({
    grant_type: "authorization_code",
    code: params.code,
    redirect_uri: params.redirectUri,
    code_verifier: params.codeVerifier,
  });

  const headers: Record<string, string> = {
    "Content-Type": "application/x-www-form-urlencoded",
    Accept: "application/json",
  };

  if (params.authMethod === "basic") {
    // RFC 6749 §2.3.1: percent-encode client_id & client_secret in HTTP Basic
    // and omit client_id/client_secret from the form body.
    const encodedId = encodeURIComponent(params.clientId);
    const encodedSecret = encodeURIComponent(params.clientSecret);
    headers.Authorization = `Basic ${Buffer.from(
      `${encodedId}:${encodedSecret}`,
      "utf8"
    ).toString("base64")}`;
  } else if (params.authMethod === "post") {
    form.set("client_id", params.clientId);
    form.set("client_secret", params.clientSecret);
  } else {
    form.set("client_id", params.clientId);
  }

  const res = await fetch(params.tokenEndpoint, {
    method: "POST",
    headers,
    body: form.toString(),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });

  const rawText = await res.text();
  let data: TokenExchangeAttempt["data"] = null;
  try {
    data = rawText ? (JSON.parse(rawText) as TokenExchangeAttempt["data"]) : null;
  } catch {
    data = null;
  }

  return { ok: res.ok, status: res.status, data, rawText };
}

function redirectWithError(req: NextRequest, code: string) {
  const home = new URL("/", getAppOrigin(req));
  home.searchParams.set("authError", code);
  const res = NextResponse.redirect(home.toString());
  res.headers.set("Cache-Control", "private, no-store");
  res.cookies.delete(OAUTH_STATE_COOKIE_NAME);
  return res;
}

export async function GET(req: NextRequest) {
  const oauthError = req.nextUrl.searchParams.get("error");
  if (oauthError) {
    const alreadySignedIn = await getServerSession(req);
    if (alreadySignedIn?.user) {
      const home = new URL("/", getAppOrigin(req));
      const res = NextResponse.redirect(home.toString());
      res.headers.set("Cache-Control", "private, no-store");
      res.cookies.delete(OAUTH_STATE_COOKIE_NAME);
      return res;
    }
    return redirectWithError(req, oauthError);
  }

  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const savedState = readOAuthStateCookieValue(
    req.cookies.get(OAUTH_STATE_COOKIE_NAME)?.value
  );

  // Deduplicate rapid duplicate/prefetch callback hits with the same single-use OAuth code
  if (code) {
    const completedMap = getCompletedOAuthMap();
    const cached = completedMap.get(code);
    if (cached && cached.expiresAt > Date.now()) {
      return buildSuccessRedirect(req, cached);
    }
    const inflight = getInflightOAuthMap().get(code);
    if (inflight) {
      const shared = await inflight;
      if (shared) {
        return buildSuccessRedirect(req, shared);
      }
    }
  }

  if (!code || !state || !savedState || savedState.state !== state) {
    const existingSession = await getServerSession(req);
    if (existingSession?.user) {
      const dest = new URL(
        sanitizeReturnTo(savedState?.returnTo),
        getAppOrigin(req)
      );
      const res = NextResponse.redirect(dest.toString());
      res.headers.set("Cache-Control", "private, no-store");
      res.cookies.delete(OAUTH_STATE_COOKIE_NAME);
      return res;
    }
    return redirectWithError(req, "invalid_state");
  }

  const cfg = getOAuthConfig(req);
  if (!cfg.clientId) return redirectWithError(req, "missing_client_id");

  const redirectUri = savedState.redirectUri || cfg.redirectUri;

  let resolveInflight: (val: CompletedOAuthCallback | null) => void = () => {};
  let inflightSettled = false;
  const settleInflight = (val: CompletedOAuthCallback | null) => {
    if (inflightSettled) return;
    inflightSettled = true;
    resolveInflight(val);
  };
  const inflightMap = getInflightOAuthMap();
  const inflightPromise = new Promise<CompletedOAuthCallback | null>(
    (resolve) => {
      resolveInflight = resolve;
    }
  );
  inflightMap.set(code, inflightPromise);

  try {
    // RFC 6749 §2.3 / OAuth 2.1: use strictly ONE client authentication method.
    // Default to `client_secret_basic` for confidential clients, with a safe retry
    // using `client_secret_post` if the provider rejected client auth with `invalid_client`.
    let attempt = await exchangeOAuthToken({
      tokenEndpoint: cfg.tokenEndpoint,
      code,
      redirectUri,
      codeVerifier: savedState.codeVerifier,
      clientId: cfg.clientId,
      clientSecret: cfg.clientSecret,
      authMethod: cfg.clientSecret ? "basic" : "none",
    });

    if (
      !attempt.ok &&
      cfg.clientSecret &&
      (attempt.status === 400 || attempt.status === 401) &&
      attempt.data?.error === "invalid_client"
    ) {
      const postAttempt = await exchangeOAuthToken({
        tokenEndpoint: cfg.tokenEndpoint,
        code,
        redirectUri,
        codeVerifier: savedState.codeVerifier,
        clientId: cfg.clientId,
        clientSecret: cfg.clientSecret,
        authMethod: "post",
      });
      if (postAttempt.ok) {
        attempt = postAttempt;
      }
    }

    if (!attempt.ok) {
      const errCode = attempt.data?.error || `http_${attempt.status}`;
      const errDesc =
        attempt.data?.error_description || attempt.data?.message || "";
      const detail = errDesc ? `${errCode}: ${errDesc}` : errCode;

      const existingSession = await getServerSession(req);
      if (existingSession?.user) {
        const dest = new URL(
          sanitizeReturnTo(savedState.returnTo),
          getAppOrigin(req)
        );
        const res = NextResponse.redirect(dest.toString());
        res.headers.set("Cache-Control", "private, no-store");
        res.cookies.delete(OAUTH_STATE_COOKIE_NAME);
        return res;
      }

      console.error("SSE OAuth token exchange failed:", {
        status: attempt.status,
        detail,
        tokenEndpoint: cfg.tokenEndpoint,
        redirectUri,
        bodyPreview: attempt.rawText.slice(0, 300),
      });
      return redirectWithError(
        req,
        `token_exchange_failed (${detail.slice(0, 140)})`
      );
    }

    const tokenData = attempt.data;
    if (!tokenData?.access_token) {
      return redirectWithError(req, "missing_access_token");
    }

    const userRes = await fetch(cfg.userinfoEndpoint, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });

    if (!userRes.ok) {
      return redirectWithError(req, `userinfo_failed_http_${userRes.status}`);
    }

    const claims = (await userRes.json()) as Record<string, unknown>;
    const sub = String(claims.sub || claims.id || "").trim();
    if (!sub) return redirectWithError(req, "missing_subject");

    const email =
      typeof claims.email === "string" && claims.email.trim()
        ? claims.email.trim().toLowerCase()
        : `${sub}@users.sse.local`;
    const name =
      typeof claims.name === "string" && claims.name.trim()
        ? claims.name.trim()
        : typeof claims.preferred_username === "string" &&
            claims.preferred_username.trim()
          ? claims.preferred_username.trim()
          : email.split("@")[0];
    const username =
      typeof claims.username === "string" && claims.username.trim()
        ? claims.username.trim()
        : typeof claims.preferred_username === "string" &&
            claims.preferred_username.trim()
          ? claims.preferred_username.trim()
          : null;
    const image =
      typeof claims.picture === "string" && claims.picture.trim()
        ? claims.picture.trim()
        : typeof claims.image === "string" && claims.image.trim()
          ? claims.image.trim()
          : null;
    const sseRole =
      typeof claims.sse_role === "string" && claims.sse_role.trim()
        ? claims.sse_role.trim()
        : "member";
    const sseRoles = Array.isArray(claims.sse_roles)
      ? claims.sse_roles.map(String)
      : [sseRole];
    const ssePermissions = Array.isArray(claims.sse_permissions)
      ? claims.sse_permissions.map(String)
      : [];
    const verified = Boolean(
      typeof claims.sse_verified === "object" && claims.sse_verified !== null
        ? (claims.sse_verified as { isVerified?: boolean }).isVerified
        : claims.sse_verified
    );
    const emailVerified = Boolean(claims.email_verified);
    const twoFactorEnabled = Boolean(claims.two_factor_enabled);

    // Resolve GitHub username from SSE Accounts OIDC claims (`GitHubUsername` and fallbacks)
    const rawGithubClaim =
      (typeof claims.GitHubUsername === "string" && claims.GitHubUsername) ||
      (typeof claims.githubUsername === "string" && claims.githubUsername) ||
      (typeof claims.github_username === "string" && claims.github_username) ||
      (typeof claims.sse_github_username === "string" &&
        claims.sse_github_username) ||
      (typeof claims.github === "object" &&
      claims.github !== null &&
      typeof (claims.github as { username?: unknown }).username === "string"
        ? (claims.github as { username: string }).username
        : "") ||
      (typeof claims.socials === "object" &&
      claims.socials !== null &&
      typeof (
        claims.socials as { github?: { username?: unknown } | null }
      ).github?.username === "string"
        ? String(
            (claims.socials as { github?: { username?: string } }).github
              ?.username || ""
          )
        : "");

    let githubUsername: string | null = normalizeUsername(rawGithubClaim) || null;

    if (!githubUsername && username) {
      const publicProf = await fetchSsePublicProfile(username).catch(() => null);
      if (publicProf?.githubUsername) {
        githubUsername = normalizeUsername(publicProf.githubUsername) || null;
      }
    }

    const existingById = await db.user.findUnique({ where: { id: sub } });
    let userId = sub;

    const userSyncData = {
      name,
      image,
      username,
      displayUsername: username,
      ...(githubUsername ? { githubUsername } : {}),
      emailVerified,
      twoFactorEnabled,
      sseRole,
      sseVerified: verified,
    };

    if (existingById) {
      if (!githubUsername && existingById.githubUsername) {
        githubUsername = existingById.githubUsername;
      }
      await db.user.update({
        where: { id: sub },
        data: userSyncData,
      });
    } else {
      const existingByEmail = await db.user.findUnique({ where: { email } });
      if (existingByEmail) {
        userId = existingByEmail.id;
        if (!githubUsername && existingByEmail.githubUsername) {
          githubUsername = existingByEmail.githubUsername;
        }
        await db.user.update({
          where: { id: existingByEmail.id },
          data: userSyncData,
        });
      } else {
        await db.user.create({
          data: {
            id: sub,
            email,
            ...userSyncData,
          },
        });
      }
    }

    // Automatically link any pending board invitations (including GitHub assignee auto-invites)
    const inviteMatchOr: Array<{ invitedUsername?: string; invitedEmail?: string }> = [
      { invitedEmail: email.toLowerCase() },
    ];
    if (username) {
      inviteMatchOr.push({ invitedUsername: username.toLowerCase() });
    }
    if (githubUsername && githubUsername !== username?.toLowerCase()) {
      inviteMatchOr.push({ invitedUsername: githubUsername.toLowerCase() });
    }
    await db.boardMember
      .updateMany({
        where: {
          userId: null,
          OR: inviteMatchOr,
        },
        data: {
          userId,
          displayName: name,
          avatarUrl: image,
          invitedEmail: email.toLowerCase(),
        },
      })
      .catch(() => {});

    const sessionUser: SseUser = {
      id: userId,
      name,
      email,
      username,
      githubUsername,
      image,
      emailVerified,
      twoFactorEnabled,
      role: sseRole,
      roles: sseRoles,
      permissions: ssePermissions,
      verified,
    };

    const sessionCookie = createSessionCookieValue({
      user: sessionUser,
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token,
      expiresIn: tokenData.expires_in,
    });

    const completedPayload: CompletedOAuthCallback = {
      cookieValue: sessionCookie.value,
      maxAge: sessionCookie.maxAge,
      returnTo: savedState.returnTo,
      expiresAt: Date.now() + 90_000,
    };
    getCompletedOAuthMap().set(code, completedPayload);
    settleInflight(completedPayload);

    return buildSuccessRedirect(req, completedPayload);
  } catch (err) {
    console.error("SSE Accounts SSO callback error:", err);
    const existingSession = await getServerSession(req);
    if (existingSession?.user) {
      const dest = new URL(
        sanitizeReturnTo(savedState.returnTo),
        getAppOrigin(req)
      );
      const res = NextResponse.redirect(dest.toString());
      res.headers.set("Cache-Control", "private, no-store");
      res.cookies.delete(OAUTH_STATE_COOKIE_NAME);
      return res;
    }
    return redirectWithError(req, "callback_error");
  } finally {
    settleInflight(null);
    inflightMap.delete(code);
  }
}
