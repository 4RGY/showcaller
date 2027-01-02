import { NextResponse } from "next/server";
import { z } from "zod";
import { DEMO_IDS } from "@/lib/demo-seed";
import { bacaJson } from "@/lib/http";
import { resolveActiveActor } from "@/lib/security/session";
import { executePublishAttempt, getWorkspaceSnapshotForRoles } from "@/lib/store";

const PublishSchema = z.object({
  role: z.enum(["OWNER", "MARKETER", "DESIGNER"]).optional(),
  contentItemId: z.string().min(1),
  simulateTimeout: z.boolean().optional(),
  verifyUncertain: z.boolean().optional(),
});

export async function POST(req: Request) {
  const parsed = await bacaJson(req);
  if (!parsed.ok) return parsed.res;

  const validated = PublishSchema.safeParse(parsed.data);
  if (!validated.success) {
    return NextResponse.json({ error: "Payload publish tidak valid" }, { status: 400 });
  }

  const actor = await resolveActiveActor(validated.data.role ?? null);
  if (validated.data.simulateTimeout && actor.workspaceId !== DEMO_IDS.workspaceId) {
    return NextResponse.json(
      { error: "Simulasi timeout hanya tersedia di mode Demo Sandbox." },
      { status: 403 }
    );
  }
  const res = await executePublishAttempt({
    workspaceId: actor.workspaceId,
    brandId: actor.brandId,
    contentItemId: validated.data.contentItemId,
    actorName: actor.actorName,
    actorRoles: actor.actorRoles,
    simulateTimeout: validated.data.simulateTimeout,
    verifyUncertain: validated.data.verifyUncertain,
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.statusCode });
  }

  return NextResponse.json({
    ok: true,
    attemptId: res.attemptId,
    status: res.status,
    snapshot: await getWorkspaceSnapshotForRoles(
      actor.actorRoles,
      actor.workspaceId,
      actor.brandId
    ),
  });
}
