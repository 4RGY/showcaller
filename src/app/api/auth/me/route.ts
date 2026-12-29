import { NextResponse } from "next/server";
import { getSessionFromCookies } from "@/lib/security/session";
import { isMemberActive } from "@/lib/store";

export async function GET() {
  const session = await getSessionFromCookies();
  if (!session) {
    return NextResponse.json({ user: null });
  }
  const active = await isMemberActive(session.workspaceId, session.userId);
  if (!active) {
    return NextResponse.json({ user: null, revoked: true });
  }
  return NextResponse.json({ user: session });
}
