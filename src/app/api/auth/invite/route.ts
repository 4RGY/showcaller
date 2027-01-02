import { NextResponse } from "next/server";
import { z } from "zod";
import { bacaJson } from "@/lib/http";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/security/session";
import { acceptWorkspaceInvite, getInviteDetails } from "@/lib/store";

const AcceptInviteSchema = z.object({
  token: z.string().min(1, "Token undangan wajib disertakan"),
  password: z.string().min(1, "Password wajib diisi"),
  fullName: z.string().trim().min(2).max(80).optional(),
});

export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token") ?? "";
  const res = await getInviteDetails(token);
  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.statusCode });
  }
  return NextResponse.json({ ok: true, invite: res.invite });
}

export async function POST(req: Request) {
  const parsed = await bacaJson(req);
  if (!parsed.ok) return parsed.res;

  const validated = AcceptInviteSchema.safeParse(parsed.data);
  if (!validated.success) {
    return NextResponse.json(
      { error: validated.error.issues[0]?.message ?? "Payload aktivasi undangan tidak valid" },
      { status: 400 }
    );
  }

  const res = await acceptWorkspaceInvite(validated.data);
  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.statusCode });
  }

  const token = signSessionToken({
    userId: res.user.id,
    email: res.user.email,
    fullName: res.user.fullName,
    workspaceId: res.user.workspaceId,
    brandId: res.user.brandId,
    roles: res.user.roles,
  });

  const response = NextResponse.json({
    ok: true,
    redirect: "/workspace/dashboard",
    user: res.user,
  });
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });
  return response;
}
