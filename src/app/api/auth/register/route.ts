import { NextResponse } from "next/server";
import { z } from "zod";
import { bacaJson } from "@/lib/http";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/security/session";
import { registerUserWithWorkspace } from "@/lib/store";

const RegisterSchema = z.object({
  email: z.string().email("Email tidak valid"),
  password: z
    .string()
    .min(8, "Password minimal 8 karakter")
    .regex(/[a-zA-Z]/, "Password harus mengandung huruf")
    .regex(/[0-9]/, "Password harus mengandung angka"),
  fullName: z.string().trim().min(2).max(80),
  workspaceName: z.string().trim().min(2).max(80),
  brandName: z.string().trim().min(2).max(80),
});

export async function POST(req: Request) {
  const parsed = await bacaJson(req);
  if (!parsed.ok) return parsed.res;

  const validated = RegisterSchema.safeParse(parsed.data);
  if (!validated.success) {
    return NextResponse.json(
      { error: validated.error.issues[0]?.message ?? "Data pendaftaran tidak valid" },
      { status: 400 }
    );
  }

  const res = await registerUserWithWorkspace(validated.data);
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
