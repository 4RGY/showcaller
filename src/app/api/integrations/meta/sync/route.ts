import { NextResponse } from "next/server";
import { DEMO_IDS } from "@/lib/demo-seed";
import { fetchInstagramMediaInsights, getMetaConfig } from "@/lib/integrations/meta";
import { prisma } from "@/lib/prisma";
import { resolveActiveActor } from "@/lib/security/session";
import { getWorkspaceSnapshotForRoles, recordAuditLog } from "@/lib/store";

export async function POST() {
  const actor = await resolveActiveActor(null);
  if (actor.workspaceId === DEMO_IDS.workspaceId) {
    return NextResponse.json(
      { error: "Sinkronisasi metrik Meta live hanya tersedia di Live Workspace." },
      { status: 403 }
    );
  }

  const config = getMetaConfig();
  if (!config) {
    return NextResponse.json(
      { error: "META_ACCESS_TOKEN belum diatur di .env untuk menarik metrik Instagram live." },
      { status: 400 }
    );
  }

  const liveAttempts = await prisma.publishAttempt.findMany({
    where: {
      workspaceId: actor.workspaceId,
      brandId: actor.brandId,
      status: "TAYANG",
      platformPostId: { not: null },
    },
    orderBy: { attemptedAt: "desc" },
  });

  const igPosts: Array<{
    contentItemId: string;
    campaignId: string;
    platformPostId: string;
  }> = [];

  for (const att of liveAttempts) {
    if (!att.platformPostId) continue;
    const item = await prisma.contentItem.findUnique({ where: { id: att.contentItemId } });
    if (!item || item.platform !== "instagram") continue;
    igPosts.push({
      contentItemId: item.id,
      campaignId: item.campaignId,
      platformPostId: att.platformPostId,
    });
  }

  if (igPosts.length === 0) {
    return NextResponse.json({
      ok: true,
      synced: 0,
      message: "Belum ada konten Instagram berstatus TAYANG dengan platformPostId untuk ditarik metriknya.",
      snapshot: await getWorkspaceSnapshotForRoles(
        actor.actorRoles,
        actor.workspaceId,
        actor.brandId
      ),
    });
  }

  const today = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const aggregatedByCampaign = new Map<
    string,
    { impressions: number; clicks: number; hasImpressions: boolean; notes: string[] }
  >();
  let synced = 0;
  let lastError: string | null = null;

  for (const post of igPosts) {
    const ins = await fetchInstagramMediaInsights({
      config,
      mediaId: post.platformPostId,
    });
    if (!ins.ok) {
      lastError = ins.error ?? "Gagal menarik metrik post Instagram.";
      continue;
    }
    synced += 1;
    const prev = aggregatedByCampaign.get(post.campaignId) ?? {
      impressions: 0,
      clicks: 0,
      hasImpressions: false,
      notes: [],
    };
    if (ins.impressions !== null) {
      prev.impressions += ins.impressions;
      prev.hasImpressions = true;
    }
    const engagement = (ins.likes ?? 0) + (ins.comments ?? 0);
    prev.clicks += engagement;
    prev.notes.push(
      `IG ${post.platformPostId}: reach=${ins.reach ?? "-"}, likes=${ins.likes ?? 0}, comments=${ins.comments ?? 0}`
    );
    aggregatedByCampaign.set(post.campaignId, prev);
  }

  for (const [campaignId, agg] of aggregatedByCampaign.entries()) {
    const snapId = `live-ig-${actor.workspaceId}-${campaignId}-${today}`;
    await prisma.metricSnapshot.upsert({
      where: { id: snapId },
      create: {
        id: snapId,
        workspaceId: actor.workspaceId,
        brandId: actor.brandId,
        campaignId,
        platform: "instagram",
        snapshotDate: today,
        impressions: agg.hasImpressions ? agg.impressions : null,
        clicks: agg.clicks,
        leadsCount: await prisma.lead.count({
          where: { workspaceId: actor.workspaceId, brandId: actor.brandId },
        }),
        spendIdr: null,
        simulated: false,
        notes: agg.notes.join(" | "),
      },
      update: {
        impressions: agg.hasImpressions ? agg.impressions : null,
        clicks: agg.clicks,
        leadsCount: await prisma.lead.count({
          where: { workspaceId: actor.workspaceId, brandId: actor.brandId },
        }),
        simulated: false,
        notes: agg.notes.join(" | "),
      },
    });
  }

  if (synced > 0) {
    await recordAuditLog({
      workspaceId: actor.workspaceId,
      brandId: actor.brandId,
      actorName: actor.actorName,
      actorRole: actor.actorRoles[0] ?? "MARKETER",
      action: "META_INSIGHTS_SYNCED",
      entityType: "BRAND",
      entityId: actor.brandId,
      metadata: { syncedPosts: synced, date: today },
    });
  }

  return NextResponse.json({
    ok: true,
    synced,
    message:
      synced > 0
        ? `Berhasil menarik metrik aktual dari ${synced} post Instagram live.`
        : lastError ?? "Belum ada metrik baru yang dapat ditarik dari Meta API.",
    snapshot: await getWorkspaceSnapshotForRoles(
      actor.actorRoles,
      actor.workspaceId,
      actor.brandId
    ),
  });
}
