import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/security/session";

export async function POST() {
  const res = NextResponse.json({ ok: true, redirect: "/" });
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}
