import crypto from "crypto";
import { cookies, headers } from "next/headers";
import { DEMO_IDS } from "@/lib/demo-seed";
import { personaDisplayName, personaToRoles } from "@/lib/security/rbac";
import type { DemoPersonaKey, MemberRole } from "@/lib/types";

export const SESSION_COOKIE_NAME = "showcaller_session";

export interface SessionPayload {
  userId: string;
  email: string;
  fullName: string;
  workspaceId: string;
  brandId: string;
  roles: MemberRole[];
  exp: number;
}

function getSecret(): string {
  return process.env.SESSION_SECRET || "showcaller-local-dev-secret-change-in-prod";
}

export function signSessionToken(payload: Omit<SessionPayload, "exp">): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString("base64url");
  const sig = crypto.createHmac("sha256", getSecret()).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): SessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac("sha256", getSecret()).update(encoded).digest("base64url");
  if (sig !== expectedSig) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf-8")) as SessionPayload;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function getSessionFromCookies(): Promise<SessionPayload | null> {
  try {
    const store = await cookies();
    const raw = store.get(SESSION_COOKIE_NAME)?.value;
    return verifySessionToken(raw);
  } catch {
    return null;
  }
}

export function parseDemoPersona(raw: string | null | undefined): DemoPersonaKey {
  if (raw === "OWNER" || raw === "MARKETER" || raw === "DESIGNER") {
    return raw;
  }
  return "MARKETER";
}

export interface ActiveActor {
  isAuthenticated: boolean;
  userId: string;
  actorName: string;
  actorRoles: MemberRole[];
  workspaceId: string;
  brandId: string;
  persona: DemoPersonaKey;
}

export async function resolveActiveActor(
  fallbackRole?: string | null,
  options?: { forceDemo?: boolean }
): Promise<ActiveActor> {
  let isDemoHeader = false;
  try {
    const hdrs = await headers();
    isDemoHeader = hdrs.get("x-showcaller-mode") === "demo";
  } catch {
    isDemoHeader = false;
  }

  const forceDemo = Boolean(options?.forceDemo) || isDemoHeader;
  if (!forceDemo) {
    const session = await getSessionFromCookies();
    if (session) {
      return {
        isAuthenticated: true,
        userId: session.userId,
        actorName: session.fullName,
        actorRoles: session.roles,
        workspaceId: session.workspaceId,
        brandId: session.brandId,
        persona:
          session.roles.includes("ADMIN") || session.roles.includes("APPROVER")
            ? "OWNER"
            : session.roles.includes("DESIGNER")
              ? "DESIGNER"
              : "MARKETER",
      };
    }
  }

  const persona = parseDemoPersona(fallbackRole);
  const info = personaDisplayName(persona);
  return {
    isAuthenticated: false,
    userId:
      persona === "OWNER"
        ? "user-owner-raka"
        : persona === "DESIGNER"
          ? "user-designer-bima"
          : "user-marketer-nadia",
    actorName: info.name,
    actorRoles: personaToRoles(persona),
    workspaceId: DEMO_IDS.workspaceId,
    brandId: DEMO_IDS.brandId,
    persona,
  };
}
