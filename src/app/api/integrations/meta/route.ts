import { NextResponse } from "next/server";
import { discoverMetaInstagramAccounts, getMetaConfig } from "@/lib/integrations/meta";

export async function GET() {
  const publicHttpsReady = (process.env.APP_URL || "").trim().startsWith("https://");
  const config = getMetaConfig();

  if (!config) {
    return NextResponse.json({
      ok: true,
      configured: false,
      graphVersion: "v21.0",
      publicHttpsReady,
      igUserId: null,
      accounts: [],
      message:
        "Atur META_ACCESS_TOKEN di .env untuk menghubungkan Meta Business (Instagram Graph API).",
    });
  }

  const res = await discoverMetaInstagramAccounts(config);
  if (!res.ok) {
    return NextResponse.json(
      {
        ok: false,
        configured: true,
        graphVersion: config.graphVersion,
        publicHttpsReady,
        igUserId: config.igUserId ?? null,
        accounts: [],
        error: res.error,
      },
      { status: 502 }
    );
  }

  return NextResponse.json({
    ok: true,
    configured: true,
    graphVersion: config.graphVersion,
    publicHttpsReady,
    igUserId: res.resolvedIgUserId,
    accounts: res.accounts,
  });
}
