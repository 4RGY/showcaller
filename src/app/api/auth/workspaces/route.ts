import { NextResponse } from "next/server";
import { z } from "zod";
import { bacaJson } from "@/lib/http";
import {
  getSessionFromCookies,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from "@/lib/security/session";
import { listUserWorkspaces } from "@/lib/store";

const SwitchWorkspaceSchema = z.object({
  workspaceId: z.string().min(1),
});

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ ok: true, activeWorkspaceId: null, workspaces: [] });
  }

  const workspaces = await listUserWorkspaces(session.userId);
  return NextResponse.json({
    ok: true,
    activeWorkspaceId: session.workspaceId,
    workspaces,
  });
}

export async function POST(req: Request) {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ error: "Sesi login tidak ditemukan." }, { status: 401 });
  }

  const parsed = await bacaJson(req);
  if (!parsed.ok) return parsed.res;

  const validated = SwitchWorkspaceSchema.safeParse(parsed.data);
  if (!validated.success) {
    return NextResponse.json({ error: "workspaceId wajib diisi." }, { status: 400 });
  }

  const workspaces = await listUserWorkspaces(session.userId);
  const target = workspaces.find((w) => w.workspaceId === validated.data.workspaceId);
  if (!target) {
    return NextResponse.json(
      { error: "Anda tidak memiliki akses aktif ke workspace tersebut." },
      { status: 403 }
    );
  }

  const token = signSessionToken({
    userId: session.userId,
    email: session.email,
    fullName: session.fullName,
    workspaceId: target.workspaceId,
    brandId: target.brandId,
    roles: target.roles,
  });

  const response = NextResponse.json({
    ok: true,
    activeWorkspaceId: target.workspaceId,
    workspaceName: target.workspaceName,
    brandName: target.brandName,
    roles: target.roles,
  });
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });
  return response;
}
