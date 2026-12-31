import crypto from "crypto";
import { z } from "zod";

export const GOOGLE_OAUTH_STATE_COOKIE = "showcaller_google_state";
export const GOOGLE_OAUTH_FROM_COOKIE = "showcaller_google_from";

const GoogleTokenSchema = z.object({
  access_token: z.string().min(1),
  token_type: z.string().optional(),
  expires_in: z.number().optional(),
});

const GoogleUserInfoSchema = z.object({
  sub: z.string().min(1),
  email: z.string().email(),
  email_verified: z.boolean().optional(),
  name: z.string().optional(),
});

export interface GoogleOAuthConfig {
  clientId: string;
  clientSecret: string;
}

export interface GoogleUserProfile {
  sub: string;
  email: string;
  fullName: string;
}

export function getGoogleOAuthConfig(
  env: NodeJS.ProcessEnv = process.env
): GoogleOAuthConfig | null {
  const clientId = env.GOOGLE_CLIENT_ID?.trim() ?? "";
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim() ?? "";
  if (!clientId || !clientSecret) {
    return null;
  }
  return { clientId, clientSecret };
}

export function isGoogleOAuthConfigured(
  env: NodeJS.ProcessEnv = process.env
): boolean {
  return getGoogleOAuthConfig(env) !== null;
}

export function getGoogleRedirectUri(
  requestUrl: string,
  env: NodeJS.ProcessEnv = process.env
): string {
  const configuredAppUrl = env.APP_URL?.trim();
  const base = configuredAppUrl || requestUrl;
  return new URL("/api/auth/google/callback", base).toString();
}

export function generateOAuthState(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function verifyOAuthState(
  cookieState: string | null | undefined,
  queryState: string | null | undefined
): boolean {
  const left = cookieState?.trim() ?? "";
  const right = queryState?.trim() ?? "";
  if (!left || !right) return false;

  const leftBuf = Buffer.from(left, "utf8");
  const rightBuf = Buffer.from(right, "utf8");
  if (leftBuf.length !== rightBuf.length) return false;

  return crypto.timingSafeEqual(leftBuf, rightBuf);
}

export function sanitizeAuthOriginMode(
  raw: string | null | undefined
): "login" | "register" {
  return raw === "register" ? "register" : "login";
}

export function buildGoogleAuthUrl(params: {
  clientId: string;
  redirectUri: string;
  state: string;
}): string {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", params.clientId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", params.state);
  url.searchParams.set("prompt", "select_account");
  url.searchParams.set("access_type", "online");
  return url.toString();
}

export type GoogleCodeExchangeResult =
  | { ok: true; profile: GoogleUserProfile }
  | { ok: false; code: string; error: string };

export async function exchangeGoogleCodeForUser(params: {
  code: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  fetchImpl?: typeof fetch;
}): Promise<GoogleCodeExchangeResult> {
  const doFetch = params.fetchImpl ?? fetch;

  try {
    const tokenRes = await doFetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: new URLSearchParams({
        code: params.code,
        client_id: params.clientId,
        client_secret: params.clientSecret,
        redirect_uri: params.redirectUri,
        grant_type: "authorization_code",
      }).toString(),
    });

    if (!tokenRes.ok) {
      return {
        ok: false,
        code: "token_exchange_failed",
        error: "Gagal menukar kode otorisasi dengan token Google.",
      };
    }

    const tokenJson: unknown = await tokenRes.json();
    const parsedToken = GoogleTokenSchema.safeParse(tokenJson);
    if (!parsedToken.success) {
      return {
        ok: false,
        code: "token_exchange_failed",
        error: "Respons token Google tidak valid.",
      };
    }

    const userInfoRes = await doFetch(
      "https://openidconnect.googleapis.com/v1/userinfo",
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${parsedToken.data.access_token}`,
          Accept: "application/json",
        },
      }
    );

    if (!userInfoRes.ok) {
      return {
        ok: false,
        code: "oauth_failed",
        error: "Gagal mengambil profil akun Google.",
      };
    }

    const userInfoJson: unknown = await userInfoRes.json();
    const parsedInfo = GoogleUserInfoSchema.safeParse(userInfoJson);
    if (!parsedInfo.success) {
      return {
        ok: false,
        code: "oauth_failed",
        error: "Data profil akun Google tidak lengkap.",
      };
    }

    if (parsedInfo.data.email_verified !== true) {
      return {
        ok: false,
        code: "email_unverified",
        error: "Email akun Google belum terverifikasi.",
      };
    }

    const email = parsedInfo.data.email.trim().toLowerCase();
    const fullName = parsedInfo.data.name?.trim() || email.split("@")[0] || "Pengguna";

    return {
      ok: true,
      profile: {
        sub: parsedInfo.data.sub,
        email,
        fullName,
      },
    };
  } catch {
    return {
      ok: false,
      code: "oauth_failed",
      error: "Terjadi gangguan saat menghubungi layanan Google.",
    };
  }
}

export { mapGoogleOAuthErrorMessage } from "@/lib/security/google-oauth-errors";
