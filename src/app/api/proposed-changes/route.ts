import { NextResponse } from "next/server";
import { z } from "zod";
import { DEMO_IDS } from "@/lib/demo-seed";
import { bacaJson } from "@/lib/http";
import { resolveActiveActor } from "@/lib/security/session";
import {
  getWorkspaceSnapshotForRoles,
  proposeFieldChange,
  resolveProposedChange,
} from "@/lib/store";

const ProposeSchema = z.object({
  role: z.enum(["OWNER", "MARKETER", "DESIGNER"]).optional(),
  campaignId: z.string().default(DEMO_IDS.campaignId),
  conversationId: z.string().default(DEMO_IDS.conversationId),
  entityType: z.enum(["CAMPAIGN", "CONTENT_ITEM"]).default("CAMPAIGN"),
  entityId: z.string().default(DEMO_IDS.campaignId),
  fieldName: z.string().trim().min(1),
  oldValue: z.string(),
  newValue: z.string().trim().min(1),
});

const ResolveSchema = z.object({
  role: z.enum(["OWNER", "MARKETER", "DESIGNER"]).optional(),
  proposedChangeId: z.string().trim().min(1),
  decision: z.enum(["APPROVED", "REJECTED"]),
});

export async function POST(req: Request) {
  const parsed = await bacaJson(req);
  if (!parsed.ok) return parsed.res;

  const validated = ProposeSchema.safeParse(parsed.data);
  if (!validated.success) {
    return NextResponse.json({ error: "Payload usulan tidak valid" }, { status: 400 });
  }

  const actor = await resolveActiveActor(validated.data.role ?? null);
  const result = await proposeFieldChange({
    workspaceId: actor.workspaceId,
    brandId: actor.brandId,
    campaignId: validated.data.campaignId,
    conversationId: validated.data.conversationId,
    entityType: validated.data.entityType,
    entityId: validated.data.entityId,
    fieldName: validated.data.fieldName,
    oldValue: validated.data.oldValue,
    newValue: validated.data.newValue,
    proposedByName: actor.actorName,
    proposedByRole: actor.actorRoles[0] ?? "MARKETER",
  });

  return NextResponse.json({
    ok: true,
    change: result.change,
    hasConflict: result.hasConflict,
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

  const validated = ResolveSchema.safeParse(parsed.data);
  if (!validated.success) {
    return NextResponse.json({ error: "Payload keputusan ProposedChange tidak valid" }, { status: 400 });
  }

  const actor = await resolveActiveActor(validated.data.role ?? null);
  const res = await resolveProposedChange({
    proposedChangeId: validated.data.proposedChangeId,
    decision: validated.data.decision,
    actorName: actor.actorName,
    actorRoles: actor.actorRoles,
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }

  return NextResponse.json({
    ok: true,
    change: res.change,
    snapshot: await getWorkspaceSnapshotForRoles(
      actor.actorRoles,
      actor.workspaceId,
      actor.brandId
    ),
  });
}
