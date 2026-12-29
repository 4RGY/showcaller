import { NextResponse } from "next/server";
import { z } from "zod";
import { bacaJson } from "@/lib/http";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/security/session";
import { authenticateUser } from "@/lib/store";

const LoginSchema = z.object({
  email: z.string().email("Email tidak valid"),
  password: z.string().min(1, "Password wajib diisi"),
});

export async function POST(req: Request) {
  const parsed = await bacaJson(req);
  if (!parsed.ok) return parsed.res;

  const validated = LoginSchema.safeParse(parsed.data);
  if (!validated.success) {
    return NextResponse.json(
      { error: validated.error.issues[0]?.message ?? "Input login tidak valid" },
      { status: 400 }
    );
  }

  const res = await authenticateUser(validated.data.email, validated.data.password);
  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: 401 });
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
