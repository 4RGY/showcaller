import bcrypt from "bcryptjs";
import { nanoid } from "nanoid";
import QRCode from "qrcode";
import { createDemoSeed, DEMO_IDS } from "@/lib/demo-seed";
import { checkClaims } from "@/lib/guardrails/claims";
import { getMetaConfig, publishInstagramViaMeta } from "@/lib/integrations/meta";
import { sendTeamHandoffNotification } from "@/lib/integrations/notify";
import { prisma } from "@/lib/prisma";
import { checkAssetSpecs } from "@/lib/qc/asset-qc";
import { verifyInviteToken } from "@/lib/security/invite-token";
import {
  canApprove,
  canManageWorkspace,
  canPublish,
  canUploadDesign,
  canViewSensitiveFinance,
  computeContentVersionHash,
  sanitizeLeadsForRole,
  sanitizeProductForRole,
} from "@/lib/security/rbac";
import type {
  ActionCardPayload,
  AgentRunRecord,
  AgentSubtask,
  AgentToolCallTrace,
  ApprovalDecision,
  CampaignPlanSummary,
  CampaignStatus,
  ClaimCheckResult,
  ContentStatus,
  DesignTaskRecord,
  IntegrationMode,
  MemberRole,
  MessageRecord,
  ProposedChangeRecord,
  ProposedChangeStatus,
  QcCheckResult,
  WorkspaceSnapshot,
} from "@/lib/types";

function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function seedSnapshotIntoDb(seed: WorkspaceSnapshot): Promise<void> {
  const demoUsers = [
    { id: "user-owner-raka", email: "raka@kopisenja.demo", fullName: "Raka (Owner)" },
    { id: "user-marketer-nadia", email: "nadia@kopisenja.demo", fullName: "Nadia (Marketer)" },
    { id: "user-designer-bima", email: "bima@kopisenja.demo", fullName: "Bima (Designer)" },
  ];

  for (const u of demoUsers) {
    await prisma.user.upsert({
      where: { id: u.id },
      update: { email: u.email, fullName: u.fullName },
      create: { id: u.id, email: u.email, fullName: u.fullName, passwordHash: null },
    });
  }

  await prisma.workspace.create({
    data: {
      id: seed.workspace.id,
      name: seed.workspace.name,
      isDemo: seed.workspace.isDemo,
      createdBy: seed.workspace.createdBy,
    },
  });

  await prisma.brand.create({
    data: {
      id: seed.brand.id,
      workspaceId: seed.brand.workspaceId,
      name: seed.brand.name,
      category: seed.brand.category,
      description: seed.brand.description,
      audience: seed.brand.audience,
      region: seed.brand.region,
      tone: seed.brand.tone,
      language: seed.brand.language,
      defaultCta: seed.brand.defaultCta,
      defaultLink: seed.brand.defaultLink,
      forbiddenClaimsJson: JSON.stringify(seed.brand.forbiddenClaims),
      minMarginPct: seed.brand.minMarginPct,
      maxBudgetIdr: seed.brand.maxBudgetIdr,
      quietHours: seed.brand.quietHours,
    },
  });

  for (const m of seed.memberships) {
    await prisma.membership.create({
      data: {
        id: m.id,
        workspaceId: m.workspaceId,
        userId: m.userId,
        userName: m.userName,
        userEmail: m.userEmail,
        rolesJson: JSON.stringify(m.roles),
        status: m.status,
      },
    });
  }

  for (const p of seed.products) {
    await prisma.product.create({
      data: {
        id: p.id,
        workspaceId: p.workspaceId,
        brandId: p.brandId,
        name: p.name,
        priceIdr: p.priceIdr,
        hppIdr: p.hppIdr,
        stock: p.stock,
        dailyCapacity: p.dailyCapacity,
        transactionFeeIdr: p.transactionFeeIdr,
        photoUrl: p.photoUrl,
        description: p.description,
        promoTerms: p.promoTerms,
        isActive: p.isActive,
      },
    });
  }

  for (const acc of seed.connectedAccounts) {
    await prisma.connectedAccount.create({
      data: {
        id: acc.id,
        workspaceId: acc.workspaceId,
        brandId: acc.brandId,
        platform: acc.platform,
        accountHandle: acc.accountHandle,
        mode: acc.mode,
        accessScope: acc.accessScope,
        isConnected: acc.isConnected,
      },
    });
  }

  for (const c of seed.campaigns) {
    await prisma.campaign.create({
      data: {
        id: c.id,
        workspaceId: c.workspaceId,
        brandId: c.brandId,
        title: c.title,
        briefText: c.briefText,
        goal: c.goal,
        periodDays: c.periodDays,
        startDate: c.startDate,
        endDate: c.endDate,
        budgetIdr: c.budgetIdr,
        quota: c.quota,
        audience: c.audience,
        region: c.region,
        channelsJson: JSON.stringify(c.channels),
        status: c.status,
        planSummaryJson: c.planSummary ? JSON.stringify(c.planSummary) : null,
        createdBy: c.createdBy,
      },
    });
  }

  for (const item of seed.contentItems) {
    await prisma.contentItem.create({
      data: {
        id: item.id,
        workspaceId: item.workspaceId,
        brandId: item.brandId,
        campaignId: item.campaignId,
        title: item.title,
        platform: item.platform,
        format: item.format,
        copyText: item.copyText,
        hooksJson: JSON.stringify(item.hooks),
        ctaText: item.ctaText,
        targetAccountId: item.targetAccountId,
        scheduledAt: item.scheduledAt,
        landingPageId: item.landingPageId,
        maxBudgetIdr: item.maxBudgetIdr,
        assetId: item.assetId,
        assetVersion: item.assetVersion,
        version: item.version,
        versionHash: item.versionHash,
        status: item.status,
        qcResultJson: item.qcResult ? JSON.stringify(item.qcResult) : null,
        claimResultJson: item.claimResult ? JSON.stringify(item.claimResult) : null,
      },
    });
  }

  for (const task of seed.designTasks) {
    await prisma.designTask.create({
      data: {
        id: task.id,
        workspaceId: task.workspaceId,
        brandId: task.brandId,
        campaignId: task.campaignId,
        contentItemId: task.contentItemId,
        assignedToName: task.assignedToName,
        briefJson: JSON.stringify(task.brief),
        storyboardJson: task.storyboard ? JSON.stringify(task.storyboard) : null,
        targetRatio: task.targetRatio,
        targetPlatform: task.targetPlatform,
        currentVersion: task.currentVersion,
        revisionNotes: task.revisionNotes,
        status: task.status,
        deadline: task.deadline,
      },
    });
  }

  const baseUrl = process.env.APP_URL || "http://localhost:3000";
  for (const lp of seed.landingPages) {
    const landingUrl = `${baseUrl}/p/${lp.slug}?utm_source=${lp.utmSource}&utm_campaign=${lp.utmCampaign}`;
    const qrSvg = await QRCode.toString(landingUrl, { type: "svg", margin: 1, width: 180 });
    await prisma.landingPage.create({
      data: {
        id: lp.id,
        workspaceId: lp.workspaceId,
        brandId: lp.brandId,
        campaignId: lp.campaignId,
        slug: lp.slug,
        title: lp.title,
        productId: lp.productId,
        promoPriceIdr: lp.promoPriceIdr,
        promoTerms: lp.promoTerms,
        quota: lp.quota,
        voucherCode: lp.voucherCode,
        whatsappNumber: lp.whatsappNumber,
        utmSource: lp.utmSource,
        utmCampaign: lp.utmCampaign,
        qrSvg,
        isPublished: lp.isPublished,
        clickCount: lp.clickCount,
      },
    });
  }

  for (const conv of seed.conversations) {
    await prisma.conversation.create({
      data: {
        id: conv.id,
        workspaceId: conv.workspaceId,
        brandId: conv.brandId,
        campaignId: conv.campaignId,
        title: conv.title,
      },
    });
  }

  for (const msg of seed.messages) {
    await prisma.message.create({
      data: {
        id: msg.id,
        workspaceId: msg.workspaceId,
        brandId: msg.brandId,
        conversationId: msg.conversationId,
        senderType: msg.senderType,
        senderName: msg.senderName,
        senderRole: msg.senderRole,
        body: msg.body,
        actionCardsJson: JSON.stringify(msg.actionCards),
        agentRunId: msg.agentRunId,
      },
    });
  }

  for (const log of seed.auditLogs) {
    await prisma.auditLog.create({
      data: {
        id: log.id,
        workspaceId: log.workspaceId,
        brandId: log.brandId,
        actorName: log.actorName,
        actorRole: log.actorRole,
        action: log.action,
        entityType: log.entityType,
        entityId: log.entityId,
        metadataJson: JSON.stringify(log.metadata),
      },
    });
  }
}

let demoSeedVerified = false;

export async function ensureDemoSeeded(): Promise<void> {
  if (demoSeedVerified) return;
  const existing = await prisma.workspace.findUnique({
    where: { id: DEMO_IDS.workspaceId },
  });
  if (existing) {
    demoSeedVerified = true;
    return;
  }
  await seedSnapshotIntoDb(createDemoSeed());
  demoSeedVerified = true;
}

export async function resetDemoWorkspace(): Promise<void> {
  const wsId = DEMO_IDS.workspaceId;
  demoSeedVerified = false;
  await prisma.auditLog.deleteMany({ where: { workspaceId: wsId } });
  await prisma.proposedChange.deleteMany({ where: { workspaceId: wsId } });
  await prisma.message.deleteMany({ where: { workspaceId: wsId } });
  await prisma.conversation.deleteMany({ where: { workspaceId: wsId } });
  await prisma.agentRun.deleteMany({ where: { workspaceId: wsId } });
  await prisma.insight.deleteMany({ where: { workspaceId: wsId } });
  await prisma.metricSnapshot.deleteMany({ where: { workspaceId: wsId } });
  await prisma.lead.deleteMany({ where: { workspaceId: wsId } });
  await prisma.landingPage.deleteMany({ where: { workspaceId: wsId } });
  await prisma.publishAttempt.deleteMany({ where: { workspaceId: wsId } });
  await prisma.approval.deleteMany({ where: { workspaceId: wsId } });
  await prisma.designTask.deleteMany({ where: { workspaceId: wsId } });
  await prisma.contentItem.deleteMany({ where: { workspaceId: wsId } });
  await prisma.campaign.deleteMany({ where: { workspaceId: wsId } });
  await prisma.connectedAccount.deleteMany({ where: { workspaceId: wsId } });
  await prisma.asset.deleteMany({ where: { workspaceId: wsId } });
  await prisma.product.deleteMany({ where: { workspaceId: wsId } });
  await prisma.membership.deleteMany({ where: { workspaceId: wsId } });
  await prisma.brand.deleteMany({ where: { workspaceId: wsId } });
  await prisma.workspace.deleteMany({ where: { id: wsId } });

  await seedSnapshotIntoDb(createDemoSeed());
}

export async function getRawSnapshot(
  workspaceId = DEMO_IDS.workspaceId,
  brandId?: string
): Promise<WorkspaceSnapshot> {
  if (workspaceId === DEMO_IDS.workspaceId) {
    await ensureDemoSeeded();
  }

  const workspace = await prisma.workspace.findUnique({ where: { id: workspaceId } });
  if (!workspace) {
    demoSeedVerified = false;
    await ensureDemoSeeded();
    return getRawSnapshot(DEMO_IDS.workspaceId, DEMO_IDS.brandId);
  }

  const brand =
    (brandId
      ? await prisma.brand.findFirst({ where: { id: brandId, workspaceId: workspace.id } })
      : null) ??
    (await prisma.brand.findFirst({ where: { workspaceId: workspace.id } }));

  if (!brand) {
    throw new Error(`Brand tidak ditemukan untuk workspace ${workspace.id}`);
  }

  const bId = brand.id;
  const [
    memberships,
    products,
    assets,
    connectedAccounts,
    campaigns,
    contentItems,
    designTasks,
    approvals,
    publishAttempts,
    landingPages,
    leads,
    metricSnapshots,
    insights,
    agentRuns,
    conversations,
    messages,
    proposedChanges,
    auditLogs,
  ] = await Promise.all([
    prisma.membership.findMany({ where: { workspaceId: workspace.id }, orderBy: { createdAt: "asc" } }),
    prisma.product.findMany({ where: { workspaceId: workspace.id, brandId: bId }, orderBy: { createdAt: "asc" } }),
    prisma.asset.findMany({ where: { workspaceId: workspace.id, brandId: bId }, orderBy: { createdAt: "desc" } }),
    prisma.connectedAccount.findMany({ where: { workspaceId: workspace.id, brandId: bId }, orderBy: { createdAt: "asc" } }),
    prisma.campaign.findMany({ where: { workspaceId: workspace.id, brandId: bId }, orderBy: { createdAt: "desc" } }),
    prisma.contentItem.findMany({ where: { workspaceId: workspace.id, brandId: bId }, orderBy: { createdAt: "asc" } }),
    prisma.designTask.findMany({ where: { workspaceId: workspace.id, brandId: bId }, orderBy: { createdAt: "asc" } }),
    prisma.approval.findMany({ where: { workspaceId: workspace.id, brandId: bId }, orderBy: { createdAt: "desc" } }),
    prisma.publishAttempt.findMany({ where: { workspaceId: workspace.id, brandId: bId }, orderBy: { attemptedAt: "desc" } }),
    prisma.landingPage.findMany({ where: { workspaceId: workspace.id, brandId: bId }, orderBy: { createdAt: "asc" } }),
    prisma.lead.findMany({ where: { workspaceId: workspace.id, brandId: bId }, orderBy: { createdAt: "desc" } }),
    prisma.metricSnapshot.findMany({
      where: {
        workspaceId: workspace.id,
        brandId: bId,
        ...(workspace.isDemo ? {} : { simulated: false }),
      },
      orderBy: { snapshotDate: "asc" },
    }),
    prisma.insight.findMany({
      where: {
        workspaceId: workspace.id,
        brandId: bId,
        ...(workspace.isDemo ? {} : { simulated: false }),
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.agentRun.findMany({ where: { workspaceId: workspace.id, brandId: bId }, orderBy: { createdAt: "desc" } }),
    prisma.conversation.findMany({ where: { workspaceId: workspace.id, brandId: bId }, orderBy: { createdAt: "asc" } }),
    prisma.message.findMany({ where: { workspaceId: workspace.id, brandId: bId }, orderBy: { createdAt: "asc" } }),
    prisma.proposedChange.findMany({ where: { workspaceId: workspace.id, brandId: bId }, orderBy: { createdAt: "desc" } }),
    prisma.auditLog.findMany({ where: { workspaceId: workspace.id, brandId: bId }, orderBy: { createdAt: "desc" } }),
  ]);

  return {
    workspace: {
      id: workspace.id,
      name: workspace.name,
      isDemo: workspace.isDemo,
      createdBy: workspace.createdBy,
      createdAt: workspace.createdAt.toISOString(),
    },
    brand: {
      id: brand.id,
      workspaceId: brand.workspaceId,
      name: brand.name,
      category: brand.category,
      description: brand.description,
      audience: brand.audience,
      region: brand.region,
      tone: brand.tone,
      language: brand.language,
      defaultCta: brand.defaultCta,
      defaultLink: brand.defaultLink,
      forbiddenClaims: parseJson<string[]>(brand.forbiddenClaimsJson, []),
      minMarginPct: brand.minMarginPct,
      maxBudgetIdr: brand.maxBudgetIdr,
      quietHours: brand.quietHours,
      createdAt: brand.createdAt.toISOString(),
    },
    memberships: memberships.map((m) => ({
      id: m.id,
      workspaceId: m.workspaceId,
      userId: m.userId,
      userName: m.userName,
      userEmail: m.userEmail,
      roles: parseJson<MemberRole[]>(m.rolesJson, ["MARKETER"]),
      status: m.status === "REVOKED" ? "REVOKED" : "ACTIVE",
      createdAt: m.createdAt.toISOString(),
    })),
    products: products.map((p) => ({
      id: p.id,
      workspaceId: p.workspaceId,
      brandId: p.brandId,
      name: p.name,
      priceIdr: p.priceIdr,
      hppIdr: p.hppIdr,
      stock: p.stock,
      dailyCapacity: p.dailyCapacity,
      transactionFeeIdr: p.transactionFeeIdr,
      photoUrl: p.photoUrl,
      description: p.description,
      promoTerms: p.promoTerms,
      isActive: p.isActive,
      createdAt: p.createdAt.toISOString(),
    })),
    assets: assets.map((a) => ({
      id: a.id,
      workspaceId: a.workspaceId,
      brandId: a.brandId,
      name: a.name,
      fileUrl: a.fileUrl,
      mimeType: a.mimeType,
      width: a.width,
      height: a.height,
      sizeBytes: a.sizeBytes,
      durationSec: a.durationSec,
      tags: parseJson<string[]>(a.tagsJson, []),
      ugcConsentNote: a.ugcConsentNote,
      uploadedBy: a.uploadedBy,
      createdAt: a.createdAt.toISOString(),
    })),
    connectedAccounts: connectedAccounts.map((acc) => ({
      id: acc.id,
      workspaceId: acc.workspaceId,
      brandId: acc.brandId,
      platform: acc.platform as "instagram" | "threads" | "tiktok" | "whatsapp",
      accountHandle: acc.accountHandle,
      mode: acc.mode as IntegrationMode,
      accessScope: acc.accessScope,
      isConnected: acc.isConnected,
      createdAt: acc.createdAt.toISOString(),
    })),
    campaigns: campaigns.map((c) => ({
      id: c.id,
      workspaceId: c.workspaceId,
      brandId: c.brandId,
      title: c.title,
      briefText: c.briefText,
      goal: c.goal,
      periodDays: c.periodDays,
      startDate: c.startDate,
      endDate: c.endDate,
      budgetIdr: c.budgetIdr,
      quota: c.quota,
      audience: c.audience,
      region: c.region,
      channels: parseJson<string[]>(c.channelsJson, []),
      status: c.status as CampaignStatus,
      planSummary: parseJson<CampaignPlanSummary | null>(c.planSummaryJson, null),
      createdBy: c.createdBy,
      createdAt: c.createdAt.toISOString(),
    })),
    contentItems: contentItems.map((item) => ({
      id: item.id,
      workspaceId: item.workspaceId,
      brandId: item.brandId,
      campaignId: item.campaignId,
      title: item.title,
      platform: item.platform as "instagram" | "threads" | "tiktok" | "whatsapp",
      format: item.format as "image_post" | "video_reel" | "text_broadcast",
      copyText: item.copyText,
      hooks: parseJson<string[]>(item.hooksJson, []),
      ctaText: item.ctaText,
      targetAccountId: item.targetAccountId,
      scheduledAt: item.scheduledAt,
      landingPageId: item.landingPageId,
      maxBudgetIdr: item.maxBudgetIdr,
      assetId: item.assetId,
      assetVersion: item.assetVersion,
      version: item.version,
      versionHash: item.versionHash,
      status: item.status as ContentStatus,
      qcResult: parseJson<QcCheckResult | null>(item.qcResultJson, null),
      claimResult: parseJson<ClaimCheckResult | null>(item.claimResultJson, null),
      createdAt: item.createdAt.toISOString(),
    })),
    designTasks: designTasks.map((t) => ({
      id: t.id,
      workspaceId: t.workspaceId,
      brandId: t.brandId,
      campaignId: t.campaignId,
      contentItemId: t.contentItemId,
      assignedToName: t.assignedToName,
      brief: parseJson<DesignTaskRecord["brief"]>(t.briefJson, {
        goal: "",
        keyMessage: "",
        onImageText: "",
        sourceAssetNote: "",
        ratio: "4:5",
        formatHint: "JPEG",
        forbiddenClaims: [],
      }),
      storyboard: parseJson<DesignTaskRecord["storyboard"]>(t.storyboardJson, null),
      targetRatio: t.targetRatio,
      targetPlatform: t.targetPlatform,
      currentVersion: t.currentVersion,
      revisionNotes: t.revisionNotes,
      status: t.status as ContentStatus,
      deadline: t.deadline,
      createdAt: t.createdAt.toISOString(),
    })),
    approvals: approvals.map((a) => ({
      id: a.id,
      workspaceId: a.workspaceId,
      brandId: a.brandId,
      contentItemId: a.contentItemId,
      contentVersion: a.contentVersion,
      versionHash: a.versionHash,
      decision: a.decision as ApprovalDecision,
      decidedByName: a.decidedByName,
      decidedByRole: a.decidedByRole as MemberRole,
      reason: a.reason,
      createdAt: a.createdAt.toISOString(),
    })),
    publishAttempts: publishAttempts.map((pa) => ({
      id: pa.id,
      workspaceId: pa.workspaceId,
      brandId: pa.brandId,
      contentItemId: pa.contentItemId,
      contentVersion: pa.contentVersion,
      targetAccountId: pa.targetAccountId,
      idempotencyKey: pa.idempotencyKey,
      mode: pa.mode as IntegrationMode,
      status: pa.status as ContentStatus,
      platformPostId: pa.platformPostId,
      platformPostUrl: pa.platformPostUrl,
      rawResponse: parseJson<Record<string, unknown> | null>(pa.rawResponseJson, null),
      errorMessage: pa.errorMessage,
      attemptedAt: pa.attemptedAt.toISOString(),
    })),
    landingPages: landingPages.map((lp) => ({
      id: lp.id,
      workspaceId: lp.workspaceId,
      brandId: lp.brandId,
      campaignId: lp.campaignId,
      slug: lp.slug,
      title: lp.title,
      productId: lp.productId,
      promoPriceIdr: lp.promoPriceIdr,
      promoTerms: lp.promoTerms,
      quota: lp.quota,
      voucherCode: lp.voucherCode,
      whatsappNumber: lp.whatsappNumber,
      utmSource: lp.utmSource,
      utmCampaign: lp.utmCampaign,
      qrSvg: lp.qrSvg,
      isPublished: lp.isPublished,
      clickCount: lp.clickCount,
      createdAt: lp.createdAt.toISOString(),
    })),
    leads: leads.map((l) => ({
      id: l.id,
      workspaceId: l.workspaceId,
      brandId: l.brandId,
      landingPageId: l.landingPageId,
      name: l.name,
      contact: l.contact,
      productInterest: l.productInterest,
      utmSource: l.utmSource,
      utmContent: l.utmContent,
      consentContacted: l.consentContacted,
      createdAt: l.createdAt.toISOString(),
    })),
    metricSnapshots: metricSnapshots.map((ms) => ({
      id: ms.id,
      workspaceId: ms.workspaceId,
      brandId: ms.brandId,
      campaignId: ms.campaignId,
      platform: ms.platform,
      snapshotDate: ms.snapshotDate,
      impressions: ms.impressions,
      clicks: ms.clicks,
      leadsCount: ms.leadsCount,
      spendIdr: ms.spendIdr,
      simulated: ms.simulated,
      notes: ms.notes,
      createdAt: ms.createdAt.toISOString(),
    })),
    insights: insights.map((ins) => ({
      id: ins.id,
      workspaceId: ins.workspaceId,
      brandId: ins.brandId,
      campaignId: ins.campaignId,
      facts: parseJson<string[]>(ins.factsJson, []),
      hypotheses: parseJson<string[]>(ins.hypothesesJson, []),
      recommendedAction: ins.recommendedAction,
      simulated: ins.simulated,
      createdAt: ins.createdAt.toISOString(),
    })),
    agentRuns: agentRuns.map((r) => ({
      id: r.id,
      workspaceId: r.workspaceId,
      brandId: r.brandId,
      campaignId: r.campaignId,
      actorName: r.actorName,
      actorRole: r.actorRole as MemberRole,
      promptSummary: r.promptSummary,
      subtasks: parseJson<AgentSubtask[]>(r.subtasksJson, []),
      toolCalls: parseJson<AgentToolCallTrace[]>(r.toolCallsJson, []),
      hitlGateStatus: r.hitlGateStatus as AgentRunRecord["hitlGateStatus"],
      durationMs: r.durationMs,
      promptTokens: r.promptTokens,
      completionTokens: r.completionTokens,
      estimatedCostUsd: r.estimatedCostUsd,
      createdAt: r.createdAt.toISOString(),
    })),
    conversations: conversations.map((c) => ({
      id: c.id,
      workspaceId: c.workspaceId,
      brandId: c.brandId,
      campaignId: c.campaignId,
      title: c.title,
      createdAt: c.createdAt.toISOString(),
    })),
    messages: messages.map((m) => ({
      id: m.id,
      workspaceId: m.workspaceId,
      brandId: m.brandId,
      conversationId: m.conversationId,
      senderType: m.senderType as MessageRecord["senderType"],
      senderName: m.senderName,
      senderRole: (m.senderRole as MemberRole | null) ?? null,
      body: m.body,
      actionCards: parseJson<ActionCardPayload[]>(m.actionCardsJson, []),
      agentRunId: m.agentRunId,
      createdAt: m.createdAt.toISOString(),
    })),
    proposedChanges: proposedChanges.map((pc) => ({
      id: pc.id,
      workspaceId: pc.workspaceId,
      brandId: pc.brandId,
      campaignId: pc.campaignId,
      conversationId: pc.conversationId,
      entityType: pc.entityType as ProposedChangeRecord["entityType"],
      entityId: pc.entityId,
      fieldName: pc.fieldName,
      oldValue: pc.oldValue,
      newValue: pc.newValue,
      proposedByName: pc.proposedByName,
      proposedByRole: pc.proposedByRole as MemberRole,
      status: pc.status as ProposedChangeStatus,
      resolvedByName: pc.resolvedByName,
      createdAt: pc.createdAt.toISOString(),
    })),
    auditLogs: auditLogs.map((l) => ({
      id: l.id,
      workspaceId: l.workspaceId,
      brandId: l.brandId,
      actorName: l.actorName,
      actorRole: l.actorRole as MemberRole,
      action: l.action,
      entityType: l.entityType,
      entityId: l.entityId,
      metadata: parseJson<Record<string, unknown>>(l.metadataJson, {}),
      createdAt: l.createdAt.toISOString(),
    })),
  };
}

export async function getWorkspaceSnapshotForRoles(
  roles: MemberRole[],
  workspaceId = DEMO_IDS.workspaceId,
  brandId?: string
): Promise<WorkspaceSnapshot> {
  const raw = await getRawSnapshot(workspaceId, brandId);
  return {
    ...raw,
    products: raw.products.map((p) => sanitizeProductForRole(p, roles)),
    leads: sanitizeLeadsForRole(raw.leads, roles),
  };
}

export async function recordAuditLog(params: {
  workspaceId?: string;
  brandId?: string;
  actorName: string;
  actorRole: MemberRole;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
}) {
  await prisma.auditLog.create({
    data: {
      id: `audit-${nanoid(8)}`,
      workspaceId: params.workspaceId ?? DEMO_IDS.workspaceId,
      brandId: params.brandId ?? DEMO_IDS.brandId,
      actorName: params.actorName,
      actorRole: params.actorRole,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      metadataJson: JSON.stringify(params.metadata ?? {}),
    },
  });
}

export async function addConversationMessage(
  msg: Omit<MessageRecord, "id" | "workspaceId" | "brandId" | "createdAt"> & {
    workspaceId?: string;
    brandId?: string;
  }
): Promise<MessageRecord> {
  const created = await prisma.message.create({
    data: {
      id: `msg-${nanoid(8)}`,
      workspaceId: msg.workspaceId ?? DEMO_IDS.workspaceId,
      brandId: msg.brandId ?? DEMO_IDS.brandId,
      conversationId: msg.conversationId,
      senderType: msg.senderType,
      senderName: msg.senderName,
      senderRole: msg.senderRole,
      body: msg.body,
      actionCardsJson: JSON.stringify(msg.actionCards),
      agentRunId: msg.agentRunId,
    },
  });

  return {
    id: created.id,
    workspaceId: created.workspaceId,
    brandId: created.brandId,
    conversationId: created.conversationId,
    senderType: created.senderType as MessageRecord["senderType"],
    senderName: created.senderName,
    senderRole: (created.senderRole as MemberRole | null) ?? null,
    body: created.body,
    actionCards: msg.actionCards,
    agentRunId: created.agentRunId,
    createdAt: created.createdAt.toISOString(),
  };
}

export async function saveAgentRun(
  run: Omit<AgentRunRecord, "id" | "workspaceId" | "brandId" | "createdAt"> & {
    workspaceId?: string;
    brandId?: string;
  }
): Promise<AgentRunRecord> {
  const created = await prisma.agentRun.create({
    data: {
      id: `run-${nanoid(8)}`,
      workspaceId: run.workspaceId ?? DEMO_IDS.workspaceId,
      brandId: run.brandId ?? DEMO_IDS.brandId,
      campaignId: run.campaignId,
      actorName: run.actorName,
      actorRole: run.actorRole,
      promptSummary: run.promptSummary,
      subtasksJson: JSON.stringify(run.subtasks),
      toolCallsJson: JSON.stringify(run.toolCalls),
      hitlGateStatus: run.hitlGateStatus,
      durationMs: run.durationMs,
      promptTokens: run.promptTokens,
      completionTokens: run.completionTokens,
      estimatedCostUsd: run.estimatedCostUsd,
    },
  });

  return {
    ...run,
    id: created.id,
    workspaceId: created.workspaceId,
    brandId: created.brandId,
    createdAt: created.createdAt.toISOString(),
  };
}

export async function proposeFieldChange(params: {
  workspaceId?: string;
  brandId?: string;
  campaignId: string;
  conversationId: string;
  entityType: "CAMPAIGN" | "CONTENT_ITEM";
  entityId: string;
  fieldName: string;
  oldValue: string;
  newValue: string;
  proposedByName: string;
  proposedByRole: MemberRole;
}): Promise<{ change: ProposedChangeRecord; hasConflict: boolean }> {
  const siblingPending = await prisma.proposedChange.findMany({
    where: {
      entityId: params.entityId,
      fieldName: params.fieldName,
      status: { in: ["PENDING", "CONFLICT"] },
    },
  });

  const hasConflict = siblingPending.length > 0;
  if (hasConflict) {
    await prisma.proposedChange.updateMany({
      where: {
        entityId: params.entityId,
        fieldName: params.fieldName,
        status: { in: ["PENDING", "CONFLICT"] },
      },
      data: { status: "CONFLICT" },
    });
  }

  const wsId = params.workspaceId ?? DEMO_IDS.workspaceId;
  const bId = params.brandId ?? DEMO_IDS.brandId;

  const created = await prisma.proposedChange.create({
    data: {
      id: `pc-${nanoid(8)}`,
      workspaceId: wsId,
      brandId: bId,
      campaignId: params.campaignId,
      conversationId: params.conversationId,
      entityType: params.entityType,
      entityId: params.entityId,
      fieldName: params.fieldName,
      oldValue: params.oldValue,
      newValue: params.newValue,
      proposedByName: params.proposedByName,
      proposedByRole: params.proposedByRole,
      status: hasConflict ? "CONFLICT" : "PENDING",
      resolvedByName: null,
    },
  });

  await recordAuditLog({
    workspaceId: wsId,
    brandId: bId,
    actorName: params.proposedByName,
    actorRole: params.proposedByRole,
    action: hasConflict ? "PROPOSED_CHANGE_CONFLICT" : "PROPOSED_CHANGE_CREATED",
    entityType: params.entityType,
    entityId: params.entityId,
    metadata: {
      fieldName: params.fieldName,
      oldValue: params.oldValue,
      newValue: params.newValue,
    },
  });

  return {
    change: {
      id: created.id,
      workspaceId: created.workspaceId,
      brandId: created.brandId,
      campaignId: created.campaignId,
      conversationId: created.conversationId,
      entityType: created.entityType as ProposedChangeRecord["entityType"],
      entityId: created.entityId,
      fieldName: created.fieldName,
      oldValue: created.oldValue,
      newValue: created.newValue,
      proposedByName: created.proposedByName,
      proposedByRole: created.proposedByRole as MemberRole,
      status: created.status as ProposedChangeStatus,
      resolvedByName: created.resolvedByName,
      createdAt: created.createdAt.toISOString(),
    },
    hasConflict,
  };
}

export async function resolveProposedChange(params: {
  proposedChangeId: string;
  decision: "APPROVED" | "REJECTED";
  actorName: string;
  actorRoles: MemberRole[];
}): Promise<
  { ok: true; change: ProposedChangeRecord } | { ok: false; status: number; error: string }
> {
  if (!canApprove(params.actorRoles)) {
    return {
      ok: false,
      status: 403,
      error: "Peran Anda tidak berwenang menyetujui atau menolak ProposedChange.",
    };
  }

  const target = await prisma.proposedChange.findUnique({
    where: { id: params.proposedChangeId },
  });
  if (!target) {
    return { ok: false, status: 404, error: "ProposedChange tidak ditemukan." };
  }

  const updated = await prisma.proposedChange.update({
    where: { id: target.id },
    data: { status: params.decision, resolvedByName: params.actorName },
  });

  if (params.decision === "APPROVED") {
    await prisma.proposedChange.updateMany({
      where: {
        id: { not: target.id },
        entityId: target.entityId,
        fieldName: target.fieldName,
        status: { in: ["PENDING", "CONFLICT"] },
      },
      data: { status: "REJECTED", resolvedByName: params.actorName },
    });

    if (target.entityType === "CAMPAIGN") {
      const numeric = Number(target.newValue.replace(/[^\d]/g, ""));
      if (!Number.isNaN(numeric) && numeric > 0) {
        if (target.fieldName === "budgetIdr") {
          await prisma.campaign.update({
            where: { id: target.entityId },
            data: { budgetIdr: numeric },
          });
        } else if (target.fieldName === "quota") {
          await prisma.campaign.update({
            where: { id: target.entityId },
            data: { quota: numeric },
          });
        }
      }
    }
  }

  await recordAuditLog({
    workspaceId: target.workspaceId,
    brandId: target.brandId,
    actorName: params.actorName,
    actorRole: params.actorRoles[0] ?? "APPROVER",
    action: `PROPOSED_CHANGE_${params.decision}`,
    entityType: target.entityType,
    entityId: target.entityId,
    metadata: {
      proposedChangeId: target.id,
      fieldName: target.fieldName,
      newValue: target.newValue,
    },
  });

  return {
    ok: true,
    change: {
      id: updated.id,
      workspaceId: updated.workspaceId,
      brandId: updated.brandId,
      campaignId: updated.campaignId,
      conversationId: updated.conversationId,
      entityType: updated.entityType as ProposedChangeRecord["entityType"],
      entityId: updated.entityId,
      fieldName: updated.fieldName,
      oldValue: updated.oldValue,
      newValue: updated.newValue,
      proposedByName: updated.proposedByName,
      proposedByRole: updated.proposedByRole as MemberRole,
      status: updated.status as ProposedChangeStatus,
      resolvedByName: updated.resolvedByName,
      createdAt: updated.createdAt.toISOString(),
    },
  };
}

export async function updateCampaignFields(
  campaignId: string,
  patch: Partial<{
    quota: number;
    periodDays: number;
    budgetIdr: number;
    status: CampaignStatus;
    planSummary: CampaignPlanSummary;
  }>
) {
  const existing = await prisma.campaign.findUnique({ where: { id: campaignId } });
  if (!existing) return null;

  return prisma.campaign.update({
    where: { id: campaignId },
    data: {
      quota: patch.quota !== undefined ? patch.quota : existing.quota,
      periodDays: patch.periodDays !== undefined ? patch.periodDays : existing.periodDays,
      budgetIdr: patch.budgetIdr !== undefined ? patch.budgetIdr : existing.budgetIdr,
      status: patch.status !== undefined ? patch.status : existing.status,
      planSummaryJson:
        patch.planSummary !== undefined
          ? JSON.stringify(patch.planSummary)
          : existing.planSummaryJson,
    },
  });
}

export async function getScopedContentItem(
  workspaceId: string,
  brandId: string,
  contentItemId: string
) {
  const item = await prisma.contentItem.findUnique({ where: { id: contentItemId } });
  if (!item || item.workspaceId !== workspaceId || item.brandId !== brandId) {
    return null;
  }
  return item;
}

export async function uploadDesignAssetAndRunQc(params: {
  workspaceId?: string;
  brandId?: string;
  designTaskId: string;
  fileName: string;
  fileUrl: string;
  mimeType: string;
  width: number | null;
  height: number | null;
  sizeBytes: number;
  durationSec?: number | null;
  actorName: string;
  actorRoles: MemberRole[];
}) {
  if (!canUploadDesign(params.actorRoles)) {
    return {
      ok: false as const,
      statusCode: 403,
      error: "Hanya peran Designer atau Admin yang dapat mengunggah hasil design.",
    };
  }

  const wsId = params.workspaceId ?? DEMO_IDS.workspaceId;
  const bId = params.brandId ?? DEMO_IDS.brandId;

  const task = await prisma.designTask.findUnique({ where: { id: params.designTaskId } });
  if (!task || task.workspaceId !== wsId || task.brandId !== bId) {
    return { ok: false as const, statusCode: 404, error: "Tugas design tidak ditemukan." };
  }

  const content = await getScopedContentItem(wsId, bId, task.contentItemId);
  if (!content) {
    return { ok: false as const, statusCode: 404, error: "Konten terkait tidak ditemukan." };
  }

  const brand = await prisma.brand.findUnique({ where: { id: bId } });
  const product = await prisma.product.findFirst({ where: { brandId: bId, isActive: true } });

  const qc = checkAssetSpecs({
    width: params.width,
    height: params.height,
    sizeBytes: params.sizeBytes,
    mimeType: params.mimeType,
    durationSec: params.durationSec ?? null,
    targetRatio: (task.targetRatio as "4:5" | "1:1" | "9:16" | "16:9") || "4:5",
    targetPlatform: (task.targetPlatform as "instagram" | "threads" | "tiktok" | "whatsapp") || "instagram",
  });

  const claimCheck: ClaimCheckResult = product
    ? checkClaims({
        copyText: content.copyText,
        product: {
          id: product.id,
          workspaceId: product.workspaceId,
          brandId: product.brandId,
          name: product.name,
          priceIdr: product.priceIdr,
          hppIdr: product.hppIdr,
          stock: product.stock,
          dailyCapacity: product.dailyCapacity,
          transactionFeeIdr: product.transactionFeeIdr,
          photoUrl: product.photoUrl,
          description: product.description,
          promoTerms: product.promoTerms,
          isActive: product.isActive,
          createdAt: product.createdAt.toISOString(),
        },
        expectedPromoPriceIdr: 32000,
        forbiddenClaims: parseJson<string[]>(brand?.forbiddenClaimsJson, []),
        ctaUrl: brand?.defaultLink,
      })
    : { passed: true, flags: [], checkedAt: new Date().toISOString() };

  const nextAssetVersion = task.currentVersion + 1;
  const asset = await prisma.asset.create({
    data: {
      id: `asset-${nanoid(8)}`,
      workspaceId: wsId,
      brandId: bId,
      name: params.fileName,
      fileUrl: params.fileUrl,
      mimeType: params.mimeType,
      width: params.width,
      height: params.height,
      sizeBytes: params.sizeBytes,
      durationSec: params.durationSec ?? null,
      tagsJson: JSON.stringify(["design-upload", task.targetPlatform]),
      ugcConsentNote: null,
      uploadedBy: params.actorName,
    },
  });

  const allPassed = qc.passed && claimCheck.passed;
  const nextStatus: ContentStatus = allPassed ? "MENUNGGU_APPROVAL" : "PERLU_REVISI";
  const nextContentVersion = content.version + 1;
  const nextHash = computeContentVersionHash({
    assetVersion: nextAssetVersion,
    copyText: content.copyText,
    targetAccountId: content.targetAccountId,
    scheduledAt: content.scheduledAt,
    landingPageId: content.landingPageId,
    maxBudgetIdr: content.maxBudgetIdr,
  });

  await prisma.designTask.update({
    where: { id: task.id },
    data: {
      currentVersion: nextAssetVersion,
      status: nextStatus,
      revisionNotes: allPassed
        ? null
        : [...qc.issues, ...claimCheck.flags].join(" | "),
    },
  });

  await prisma.contentItem.update({
    where: { id: content.id },
    data: {
      assetId: asset.id,
      assetVersion: nextAssetVersion,
      version: nextContentVersion,
      versionHash: nextHash,
      status: nextStatus,
      qcResultJson: JSON.stringify(qc),
      claimResultJson: JSON.stringify(claimCheck),
    },
  });

  await prisma.approval.updateMany({
    where: { contentItemId: content.id, decision: "APPROVED" },
    data: { decision: "INVALIDATED" },
  });

  await recordAuditLog({
    workspaceId: wsId,
    brandId: bId,
    actorName: params.actorName,
    actorRole: params.actorRoles[0] ?? "DESIGNER",
    action: allPassed ? "DESIGN_UPLOAD_QC_PASSED" : "DESIGN_UPLOAD_QC_FAILED",
    entityType: "DESIGN_TASK",
    entityId: task.id,
    metadata: { assetId: asset.id, version: nextAssetVersion, issues: qc.issues, flags: claimCheck.flags },
  });

  if (allPassed) {
    void sendTeamHandoffNotification({
      title: "[Showcaller] Desain Lolos QC & Menunggu Approval",
      detail: `${content.title} (v${nextContentVersion}) sudah lolos QC teknis oleh ${params.actorName}.`,
      path: "/workspace/approval",
    });
  }

  return {
    ok: true as const,
    assetId: asset.id,
    qc,
    claimCheck,
    nextStatus,
  };
}

export async function updateContentCopyWithVersionCheck(params: {
  workspaceId?: string;
  brandId?: string;
  contentItemId: string;
  newCopyText?: string;
  scheduledAt?: string;
  actorName: string;
  actorRole: MemberRole;
}): Promise<{ ok: true; invalidatedPreviousApproval: boolean } | { ok: false; error: string }> {
  const wsId = params.workspaceId ?? DEMO_IDS.workspaceId;
  const bId = params.brandId ?? DEMO_IDS.brandId;

  const item = await getScopedContentItem(wsId, bId, params.contentItemId);
  if (!item) return { ok: false, error: "ContentItem tidak ditemukan atau akses lintas brand ditolak." };

  const nextCopy = params.newCopyText !== undefined ? params.newCopyText : item.copyText;
  const nextScheduledAt = params.scheduledAt !== undefined ? params.scheduledAt : item.scheduledAt;

  const previousHash = item.versionHash;
  const nextHash = computeContentVersionHash({
    assetVersion: item.assetVersion,
    copyText: nextCopy,
    targetAccountId: item.targetAccountId,
    scheduledAt: nextScheduledAt,
    landingPageId: item.landingPageId,
    maxBudgetIdr: item.maxBudgetIdr,
  });

  const changedMaterial = previousHash !== nextHash;
  let invalidatedPreviousApproval = false;

  if (changedMaterial) {
    const activeApprovals = await prisma.approval.findMany({
      where: { contentItemId: item.id, decision: "APPROVED" },
    });
    if (activeApprovals.length > 0) {
      await prisma.approval.updateMany({
        where: { contentItemId: item.id, decision: "APPROVED" },
        data: { decision: "INVALIDATED" },
      });
      invalidatedPreviousApproval = true;
    }
  }

  const brand = await prisma.brand.findUnique({ where: { id: bId } });
  const product = await prisma.product.findFirst({ where: { brandId: bId, isActive: true } });
  const claimCheck = product
    ? checkClaims({
        copyText: nextCopy,
        product: {
          id: product.id,
          workspaceId: product.workspaceId,
          brandId: product.brandId,
          name: product.name,
          priceIdr: product.priceIdr,
          hppIdr: product.hppIdr,
          stock: product.stock,
          dailyCapacity: product.dailyCapacity,
          transactionFeeIdr: product.transactionFeeIdr,
          photoUrl: product.photoUrl,
          description: product.description,
          promoTerms: product.promoTerms,
          isActive: product.isActive,
          createdAt: product.createdAt.toISOString(),
        },
        expectedPromoPriceIdr: 32000,
        forbiddenClaims: parseJson<string[]>(brand?.forbiddenClaimsJson, []),
        ctaUrl: brand?.defaultLink,
      })
    : null;

  const nextStatus =
    changedMaterial && (item.status === "TERJADWAL" || item.status === "TAYANG" || item.status === "SANDBOX")
      ? "MENUNGGU_APPROVAL"
      : item.status;

  await prisma.contentItem.update({
    where: { id: item.id },
    data: {
      copyText: nextCopy,
      scheduledAt: nextScheduledAt,
      version: item.version + 1,
      versionHash: nextHash,
      status: nextStatus,
      claimResultJson: claimCheck ? JSON.stringify(claimCheck) : item.claimResultJson,
    },
  });

  await recordAuditLog({
    workspaceId: wsId,
    brandId: bId,
    actorName: params.actorName,
    actorRole: params.actorRole,
    action: invalidatedPreviousApproval ? "CONTENT_EDITED_APPROVAL_INVALIDATED" : "CONTENT_EDITED",
    entityType: "CONTENT_ITEM",
    entityId: item.id,
    metadata: { version: item.version + 1, versionHash: nextHash },
  });

  return { ok: true, invalidatedPreviousApproval };
}

export async function recordApprovalDecision(params: {
  workspaceId?: string;
  brandId?: string;
  contentItemId: string;
  decision: ApprovalDecision;
  actorName: string;
  actorRoles: MemberRole[];
  reason?: string;
}): Promise<{ ok: true; status: ContentStatus } | { ok: false; statusCode: number; error: string }> {
  if (!canApprove(params.actorRoles)) {
    return {
      ok: false,
      statusCode: 403,
      error: "Hanya Owner / Approver / Admin yang dapat memberikan keputusan approval.",
    };
  }

  const wsId = params.workspaceId ?? DEMO_IDS.workspaceId;
  const bId = params.brandId ?? DEMO_IDS.brandId;

  const item = await getScopedContentItem(wsId, bId, params.contentItemId);
  if (!item) {
    return { ok: false, statusCode: 404, error: "Konten tidak ditemukan atau di luar workspace Anda." };
  }

  if (
    params.decision === "APPROVED" &&
    item.format !== "text_broadcast" &&
    !item.assetId &&
    item.assetVersion === 0
  ) {
    return {
      ok: false,
      statusCode: 409,
      error: "Asset visual buatan manusia belum diunggah dan lolos QC untuk konten ini.",
    };
  }

  const qc = parseJson<QcCheckResult | null>(item.qcResultJson, null);
  if (params.decision === "APPROVED" && qc && !qc.passed) {
    return {
      ok: false,
      statusCode: 409,
      error: "Konten belum lolos QC teknis. Perbaiki asset visual terlebih dahulu.",
    };
  }

  await prisma.approval.create({
    data: {
      id: `apr-${nanoid(8)}`,
      workspaceId: wsId,
      brandId: bId,
      contentItemId: item.id,
      contentVersion: item.version,
      versionHash: item.versionHash,
      decision: params.decision,
      decidedByName: params.actorName,
      decidedByRole: params.actorRoles[0] ?? "APPROVER",
      reason: params.reason ?? null,
    },
  });

  let nextStatus: ContentStatus = item.status as ContentStatus;
  if (params.decision === "APPROVED") nextStatus = "TERJADWAL";
  else if (params.decision === "REJECTED") nextStatus = "DITOLAK";
  else if (params.decision === "DEFERRED") nextStatus = "DITUNDA";
  else if (params.decision === "REVISION_REQUESTED") nextStatus = "PERLU_REVISI";

  await prisma.contentItem.update({
    where: { id: item.id },
    data: { status: nextStatus },
  });

  await recordAuditLog({
    workspaceId: wsId,
    brandId: bId,
    actorName: params.actorName,
    actorRole: params.actorRoles[0] ?? "APPROVER",
    action: `CONTENT_${params.decision}`,
    entityType: "CONTENT_ITEM",
    entityId: item.id,
    metadata: { version: item.version, versionHash: item.versionHash, reason: params.reason ?? "" },
  });

  return { ok: true, status: nextStatus };
}

export async function executePublishAttempt(params: {
  workspaceId?: string;
  brandId?: string;
  contentItemId: string;
  actorName: string;
  actorRoles: MemberRole[];
  simulateTimeout?: boolean;
  verifyUncertain?: boolean;
}): Promise<{ ok: true; attemptId: string; status: ContentStatus } | { ok: false; statusCode: number; error: string }> {
  if (!canPublish(params.actorRoles)) {
    return {
      ok: false,
      statusCode: 403,
      error: "Peran Anda tidak diizinkan mengeksekusi publish (RBAC Server Block).",
    };
  }

  const wsId = params.workspaceId ?? DEMO_IDS.workspaceId;
  const bId = params.brandId ?? DEMO_IDS.brandId;

  const item = await getScopedContentItem(wsId, bId, params.contentItemId);
  if (!item) {
    return { ok: false, statusCode: 404, error: "ContentItem tidak ditemukan." };
  }

  const idempotencyKey = `${item.id}:v${item.version}:${item.versionHash}:${item.targetAccountId ?? "none"}`;
  const existingAttempt = await prisma.publishAttempt.findUnique({ where: { idempotencyKey } });

  if (params.verifyUncertain && existingAttempt && existingAttempt.status === "TIDAK_PASTI") {
    const resolvedStatus: ContentStatus = "SANDBOX";

    await prisma.publishAttempt.update({
      where: { id: existingAttempt.id },
      data: {
        mode: "SANDBOX",
        status: resolvedStatus,
        platformPostId: `sandbox_${item.platform}_${nanoid(6)}`,
        platformPostUrl: null,
        errorMessage: null,
        rawResponseJson: JSON.stringify({
          verifiedAfterTimeout: true,
          sandboxOnly: true,
          idempotencyKey,
        }),
      },
    });
    await prisma.contentItem.update({
      where: { id: item.id },
      data: { status: resolvedStatus },
    });
    await recordAuditLog({
      workspaceId: wsId,
      brandId: bId,
      actorName: params.actorName,
      actorRole: params.actorRoles[0] ?? "APPROVER",
      action: "PUBLISH_UNCERTAIN_VERIFIED",
      entityType: "CONTENT_ITEM",
      entityId: item.id,
      metadata: { idempotencyKey, resolvedStatus },
    });
    return { ok: true, attemptId: existingAttempt.id, status: resolvedStatus };
  }

  const activeApproval = await prisma.approval.findFirst({
    where: {
      contentItemId: item.id,
      contentVersion: item.version,
      versionHash: item.versionHash,
      decision: "APPROVED",
    },
  });

  if (!activeApproval) {
    return {
      ok: false,
      statusCode: 409,
      error: "Publish diblokir server: belum ada approval aktif untuk versi konten saat ini.",
    };
  }

  if (existingAttempt && existingAttempt.status === "TIDAK_PASTI") {
    return {
      ok: false,
      statusCode: 409,
      error:
        "Publish sebelumnya berstatus TIDAK_PASTI akibat timeout. Verifikasi status ke platform terlebih dahulu sebelum retry untuk mencegah dobel-post.",
    };
  }

  if (existingAttempt && (existingAttempt.status === "TAYANG" || existingAttempt.status === "SANDBOX")) {
    return {
      ok: true,
      attemptId: existingAttempt.id,
      status: existingAttempt.status as ContentStatus,
    };
  }

  const account = item.targetAccountId
    ? await prisma.connectedAccount.findUnique({ where: { id: item.targetAccountId } })
    : null;
  const mode: IntegrationMode = (account?.mode as IntegrationMode) ?? "SANDBOX";
  let finalStatus: ContentStatus = params.simulateTimeout ? "TIDAK_PASTI" : "SANDBOX";

  let platformPostId: string | null = params.simulateTimeout
    ? null
    : `sandbox_${item.platform}_${nanoid(6)}`;
  let platformPostUrl: string | null = null;
  let rawResponse: Record<string, unknown> = params.simulateTimeout
    ? { timeout: true }
    : {
        ok: true,
        mode: "SANDBOX",
        sandboxOnly: true,
        idempotencyKey,
        ...(mode === "LIVE" || mode === "TESTER"
          ? {
              reason:
                "Kredensial API platform belum dikonfigurasi; dijalankan dalam mode Sandbox lokal.",
            }
          : {}),
      };
  let errorMessage: string | null = params.simulateTimeout
    ? "Timeout saat menghubungi endpoint platform."
    : null;

  // Real Instagram Graph API dispatch via Meta Business when META_ACCESS_TOKEN is configured
  const metaConfig = getMetaConfig();
  const appUrl = process.env.APP_URL || "";
  if (
    !params.simulateTimeout &&
    (mode === "LIVE" || mode === "TESTER") &&
    item.platform === "instagram" &&
    metaConfig
  ) {
    const asset = item.assetId
      ? await prisma.asset.findUnique({ where: { id: item.assetId } })
      : null;
    const hasPublicHttps = appUrl.startsWith("https://");

    if (!asset || !hasPublicHttps) {
      finalStatus = "GAGAL";
      platformPostId = null;
      platformPostUrl = null;
      errorMessage =
        "Meta Business Instagram membutuhkan APP_URL publik HTTPS dan asset visual terunggah.";
      rawResponse = { ok: false, provider: "meta-graph-api", error: errorMessage };
    } else {
      const publicImageUrl = `${appUrl.replace(/\/$/, "")}${asset.fileUrl}`;
      const metaRes = await publishInstagramViaMeta({
        config: metaConfig,
        imageUrl: publicImageUrl,
        caption: item.copyText,
      });
      finalStatus = metaRes.status;
      platformPostId = metaRes.platformPostId;
      platformPostUrl = metaRes.platformPostUrl;
      rawResponse = metaRes.rawResponse;
      errorMessage = metaRes.errorMessage;
    }
  } else if (!params.simulateTimeout) {
    const hasTelegram = Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID);
    const hasDiscord = Boolean(process.env.DISCORD_WEBHOOK_URL);

    if (hasTelegram) {
      const tgToken = process.env.TELEGRAM_BOT_TOKEN!;
      const tgChatId = process.env.TELEGRAM_CHAT_ID!;
      const textBody = [
        `[Showcaller Live Publish - ${item.platform.toUpperCase()}]`,
        item.title,
        "",
        item.copyText,
        "",
        `CTA: ${item.ctaText}`,
        `Versi: v${item.version} (${item.versionHash})`,
      ].join("\n");
      try {
        const tgRes = await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: tgChatId, text: textBody }),
        });
        const tgJson = (await tgRes.json()) as {
          ok?: boolean;
          result?: { message_id?: number; chat?: { username?: string } };
          description?: string;
        };
        if (tgRes.ok && tgJson.ok && tgJson.result?.message_id) {
          finalStatus = "TAYANG";
          platformPostId = String(tgJson.result.message_id);
          platformPostUrl = tgJson.result.chat?.username
            ? `https://t.me/${tgJson.result.chat.username}/${tgJson.result.message_id}`
            : null;
          rawResponse = { ...rawResponse, ok: true, liveTelegram: true, messageId: tgJson.result.message_id };
        } else {
          finalStatus = "GAGAL";
          errorMessage = tgJson.description ?? "Gagal mengirim ke Telegram Bot API.";
          rawResponse = { ...rawResponse, telegram: tgJson };
        }
      } catch (err) {
        finalStatus = "TIDAK_PASTI";
        errorMessage = err instanceof Error ? err.message : "Network error saat menghubungi Telegram.";
      }
    }

    if (hasDiscord) {
      try {
        const discRes = await fetch(process.env.DISCORD_WEBHOOK_URL!, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            content: `**[Showcaller Live Publish - ${item.platform.toUpperCase()}]** ${item.title}`,
            embeds: [
              {
                title: item.title,
                description: item.copyText,
                color: 14232363,
                fields: [
                  { name: "CTA", value: item.ctaText || "-", inline: true },
                  { name: "Versi", value: `v${item.version} (${item.versionHash})`, inline: true },
                ],
              },
            ],
          }),
        });
        if (discRes.ok) {
          if (finalStatus !== "GAGAL" && finalStatus !== "TIDAK_PASTI") {
            finalStatus = "TAYANG";
          }
          rawResponse = { ...rawResponse, ok: true, liveDiscordWebhook: true, discordStatus: discRes.status };
        } else {
          finalStatus = "GAGAL";
          errorMessage = errorMessage
            ? `${errorMessage} | Discord HTTP ${discRes.status}`
            : `Discord webhook mengembalikan HTTP ${discRes.status}.`;
        }
      } catch (err) {
        finalStatus = "TIDAK_PASTI";
        errorMessage = err instanceof Error ? err.message : "Network error saat menghubungi Discord.";
      }
    }
  }

  await prisma.contentItem.update({
    where: { id: item.id },
    data: { status: finalStatus },
  });

  const attemptMode: IntegrationMode = finalStatus === "TAYANG" ? mode : "SANDBOX";
  const attemptId = `pub-${nanoid(8)}`;
  await prisma.publishAttempt.create({
    data: {
      id: attemptId,
      workspaceId: wsId,
      brandId: bId,
      contentItemId: item.id,
      contentVersion: item.version,
      targetAccountId: item.targetAccountId,
      idempotencyKey,
      mode: attemptMode,
      status: finalStatus,
      platformPostId,
      platformPostUrl,
      rawResponseJson: JSON.stringify(rawResponse),
      errorMessage,
    },
  });

  await recordAuditLog({
    workspaceId: wsId,
    brandId: bId,
    actorName: params.actorName,
    actorRole: params.actorRoles[0] ?? "APPROVER",
    action: `PUBLISH_${finalStatus}`,
    entityType: "CONTENT_ITEM",
    entityId: item.id,
    metadata: { idempotencyKey, mode: attemptMode, attemptId },
  });

  return { ok: true, attemptId, status: finalStatus };
}

export async function generateAndSaveCampaignAssets(params: {
  workspaceId: string;
  brandId: string;
  campaignId: string;
  campaignTitle: string;
  productId: string;
  promoPriceIdr: number;
  promoTerms: string;
  quota: number;
  periodDays: number;
  budgetIdr: number;
  voucherCode: string;
  planSummary: CampaignPlanSummary;
  contents: Array<{
    title: string;
    platform: "instagram" | "threads" | "tiktok" | "whatsapp";
    format: "image_post" | "video_reel" | "text_broadcast";
    copyText: string;
    hooks: string[];
    ctaText: string;
    designGoal?: string;
    onImageText?: string;
    ratio?: "4:5" | "1:1" | "9:16" | "16:9";
    storyboard?: Array<{ scene: number; visual: string; audio: string; durationSec: number }>;
  }>;
  actorName: string;
  actorRoles: MemberRole[];
  baseUrl?: string;
}) {
  const brand = await prisma.brand.findUnique({ where: { id: params.brandId } });
  const product = await prisma.product.findUnique({ where: { id: params.productId } });
  const accounts = await prisma.connectedAccount.findMany({
    where: { workspaceId: params.workspaceId, brandId: params.brandId },
  });

  const slug = `${params.voucherCode.toLowerCase().replace(/[^a-z0-9]/g, "")}-${nanoid(4).toLowerCase()}`;
  const lpId = `lp-${nanoid(8)}`;
  const origin = params.baseUrl || process.env.APP_URL || "http://localhost:3000";
  const landingUrl = `${origin}/p/${slug}?utm_source=instagram&utm_campaign=${slug}`;
  const qrSvg = await QRCode.toString(landingUrl, { type: "svg", margin: 1, width: 180 });

  await prisma.landingPage.create({
    data: {
      id: lpId,
      workspaceId: params.workspaceId,
      brandId: params.brandId,
      campaignId: params.campaignId,
      slug,
      title: params.campaignTitle,
      productId: params.productId,
      promoPriceIdr: params.promoPriceIdr,
      promoTerms: params.promoTerms,
      quota: params.quota,
      voucherCode: params.voucherCode.toUpperCase(),
      whatsappNumber: "6281200008899",
      utmSource: "instagram",
      utmCampaign: slug,
      qrSvg,
      isPublished: false,
      clickCount: 0,
    },
  });

  const createdContentIds: string[] = [];
  const createdDesignTaskIds: string[] = [];
  const forbiddenClaims = parseJson<string[]>(brand?.forbiddenClaimsJson, []);

  for (let idx = 0; idx < params.contents.length; idx++) {
    const c = params.contents[idx];
    const acc = accounts.find((a) => a.platform === c.platform);
    const scheduledAt = new Date(Date.now() + (idx + 1) * 12 * 3600 * 1000).toISOString();
    const contentId = `cnt-${nanoid(8)}`;
    const versionHash = computeContentVersionHash({
      assetVersion: 0,
      copyText: c.copyText,
      targetAccountId: acc?.id ?? null,
      scheduledAt,
      landingPageId: lpId,
      maxBudgetIdr: idx === 0 ? params.budgetIdr : 0,
    });

    const claimResult = product
      ? checkClaims({
          copyText: c.copyText,
          product: {
            id: product.id,
            workspaceId: product.workspaceId,
            brandId: product.brandId,
            name: product.name,
            priceIdr: product.priceIdr,
            hppIdr: product.hppIdr,
            stock: product.stock,
            dailyCapacity: product.dailyCapacity,
            transactionFeeIdr: product.transactionFeeIdr,
            photoUrl: product.photoUrl,
            description: product.description,
            promoTerms: product.promoTerms,
            isActive: product.isActive,
            createdAt: product.createdAt.toISOString(),
          },
          expectedPromoPriceIdr: params.promoPriceIdr,
          forbiddenClaims,
          ctaUrl: landingUrl,
        })
      : { passed: true, flags: [], checkedAt: new Date().toISOString() };

    const isTextOnly = c.format === "text_broadcast";
    const initialStatus: ContentStatus = isTextOnly ? "MENUNGGU_APPROVAL" : "MENUNGGU_DESIGN";

    await prisma.contentItem.create({
      data: {
        id: contentId,
        workspaceId: params.workspaceId,
        brandId: params.brandId,
        campaignId: params.campaignId,
        title: c.title,
        platform: c.platform,
        format: c.format,
        copyText: c.copyText,
        hooksJson: JSON.stringify(c.hooks),
        ctaText: c.ctaText,
        targetAccountId: acc?.id ?? null,
        scheduledAt,
        landingPageId: lpId,
        maxBudgetIdr: idx === 0 ? params.budgetIdr : 0,
        version: 1,
        versionHash,
        status: initialStatus,
        qcResultJson: isTextOnly
          ? JSON.stringify({ passed: true, issues: [], checkedAt: new Date().toISOString() })
          : null,
        claimResultJson: JSON.stringify(claimResult),
      },
    });
    createdContentIds.push(contentId);

    if (!isTextOnly) {
      const taskId = `task-${nanoid(8)}`;
      await prisma.designTask.create({
        data: {
          id: taskId,
          workspaceId: params.workspaceId,
          brandId: params.brandId,
          campaignId: params.campaignId,
          contentItemId: contentId,
          assignedToName: "Bima (Designer)",
          briefJson: JSON.stringify({
            goal: c.designGoal || params.campaignTitle,
            keyMessage: c.title,
            onImageText: c.onImageText || `${params.campaignTitle} | KODE: ${params.voucherCode}`,
            sourceAssetNote: `Gunakan foto asli ${product?.name ?? "produk brand"} tanpa AI generatif.`,
            ratio: c.ratio || (c.platform === "tiktok" ? "9:16" : "4:5"),
            formatHint: c.platform === "instagram" ? "Wajib JPEG max 8 MB" : "MP4 / JPEG",
            forbiddenClaims,
          }),
          storyboardJson: c.storyboard ? JSON.stringify(c.storyboard) : null,
          targetRatio: c.ratio || (c.platform === "tiktok" ? "9:16" : "4:5"),
          targetPlatform: c.platform,
          currentVersion: 0,
          status: "MENUNGGU_DESIGN",
          deadline: new Date(Date.now() + 8 * 3600 * 1000).toISOString(),
        },
      });
      createdDesignTaskIds.push(taskId);
    }
  }

  await prisma.campaign.update({
    where: { id: params.campaignId },
    data: {
      title: params.campaignTitle,
      quota: params.quota,
      periodDays: params.periodDays,
      budgetIdr: params.budgetIdr,
      status: "PRODUKSI",
      planSummaryJson: JSON.stringify(params.planSummary),
    },
  });

  await recordAuditLog({
    workspaceId: params.workspaceId,
    brandId: params.brandId,
    actorName: params.actorName,
    actorRole: params.actorRoles[0] ?? "MARKETER",
    action: "AGENT_GENERATED_CAMPAIGN_ASSETS",
    entityType: "CAMPAIGN",
    entityId: params.campaignId,
    metadata: {
      createdContentIds,
      createdDesignTaskIds,
      landingPageSlug: slug,
    },
  });

  return {
    createdContentIds,
    createdDesignTaskIds,
    landingPageId: lpId,
    landingPageSlug: slug,
  };
}

export async function publishLandingPage(params: {
  workspaceId?: string;
  brandId?: string;
  landingPageId: string;
  publish: boolean;
  actorName: string;
  actorRoles: MemberRole[];
  baseUrl?: string;
}) {
  if (!canApprove(params.actorRoles)) {
    return { ok: false as const, statusCode: 403, error: "Hanya Owner/Approver yang boleh mempublikasikan landing page." };
  }

  const wsId = params.workspaceId ?? DEMO_IDS.workspaceId;
  const bId = params.brandId ?? DEMO_IDS.brandId;
  const lp = await prisma.landingPage.findUnique({ where: { id: params.landingPageId } });
  if (!lp || lp.workspaceId !== wsId || lp.brandId !== bId) {
    return { ok: false as const, statusCode: 404, error: "Landing page tidak ditemukan." };
  }

  const origin = params.baseUrl || process.env.APP_URL || "http://localhost:3000";
  const url = `${origin}/p/${lp.slug}?utm_source=${lp.utmSource}&utm_campaign=${lp.utmCampaign}`;
  const qrSvg = await QRCode.toString(url, { type: "svg", margin: 1, width: 180 });

  await prisma.landingPage.update({
    where: { id: lp.id },
    data: { isPublished: params.publish, qrSvg },
  });

  await recordAuditLog({
    workspaceId: wsId,
    brandId: bId,
    actorName: params.actorName,
    actorRole: params.actorRoles[0] ?? "APPROVER",
    action: params.publish ? "LANDING_PAGE_PUBLISHED" : "LANDING_PAGE_UNPUBLISHED",
    entityType: "LANDING_PAGE",
    entityId: lp.id,
    metadata: { slug: lp.slug },
  });

  return { ok: true as const, qrSvg };
}

export async function getPublicLandingPageBySlug(slug: string, incrementClick: boolean) {
  await ensureDemoSeeded();
  const lp = await prisma.landingPage.findUnique({ where: { slug } });
  if (!lp) return null;

  if (incrementClick) {
    await prisma.landingPage.update({
      where: { id: lp.id },
      data: { clickCount: lp.clickCount + 1 },
    });
  }

  const [brand, product] = await Promise.all([
    prisma.brand.findUnique({ where: { id: lp.brandId } }),
    prisma.product.findUnique({ where: { id: lp.productId } }),
  ]);

  return {
    landingPage: {
      id: lp.id,
      slug: lp.slug,
      title: lp.title,
      promoPriceIdr: lp.promoPriceIdr,
      promoTerms: lp.promoTerms,
      quota: lp.quota,
      voucherCode: lp.voucherCode,
      whatsappNumber: lp.whatsappNumber,
      utmSource: lp.utmSource,
      utmCampaign: lp.utmCampaign,
      isPublished: lp.isPublished,
      clickCount: incrementClick ? lp.clickCount + 1 : lp.clickCount,
    },
    brandName: brand?.name ?? "Kopi Senja Bogor",
    brandRegion: brand?.region ?? "Bogor",
    productName: product?.name ?? "Kopi Susu Gula Aren",
    normalPriceIdr: product?.priceIdr ?? 20000,
  };
}

export async function capturePublicLead(params: {
  slug: string;
  name: string;
  contact: string;
  productInterest: string;
  utmSource: string;
  utmContent: string;
  consentContacted: boolean;
}) {
  if (!params.consentContacted) {
    return { ok: false as const, statusCode: 400, error: "Persetujuan untuk dihubungi wajib dicentang." };
  }

  const lp = await prisma.landingPage.findUnique({ where: { slug: params.slug } });
  if (!lp) {
    return { ok: false as const, statusCode: 404, error: "Halaman promo tidak ditemukan." };
  }

  const lead = await prisma.lead.create({
    data: {
      id: `lead-${nanoid(8)}`,
      workspaceId: lp.workspaceId,
      brandId: lp.brandId,
      landingPageId: lp.id,
      name: params.name,
      contact: params.contact,
      productInterest: params.productInterest,
      utmSource: params.utmSource || lp.utmSource,
      utmContent: params.utmContent || "landing-form",
      consentContacted: true,
    },
  });

  await recordAuditLog({
    workspaceId: lp.workspaceId,
    brandId: lp.brandId,
    actorName: params.name,
    actorRole: "MARKETER",
    action: "PUBLIC_LEAD_CAPTURED",
    entityType: "LEAD",
    entityId: lead.id,
    metadata: { utmSource: lead.utmSource, slug: lp.slug },
  });

  return { ok: true as const, leadId: lead.id };
}

export async function runSevenDaySimulation(params: {
  workspaceId?: string;
  brandId?: string;
  campaignId?: string;
  actorName: string;
  actorRoles: MemberRole[];
}) {
  const wsId = params.workspaceId ?? DEMO_IDS.workspaceId;
  const bId = params.brandId ?? DEMO_IDS.brandId;
  const firstCamp = params.campaignId
    ? null
    : await prisma.campaign.findFirst({ where: { workspaceId: wsId, brandId: bId } });
  const cId = params.campaignId ?? firstCamp?.id ?? DEMO_IDS.campaignId;

  await prisma.metricSnapshot.deleteMany({
    where: { workspaceId: wsId, brandId: bId, campaignId: cId, simulated: true },
  });
  await prisma.insight.deleteMany({
    where: { workspaceId: wsId, brandId: bId, campaignId: cId, simulated: true },
  });

  const baseDates = [
    "2026-12-31",
    "2027-01-01",
    "2027-01-02",
    "2027-01-03",
    "2027-01-04",
    "2027-01-05",
    "2027-01-06",
  ];

  for (let i = 0; i < baseDates.length; i++) {
    const day = baseDates[i];
    await prisma.metricSnapshot.create({
      data: {
        id: `sim-ig-${wsId}-${cId}-${i}`,
        workspaceId: wsId,
        brandId: bId,
        campaignId: cId,
        platform: "instagram",
        snapshotDate: day,
        impressions: 620 + i * 110,
        clicks: 24 + i * 5,
        leadsCount: 2 + (i % 3),
        spendIdr: 55000,
        simulated: true,
        notes: "SIMULASI 7 hari berdasarkan estimasi CTR lokal.",
      },
    });
    await prisma.metricSnapshot.create({
      data: {
        id: `sim-tt-${wsId}-${cId}-${i}`,
        workspaceId: wsId,
        brandId: bId,
        campaignId: cId,
        platform: "tiktok",
        snapshotDate: day,
        impressions: 1100 + i * 140,
        clicks: 19 + i * 3,
        leadsCount: 1 + (i % 2),
        spendIdr: 0,
        simulated: true,
        notes: "SIMULASI 7 hari kanal TikTok Sandbox.",
      },
    });
  }

  const leadsActual = await prisma.lead.count({ where: { workspaceId: wsId, brandId: bId } });

  await prisma.insight.create({
    data: {
      id: `ins-${nanoid(8)}`,
      workspaceId: wsId,
      brandId: bId,
      campaignId: cId,
      factsJson: JSON.stringify([
        `Data simulasi 7 hari menunjukkan Instagram menghasilkan CTR lebih tinggi dibanding TikTok Sandbox.`,
        `Jumlah lead aktual yang masuk dari formulir landing page saat ini: ${leadsActual}.`,
      ]),
      hypothesesJson: JSON.stringify([
        "Dugaan: Hook mahasiswa Bogor dengan harga per cup Rp16.000 mendorong klik lebih tinggi pada jam 16.00-20.00 WIB.",
        "Dugaan: Penambahan kuota voucher dari 30 ke 45 masih aman terhadap stok harian 30 cup bila periode diperpanjang menjadi 4 hari.",
      ]),
      recommendedAction:
        "Ajukan propose_replan untuk menaikkan kuota bundle menjadi 45 voucher dan menggeser jam tayang utama ke 17.00 WIB (menunggu approval Owner).",
      simulated: true,
    },
  });

  await recordAuditLog({
    workspaceId: wsId,
    brandId: bId,
    actorName: params.actorName,
    actorRole: params.actorRoles[0] ?? "MARKETER",
    action: "ANALYTICS_SIMULATION_7D_RUN",
    entityType: "CAMPAIGN",
    entityId: cId,
  });
}

export async function proposeReplanIteration(params: {
  workspaceId?: string;
  brandId?: string;
  campaignId?: string;
  conversationId?: string;
  actorName: string;
  actorRoles: MemberRole[];
}) {
  const wsId = params.workspaceId ?? DEMO_IDS.workspaceId;
  const bId = params.brandId ?? DEMO_IDS.brandId;
  const firstCamp = params.campaignId
    ? null
    : await prisma.campaign.findFirst({ where: { workspaceId: wsId, brandId: bId } });
  const firstConv = params.conversationId
    ? null
    : await prisma.conversation.findFirst({ where: { workspaceId: wsId, brandId: bId } });
  const cId = params.campaignId ?? firstCamp?.id ?? DEMO_IDS.campaignId;
  const convId = params.conversationId ?? firstConv?.id ?? DEMO_IDS.conversationId;

  const camp = await prisma.campaign.findUnique({ where: { id: cId } });
  const oldQuota = String(camp?.quota ?? 30);

  const { change } = await proposeFieldChange({
    workspaceId: wsId,
    brandId: bId,
    campaignId: cId,
    conversationId: convId,
    entityType: "CAMPAIGN",
    entityId: cId,
    fieldName: "quota",
    oldValue: oldQuota,
    newValue: "45",
    proposedByName: params.actorName,
    proposedByRole: params.actorRoles[0] ?? "MARKETER",
  });

  await addConversationMessage({
    workspaceId: wsId,
    brandId: bId,
    conversationId: convId,
    senderType: "AGENT",
    senderName: "Showcaller",
    senderRole: null,
    body: "Berdasarkan hasil simulasi 7 hari, Showcaller mengusulkan iterasi penambahan kuota bundle dari 30 ke 45 voucher (propose_replan). Perubahan ini berhenti di gerbang approval Owner.",
    actionCards: [
      {
        id: `card-${nanoid(6)}`,
        kind: "PROPOSED_CHANGE",
        title: "Usulan Iterasi Campaign (propose_replan)",
        statusLabel: change.status,
        tone: "warn",
        proposedChangeId: change.id,
        details: [
          `Field: quota (${oldQuota} -> 45 voucher)`,
          "Berdasarkan simulasi 7 hari berlabel SIMULASI. Owner harus menyetujui sebelum diterapkan.",
        ],
      },
    ],
    agentRunId: null,
  });

  return change;
}

export async function updateBrandProfile(params: {
  workspaceId?: string;
  brandId?: string;
  name?: string;
  category?: string;
  region?: string;
  audience?: string;
  tone?: string;
  minMarginPct?: number;
  maxBudgetIdr?: number;
  forbiddenClaims?: string[];
  actorName: string;
  actorRoles: MemberRole[];
}) {
  if (!canManageWorkspace(params.actorRoles) && !params.actorRoles.includes("MARKETER")) {
    return { ok: false as const, statusCode: 403, error: "Peran Anda tidak diizinkan mengubah profil brand." };
  }
  const wsId = params.workspaceId ?? DEMO_IDS.workspaceId;
  const bId = params.brandId ?? DEMO_IDS.brandId;
  const brand = await prisma.brand.findUnique({ where: { id: bId } });
  if (!brand || brand.workspaceId !== wsId) {
    return { ok: false as const, statusCode: 404, error: "Brand tidak ditemukan." };
  }

  await prisma.brand.update({
    where: { id: bId },
    data: {
      name: params.name ?? brand.name,
      category: params.category ?? brand.category,
      region: params.region ?? brand.region,
      audience: params.audience ?? brand.audience,
      tone: params.tone ?? brand.tone,
      minMarginPct: params.minMarginPct ?? brand.minMarginPct,
      maxBudgetIdr: params.maxBudgetIdr ?? brand.maxBudgetIdr,
      forbiddenClaimsJson:
        params.forbiddenClaims !== undefined
          ? JSON.stringify(params.forbiddenClaims)
          : brand.forbiddenClaimsJson,
    },
  });

  await recordAuditLog({
    workspaceId: wsId,
    brandId: bId,
    actorName: params.actorName,
    actorRole: params.actorRoles[0] ?? "ADMIN",
    action: "BRAND_PROFILE_UPDATED",
    entityType: "BRAND",
    entityId: bId,
  });

  return { ok: true as const };
}

export async function createCampaignWithStarterItems(params: {
  workspaceId: string;
  brandId: string;
  title: string;
  briefText: string;
  budgetIdr: number | null;
  quota: number | null;
  periodDays: number | null;
  actorName: string;
  actorRoles: MemberRole[];
  baseUrl?: string;
}) {
  const brand = await prisma.brand.findUnique({ where: { id: params.brandId } });
  if (!brand || brand.workspaceId !== params.workspaceId) {
    return { ok: false as const, statusCode: 404, error: "Brand tidak ditemukan." };
  }

  const product = await prisma.product.findFirst({
    where: { workspaceId: params.workspaceId, brandId: params.brandId, isActive: true },
  });
  const accounts = await prisma.connectedAccount.findMany({
    where: { workspaceId: params.workspaceId, brandId: params.brandId },
  });
  const igAcc = accounts.find((a) => a.platform === "instagram");
  const waAcc = accounts.find((a) => a.platform === "whatsapp");

  const campaignId = `camp-${nanoid(8)}`;
  const convId = `conv-${nanoid(8)}`;
  const lpId = `lp-${nanoid(8)}`;
  const slug = `promo-${nanoid(6).toLowerCase()}`;
  const origin = params.baseUrl || process.env.APP_URL || "http://localhost:3000";
  const landingUrl = `${origin}/p/${slug}?utm_source=instagram&utm_campaign=${slug}`;
  const qrSvg = await QRCode.toString(landingUrl, { type: "svg", margin: 1, width: 180 });

  await prisma.campaign.create({
    data: {
      id: campaignId,
      workspaceId: params.workspaceId,
      brandId: params.brandId,
      title: params.title,
      briefText: params.briefText,
      goal: params.briefText,
      periodDays: params.periodDays,
      budgetIdr: params.budgetIdr,
      quota: params.quota,
      audience: brand.audience || "Pelanggan lokal",
      region: brand.region || "Indonesia",
      channelsJson: JSON.stringify(["instagram", "whatsapp"]),
      status: "DRAFT_BRIEF",
      createdBy: params.actorName,
    },
  });

  await prisma.landingPage.create({
    data: {
      id: lpId,
      workspaceId: params.workspaceId,
      brandId: params.brandId,
      campaignId,
      slug,
      title: params.title,
      productId: product?.id ?? "none",
      promoPriceIdr: product ? product.priceIdr : 0,
      promoTerms: params.briefText,
      quota: params.quota ?? 30,
      voucherCode: `SC${nanoid(5).toUpperCase()}`,
      whatsappNumber: "6281200000000",
      utmSource: "instagram",
      utmCampaign: slug,
      qrSvg,
      isPublished: false,
      clickCount: 0,
    },
  });

  const igContentId = `cnt-${nanoid(8)}`;
  const igCopy = product
    ? `${params.title} dari ${brand.name}. Harga produk ${product.name} Rp${product.priceIdr.toLocaleString("id-ID").replace(/,/g, ".")}. Klaim lewat tautan resmi.`
    : `${params.title} dari ${brand.name}.`;
  const igHash = computeContentVersionHash({
    assetVersion: 0,
    copyText: igCopy,
    targetAccountId: igAcc?.id ?? null,
    scheduledAt: new Date(Date.now() + 86400000).toISOString(),
    landingPageId: lpId,
    maxBudgetIdr: params.budgetIdr ?? 0,
  });

  await prisma.contentItem.create({
    data: {
      id: igContentId,
      workspaceId: params.workspaceId,
      brandId: params.brandId,
      campaignId,
      title: `IG Feed: ${params.title}`,
      platform: "instagram",
      format: "image_post",
      copyText: igCopy,
      hooksJson: JSON.stringify([`Promo terbaru ${brand.name}`, params.title]),
      ctaText: brand.defaultCta || "Klaim Voucher di Link Bio",
      targetAccountId: igAcc?.id ?? null,
      scheduledAt: new Date(Date.now() + 86400000).toISOString(),
      landingPageId: lpId,
      maxBudgetIdr: params.budgetIdr ?? 0,
      version: 1,
      versionHash: igHash,
      status: "MENUNGGU_DESIGN",
    },
  });

  await prisma.designTask.create({
    data: {
      id: `task-${nanoid(8)}`,
      workspaceId: params.workspaceId,
      brandId: params.brandId,
      campaignId,
      contentItemId: igContentId,
      assignedToName: "Designer Tim",
      briefJson: JSON.stringify({
        goal: params.title,
        keyMessage: params.briefText,
        onImageText: params.title,
        sourceAssetNote: "Gunakan foto asli produk brand dengan pencahayaan bersih.",
        ratio: "4:5 (1080x1350 px, wajib JPEG untuk Instagram)",
        formatHint: "JPEG max 8 MB",
        forbiddenClaims: parseJson<string[]>(brand.forbiddenClaimsJson, []),
      }),
      targetRatio: "4:5",
      targetPlatform: "instagram",
      currentVersion: 0,
      status: "MENUNGGU_DESIGN",
      deadline: new Date(Date.now() + 43200000).toISOString(),
    },
  });

  const waContentId = `cnt-${nanoid(8)}`;
  const waCopy = `Halo pelanggan ${brand.name}! ${params.title}. ${params.briefText}`;
  const waHash = computeContentVersionHash({
    assetVersion: 0,
    copyText: waCopy,
    targetAccountId: waAcc?.id ?? null,
    scheduledAt: new Date(Date.now() + 90000000).toISOString(),
    landingPageId: lpId,
    maxBudgetIdr: 0,
  });

  await prisma.contentItem.create({
    data: {
      id: waContentId,
      workspaceId: params.workspaceId,
      brandId: params.brandId,
      campaignId,
      title: `WhatsApp Broadcast: ${params.title}`,
      platform: "whatsapp",
      format: "text_broadcast",
      copyText: waCopy,
      hooksJson: JSON.stringify([params.title]),
      ctaText: "Balas atau klik tautan promo",
      targetAccountId: waAcc?.id ?? null,
      scheduledAt: new Date(Date.now() + 90000000).toISOString(),
      landingPageId: lpId,
      maxBudgetIdr: 0,
      version: 1,
      versionHash: waHash,
      status: "MENUNGGU_APPROVAL",
      qcResultJson: JSON.stringify({ passed: true, issues: [], checkedAt: new Date().toISOString() }),
      claimResultJson: JSON.stringify({ passed: true, flags: [], checkedAt: new Date().toISOString() }),
    },
  });

  await prisma.conversation.create({
    data: {
      id: convId,
      workspaceId: params.workspaceId,
      brandId: params.brandId,
      campaignId,
      title: params.title,
    },
  });

  await prisma.message.create({
    data: {
      id: `msg-${nanoid(8)}`,
      workspaceId: params.workspaceId,
      brandId: params.brandId,
      conversationId: convId,
      senderType: "AGENT",
      senderName: "Showcaller",
      senderRole: null,
      body: `Thread "${params.title}" siap. Kirim brief promo (misal diskon, bundle, kuota, dan durasi hari) agar Showcaller dapat mengecek margin serta kapasitas produk Anda.`,
      actionCardsJson: "[]",
    },
  });

  await recordAuditLog({
    workspaceId: params.workspaceId,
    brandId: params.brandId,
    actorName: params.actorName,
    actorRole: params.actorRoles[0] ?? "MARKETER",
    action: "CAMPAIGN_CREATED",
    entityType: "CAMPAIGN",
    entityId: campaignId,
    metadata: { title: params.title },
  });

  return { ok: true as const, campaignId, conversationId: convId };
}

export async function upsertProduct(params: {
  workspaceId?: string;
  brandId?: string;
  productId?: string;
  name: string;
  priceIdr: number;
  hppIdr: number | null;
  stock: number | null;
  dailyCapacity: number | null;
  promoTerms: string;
  actorName: string;
  actorRoles: MemberRole[];
}) {
  if (params.actorRoles.includes("DESIGNER") && params.actorRoles.length === 1) {
    return { ok: false as const, statusCode: 403, error: "Designer tidak berwenang mengubah harga atau HPP katalog." };
  }
  const wsId = params.workspaceId ?? DEMO_IDS.workspaceId;
  const bId = params.brandId ?? DEMO_IDS.brandId;

  if (params.productId) {
    const existing = await prisma.product.findUnique({ where: { id: params.productId } });
    if (!existing || existing.workspaceId !== wsId || existing.brandId !== bId) {
      return { ok: false as const, statusCode: 404, error: "Produk tidak ditemukan." };
    }
    await prisma.product.update({
      where: { id: params.productId },
      data: {
        name: params.name,
        priceIdr: params.priceIdr,
        hppIdr: params.hppIdr,
        stock: params.stock,
        dailyCapacity: params.dailyCapacity,
        promoTerms: params.promoTerms,
      },
    });
  } else {
    await prisma.product.create({
      data: {
        id: `prod-${nanoid(8)}`,
        workspaceId: wsId,
        brandId: bId,
        name: params.name,
        priceIdr: params.priceIdr,
        hppIdr: params.hppIdr,
        stock: params.stock,
        dailyCapacity: params.dailyCapacity,
        transactionFeeIdr: 0,
        description: params.name,
        promoTerms: params.promoTerms,
        isActive: true,
      },
    });
  }

  await recordAuditLog({
    workspaceId: wsId,
    brandId: bId,
    actorName: params.actorName,
    actorRole: params.actorRoles[0] ?? "MARKETER",
    action: "PRODUCT_UPSERTED",
    entityType: "PRODUCT",
    entityId: params.productId ?? "new",
    metadata: { name: params.name },
  });

  return { ok: true as const };
}

export async function deleteProduct(params: {
  workspaceId?: string;
  brandId?: string;
  productId: string;
  actorName: string;
  actorRoles: MemberRole[];
}) {
  if (!canViewSensitiveFinance(params.actorRoles)) {
    return {
      ok: false as const,
      statusCode: 403,
      error: "Peran Designer tidak diizinkan menghapus produk katalog.",
    };
  }
  const wsId = params.workspaceId ?? DEMO_IDS.workspaceId;
  const bId = params.brandId ?? DEMO_IDS.brandId;

  const existing = await prisma.product.findUnique({ where: { id: params.productId } });
  if (!existing || existing.workspaceId !== wsId || existing.brandId !== bId) {
    return { ok: false as const, statusCode: 404, error: "Produk tidak ditemukan." };
  }

  await prisma.product.delete({ where: { id: existing.id } });

  await recordAuditLog({
    workspaceId: wsId,
    brandId: bId,
    actorName: params.actorName,
    actorRole: params.actorRoles[0] ?? "MARKETER",
    action: "PRODUCT_DELETED",
    entityType: "PRODUCT",
    entityId: existing.id,
    metadata: { name: existing.name },
  });

  return { ok: true as const };
}

export async function updateCampaignStatus(params: {
  workspaceId?: string;
  brandId?: string;
  campaignId: string;
  status: CampaignStatus;
  actorName: string;
  actorRoles: MemberRole[];
}) {
  if (!canViewSensitiveFinance(params.actorRoles)) {
    return {
      ok: false as const,
      statusCode: 403,
      error: "Peran Designer tidak diizinkan mengubah status campaign.",
    };
  }
  const wsId = params.workspaceId ?? DEMO_IDS.workspaceId;
  const bId = params.brandId ?? DEMO_IDS.brandId;

  const camp = await prisma.campaign.findUnique({ where: { id: params.campaignId } });
  if (!camp || camp.workspaceId !== wsId || camp.brandId !== bId) {
    return { ok: false as const, statusCode: 404, error: "Campaign tidak ditemukan." };
  }

  await prisma.campaign.update({
    where: { id: camp.id },
    data: { status: params.status },
  });

  await recordAuditLog({
    workspaceId: wsId,
    brandId: bId,
    actorName: params.actorName,
    actorRole: params.actorRoles[0] ?? "MARKETER",
    action: "CAMPAIGN_STATUS_UPDATED",
    entityType: "CAMPAIGN",
    entityId: camp.id,
    metadata: { previousStatus: camp.status, nextStatus: params.status },
  });

  return { ok: true as const };
}

export async function toggleConnectedAccount(params: {
  workspaceId?: string;
  brandId?: string;
  accountId: string;
  connect: boolean;
  actorName: string;
  actorRoles: MemberRole[];
}) {
  if (!canManageWorkspace(params.actorRoles) && !params.actorRoles.includes("APPROVER")) {
    return { ok: false as const, statusCode: 403, error: "Hanya Admin/Owner yang dapat mengelola koneksi akun." };
  }
  const wsId = params.workspaceId ?? DEMO_IDS.workspaceId;
  const bId = params.brandId ?? DEMO_IDS.brandId;

  const acc = await prisma.connectedAccount.findUnique({ where: { id: params.accountId } });
  if (!acc || acc.workspaceId !== wsId || acc.brandId !== bId) {
    return { ok: false as const, statusCode: 404, error: "Akun tidak ditemukan." };
  }

  await prisma.connectedAccount.update({
    where: { id: acc.id },
    data: { isConnected: params.connect },
  });

  await recordAuditLog({
    workspaceId: wsId,
    brandId: bId,
    actorName: params.actorName,
    actorRole: params.actorRoles[0] ?? "ADMIN",
    action: params.connect ? "ACCOUNT_CONNECTED" : "ACCOUNT_DISCONNECTED",
    entityType: "CONNECTED_ACCOUNT",
    entityId: acc.id,
    metadata: { platform: acc.platform, handle: acc.accountHandle },
  });

  return { ok: true as const };
}

const DEFAULT_CHANNEL_SCOPES: Record<"instagram" | "threads" | "tiktok" | "whatsapp", string> = {
  instagram: "pages_show_list, instagram_content_publish",
  threads: "threads_basic, threads_content_publish",
  tiktok: "video.upload (sandbox)",
  whatsapp: "whatsapp_business_messaging",
};

export async function createConnectedAccount(params: {
  workspaceId?: string;
  brandId?: string;
  platform: "instagram" | "threads" | "tiktok" | "whatsapp";
  accountHandle: string;
  mode: IntegrationMode;
  accessScope?: string;
  isConnected?: boolean;
  actorName: string;
  actorRoles: MemberRole[];
}) {
  if (
    !canManageWorkspace(params.actorRoles) &&
    !params.actorRoles.includes("APPROVER") &&
    !params.actorRoles.includes("MARKETER")
  ) {
    return {
      ok: false as const,
      statusCode: 403,
      error: "Peran Designer tidak diizinkan menambah kanal brand.",
    };
  }

  const normalizedHandle = params.accountHandle.trim();
  if (normalizedHandle.length < 2) {
    return {
      ok: false as const,
      statusCode: 400,
      error: "Handle atau nomor kanal minimal 2 karakter.",
    };
  }

  const wsId = params.workspaceId ?? DEMO_IDS.workspaceId;
  const bId = params.brandId ?? DEMO_IDS.brandId;

  const existing = await prisma.connectedAccount.findMany({
    where: { workspaceId: wsId, brandId: bId, platform: params.platform },
  });
  if (existing.some((a) => a.accountHandle.toLowerCase() === normalizedHandle.toLowerCase())) {
    return {
      ok: false as const,
      statusCode: 409,
      error: "Kanal dengan handle tersebut sudah terdaftar.",
    };
  }

  const scope = params.accessScope?.trim() || DEFAULT_CHANNEL_SCOPES[params.platform];
  const created = await prisma.connectedAccount.create({
    data: {
      id: `acc-${nanoid(8)}`,
      workspaceId: wsId,
      brandId: bId,
      platform: params.platform,
      accountHandle: normalizedHandle,
      mode: params.mode,
      accessScope: scope,
      isConnected: params.isConnected ?? true,
    },
  });

  await recordAuditLog({
    workspaceId: wsId,
    brandId: bId,
    actorName: params.actorName,
    actorRole: params.actorRoles[0] ?? "MARKETER",
    action: "ACCOUNT_ADDED",
    entityType: "CONNECTED_ACCOUNT",
    entityId: created.id,
    metadata: { platform: params.platform, handle: normalizedHandle, mode: params.mode },
  });

  return { ok: true as const, accountId: created.id };
}

export async function inviteMember(params: {
  workspaceId?: string;
  brandId?: string;
  email: string;
  fullName: string;
  roles: MemberRole[];
  actorName: string;
  actorRoles: MemberRole[];
}) {
  if (!canManageWorkspace(params.actorRoles)) {
    return {
      ok: false as const,
      statusCode: 403,
      error: "Hanya Admin yang dapat mengundang anggota workspace.",
    };
  }
  const wsId = params.workspaceId ?? DEMO_IDS.workspaceId;
  const bId = params.brandId ?? DEMO_IDS.brandId;
  const normalizedEmail = params.email.trim().toLowerCase();
  const normalizedName = params.fullName.trim();

  const existingActive = await prisma.membership.findFirst({
    where: {
      workspaceId: wsId,
      userEmail: normalizedEmail,
      status: "ACTIVE",
    },
  });
  if (existingActive) {
    return {
      ok: false as const,
      statusCode: 409,
      error: "Email ini sudah terdaftar sebagai anggota aktif di workspace ini.",
    };
  }

  let user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (!user) {
    user = await prisma.user.create({
      data: {
        id: `usr-${nanoid(8)}`,
        email: normalizedEmail,
        fullName: normalizedName,
        passwordHash: null,
      },
    });
  }

  const membership = await prisma.membership.create({
    data: {
      id: `mem-${nanoid(8)}`,
      workspaceId: wsId,
      userId: user.id,
      userName: normalizedName,
      userEmail: user.email,
      rolesJson: JSON.stringify(params.roles),
      status: "ACTIVE",
    },
  });

  await recordAuditLog({
    workspaceId: wsId,
    brandId: bId,
    actorName: params.actorName,
    actorRole: params.actorRoles[0] ?? "ADMIN",
    action: "MEMBER_INVITED",
    entityType: "MEMBERSHIP",
    entityId: membership.id,
    metadata: { email: user.email, roles: params.roles },
  });

  return {
    ok: true as const,
    membershipId: membership.id,
    userId: user.id,
    email: user.email,
    fullName: normalizedName,
    workspaceId: wsId,
    brandId: bId,
    hasPassword: Boolean(user.passwordHash),
  };
}

export async function revokeMembership(params: {
  workspaceId?: string;
  brandId?: string;
  membershipId: string;
  actorUserId?: string;
  actorName: string;
  actorRoles: MemberRole[];
}) {
  if (!canManageWorkspace(params.actorRoles)) {
    return { ok: false as const, statusCode: 403, error: "Hanya Admin yang dapat mencabut akses anggota." };
  }
  const wsId = params.workspaceId ?? DEMO_IDS.workspaceId;
  const bId = params.brandId ?? DEMO_IDS.brandId;

  const mem = await prisma.membership.findUnique({ where: { id: params.membershipId } });
  if (!mem || mem.workspaceId !== wsId) {
    return { ok: false as const, statusCode: 404, error: "Keanggotaan tidak ditemukan." };
  }
  if (mem.id === "mem-owner" || (params.actorUserId && mem.userId === params.actorUserId)) {
    return {
      ok: false as const,
      statusCode: 400,
      error: "Anda tidak dapat mencabut akses akun Anda sendiri.",
    };
  }

  await prisma.membership.update({
    where: { id: mem.id },
    data: { status: "REVOKED" },
  });

  await recordAuditLog({
    workspaceId: wsId,
    brandId: bId,
    actorName: params.actorName,
    actorRole: params.actorRoles[0] ?? "ADMIN",
    action: "MEMBER_ACCESS_REVOKED",
    entityType: "MEMBERSHIP",
    entityId: mem.id,
    metadata: { userEmail: mem.userEmail },
  });

  return { ok: true as const };
}

export async function updateMembershipRoles(params: {
  workspaceId?: string;
  brandId?: string;
  membershipId: string;
  roles: MemberRole[];
  actorUserId?: string;
  actorName: string;
  actorRoles: MemberRole[];
}) {
  if (!canManageWorkspace(params.actorRoles)) {
    return {
      ok: false as const,
      statusCode: 403,
      error: "Hanya Admin yang dapat mengubah peran anggota.",
    };
  }
  const wsId = params.workspaceId ?? DEMO_IDS.workspaceId;
  const bId = params.brandId ?? DEMO_IDS.brandId;

  const mem = await prisma.membership.findUnique({ where: { id: params.membershipId } });
  if (!mem || mem.workspaceId !== wsId) {
    return { ok: false as const, statusCode: 404, error: "Keanggotaan tidak ditemukan." };
  }
  if (mem.status !== "ACTIVE") {
    return {
      ok: false as const,
      statusCode: 400,
      error: "Peran hanya dapat diubah untuk anggota berstatus ACTIVE.",
    };
  }
  if (
    params.actorUserId &&
    mem.userId === params.actorUserId &&
    !params.roles.includes("ADMIN")
  ) {
    return {
      ok: false as const,
      statusCode: 400,
      error: "Anda tidak dapat menghapus peran ADMIN dari akun Anda sendiri.",
    };
  }

  await prisma.membership.update({
    where: { id: mem.id },
    data: { rolesJson: JSON.stringify(params.roles) },
  });

  await recordAuditLog({
    workspaceId: wsId,
    brandId: bId,
    actorName: params.actorName,
    actorRole: params.actorRoles[0] ?? "ADMIN",
    action: "MEMBER_ROLES_UPDATED",
    entityType: "MEMBERSHIP",
    entityId: mem.id,
    metadata: { userEmail: mem.userEmail, roles: params.roles },
  });

  return { ok: true as const };
}

export async function isMemberActive(workspaceId: string, userId: string): Promise<boolean> {
  const mem = await prisma.membership.findFirst({
    where: { workspaceId, userId, status: "ACTIVE" },
  });
  return Boolean(mem);
}

async function provisionUserWorkspace(params: {
  email: string;
  passwordHash: string | null;
  fullName: string;
  workspaceName: string;
  brandName: string;
}) {
  const userId = `usr-${nanoid(8)}`;
  const workspaceId = `ws-${nanoid(8)}`;
  const brandId = `brand-${nanoid(8)}`;
  const roles: MemberRole[] = ["ADMIN", "APPROVER", "MARKETER"];

  await prisma.user.create({
    data: {
      id: userId,
      email: params.email,
      fullName: params.fullName,
      passwordHash: params.passwordHash,
    },
  });

  await prisma.workspace.create({
    data: { id: workspaceId, name: params.workspaceName, isDemo: false, createdBy: userId },
  });

  await prisma.membership.create({
    data: {
      id: `mem-${nanoid(8)}`,
      workspaceId,
      userId,
      userName: params.fullName,
      userEmail: params.email,
      rolesJson: JSON.stringify(roles),
      status: "ACTIVE",
    },
  });

  await prisma.brand.create({
    data: {
      id: brandId,
      workspaceId,
      name: params.brandName,
      category: "UMKM Lokal",
      description: `Profil awal ${params.brandName}.`,
      audience: "Pelanggan lokal",
      region: "Indonesia",
      tone: "Hangat, jelas, dan jujur",
      minMarginPct: 30,
      maxBudgetIdr: 500000,
    },
  });

  const handleSlug = params.brandName.toLowerCase().replace(/[^a-z0-9]/g, "") || "brand";
  const starterAccounts = [
    {
      platform: "instagram",
      handle: `@${handleSlug}`,
      mode: "SANDBOX",
      scope: "Hubungkan akun profesional atau gunakan Export Paket Konten.",
    },
    {
      platform: "threads",
      handle: `@${handleSlug}`,
      mode: "SANDBOX",
      scope: "Hubungkan akun Threads Tester atau Export.",
    },
    {
      platform: "tiktok",
      handle: `@${handleSlug}`,
      mode: "SANDBOX",
      scope: "Mode Sandbox lokal; publish publik butuh audit TikTok API.",
    },
    {
      platform: "whatsapp",
      handle: "+62812-0000-0000",
      mode: "SANDBOX",
      scope: "Broadcast WhatsApp Business & pencatatan opt-in pelanggan.",
    },
  ];

  for (const acc of starterAccounts) {
    await prisma.connectedAccount.create({
      data: {
        id: `acc-${nanoid(8)}`,
        workspaceId,
        brandId,
        platform: acc.platform,
        accountHandle: acc.handle,
        mode: acc.mode,
        accessScope: acc.scope,
        isConnected: false,
      },
    });
  }

  const campaignId = `camp-${nanoid(8)}`;
  await prisma.campaign.create({
    data: {
      id: campaignId,
      workspaceId,
      brandId,
      title: `Campaign Pertama ${params.brandName}`,
      briefText: "Siap menerima brief campaign pertama Anda.",
      status: "DRAFT_BRIEF",
      createdBy: params.fullName,
    },
  });

  const convId = `conv-${nanoid(8)}`;
  await prisma.conversation.create({
    data: {
      id: convId,
      workspaceId,
      brandId,
      campaignId,
      title: `Campaign Pertama ${params.brandName}`,
    },
  });

  await prisma.message.create({
    data: {
      id: `msg-${nanoid(8)}`,
      workspaceId,
      brandId,
      conversationId: convId,
      senderType: "AGENT",
      senderName: "Showcaller",
      senderRole: null,
      body: `Selamat datang di ruang kendali ${params.brandName}. Langkah pertama: tambahkan produk beserta harga jual, HPP, stok, dan kapasitas harian di tab Brand & Katalog, lalu kirim brief campaign di sini.`,
      actionCardsJson: "[]",
    },
  });

  return { id: userId, email: params.email, fullName: params.fullName, workspaceId, brandId, roles };
}

export async function registerUserWithWorkspace(params: {
  email: string;
  password: string;
  fullName: string;
  workspaceName: string;
  brandName: string;
}) {
  const normalizedEmail = params.email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) {
    return { ok: false as const, statusCode: 409, error: "Email sudah terdaftar." };
  }

  const passwordHash = await bcrypt.hash(params.password, 10);
  const user = await provisionUserWorkspace({
    email: normalizedEmail,
    passwordHash,
    fullName: params.fullName,
    workspaceName: params.workspaceName,
    brandName: params.brandName,
  });

  return {
    ok: true as const,
    user,
  };
}

export async function findOrCreateGoogleUser(params: {
  email: string;
  fullName: string;
}) {
  const normalizedEmail = params.email.trim().toLowerCase();
  const displayName = params.fullName.trim() || normalizedEmail.split("@")[0] || "Pengguna";

  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) {
    const membership = await prisma.membership.findFirst({
      where: { userId: existing.id, status: "ACTIVE" },
    });
    if (!membership) {
      return {
        ok: false as const,
        code: "account_revoked",
        error: "Akses workspace Anda telah dicabut atau belum aktif.",
      };
    }

    const brand = await prisma.brand.findFirst({
      where: { workspaceId: membership.workspaceId },
    });
    if (!brand) {
      return {
        ok: false as const,
        code: "oauth_failed",
        error: "Brand workspace tidak ditemukan.",
      };
    }

    const roles = parseJson<MemberRole[]>(membership.rolesJson, ["MARKETER"]);
    await recordAuditLog({
      workspaceId: membership.workspaceId,
      brandId: brand.id,
      actorName: existing.fullName,
      actorRole: roles[0] ?? "ADMIN",
      action: "USER_LOGIN_GOOGLE",
      entityType: "USER",
      entityId: existing.id,
      metadata: { email: normalizedEmail },
    });

    return {
      ok: true as const,
      isNewUser: false,
      user: {
        id: existing.id,
        email: existing.email,
        fullName: existing.fullName,
        workspaceId: membership.workspaceId,
        brandId: brand.id,
        roles,
      },
    };
  }

  const baseName = displayName.split(/\s+/)[0] || "Tim";
  const user = await provisionUserWorkspace({
    email: normalizedEmail,
    passwordHash: null,
    fullName: displayName,
    workspaceName: `${baseName} Studio`,
    brandName: `${baseName} Brand`,
  });

  await recordAuditLog({
    workspaceId: user.workspaceId,
    brandId: user.brandId,
    actorName: user.fullName,
    actorRole: user.roles[0] ?? "ADMIN",
    action: "USER_REGISTERED_GOOGLE",
    entityType: "USER",
    entityId: user.id,
    metadata: { email: normalizedEmail },
  });

  return {
    ok: true as const,
    isNewUser: true,
    user,
  };
}

export async function authenticateUser(email: string, password: string) {
  const normalized = email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email: normalized } });
  if (!user) {
    return { ok: false as const, error: "Email atau password salah." };
  }
  if (!user.passwordHash) {
    return {
      ok: false as const,
      error: "Akun ini terdaftar lewat Google. Silakan masuk dengan tombol Google.",
    };
  }
  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) {
    return { ok: false as const, error: "Email atau password salah." };
  }

  const membership = await prisma.membership.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
  });
  if (!membership) {
    return { ok: false as const, error: "Akses workspace Anda telah dicabut atau belum aktif." };
  }

  const brand = await prisma.brand.findFirst({ where: { workspaceId: membership.workspaceId } });
  if (!brand) {
    return { ok: false as const, error: "Brand workspace tidak ditemukan." };
  }

  return {
    ok: true as const,
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      workspaceId: membership.workspaceId,
      brandId: brand.id,
      roles: parseJson<MemberRole[]>(membership.rolesJson, ["MARKETER"]),
    },
  };
}

export async function getInviteDetails(token: string) {
  const payload = verifyInviteToken(token);
  if (!payload) {
    return {
      ok: false as const,
      statusCode: 400,
      error: "Link undangan tidak valid atau sudah kedaluwarsa.",
    };
  }

  const [membership, workspace, brand, user] = await Promise.all([
    prisma.membership.findUnique({ where: { id: payload.membershipId } }),
    prisma.workspace.findUnique({ where: { id: payload.workspaceId } }),
    prisma.brand.findUnique({ where: { id: payload.brandId } }),
    prisma.user.findUnique({ where: { id: payload.userId } }),
  ]);

  if (
    !membership ||
    !workspace ||
    !brand ||
    !user ||
    membership.workspaceId !== payload.workspaceId ||
    membership.userId !== payload.userId
  ) {
    return {
      ok: false as const,
      statusCode: 404,
      error: "Data undangan workspace tidak ditemukan.",
    };
  }

  if (membership.status !== "ACTIVE") {
    return {
      ok: false as const,
      statusCode: 403,
      error: "Undangan ini sudah dicabut oleh Admin workspace.",
    };
  }

  return {
    ok: true as const,
    invite: {
      membershipId: membership.id,
      workspaceId: workspace.id,
      workspaceName: workspace.name,
      brandId: brand.id,
      brandName: brand.name,
      email: user.email,
      fullName: membership.userName || user.fullName,
      roles: parseJson<MemberRole[]>(membership.rolesJson, ["MARKETER"]),
      hasPassword: Boolean(user.passwordHash),
      expiresAt: new Date(payload.exp).toISOString(),
    },
  };
}

export async function acceptWorkspaceInvite(params: {
  token: string;
  password: string;
  fullName?: string;
}) {
  const details = await getInviteDetails(params.token);
  if (!details.ok) {
    return details;
  }

  const { invite } = details;
  const user = await prisma.user.findUnique({ where: { email: invite.email } });
  if (!user) {
    return {
      ok: false as const,
      statusCode: 404,
      error: "Akun undangan tidak ditemukan.",
    };
  }

  let resolvedName = user.fullName || invite.fullName;

  if (!user.passwordHash) {
    const pw = params.password;
    if (pw.length < 8 || !/[a-zA-Z]/.test(pw) || !/[0-9]/.test(pw)) {
      return {
        ok: false as const,
        statusCode: 400,
        error: "Password minimal 8 karakter serta mengandung huruf dan angka.",
      };
    }

    const trimmedName = params.fullName?.trim();
    if (trimmedName && trimmedName.length >= 2) {
      resolvedName = trimmedName;
    }

    const passwordHash = await bcrypt.hash(pw, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        fullName: resolvedName,
      },
    });

    if (trimmedName && trimmedName.length >= 2) {
      await prisma.membership.update({
        where: { id: invite.membershipId },
        data: { userName: resolvedName },
      });
    }
  } else {
    const match = await bcrypt.compare(params.password, user.passwordHash);
    if (!match) {
      return {
        ok: false as const,
        statusCode: 401,
        error:
          "Password akun Anda salah. Masukkan password akun Showcaller Anda yang sudah terdaftar.",
      };
    }
  }

  await recordAuditLog({
    workspaceId: invite.workspaceId,
    brandId: invite.brandId,
    actorName: resolvedName,
    actorRole: invite.roles[0] ?? "MARKETER",
    action: "MEMBER_INVITE_ACCEPTED",
    entityType: "MEMBERSHIP",
    entityId: invite.membershipId,
    metadata: { email: user.email, roles: invite.roles },
  });

  return {
    ok: true as const,
    user: {
      id: user.id,
      email: user.email,
      fullName: resolvedName,
      workspaceId: invite.workspaceId,
      brandId: invite.brandId,
      roles: invite.roles,
    },
  };
}

export async function listUserWorkspaces(userId: string) {
  const memberships = await prisma.membership.findMany({
    where: { userId, status: "ACTIVE" },
    orderBy: { createdAt: "asc" },
  });

  const results: Array<{
    workspaceId: string;
    workspaceName: string;
    brandId: string;
    brandName: string;
    roles: MemberRole[];
  }> = [];

  for (const mem of memberships) {
    const [workspace, brand] = await Promise.all([
      prisma.workspace.findUnique({ where: { id: mem.workspaceId } }),
      prisma.brand.findFirst({ where: { workspaceId: mem.workspaceId } }),
    ]);
    if (!workspace || !brand) continue;
    results.push({
      workspaceId: workspace.id,
      workspaceName: workspace.name,
      brandId: brand.id,
      brandName: brand.name,
      roles: parseJson<MemberRole[]>(mem.rolesJson, ["MARKETER"]),
    });
  }

  return results;
}
