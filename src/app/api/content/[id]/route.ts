import { NextResponse } from "next/server";
import { z } from "zod";
import { bacaJson } from "@/lib/http";
import { resolveActiveActor } from "@/lib/security/session";
import {
  getWorkspaceSnapshotForRoles,
  updateContentCopyWithVersionCheck,
} from "@/lib/store";

const PatchContentSchema = z.object({
  role: z.enum(["OWNER", "MARKETER", "DESIGNER"]).optional(),
  copyText: z.string().min(1).optional(),
  scheduledAt: z.string().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const parsed = await bacaJson(req);
  if (!parsed.ok) return parsed.res;

  const validated = PatchContentSchema.safeParse(parsed.data);
  if (!validated.success) {
    return NextResponse.json({ error: "Payload perubahan konten tidak valid" }, { status: 400 });
  }

  const actor = await resolveActiveActor(validated.data.role ?? null);
  const res = await updateContentCopyWithVersionCheck({
    workspaceId: actor.workspaceId,
    brandId: actor.brandId,
    contentItemId: id,
    newCopyText: validated.data.copyText,
    scheduledAt: validated.data.scheduledAt,
    actorName: actor.actorName,
    actorRole: actor.actorRoles[0] ?? "MARKETER",
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: 404 });
  }

  return NextResponse.json({
    ok: true,
    invalidatedPreviousApproval: res.invalidatedPreviousApproval,
    snapshot: await getWorkspaceSnapshotForRoles(
      actor.actorRoles,
      actor.workspaceId,
      actor.brandId
    ),
  });
}
