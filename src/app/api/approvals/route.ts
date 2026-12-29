import { NextResponse } from "next/server";
import { z } from "zod";
import { bacaJson } from "@/lib/http";
import { resolveActiveActor } from "@/lib/security/session";
import { getWorkspaceSnapshotForRoles, recordApprovalDecision } from "@/lib/store";

const ApprovalSchema = z.object({
  role: z.enum(["OWNER", "MARKETER", "DESIGNER"]).optional(),
  contentItemId: z.string().min(1),
  decision: z.enum(["APPROVED", "REJECTED", "REVISION_REQUESTED", "DEFERRED"]),
  reason: z.string().optional(),
});

export async function POST(req: Request) {
  const parsed = await bacaJson(req);
  if (!parsed.ok) return parsed.res;

  const validated = ApprovalSchema.safeParse(parsed.data);
  if (!validated.success) {
    return NextResponse.json({ error: "Payload approval tidak valid" }, { status: 400 });
  }

  const actor = await resolveActiveActor(validated.data.role ?? null);
  const res = await recordApprovalDecision({
    workspaceId: actor.workspaceId,
    brandId: actor.brandId,
    contentItemId: validated.data.contentItemId,
    decision: validated.data.decision,
    actorName: actor.actorName,
    actorRoles: actor.actorRoles,
    reason: validated.data.reason,
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.statusCode });
  }

  return NextResponse.json({
    ok: true,
    status: res.status,
    snapshot: await getWorkspaceSnapshotForRoles(
      actor.actorRoles,
      actor.workspaceId,
      actor.brandId
    ),
  });
}
