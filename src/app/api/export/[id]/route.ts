import { NextResponse } from "next/server";
import { fmtWib } from "@/lib/format";
import { resolveActiveActor } from "@/lib/security/session";
import { getRawSnapshot } from "@/lib/store";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const url = new URL(req.url);
  const actor = await resolveActiveActor(url.searchParams.get("role"));
  const snapshot = await getRawSnapshot(actor.workspaceId, actor.brandId);

  const item = snapshot.contentItems.find((c) => c.id === id);
  if (!item) {
    return NextResponse.json({ error: "Konten tidak ditemukan." }, { status: 404 });
  }

  const account = snapshot.connectedAccounts.find((a) => a.id === item.targetAccountId);
  const asset = snapshot.assets.find((a) => a.id === item.assetId);

  const payload = {
    exportedAt: new Date().toISOString(),
    brand: snapshot.brand.name,
    contentId: item.id,
    title: item.title,
    platform: item.platform,
    accountHandle: account?.accountHandle ?? "Belum terhubung",
    integrationMode: account?.mode ?? "SANDBOX",
    scheduledWib: fmtWib(item.scheduledAt),
    version: item.version,
    versionHash: item.versionHash,
    copyText: item.copyText,
    hooks: item.hooks,
    ctaText: item.ctaText,
    assetUrl: asset?.fileUrl ?? null,
    uploadNotes:
      item.platform === "instagram"
        ? "Gunakan format JPEG rasio 4:5 (1080x1350 px)."
        : item.platform === "tiktok"
          ? "Upload manual melalui TikTok Studio atau mode Sandbox."
          : "Kirim ke daftar opt-in pelanggan sesuai jam tenang brand.",
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="showcaller-export-${item.id}.json"`,
    },
  });
}
