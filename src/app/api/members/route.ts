import { NextResponse } from "next/server";
import { z } from "zod";
import { bacaJson } from "@/lib/http";
import { resolveActiveActor } from "@/lib/security/session";
import { getWorkspaceSnapshotForRoles, inviteMember, revokeMembership } from "@/lib/store";

const InviteSchema = z.object({
  role: z.enum(["OWNER", "MARKETER", "DESIGNER"]).optional(),
  email: z.string().email("Email undangan tidak valid"),
  fullName: z.string().trim().min(2).max(80),
  assignedRoles: z.array(z.enum(["ADMIN", "MARKETER", "DESIGNER", "APPROVER"])).min(1),
});

const RevokeSchema = z.object({
  role: z.enum(["OWNER", "MARKETER", "DESIGNER"]).optional(),
  membershipId: z.string().min(1),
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

  return NextResponse.json({
    ok: true,
    membershipId: res.membershipId,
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

  const validated = RevokeSchema.safeParse(parsed.data);
  if (!validated.success) {
    return NextResponse.json({ error: "Payload pencabutan akses tidak valid" }, { status: 400 });
  }

  const actor = await resolveActiveActor(validated.data.role ?? null);
  const res = await revokeMembership({
    workspaceId: actor.workspaceId,
    brandId: actor.brandId,
    membershipId: validated.data.membershipId,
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
