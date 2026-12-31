import { NextRequest, NextResponse } from "next/server";
import {
  GOOGLE_OAUTH_FROM_COOKIE,
  GOOGLE_OAUTH_STATE_COOKIE,
  exchangeGoogleCodeForUser,
  getGoogleOAuthConfig,
  getGoogleRedirectUri,
  sanitizeAuthOriginMode,
  verifyOAuthState,
} from "@/lib/security/google-oauth";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/security/session";
import { findOrCreateGoogleUser } from "@/lib/store";

function clearOAuthCookies(response: NextResponse) {
  const clearOptions = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  };
  response.cookies.set(GOOGLE_OAUTH_STATE_COOKIE, "", clearOptions);
  response.cookies.set(GOOGLE_OAUTH_FROM_COOKIE, "", clearOptions);
}

export async function GET(req: NextRequest) {
  const from = sanitizeAuthOriginMode(req.cookies.get(GOOGLE_OAUTH_FROM_COOKIE)?.value);
  const fallbackPath = from === "register" ? "/daftar" : "/masuk";

  const redirectError = (code: string) => {
    const response = NextResponse.redirect(
      new URL(`${fallbackPath}?oauth_error=${encodeURIComponent(code)}`, req.url)
    );
    clearOAuthCookies(response);
    return response;
  };

  const config = getGoogleOAuthConfig();
  if (!config) {
    return redirectError("google_not_configured");
  }

  const providerError = req.nextUrl.searchParams.get("error");
  if (providerError) {
    return redirectError(providerError === "access_denied" ? "access_denied" : "oauth_failed");
  }

  const cookieState = req.cookies.get(GOOGLE_OAUTH_STATE_COOKIE)?.value;
  const queryState = req.nextUrl.searchParams.get("state");
  if (!verifyOAuthState(cookieState, queryState)) {
    return redirectError("invalid_state");
  }

  const code = req.nextUrl.searchParams.get("code")?.trim();
  if (!code) {
    return redirectError("missing_code");
  }

  const exchanged = await exchangeGoogleCodeForUser({
    code,
    clientId: config.clientId,
    clientSecret: config.clientSecret,
    redirectUri: getGoogleRedirectUri(req.url),
  });

  if (!exchanged.ok) {
    return redirectError(exchanged.code);
  }

  const userRes = await findOrCreateGoogleUser({
    email: exchanged.profile.email,
    fullName: exchanged.profile.fullName,
  });

  if (!userRes.ok) {
    return redirectError(userRes.code);
  }

  const token = signSessionToken({
    userId: userRes.user.id,
    email: userRes.user.email,
    fullName: userRes.user.fullName,
    workspaceId: userRes.user.workspaceId,
    brandId: userRes.user.brandId,
    roles: userRes.user.roles,
  });

  const response = NextResponse.redirect(new URL("/workspace/dashboard", req.url));
  clearOAuthCookies(response);
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });
  return response;
}
