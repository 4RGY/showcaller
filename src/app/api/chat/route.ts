import { NextResponse } from "next/server";
import { z } from "zod";
import { runShowcallerAgent } from "@/lib/agent/orchestrator";
import { DEMO_IDS } from "@/lib/demo-seed";
import { bacaJson } from "@/lib/http";
import { resolveActiveActor } from "@/lib/security/session";
import { getWorkspaceSnapshotForRoles } from "@/lib/store";

const ChatRequestSchema = z.object({
  message: z.string().trim().min(1, "Pesan brief tidak boleh kosong").max(2000),
  role: z.enum(["OWNER", "MARKETER", "DESIGNER"]).optional(),
  conversationId: z.string().optional(),
  campaignId: z.string().optional(),
});

export async function POST(req: Request) {
  const parsed = await bacaJson(req);
  if (!parsed.ok) return parsed.res;

  const validated = ChatRequestSchema.safeParse(parsed.data);
  if (!validated.success) {
    return NextResponse.json(
      { error: validated.error.issues[0]?.message ?? "Input chat tidak valid" },
      { status: 400 }
    );
  }

  const actor = await resolveActiveActor(validated.data.role ?? null);
  const result = await runShowcallerAgent({
    workspaceId: actor.workspaceId,
    brandId: actor.brandId,
    conversationId: validated.data.conversationId ?? DEMO_IDS.conversationId,
    campaignId: validated.data.campaignId ?? DEMO_IDS.campaignId,
    actorName: actor.actorName,
    actorRoles: actor.actorRoles,
    userMessage: validated.data.message,
  });

  const snapshot = await getWorkspaceSnapshotForRoles(
    actor.actorRoles,
    actor.workspaceId,
    actor.brandId
  );

  return NextResponse.json({
    ok: true,
    userMessage: result.userMessage,
    agentMessage: result.agentMessage,
    agentRun: result.agentRun,
    snapshot,
  });
}
