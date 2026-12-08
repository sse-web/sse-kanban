import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  OAUTH_STATE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  createSessionCookieValue,
  getAppOrigin,
  getOAuthConfig,
  isSecureCookie,
  readOAuthStateCookieValue,
  sanitizeReturnTo,
  type SseUser,
} from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function redirectWithError(req: NextRequest, code: string) {
  const home = new URL("/", getAppOrigin(req));
  home.searchParams.set("authError", code);
  const res = NextResponse.redirect(home.toString());
  res.cookies.delete(OAUTH_STATE_COOKIE_NAME);
  return res;
}

export async function GET(req: NextRequest) {
  const oauthError = req.nextUrl.searchParams.get("error");
  if (oauthError) return redirectWithError(req, oauthError);

  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const savedState = readOAuthStateCookieValue(
    req.cookies.get(OAUTH_STATE_COOKIE_NAME)?.value
  );

  if (!code || !state || !savedState || savedState.state !== state) {
    return redirectWithError(req, "invalid_state");
  }

  const cfg = getOAuthConfig(req);
  if (!cfg.clientId) return redirectWithError(req, "missing_client_id");

  const redirectUri = savedState.redirectUri || cfg.redirectUri;

  try {
    // RFC 6749 §2.3 / OAuth 2.1: use strictly ONE client authentication method.
    // SSE Accounts registers confidential clients with `client_secret_basic`.
    const form = new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      code_verifier: savedState.codeVerifier,
    });

    const tokenHeaders: Record<string, string> = {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    };

    if (cfg.clientSecret) {
      const basic = Buffer.from(
        `${cfg.clientId}:${cfg.clientSecret}`,
        "utf8"
      ).toString("base64");
      tokenHeaders.Authorization = `Basic ${basic}`;
    } else {
      form.set("client_id", cfg.clientId);
    }

    const tokenRes = await fetch(cfg.tokenEndpoint, {
      method: "POST",
      headers: tokenHeaders,
      body: form.toString(),
      cache: "no-store",
    });

    if (!tokenRes.ok) {
      let detail = `http_${tokenRes.status}`;
      try {
        const errJson = (await tokenRes.json()) as {
          error?: string;
          error_description?: string;
        };
        if (errJson?.error) {
          detail = errJson.error_description
            ? `${errJson.error}: ${errJson.error_description}`
            : errJson.error;
        }
      } catch {
        /* non-JSON upstream error */
      }
      console.error("SSE OAuth token exchange failed:", tokenRes.status, detail);
      return redirectWithError(
        req,
        `token_exchange_failed (${detail.slice(0, 120)})`
      );
    }

    const tokenData = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };

    if (!tokenData.access_token) {
      return redirectWithError(req, "missing_access_token");
    }

    const userRes = await fetch(cfg.userinfoEndpoint, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: "application/json",
      },
      cache: "no-store",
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

    const existingById = await db.user.findUnique({ where: { id: sub } });
    let userId = sub;

    if (existingById) {
      await db.user.update({
        where: { id: sub },
        data: {
          name,
          image,
          username,
          displayUsername: username,
          emailVerified,
          twoFactorEnabled,
          sseRole,
          sseVerified: verified,
        },
      });
    } else {
      const existingByEmail = await db.user.findUnique({ where: { email } });
      if (existingByEmail) {
        userId = existingByEmail.id;
        await db.user.update({
          where: { id: existingByEmail.id },
          data: {
            name,
            image,
            username,
            displayUsername: username,
            emailVerified,
            twoFactorEnabled,
            sseRole,
            sseVerified: verified,
          },
        });
      } else {
        await db.user.create({
          data: {
            id: sub,
            name,
            email,
            image,
            username,
            displayUsername: username,
            emailVerified,
            twoFactorEnabled,
            sseRole,
            sseVerified: verified,
          },
        });
      }
    }

    // Automatically link any pending board invitations for this user's SSE username or email
    const inviteMatchOr: Array<{ invitedUsername?: string; invitedEmail?: string }> = [
      { invitedEmail: email.toLowerCase() },
    ];
    if (username) {
      inviteMatchOr.push({ invitedUsername: username.toLowerCase() });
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
          ...(username ? { invitedUsername: username.toLowerCase() } : {}),
          invitedEmail: email.toLowerCase(),
        },
      })
      .catch(() => {});

    const sessionUser: SseUser = {
      id: userId,
      name,
      email,
      username,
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

    const destination = new URL(
      sanitizeReturnTo(savedState.returnTo),
      getAppOrigin(req)
    );
    const res = NextResponse.redirect(destination.toString());
    res.cookies.delete(OAUTH_STATE_COOKIE_NAME);
    res.cookies.set(SESSION_COOKIE_NAME, sessionCookie.value, {
      httpOnly: true,
      sameSite: "lax",
      secure: isSecureCookie(req),
      path: "/",
      maxAge: sessionCookie.maxAge,
    });
    return res;
  } catch (err) {
    console.error("SSE Accounts SSO callback error:", err);
    return redirectWithError(req, "callback_error");
  }
}
