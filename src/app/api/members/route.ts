import { NextResponse } from "next/server";
import { z } from "zod";
import { bacaJson } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { buildInviteUrl, signInviteToken } from "@/lib/security/invite-token";
import { canManageWorkspace } from "@/lib/security/rbac";
import { resolveActiveActor } from "@/lib/security/session";
import {
  getWorkspaceSnapshotForRoles,
  inviteMember,
  revokeMembership,
  updateMembershipRoles,
} from "@/lib/store";

const InviteSchema = z.object({
  role: z.enum(["OWNER", "MARKETER", "DESIGNER"]).optional(),
  email: z.string().email("Email undangan tidak valid"),
  fullName: z.string().trim().min(2).max(80),
  assignedRoles: z.array(z.enum(["ADMIN", "MARKETER", "DESIGNER", "APPROVER"])).min(1),
});

const MemberPatchSchema = z.object({
  role: z.enum(["OWNER", "MARKETER", "DESIGNER"]).optional(),
  action: z.enum(["revoke", "updateRoles", "regenerateInvite"]).optional(),
  membershipId: z.string().min(1),
  assignedRoles: z.array(z.enum(["ADMIN", "MARKETER", "DESIGNER", "APPROVER"])).min(1).optional(),
});

export async function POST(req: Request) {
  const parsed = await bacaJson(req);
  if (!parsed.ok) return parsed.res;

  const validated = InviteSchema.safeParse(parsed.data);
  if (!validated.success) {
    return NextResponse.json(
      { error: validated.error.issues[0]?.message ?? "Input undangan tidak valid" },
      { status: 400 }
    );
  }

  const actor = await resolveActiveActor(validated.data.role ?? null);
  const res = await inviteMember({
    workspaceId: actor.workspaceId,
    brandId: actor.brandId,
    email: validated.data.email,
    fullName: validated.data.fullName,
    roles: validated.data.assignedRoles,
    actorName: actor.actorName,
    actorRoles: actor.actorRoles,
  });

  if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.statusCode });

  const origin = new URL(req.url).origin;
  const inviteToken = signInviteToken({
    membershipId: res.membershipId,
    workspaceId: res.workspaceId,
    brandId: res.brandId,
    userId: res.userId,
    email: res.email,
    fullName: res.fullName,
  });
  const inviteUrl = buildInviteUrl(inviteToken, origin);

  return NextResponse.json({
    ok: true,
    membershipId: res.membershipId,
    inviteUrl,
    hasPassword: res.hasPassword,
    snapshot: await getWorkspaceSnapshotForRoles(
      actor.actorRoles,
      actor.workspaceId,
      actor.brandId
    ),
  });
}

export async function PATCH(req: Request) {
  const parsed = await bacaJson(req);
  if (!parsed.ok) return parsed.res;

  const validated = MemberPatchSchema.safeParse(parsed.data);
  if (!validated.success) {
    return NextResponse.json({ error: "Payload pengelolaan anggota tidak valid" }, { status: 400 });
  }

  const actor = await resolveActiveActor(validated.data.role ?? null);
  const action = validated.data.action ?? "revoke";

  if (action === "updateRoles") {
    if (!validated.data.assignedRoles) {
      return NextResponse.json({ error: "Peran baru wajib dipilih." }, { status: 400 });
    }
    const res = await updateMembershipRoles({
      workspaceId: actor.workspaceId,
      brandId: actor.brandId,
      membershipId: validated.data.membershipId,
      roles: validated.data.assignedRoles,
      actorUserId: actor.userId,
      actorName: actor.actorName,
      actorRoles: actor.actorRoles,
    });
    if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.statusCode });

    return NextResponse.json({
      ok: true,
      snapshot: await getWorkspaceSnapshotForRoles(
        actor.actorRoles,
        actor.workspaceId,
        actor.brandId
      ),
    });
  }

  if (action === "regenerateInvite") {
    if (!canManageWorkspace(actor.actorRoles)) {
      return NextResponse.json(
        { error: "Hanya Admin yang dapat membuat ulang link undangan." },
        { status: 403 }
      );
    }

    const mem = await prisma.membership.findUnique({
      where: { id: validated.data.membershipId },
    });
    if (!mem || mem.workspaceId !== actor.workspaceId) {
      return NextResponse.json({ error: "Keanggotaan tidak ditemukan." }, { status: 404 });
    }
    if (mem.status !== "ACTIVE") {
      return NextResponse.json(
        { error: "Link undangan tidak dapat dibuat untuk anggota yang aksesnya dicabut." },
        { status: 400 }
      );
    }

    const inviteToken = signInviteToken({
      membershipId: mem.id,
      workspaceId: actor.workspaceId,
      brandId: actor.brandId,
      userId: mem.userId,
      email: mem.userEmail,
      fullName: mem.userName,
    });
    const inviteUrl = buildInviteUrl(inviteToken, new URL(req.url).origin);

    return NextResponse.json({
      ok: true,
      inviteUrl,
    });
  }

  const res = await revokeMembership({
    workspaceId: actor.workspaceId,
    brandId: actor.brandId,
    membershipId: validated.data.membershipId,
    actorUserId: actor.userId,
    actorName: actor.actorName,
    actorRoles: actor.actorRoles,
  });

  if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.statusCode });

  return NextResponse.json({
    ok: true,
    snapshot: await getWorkspaceSnapshotForRoles(
      actor.actorRoles,
      actor.workspaceId,
      actor.brandId
    ),
  });
}
