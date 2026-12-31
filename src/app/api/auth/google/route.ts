import { NextRequest, NextResponse } from "next/server";
import {
  GOOGLE_OAUTH_FROM_COOKIE,
  GOOGLE_OAUTH_STATE_COOKIE,
  buildGoogleAuthUrl,
  generateOAuthState,
  getGoogleOAuthConfig,
  getGoogleRedirectUri,
  sanitizeAuthOriginMode,
} from "@/lib/security/google-oauth";

export async function GET(req: NextRequest) {
  const from = sanitizeAuthOriginMode(req.nextUrl.searchParams.get("from"));
  const fallbackPath = from === "register" ? "/daftar" : "/masuk";

  const config = getGoogleOAuthConfig();
  if (!config) {
    return NextResponse.redirect(
      new URL(`${fallbackPath}?oauth_error=google_not_configured`, req.url)
    );
  }

  const state = generateOAuthState();
  const redirectUri = getGoogleRedirectUri(req.url);
  const authUrl = buildGoogleAuthUrl({
    clientId: config.clientId,
    redirectUri,
    state,
  });

  const cookieOptions = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  };

  const response = NextResponse.redirect(authUrl);
  response.cookies.set(GOOGLE_OAUTH_STATE_COOKIE, state, cookieOptions);
  response.cookies.set(GOOGLE_OAUTH_FROM_COOKIE, from, cookieOptions);
  return response;
}
