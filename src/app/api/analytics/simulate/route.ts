import { NextResponse } from "next/server";
import { z } from "zod";
import { DEMO_IDS } from "@/lib/demo-seed";
import { bacaJson } from "@/lib/http";
import { resolveActiveActor } from "@/lib/security/session";
import {
  getWorkspaceSnapshotForRoles,
  proposeReplanIteration,
  runSevenDaySimulation,
} from "@/lib/store";

const AnalyticsActionSchema = z.object({
  role: z.enum(["OWNER", "MARKETER", "DESIGNER"]).optional(),
  action: z.enum(["simulate_7d", "propose_replan"]),
  campaignId: z.string().optional(),
  conversationId: z.string().optional(),
});

export async function POST(req: Request) {
  const parsed = await bacaJson(req);
  if (!parsed.ok) return parsed.res;

  const validated = AnalyticsActionSchema.safeParse(parsed.data);
  if (!validated.success) {
    return NextResponse.json({ error: "Payload analytics tidak valid" }, { status: 400 });
  }

  const actor = await resolveActiveActor(validated.data.role ?? null);
  if (actor.workspaceId !== DEMO_IDS.workspaceId) {
    return NextResponse.json(
      {
        error:
          "Simulasi analytics hanya tersedia di mode Demo Sandbox. Live Workspace hanya menggunakan data metrik aktual.",
      },
      { status: 403 }
    );
  }
  if (validated.data.action === "simulate_7d") {
    await runSevenDaySimulation({
      workspaceId: actor.workspaceId,
      brandId: actor.brandId,
      campaignId: validated.data.campaignId,
      actorName: actor.actorName,
      actorRoles: actor.actorRoles,
    });
  } else {
    await proposeReplanIteration({
      workspaceId: actor.workspaceId,
      brandId: actor.brandId,
      campaignId: validated.data.campaignId,
      conversationId: validated.data.conversationId,
      actorName: actor.actorName,
      actorRoles: actor.actorRoles,
    });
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
