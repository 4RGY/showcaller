import crypto from "crypto";

export interface InviteTokenPayload {
  kind: "invite";
  membershipId: string;
  workspaceId: string;
  brandId: string;
  userId: string;
  email: string;
  fullName: string;
  exp: number;
}

const DEFAULT_INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function getSecret(): string {
  return process.env.SESSION_SECRET || "showcaller-local-dev-secret-change-in-prod";
}

export function signInviteToken(
  payload: Omit<InviteTokenPayload, "kind" | "exp">,
  ttlMs = DEFAULT_INVITE_TTL_MS
): string {
  const fullPayload: InviteTokenPayload = {
    kind: "invite",
    ...payload,
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString("base64url");
  const sig = crypto.createHmac("sha256", getSecret()).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyInviteToken(token: string | undefined | null): InviteTokenPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto.createHmac("sha256", getSecret()).update(encoded).digest("base64url");
  const sigBuf = Buffer.from(sig, "utf-8");
  const expectedBuf = Buffer.from(expectedSig, "utf-8");
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf-8")
    ) as InviteTokenPayload;
    if (
      parsed.kind !== "invite" ||
      !parsed.exp ||
      parsed.exp < Date.now() ||
      !parsed.membershipId ||
      !parsed.workspaceId ||
      !parsed.brandId ||
      !parsed.userId ||
      !parsed.email
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function buildInviteUrl(token: string, origin?: string): string {
  const base = (origin || process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
  return `${base}/undangan?token=${encodeURIComponent(token)}`;
}
