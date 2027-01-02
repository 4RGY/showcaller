import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { buildInviteUrl, signInviteToken, verifyInviteToken } from "@/lib/security/invite-token";
import {
  acceptWorkspaceInvite,
  authenticateUser,
  getInviteDetails,
  inviteMember,
  registerUserWithWorkspace,
  revokeMembership,
  updateMembershipRoles,
} from "@/lib/store";

describe("Team Management & Signed Invite Link Flow", () => {
  it("signs, verifies, and rejects tampered or expired invite tokens", () => {
    const token = signInviteToken({
      membershipId: "mem-1",
      workspaceId: "ws-1",
      brandId: "brand-1",
      userId: "usr-1",
      email: "bima@kopi.id",
      fullName: "Bima Designer",
    });

    const decoded = verifyInviteToken(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.email).toBe("bima@kopi.id");
    expect(buildInviteUrl(token, "http://localhost:3000")).toContain("/undangan?token=");

    const tampered = `${token.slice(0, -2)}xx`;
    expect(verifyInviteToken(tampered)).toBeNull();

    const expired = signInviteToken(
      {
        membershipId: "mem-1",
        workspaceId: "ws-1",
        brandId: "brand-1",
        userId: "usr-1",
        email: "bima@kopi.id",
        fullName: "Bima Designer",
      },
      -1000
    );
    expect(verifyInviteToken(expired)).toBeNull();
  });

  it("runs complete Live Workspace invite, password setup, role update, self-revoke guard, and revoke flow", async () => {
    const ts = Date.now();
    const ownerEmail = `owner-team-${ts}@showcaller.test`;
    const memberEmail = `designer-team-${ts}@showcaller.test`;

    const reg = await registerUserWithWorkspace({
      email: ownerEmail,
      password: "Password123",
      fullName: "Owner Tim",
      workspaceName: "Studio Tim Uji",
      brandName: "Brand Tim Uji",
    });
    expect(reg.ok).toBe(true);
    if (!reg.ok) return;

    const { workspaceId, brandId, id: ownerUserId, fullName: ownerName, roles: ownerRoles } = reg.user;

    try {
      const ownerMem = await prisma.membership.findFirst({
        where: { workspaceId, userId: ownerUserId },
      });
      expect(ownerMem).not.toBeNull();
      if (!ownerMem) return;

      // Non-admin cannot invite
      const denied = await inviteMember({
        workspaceId,
        brandId,
        email: memberEmail,
        fullName: "Desainer Baru",
        roles: ["DESIGNER"],
        actorName: "Marketer",
        actorRoles: ["MARKETER"],
      });
      expect(denied.ok).toBe(false);
      if (!denied.ok) expect(denied.statusCode).toBe(403);

      // Admin invites Designer
      const invited = await inviteMember({
        workspaceId,
        brandId,
        email: memberEmail,
        fullName: "Desainer Baru",
        roles: ["DESIGNER"],
        actorName: ownerName,
        actorRoles: ownerRoles,
      });
      expect(invited.ok).toBe(true);
      if (!invited.ok) return;
      expect(invited.hasPassword).toBe(false);

      // Duplicate active invite returns 409
      const dup = await inviteMember({
        workspaceId,
        brandId,
        email: memberEmail.toUpperCase(),
        fullName: "Desainer Baru",
        roles: ["DESIGNER"],
        actorName: ownerName,
        actorRoles: ownerRoles,
      });
      expect(dup.ok).toBe(false);
      if (!dup.ok) expect(dup.statusCode).toBe(409);

      // Sign invite link token & read details
      const token = signInviteToken({
        membershipId: invited.membershipId,
        workspaceId: invited.workspaceId,
        brandId: invited.brandId,
        userId: invited.userId,
        email: invited.email,
        fullName: invited.fullName,
      });
      const details = await getInviteDetails(token);
      expect(details.ok).toBe(true);
      if (details.ok) {
        expect(details.invite.workspaceName).toBe("Studio Tim Uji");
        expect(details.invite.hasPassword).toBe(false);
        expect(details.invite.roles).toEqual(["DESIGNER"]);
      }

      // Weak password rejected
      const weakPw = await acceptWorkspaceInvite({
        token,
        password: "short",
      });
      expect(weakPw.ok).toBe(false);
      if (!weakPw.ok) expect(weakPw.statusCode).toBe(400);

      // Accept invite with valid password & updated fullName
      const accepted = await acceptWorkspaceInvite({
        token,
        password: "DesainerPassword1",
        fullName: "Desainer Aktif",
      });
      expect(accepted.ok).toBe(true);
      if (accepted.ok) {
        expect(accepted.user.roles).toEqual(["DESIGNER"]);
        expect(accepted.user.fullName).toBe("Desainer Aktif");
      }

      // Authenticate via email + password succeeds
      const loginRes = await authenticateUser(memberEmail, "DesainerPassword1");
      expect(loginRes.ok).toBe(true);
      if (loginRes.ok) {
        expect(loginRes.user.workspaceId).toBe(workspaceId);
        expect(loginRes.user.roles).toEqual(["DESIGNER"]);
      }

      // Admin updates role from DESIGNER -> MARKETER
      const roleUpdate = await updateMembershipRoles({
        workspaceId,
        brandId,
        membershipId: invited.membershipId,
        roles: ["MARKETER"],
        actorUserId: ownerUserId,
        actorName: ownerName,
        actorRoles: ownerRoles,
      });
      expect(roleUpdate.ok).toBe(true);

      const loginAfterRole = await authenticateUser(memberEmail, "DesainerPassword1");
      expect(loginAfterRole.ok).toBe(true);
      if (loginAfterRole.ok) {
        expect(loginAfterRole.user.roles).toEqual(["MARKETER"]);
      }

      // Admin cannot revoke self or strip ADMIN from self
      const selfRevoke = await revokeMembership({
        workspaceId,
        brandId,
        membershipId: ownerMem.id,
        actorUserId: ownerUserId,
        actorName: ownerName,
        actorRoles: ownerRoles,
      });
      expect(selfRevoke.ok).toBe(false);
      if (!selfRevoke.ok) expect(selfRevoke.statusCode).toBe(400);

      const selfDemote = await updateMembershipRoles({
        workspaceId,
        brandId,
        membershipId: ownerMem.id,
        roles: ["MARKETER"],
        actorUserId: ownerUserId,
        actorName: ownerName,
        actorRoles: ownerRoles,
      });
      expect(selfDemote.ok).toBe(false);
      if (!selfDemote.ok) expect(selfDemote.statusCode).toBe(400);

      // Admin revokes member access -> invite token & login both blocked
      const revoked = await revokeMembership({
        workspaceId,
        brandId,
        membershipId: invited.membershipId,
        actorUserId: ownerUserId,
        actorName: ownerName,
        actorRoles: ownerRoles,
      });
      expect(revoked.ok).toBe(true);

      const detailsAfterRevoke = await getInviteDetails(token);
      expect(detailsAfterRevoke.ok).toBe(false);
      if (!detailsAfterRevoke.ok) expect(detailsAfterRevoke.statusCode).toBe(403);

      const loginAfterRevoke = await authenticateUser(memberEmail, "DesainerPassword1");
      expect(loginAfterRevoke.ok).toBe(false);
    } finally {
      await prisma.auditLog.deleteMany({ where: { workspaceId } });
      await prisma.message.deleteMany({ where: { workspaceId } });
      await prisma.conversation.deleteMany({ where: { workspaceId } });
      await prisma.campaign.deleteMany({ where: { workspaceId } });
      await prisma.connectedAccount.deleteMany({ where: { workspaceId } });
      await prisma.membership.deleteMany({ where: { workspaceId } });
      await prisma.brand.deleteMany({ where: { workspaceId } });
      await prisma.workspace.deleteMany({ where: { id: workspaceId } });
      await prisma.user.deleteMany({ where: { email: { in: [ownerEmail, memberEmail] } } });
    }
  });
});
