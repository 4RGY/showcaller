import { NextResponse } from "next/server";
import { z } from "zod";
import { bacaJson } from "@/lib/http";
import { resolveActiveActor } from "@/lib/security/session";
import { getWorkspaceSnapshotForRoles, publishLandingPage } from "@/lib/store";

const LandingActionSchema = z.object({
  role: z.enum(["OWNER", "MARKETER", "DESIGNER"]).optional(),
  landingPageId: z.string().min(1),
  publish: z.boolean(),
});

export async function POST(req: Request) {
  const parsed = await bacaJson(req);
  if (!parsed.ok) return parsed.res;

  const validated = LandingActionSchema.safeParse(parsed.data);
  if (!validated.success) {
    return NextResponse.json({ error: "Payload landing page tidak valid" }, { status: 400 });
  }

  const origin = new URL(req.url).origin;
  const actor = await resolveActiveActor(validated.data.role ?? null);
  const res = await publishLandingPage({
    workspaceId: actor.workspaceId,
    brandId: actor.brandId,
    landingPageId: validated.data.landingPageId,
    publish: validated.data.publish,
    actorName: actor.actorName,
    actorRoles: actor.actorRoles,
    baseUrl: origin,
  });

  if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.statusCode });

  return NextResponse.json({
    ok: true,
    qrSvg: res.qrSvg,
    snapshot: await getWorkspaceSnapshotForRoles(
      actor.actorRoles,
      actor.workspaceId,
      actor.brandId
    ),
  });
}
