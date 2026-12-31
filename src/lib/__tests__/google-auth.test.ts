import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  buildGoogleAuthUrl,
  exchangeGoogleCodeForUser,
  generateOAuthState,
  getGoogleRedirectUri,
  isGoogleOAuthConfigured,
  mapGoogleOAuthErrorMessage,
  sanitizeAuthOriginMode,
  verifyOAuthState,
} from "@/lib/security/google-oauth";
import { authenticateUser, findOrCreateGoogleUser } from "@/lib/store";

async function cleanupTestUserAndWorkspace(params: {
  userId?: string;
  workspaceId?: string;
}) {
  const { userId, workspaceId } = params;
  if (workspaceId) {
    await prisma.auditLog.deleteMany({ where: { workspaceId } });
    await prisma.message.deleteMany({ where: { workspaceId } });
    await prisma.conversation.deleteMany({ where: { workspaceId } });
    await prisma.campaign.deleteMany({ where: { workspaceId } });
    await prisma.connectedAccount.deleteMany({ where: { workspaceId } });
    await prisma.membership.deleteMany({ where: { workspaceId } });
    await prisma.brand.deleteMany({ where: { workspaceId } });
    await prisma.workspace.deleteMany({ where: { id: workspaceId } });
  }
  if (userId) {
    await prisma.user.deleteMany({ where: { id: userId } });
  }
}

describe("Google OAuth 2.0 Helper & Provisioning", () => {
  it("checks GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET configuration strictly", () => {
    expect(isGoogleOAuthConfigured({ NODE_ENV: "test" } as NodeJS.ProcessEnv)).toBe(false);
    expect(
      isGoogleOAuthConfigured({
        NODE_ENV: "test",
        GOOGLE_CLIENT_ID: "only-client-id",
        GOOGLE_CLIENT_SECRET: "   ",
      } as NodeJS.ProcessEnv)
    ).toBe(false);
    expect(
      isGoogleOAuthConfigured({
        NODE_ENV: "test",
        GOOGLE_CLIENT_ID: "client-123",
        GOOGLE_CLIENT_SECRET: "secret-456",
      } as NodeJS.ProcessEnv)
    ).toBe(true);
  });

  it("resolves callback redirect URI using APP_URL or request origin and builds Google auth URL", () => {
    expect(
      getGoogleRedirectUri("http://127.0.0.1:3000/api/auth/google", {
        NODE_ENV: "test",
        APP_URL: "http://localhost:3000",
      } as NodeJS.ProcessEnv)
    ).toBe("http://localhost:3000/api/auth/google/callback");

    expect(
      getGoogleRedirectUri("http://localhost:3000/api/auth/google", {
        NODE_ENV: "test",
      } as NodeJS.ProcessEnv)
    ).toBe("http://localhost:3000/api/auth/google/callback");

    const authUrl = new URL(
      buildGoogleAuthUrl({
        clientId: "cid-123",
        redirectUri: "http://localhost:3000/api/auth/google/callback",
        state: "state-abc",
      })
    );
    expect(authUrl.origin).toBe("https://accounts.google.com");
    expect(authUrl.pathname).toBe("/o/oauth2/v2/auth");
    expect(authUrl.searchParams.get("client_id")).toBe("cid-123");
    expect(authUrl.searchParams.get("response_type")).toBe("code");
    expect(authUrl.searchParams.get("scope")).toBe("openid email profile");
    expect(authUrl.searchParams.get("state")).toBe("state-abc");
    expect(authUrl.searchParams.get("redirect_uri")).toBe(
      "http://localhost:3000/api/auth/google/callback"
    );
  });

  it("verifies OAuth state in constant time and prevents open redirect origins", () => {
    const state = generateOAuthState();
    expect(state.length).toBe(64);
    expect(verifyOAuthState(state, state)).toBe(true);
    expect(verifyOAuthState(state, `${state.slice(0, -1)}0`)).toBe(false);
    expect(verifyOAuthState(state, "short")).toBe(false);
    expect(verifyOAuthState("", state)).toBe(false);
    expect(verifyOAuthState(undefined, state)).toBe(false);

    expect(sanitizeAuthOriginMode("register")).toBe("register");
    expect(sanitizeAuthOriginMode("login")).toBe("login");
    expect(sanitizeAuthOriginMode("//evil.example")).toBe("login");
    expect(sanitizeAuthOriginMode(null)).toBe("login");
    expect(mapGoogleOAuthErrorMessage("google_not_configured")).toContain("GOOGLE_CLIENT_ID");
  });

  it("exchanges authorization code for verified user profile and rejects unverified emails", async () => {
    const okFetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("oauth2.googleapis.com/token")) {
        return new Response(JSON.stringify({ access_token: "ya29.test-token" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(
        JSON.stringify({
          sub: "google-sub-1",
          email: "Argy.Tester@Gmail.com",
          email_verified: true,
          name: "Argy Tester",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch;

    const okResult = await exchangeGoogleCodeForUser({
      code: "auth-code-1",
      clientId: "cid",
      clientSecret: "csec",
      redirectUri: "http://localhost:3000/api/auth/google/callback",
      fetchImpl: okFetch,
    });
    expect(okResult.ok).toBe(true);
    if (okResult.ok) {
      expect(okResult.profile.email).toBe("argy.tester@gmail.com");
      expect(okResult.profile.fullName).toBe("Argy Tester");
    }

    const unverifiedFetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("oauth2.googleapis.com/token")) {
        return new Response(JSON.stringify({ access_token: "ya29.test-token" }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          sub: "google-sub-2",
          email: "unverified@gmail.com",
          email_verified: false,
          name: "Unverified",
        }),
        { status: 200 }
      );
    }) as typeof fetch;

    const unverifiedRes = await exchangeGoogleCodeForUser({
      code: "auth-code-2",
      clientId: "cid",
      clientSecret: "csec",
      redirectUri: "http://localhost:3000/api/auth/google/callback",
      fetchImpl: unverifiedFetch,
    });
    expect(unverifiedRes.ok).toBe(false);
    if (!unverifiedRes.ok) {
      expect(unverifiedRes.code).toBe("email_unverified");
    }

    const badTokenFetch = (async () => new Response("invalid_grant", { status: 400 })) as typeof fetch;
    const badTokenRes = await exchangeGoogleCodeForUser({
      code: "bad-code",
      clientId: "cid",
      clientSecret: "csec",
      redirectUri: "http://localhost:3000/api/auth/google/callback",
      fetchImpl: badTokenFetch,
    });
    expect(badTokenRes.ok).toBe(false);
    if (!badTokenRes.ok) {
      expect(badTokenRes.code).toBe("token_exchange_failed");
    }
  });

  it("provisions new Google user workspace once, reuses on second login, and informs password login cleanly", async () => {
    const email = `google-oauth-test-${Date.now()}@example.com`;
    let createdUserId: string | undefined;
    let createdWorkspaceId: string | undefined;

    try {
      const first = await findOrCreateGoogleUser({
        email,
        fullName: "Rama Wijaya",
      });
      expect(first.ok).toBe(true);
      if (!first.ok) return;

      createdUserId = first.user.id;
      createdWorkspaceId = first.user.workspaceId;

      expect(first.isNewUser).toBe(true);
      expect(first.user.roles).toEqual(["ADMIN", "APPROVER", "MARKETER"]);

      const dbUser = await prisma.user.findUnique({ where: { id: createdUserId } });
      expect(dbUser?.passwordHash).toBeNull();

      const accounts = await prisma.connectedAccount.findMany({
        where: { workspaceId: createdWorkspaceId },
      });
      expect(accounts).toHaveLength(4);
      expect(accounts.every((a) => a.mode === "SANDBOX" && !a.isConnected)).toBe(true);

      const second = await findOrCreateGoogleUser({
        email: email.toUpperCase(),
        fullName: "Rama Wijaya",
      });
      expect(second.ok).toBe(true);
      if (second.ok) {
        expect(second.isNewUser).toBe(false);
        expect(second.user.id).toBe(first.user.id);
        expect(second.user.workspaceId).toBe(first.user.workspaceId);
        expect(second.user.brandId).toBe(first.user.brandId);
      }

      const passwordAttempt = await authenticateUser(email, "any-password");
      expect(passwordAttempt.ok).toBe(false);
      if (!passwordAttempt.ok) {
        expect(passwordAttempt.error).toContain("Google");
      }
    } finally {
      await cleanupTestUserAndWorkspace({
        userId: createdUserId,
        workspaceId: createdWorkspaceId,
      });
    }
  });
});
