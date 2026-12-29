import { NextResponse } from "next/server";
import { bacaJson } from "@/lib/http";
import { resolveActiveActor } from "@/lib/security/session";
import { getWorkspaceSnapshotForRoles, resetDemoWorkspace } from "@/lib/store";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const roleParam = url.searchParams.get("role");
  const forceDemo = url.searchParams.get("mode") === "demo";
  const actor = await resolveActiveActor(roleParam, { forceDemo });
  const snapshot = await getWorkspaceSnapshotForRoles(
    actor.actorRoles,
    actor.workspaceId,
    actor.brandId
  );

  return NextResponse.json({
    persona: actor.persona,
    isAuthenticated: actor.isAuthenticated,
    actorName: actor.actorName,
    actorRoles: actor.actorRoles,
    snapshot,
  });
}

export async function POST(req: Request) {
  const parsed = await bacaJson<{ action?: string; role?: string }>(req);
  if (!parsed.ok) return parsed.res;

  if (parsed.data.action !== "reset") {
    return NextResponse.json(
      { error: "Aksi tidak dikenali. Gunakan action: 'reset'." },
      { status: 400 }
    );
  }

  await resetDemoWorkspace();
  const actor = await resolveActiveActor(parsed.data.role ?? "MARKETER", { forceDemo: true });
  const snapshot = await getWorkspaceSnapshotForRoles(
    actor.actorRoles,
    actor.workspaceId,
    actor.brandId
  );

  return NextResponse.json({
    ok: true,
    persona: actor.persona,
    isAuthenticated: actor.isAuthenticated,
    actorName: actor.actorName,
    actorRoles: actor.actorRoles,
    snapshot,
  });
}
