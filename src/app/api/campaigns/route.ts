import { NextResponse } from "next/server";
import { z } from "zod";
import { bacaJson } from "@/lib/http";
import { resolveActiveActor } from "@/lib/security/session";
import {
  createCampaignWithStarterItems,
  getWorkspaceSnapshotForRoles,
  updateCampaignStatus,
} from "@/lib/store";

const CreateCampaignSchema = z.object({
  role: z.enum(["OWNER", "MARKETER", "DESIGNER"]).optional(),
  title: z.string().trim().min(3, "Judul campaign minimal 3 karakter").max(120),
  briefText: z.string().trim().min(5, "Brief singkat minimal 5 karakter").max(2000),
  budgetIdr: z.number().int().min(0).nullable().default(null),
  quota: z.number().int().positive().nullable().default(null),
  periodDays: z.number().int().positive().nullable().default(null),
});

export async function POST(req: Request) {
  const parsed = await bacaJson(req);
  if (!parsed.ok) return parsed.res;

  const validated = CreateCampaignSchema.safeParse(parsed.data);
  if (!validated.success) {
    return NextResponse.json(
      { error: validated.error.issues[0]?.message ?? "Payload campaign tidak valid" },
      { status: 400 }
    );
  }

  const origin = new URL(req.url).origin;
  const actor = await resolveActiveActor(validated.data.role ?? null);
  const res = await createCampaignWithStarterItems({
    workspaceId: actor.workspaceId,
    brandId: actor.brandId,
    title: validated.data.title,
    briefText: validated.data.briefText,
    budgetIdr: validated.data.budgetIdr,
    quota: validated.data.quota,
    periodDays: validated.data.periodDays,
    actorName: actor.actorName,
    actorRoles: actor.actorRoles,
    baseUrl: origin,
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.statusCode });
  }

  return NextResponse.json({
    ok: true,
    campaignId: res.campaignId,
    conversationId: res.conversationId,
    snapshot: await getWorkspaceSnapshotForRoles(
      actor.actorRoles,
      actor.workspaceId,
      actor.brandId
    ),
  });
}

const UpdateCampaignStatusSchema = z.object({
  role: z.enum(["OWNER", "MARKETER", "DESIGNER"]).optional(),
  campaignId: z.string().min(1),
  status: z.enum([
    "DRAFT_BRIEF",
    "PERLU_KLARIFIKASI",
    "PERENCANAAN",
    "REVIEW_RENCANA",
    "PRODUKSI",
    "BERJALAN",
    "EVALUASI",
    "SELESAI",
    "DIBATALKAN",
    "DIPAUSE",
  ]),
});

export async function PATCH(req: Request) {
  const parsed = await bacaJson(req);
  if (!parsed.ok) return parsed.res;

  const validated = UpdateCampaignStatusSchema.safeParse(parsed.data);
  if (!validated.success) {
    return NextResponse.json({ error: "Payload update status campaign tidak valid" }, { status: 400 });
  }

  const actor = await resolveActiveActor(validated.data.role ?? null);
  const res = await updateCampaignStatus({
    workspaceId: actor.workspaceId,
    brandId: actor.brandId,
    campaignId: validated.data.campaignId,
    status: validated.data.status,
    actorName: actor.actorName,
    actorRoles: actor.actorRoles,
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.statusCode });
  }

  return NextResponse.json({
    ok: true,
    snapshot: await getWorkspaceSnapshotForRoles(
      actor.actorRoles,
      actor.workspaceId,
      actor.brandId
    ),
  });
}
