"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Clock,
  MessageSquare,
  Plus,
  Radio,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { useDemo } from "@/components/DemoProvider";
import { fmtIdr, fmtNum, fmtWib } from "@/lib/format";
import type { ApprovalDecision, ContentStatus, IntegrationMode } from "@/lib/types";

type ChannelPlatform = "instagram" | "threads" | "tiktok" | "whatsapp";

const PLATFORM_LABELS: Record<ChannelPlatform, string> = {
  instagram: "Instagram",
  threads: "Threads",
  tiktok: "TikTok",
  whatsapp: "WhatsApp",
};

const DECISION_STYLES: Record<ApprovalDecision, string> = {
  APPROVED: "border-success text-success bg-success/10",
  REJECTED: "border-destructive text-destructive bg-destructive/10",
  REVISION_REQUESTED: "border-warning text-warning bg-warning/10",
  DEFERRED: "border-border-strong text-muted-foreground bg-background",
  INVALIDATED: "border-destructive text-destructive bg-destructive/10",
};

interface ReminderItem {
  id: string;
  tag: "APPROVAL" | "DESIGN" | "PERUBAHAN" | "KATALOG" | "KANAL";
  title: string;
  detail: string;
  href: string;
  tone: "primary" | "signal" | "warn" | "neutral";
}

function countByStatus(statuses: ContentStatus[], group: ContentStatus[]) {
  return statuses.filter((s) => group.includes(s)).length;
}

export default function WorkspaceDashboardPage() {
  const { mode, basePath, apiHeaders, persona, actorRoles, snapshot, setSnapshot } = useDemo();

  const [showAddChannel, setShowAddChannel] = useState(false);
  const [platform, setPlatform] = useState<ChannelPlatform>("instagram");
  const [accountHandle, setAccountHandle] = useState("");
  const [integrationMode, setIntegrationMode] =
    useState<Exclude<IntegrationMode, "UNCONNECTED">>("SANDBOX");
  const [accessScope, setAccessScope] = useState("");
  const [channelBusy, setChannelBusy] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [channelFeedback, setChannelFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [simBusy, setSimBusy] = useState(false);
  const [simFeedback, setSimFeedback] = useState<string | null>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [logTab, setLogTab] = useState<"approvals" | "audit">("approvals");

  const isDesignerOnly =
    actorRoles.includes("DESIGNER") &&
    !actorRoles.includes("ADMIN") &&
    !actorRoles.includes("APPROVER") &&
    !actorRoles.includes("MARKETER");

  const canAddChannel = !isDesignerOnly;
  const canToggleChannel = actorRoles.includes("ADMIN") || actorRoles.includes("APPROVER");

  const chartSeries = useMemo(() => {
    if (!snapshot) return [];
    const byDate = new Map<
      string,
      { date: string; igClicks: number; ttClicks: number; impressions: number; leads: number }
    >();

    for (const row of snapshot.metricSnapshots) {
      const curr = byDate.get(row.snapshotDate) ?? {
        date: row.snapshotDate,
        igClicks: 0,
        ttClicks: 0,
        impressions: 0,
        leads: 0,
      };
      if (row.platform === "instagram") {
        curr.igClicks += row.clicks ?? 0;
      } else if (row.platform === "tiktok") {
        curr.ttClicks += row.clicks ?? 0;
      }
      curr.impressions += row.impressions ?? 0;
      curr.leads += row.leadsCount ?? 0;
      byDate.set(row.snapshotDate, curr);
    }

    return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [snapshot]);

  const reminders = useMemo<ReminderItem[]>(() => {
    if (!snapshot) return [];
    const items: ReminderItem[] = [];

    const waitingApproval = snapshot.contentItems.filter((c) => c.status === "MENUNGGU_APPROVAL");
    if (waitingApproval.length > 0) {
      items.push({
        id: "rem-approval",
        tag: "APPROVAL",
        title: `${waitingApproval.length} konten menunggu keputusan Owner`,
        detail: waitingApproval
          .slice(0, 2)
          .map((c) => `${c.title} (${c.platform})`)
          .join(", "),
        href: `${basePath}/approval`,
        tone: "primary",
      });
    }

    const openDesigns = snapshot.designTasks.filter(
      (t) => t.status === "MENUNGGU_DESIGN" || t.status === "PERLU_REVISI"
    );
    for (const task of openDesigns.slice(0, 3)) {
      const deadlineNote = task.deadline ? `Batas: ${fmtWib(task.deadline)}` : "Belum ada deadline";
      items.push({
        id: `rem-design-${task.id}`,
        tag: "DESIGN",
        title: `${task.status === "PERLU_REVISI" ? "Revisi design" : "Antrean design"}: ${task.targetPlatform.toUpperCase()} (${task.targetRatio})`,
        detail: `PIC: ${task.assignedToName}. ${deadlineNote}`,
        href: `${basePath}/design`,
        tone: task.status === "PERLU_REVISI" ? "warn" : "signal",
      });
    }

    const openChanges = snapshot.proposedChanges.filter(
      (p) => p.status === "PENDING" || p.status === "CONFLICT"
    );
    if (openChanges.length > 0) {
      items.push({
        id: "rem-changes",
        tag: "PERUBAHAN",
        title: `${openChanges.length} usulan perubahan brief/konten menunggu konfirmasi`,
        detail: openChanges
          .slice(0, 2)
          .map((p) => `${p.fieldName}: ${p.newValue}`)
          .join(" | "),
        href: `${basePath}/chat`,
        tone: "warn",
      });
    }

    if (!isDesignerOnly) {
      const incompleteProducts = snapshot.products.filter(
        (p) => p.hppIdr === null || p.stock === null
      );
      if (incompleteProducts.length > 0) {
        items.push({
          id: "rem-catalog",
          tag: "KATALOG",
          title: `${incompleteProducts.length} produk belum memiliki HPP atau stok lengkap`,
          detail: `${incompleteProducts.map((p) => p.name).join(", ")}. Lengkapi agar guardrail margin aktif.`,
          href: `${basePath}/brand`,
          tone: "neutral",
        });
      }
    }

    const disconnectedAccounts = snapshot.connectedAccounts.filter((a) => !a.isConnected);
    if (disconnectedAccounts.length > 0) {
      items.push({
        id: "rem-channel",
        tag: "KANAL",
        title: `${disconnectedAccounts.length} kanal brand belum aktif terhubung`,
        detail: disconnectedAccounts.map((a) => `${a.platform}: ${a.accountHandle}`).join(", "),
        href: "#kanal-brand-panel",
        tone: "neutral",
      });
    }

    return items;
  }, [snapshot, isDesignerOnly, basePath]);

  if (!snapshot) {
    return (
      <div className="p-6 text-xs font-mono uppercase text-muted-foreground">
        Memuat Workspace Dashboard...
      </div>
    );
  }

  const hasSnapshots = snapshot.metricSnapshots.length > 0;
  const totalImpressions = hasSnapshots
    ? snapshot.metricSnapshots.reduce((acc, m) => acc + (m.impressions ?? 0), 0)
    : null;
  const totalClicks = hasSnapshots
    ? snapshot.metricSnapshots.reduce((acc, m) => acc + (m.clicks ?? 0), 0)
    : null;
  const totalSpend = hasSnapshots
    ? snapshot.metricSnapshots.reduce((acc, m) => acc + (m.spendIdr ?? 0), 0)
    : null;
  const simulatedLeads = hasSnapshots
    ? snapshot.metricSnapshots.reduce((acc, m) => acc + (m.leadsCount ?? 0), 0)
    : 0;

  const statuses = snapshot.contentItems.map((c) => c.status);
  const designDraftCount = countByStatus(statuses, ["DRAFT", "MENUNGGU_DESIGN", "QC"]);
  const approvalCount = countByStatus(statuses, ["MENUNGGU_APPROVAL"]);
  const liveOrScheduledCount = countByStatus(statuses, [
    "TERJADWAL",
    "PUBLISHING",
    "TAYANG",
    "SANDBOX",
  ]);
  const issueCount = countByStatus(statuses, [
    "PERLU_REVISI",
    "DITOLAK",
    "DITUNDA",
    "GAGAL",
    "TIDAK_PASTI",
  ]);
  const totalContent = Math.max(1, snapshot.contentItems.length);

  const connectedCount = snapshot.connectedAccounts.filter((a) => a.isConnected).length;
  const totalChannels = snapshot.connectedAccounts.length;
  const contentTitleMap = new Map(snapshot.contentItems.map((c) => [c.id, c]));

  const handleSimulate = async () => {
    setSimBusy(true);
    setSimFeedback(null);
    try {
      const res = await fetch("/api/analytics/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...apiHeaders },
        body: JSON.stringify({
          role: mode === "demo" ? persona : undefined,
          action: "simulate_7d",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSimFeedback(json.error ?? "Gagal menjalankan simulasi 7 hari.");
        return;
      }
      if (json.snapshot) {
        setSnapshot(json.snapshot);
        setSimFeedback(
          mode === "demo"
            ? "Simulasi 7 hari selesai diperbarui dan ditandai sebagai SIMULASI."
            : "Proyeksi 7 hari selesai dibuat (ditandai SIMULASI hingga API live ditarik)."
        );
      }
    } finally {
      setSimBusy(false);
    }
  };

  const handleAddChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAddChannel) return;
    setChannelBusy(true);
    setChannelFeedback(null);
    try {
      const res = await fetch("/api/brand", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...apiHeaders },
        body: JSON.stringify({
          action: "addAccount",
          role: mode === "demo" ? persona : undefined,
          platform,
          accountHandle,
          mode: integrationMode,
          accessScope: accessScope.trim() || undefined,
          isConnected: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setChannelFeedback({ ok: false, text: json.error ?? "Gagal menambah kanal brand." });
        return;
      }
      setSnapshot(json.snapshot);
      setAccountHandle("");
      setAccessScope("");
      setShowAddChannel(false);
      setChannelFeedback({
        ok: true,
        text: `Kanal ${PLATFORM_LABELS[platform]} berhasil ditambahkan ke ${snapshot.brand.name}.`,
      });
    } finally {
      setChannelBusy(false);
    }
  };

  const handleToggleAccount = async (accountId: string, connect: boolean) => {
    if (!canToggleChannel) return;
    setTogglingId(accountId);
    setChannelFeedback(null);
    try {
      const res = await fetch("/api/brand", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...apiHeaders },
        body: JSON.stringify({
          action: "toggleAccount",
          role: mode === "demo" ? persona : undefined,
          accountId,
          connect,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setChannelFeedback({ ok: false, text: json.error ?? "Gagal mengubah status kanal." });
        return;
      }
      setSnapshot(json.snapshot);
    } finally {
      setTogglingId(null);
    }
  };

  const svgW = 600;
  const svgH = 210;
  const padLeft = 42;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 30;
  const plotW = svgW - padLeft - padRight;
  const plotH = svgH - padTop - padBottom;
  const maxVal = Math.max(10, ...chartSeries.flatMap((d) => [d.igClicks, d.ttClicks]));
  const niceMax = Math.ceil(maxVal / 10) * 10;
  const stepX = chartSeries.length > 0 ? plotW / chartSeries.length : plotW;
  const activePoint =
    hoveredIdx !== null && chartSeries[hoveredIdx]
      ? chartSeries[hoveredIdx]
      : chartSeries[chartSeries.length - 1] ?? null;

  const igLinePoints = chartSeries
    .map((d, i) => {
      const cx = padLeft + i * stepX + stepX * 0.36;
      const cy = padTop + plotH - (d.igClicks / niceMax) * plotH;
      return `${cx.toFixed(1)},${cy.toFixed(1)}`;
    })
    .join(" ");

  const ttLinePoints = chartSeries
    .map((d, i) => {
      const cx = padLeft + i * stepX + stepX * 0.64;
      const cy = padTop + plotH - (d.ttClicks / niceMax) * plotH;
      return `${cx.toFixed(1)},${cy.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div className="p-4 sm:p-6 max-w-7xl space-y-4 pb-24">
      {simFeedback && (
        <div className="border-2 border-ink bg-surface px-3.5 py-2.5 text-xs border-l-4 border-l-primary flex items-center justify-between gap-2">
          <span>{simFeedback}</span>
          <Link href={`${basePath}/analytics`} className="font-mono font-bold underline shrink-0">
            Buka Analytics
          </Link>
        </div>
      )}

      {/* 12-Column Swiss-Constructivist Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* BENTO CELL 1 (4 Cols): Brand & Mode Command Tile */}
        <section className="lg:col-span-4 border-2 border-ink bg-ink text-accent-foreground p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs uppercase tracking-widest opacity-80">
                00 / CONTROL ROOM
              </span>
              {mode === "demo" ? (
                <span className="font-mono text-xs font-bold px-2 py-0.5 border border-ink bg-signal text-signal-foreground">
                  DEMO SANDBOX
                </span>
              ) : (
                <span className="font-mono text-xs font-bold px-2 py-0.5 border border-ink bg-success text-white">
                  LIVE WORKSPACE
                </span>
              )}
            </div>

            <div>
              <h1 className="font-display text-2xl font-bold uppercase tracking-tight leading-tight">
                {snapshot.brand.name}
              </h1>
              <p className="text-xs font-mono opacity-80 mt-1.5">
                {snapshot.brand.region || "Indonesia"} | Min Margin {snapshot.brand.minMarginPct}% |{" "}
                {snapshot.campaigns.length} Campaign
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-current/20">
            <button
              type="button"
              onClick={() => {
                setShowAddChannel((v) => !v);
                document.getElementById("kanal-brand-panel")?.scrollIntoView({ behavior: "smooth" });
              }}
              className="neo-btn inline-flex items-center gap-1.5 bg-signal px-3.5 py-2 text-xs font-bold text-signal-foreground"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{showAddChannel ? "Tutup Form Kanal" : "Tambah Kanal"}</span>
            </button>

            {mode === "demo" ? (
              <button
                type="button"
                disabled={simBusy}
                onClick={() => void handleSimulate()}
                className="inline-flex items-center gap-1.5 border border-current/40 px-3 py-2 text-xs font-semibold hover:bg-primary hover:text-primary-foreground hover:border-primary disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${simBusy ? "animate-spin" : ""}`} />
                <span>{simBusy ? "Menjalankan..." : "Simulasi 7 Hari"}</span>
              </button>
            ) : (
              <Link
                href={`${basePath}/chat`}
                className="inline-flex items-center gap-1.5 border border-current/40 px-3 py-2 text-xs font-semibold hover:bg-primary hover:text-primary-foreground hover:border-primary"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>Buka Ideasi &amp; Chat</span>
              </Link>
            )}
          </div>
        </section>

        {/* BENTO CELL 2 (8 Cols): KPI Strip + Content Pipeline */}
        <section className="lg:col-span-8 border-2 border-ink bg-surface flex flex-col justify-between">
          <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-ink divide-y sm:divide-y-0 sm:divide-x divide-border tabular-nums">
            <div className="p-4">
              <p className="text-xs font-mono uppercase text-muted-foreground">Impresi</p>
              <p className="font-display text-2xl font-bold mt-1">{fmtNum(totalImpressions)}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {hasSnapshots ? "IG + TikTok" : "Belum tersedia"}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs font-mono uppercase text-muted-foreground">Total Klik</p>
              <p className="font-display text-2xl font-bold mt-1">{fmtNum(totalClicks)}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {hasSnapshots ? `${chartSeries.length} hari tercatat` : "Belum tersedia"}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs font-mono uppercase text-muted-foreground">Leads Masuk</p>
              <p className="font-display text-2xl font-bold mt-1">
                {fmtNum(snapshot.leads.length)}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {simulatedLeads > 0 ? `+ ${fmtNum(simulatedLeads)} simulasi` : "Leads landing QR"}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs font-mono uppercase text-muted-foreground">Estimasi Spend</p>
              <p className="font-display text-xl font-bold mt-1 truncate">
                {isDesignerOnly ? "Tersembunyi" : fmtIdr(totalSpend)}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {isDesignerOnly ? "RBAC Designer" : "Akumulasi kanal"}
              </p>
            </div>
          </div>

          <div className="p-4 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono uppercase font-bold text-muted-foreground">
                Pipeline Konten ({snapshot.contentItems.length} item)
              </span>
              <Link
                href={`${basePath}/calendar`}
                className="font-mono underline hover:text-primary"
              >
                Lihat Kalender
              </Link>
            </div>
            <div className="h-3 w-full border border-ink bg-background flex overflow-hidden">
              {designDraftCount > 0 && (
                <div
                  className="bg-signal h-full"
                  style={{ width: `${(designDraftCount / totalContent) * 100}%` }}
                  title={`Design / Draft: ${designDraftCount}`}
                />
              )}
              {approvalCount > 0 && (
                <div
                  className="bg-primary h-full"
                  style={{ width: `${(approvalCount / totalContent) * 100}%` }}
                  title={`Menunggu Approval: ${approvalCount}`}
                />
              )}
              {liveOrScheduledCount > 0 && (
                <div
                  className="bg-success h-full"
                  style={{ width: `${(liveOrScheduledCount / totalContent) * 100}%` }}
                  title={`Terjadwal / Tayang: ${liveOrScheduledCount}`}
                />
              )}
              {issueCount > 0 && (
                <div
                  className="bg-ink h-full"
                  style={{ width: `${(issueCount / totalContent) * 100}%` }}
                  title={`Revisi / Ditolak: ${issueCount}`}
                />
              )}
            </div>
            <div className="flex flex-wrap gap-2 pt-0.5">
              <Link
                href={`${basePath}/design`}
                className="inline-flex items-center gap-1.5 border border-border bg-background px-2.5 py-1 hover:border-ink"
              >
                <span className="h-2 w-2 bg-signal border border-ink" />
                <span>Design &amp; Draft:</span>
                <strong className="font-mono">{designDraftCount}</strong>
              </Link>
              <Link
                href={`${basePath}/approval`}
                className="inline-flex items-center gap-1.5 border border-border bg-background px-2.5 py-1 hover:border-ink"
              >
                <span className="h-2 w-2 bg-primary border border-ink" />
                <span>Menunggu Approval:</span>
                <strong className="font-mono">{approvalCount}</strong>
              </Link>
              <Link
                href={`${basePath}/calendar`}
                className="inline-flex items-center gap-1.5 border border-border bg-background px-2.5 py-1 hover:border-ink"
              >
                <span className="h-2 w-2 bg-success border border-ink" />
                <span>Terjadwal / Tayang:</span>
                <strong className="font-mono">{liveOrScheduledCount}</strong>
              </Link>
              {issueCount > 0 && (
                <Link
                  href={`${basePath}/design`}
                  className="inline-flex items-center gap-1.5 border border-border bg-background px-2.5 py-1 hover:border-ink"
                >
                  <span className="h-2 w-2 bg-ink" />
                  <span>Revisi / Tertahan:</span>
                  <strong className="font-mono">{issueCount}</strong>
                </Link>
              )}
            </div>
          </div>
        </section>

        {/* BENTO CELL 3 (7 Cols): Analitik & Tren Klik Harian */}
        <section className="lg:col-span-7 border-2 border-ink bg-surface">
          <div className="border-b border-ink px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-background/60">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" />
              <h2 className="font-display text-sm font-bold uppercase tracking-tight">
                Analitik &amp; Tren Klik Harian
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono px-2 py-0.5 border border-ink bg-surface font-semibold">
                {hasSnapshots ? "SIMULASI 7 HARI" : "DATA LIVE / BELUM TERSEDIA"}
              </span>
              <Link
                href={`${basePath}/analytics`}
                className="inline-flex items-center gap-1 text-xs font-mono font-semibold hover:text-primary"
              >
                <span>Detail</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-4 font-mono">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 bg-primary inline-block border border-ink" />
                  <span>Instagram</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 bg-ink inline-block border border-ink" />
                  <span>TikTok Sandbox</span>
                </span>
              </div>
              {activePoint && (
                <div className="font-mono text-xs bg-background border border-border px-2.5 py-1 tabular-nums">
                  <span className="font-bold">{activePoint.date}</span>
                  {" | IG: "}
                  <span className="text-primary font-bold">{activePoint.igClicks}</span>
                  {" | TT: "}
                  <span className="font-bold">{activePoint.ttClicks}</span>
                  {" | Impresi: "}
                  <span>{fmtNum(activePoint.impressions)}</span>
                </div>
              )}
            </div>

            {chartSeries.length > 0 ? (
              <div className="w-full">
                <svg
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  className="w-full h-auto select-none"
                  role="img"
                  aria-label="Grafik perbandingan klik harian Instagram dan TikTok"
                >
                  {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                    const y = padTop + plotH * (1 - ratio);
                    const tickVal = Math.round(niceMax * ratio);
                    return (
                      <g key={ratio}>
                        <line
                          x1={padLeft}
                          y1={y}
                          x2={svgW - padRight}
                          y2={y}
                          stroke="var(--color-border)"
                          strokeWidth="1"
                          strokeDasharray={ratio === 0 ? undefined : "3 3"}
                        />
                        <text
                          x={padLeft - 6}
                          y={y + 3}
                          textAnchor="end"
                          fill="var(--color-muted-foreground)"
                          fontSize="11"
                          fontFamily="var(--font-mono)"
                        >
                          {tickVal}
                        </text>
                      </g>
                    );
                  })}

                  {chartSeries.map((d, i) => {
                    const groupX = padLeft + i * stepX;
                    const barW = Math.min(18, Math.max(8, stepX * 0.24));
                    const igH = (d.igClicks / niceMax) * plotH;
                    const ttH = (d.ttClicks / niceMax) * plotH;
                    const igX = groupX + stepX * 0.36 - barW / 2;
                    const ttX = groupX + stepX * 0.64 - barW / 2;
                    const isHovered = hoveredIdx === i;

                    return (
                      <g
                        key={d.date}
                        onMouseEnter={() => setHoveredIdx(i)}
                        onMouseLeave={() => setHoveredIdx(null)}
                        onClick={() => setHoveredIdx(i)}
                        className="cursor-pointer"
                      >
                        <rect
                          x={groupX}
                          y={padTop}
                          width={stepX}
                          height={plotH}
                          fill={isHovered ? "var(--color-secondary)" : "transparent"}
                          opacity={isHovered ? 0.5 : 0}
                        />
                        <rect
                          x={igX}
                          y={padTop + plotH - igH}
                          width={barW}
                          height={Math.max(2, igH)}
                          fill="var(--color-primary)"
                        />
                        <rect
                          x={ttX}
                          y={padTop + plotH - ttH}
                          width={barW}
                          height={Math.max(2, ttH)}
                          fill="var(--color-ink)"
                        />
                        <text
                          x={groupX + stepX / 2}
                          y={svgH - 10}
                          textAnchor="middle"
                          fill={isHovered ? "var(--color-foreground)" : "var(--color-muted-foreground)"}
                          fontSize="11"
                          fontWeight={isHovered ? "700" : "400"}
                          fontFamily="var(--font-mono)"
                        >
                          {d.date.slice(5)}
                        </text>
                      </g>
                    );
                  })}

                  <polyline
                    fill="none"
                    stroke="var(--color-primary)"
                    strokeWidth="2"
                    points={igLinePoints}
                  />
                  <polyline
                    fill="none"
                    stroke="var(--color-ink)"
                    strokeWidth="2"
                    strokeDasharray="4 2"
                    points={ttLinePoints}
                  />

                  {chartSeries.map((d, i) => {
                    const igCx = padLeft + i * stepX + stepX * 0.36;
                    const igCy = padTop + plotH - (d.igClicks / niceMax) * plotH;
                    const ttCx = padLeft + i * stepX + stepX * 0.64;
                    const ttCy = padTop + plotH - (d.ttClicks / niceMax) * plotH;
                    return (
                      <g key={`dots-${d.date}`} pointerEvents="none">
                        <circle
                          cx={igCx}
                          cy={igCy}
                          r={hoveredIdx === i ? 4 : 2.5}
                          fill="var(--color-surface)"
                          stroke="var(--color-primary)"
                          strokeWidth="2"
                        />
                        <circle
                          cx={ttCx}
                          cy={ttCy}
                          r={hoveredIdx === i ? 4 : 2.5}
                          fill="var(--color-surface)"
                          stroke="var(--color-ink)"
                          strokeWidth="2"
                        />
                      </g>
                    );
                  })}
                </svg>
              </div>
            ) : (
              <div className="border border-dashed border-border-strong bg-background p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-mono font-bold uppercase text-foreground">
                    Grafik Klik Harian Belum Tersedia
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Metrik platform eksternal belum ditarik. Jalankan proyeksi untuk melihat visualisasi tren klik IG vs TikTok.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={simBusy}
                  onClick={() => void handleSimulate()}
                  className="neo-pill bg-signal px-3 py-1.5 text-xs font-bold text-signal-foreground shrink-0"
                >
                  {mode === "demo" ? "Jalankan Simulasi 7 Hari" : "Jalankan Proyeksi 7 Hari"}
                </button>
              </div>
            )}
          </div>
        </section>

        {/* BENTO CELL 4 (5 Cols): Kanal Brand & Tambah Kanal */}
        <section id="kanal-brand-panel" className="lg:col-span-5 border-2 border-ink bg-surface">
          <div className="border-b border-ink px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-background/60">
            <div className="flex items-center gap-2">
              <Radio className="h-4 w-4 text-primary" />
              <h2 className="font-display text-sm font-bold uppercase tracking-tight">
                Kanal Brand
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono px-2 py-0.5 border border-ink bg-signal text-signal-foreground font-bold tabular-nums">
                {connectedCount}/{totalChannels} AKTIF
              </span>
              <button
                type="button"
                onClick={() => setShowAddChannel((v) => !v)}
                className="border border-ink bg-surface px-2.5 py-0.5 text-xs font-mono font-bold hover:bg-secondary"
              >
                {showAddChannel ? "Tutup" : "+ Tambah"}
              </button>
            </div>
          </div>

          <div className="p-4 space-y-3">
            {channelFeedback && (
              <div
                className={`border px-3 py-2 text-xs border-l-4 ${
                  channelFeedback.ok
                    ? "border-success border-l-success bg-success/10 text-foreground"
                    : "border-destructive border-l-destructive bg-destructive/10 text-destructive"
                }`}
              >
                {channelFeedback.text}
              </div>
            )}

            {showAddChannel && (
              <div className="border-2 border-ink bg-background p-3.5 space-y-3">
                <div className="flex items-center justify-between border-b border-border pb-2">
                  <span className="font-mono text-xs font-bold uppercase">
                    Tambah Kanal Brand Baru
                  </span>
                  <span className="text-xs font-mono text-muted-foreground">
                    {snapshot.brand.name}
                  </span>
                </div>

                {!canAddChannel ? (
                  <div className="border border-warning bg-warning/10 p-3 text-xs text-warning flex items-start gap-2">
                    <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>
                      Peran Designer hanya dapat melihat daftar kanal. Ganti ke Marketer atau Owner untuk menambah kanal baru.
                    </span>
                  </div>
                ) : (
                  <form onSubmit={handleAddChannel} className="space-y-2.5 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor="kanal-platform" className="block font-medium mb-1">
                          Platform
                        </label>
                        <select
                          id="kanal-platform"
                          value={platform}
                          onChange={(e) => setPlatform(e.target.value as ChannelPlatform)}
                          className="w-full border border-ink bg-input px-2.5 py-1.5"
                        >
                          <option value="instagram">Instagram</option>
                          <option value="threads">Threads</option>
                          <option value="tiktok">TikTok</option>
                          <option value="whatsapp">WhatsApp</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="kanal-mode" className="block font-medium mb-1">
                          Mode Integrasi
                        </label>
                        <select
                          id="kanal-mode"
                          value={integrationMode}
                          onChange={(e) =>
                            setIntegrationMode(
                              e.target.value as Exclude<IntegrationMode, "UNCONNECTED">
                            )
                          }
                          className="w-full border border-ink bg-input px-2.5 py-1.5"
                        >
                          <option value="SANDBOX">SANDBOX</option>
                          <option value="TESTER">TESTER</option>
                          <option value="LIVE">LIVE</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="kanal-handle" className="block font-medium mb-1">
                        Handle / Nomor Kanal
                      </label>
                      <input
                        id="kanal-handle"
                        type="text"
                        required
                        minLength={2}
                        maxLength={80}
                        value={accountHandle}
                        onChange={(e) => setAccountHandle(e.target.value)}
                        placeholder={
                          platform === "whatsapp" ? "+6281234567890" : "@brandkamu.id"
                        }
                        className="w-full border border-ink bg-input px-2.5 py-1.5 font-mono"
                      />
                    </div>

                    <div>
                      <label htmlFor="kanal-scope" className="block font-medium mb-1">
                        Scope Akses (opsional)
                      </label>
                      <input
                        id="kanal-scope"
                        type="text"
                        maxLength={120}
                        value={accessScope}
                        onChange={(e) => setAccessScope(e.target.value)}
                        placeholder="Kosongkan untuk scope standar platform"
                        className="w-full border border-border-strong bg-input px-2.5 py-1.5"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowAddChannel(false)}
                        className="border border-border-strong bg-surface px-3 py-1.5 font-medium"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={channelBusy}
                        className="neo-btn bg-primary px-3.5 py-1.5 font-bold text-primary-foreground disabled:opacity-50"
                      >
                        {channelBusy ? "Menyimpan..." : "Simpan Kanal"}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {snapshot.connectedAccounts.length === 0 ? (
              <div className="border border-dashed border-border-strong bg-background p-4 text-xs text-muted-foreground">
                Belum ada kanal terhubung di workspace ini. Klik Tambah Kanal untuk menghubungkan Instagram, Threads, TikTok, atau WhatsApp.
              </div>
            ) : (
              <div className="divide-y divide-border border border-border max-h-72 overflow-y-auto">
                {snapshot.connectedAccounts.map((acc) => (
                  <div
                    key={acc.id}
                    className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs bg-background/40"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-bold uppercase px-1.5 py-0.5 border border-ink bg-surface">
                          {acc.platform}
                        </span>
                        <span className="font-mono font-bold text-foreground truncate">
                          {acc.accountHandle}
                        </span>
                        <span
                          className={`font-mono px-1.5 py-0.5 border text-xs ${
                            acc.mode === "LIVE"
                              ? "border-success text-success bg-success/10"
                              : acc.mode === "TESTER"
                                ? "border-warning text-warning bg-warning/10"
                                : "border-border-strong text-muted-foreground bg-surface"
                          }`}
                        >
                          {acc.mode}
                        </span>
                      </div>
                      <p className="text-muted-foreground truncate">
                        Scope: {acc.accessScope || "Standar"}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-mono text-xs font-bold ${
                          acc.isConnected ? "text-success" : "text-muted-foreground"
                        }`}
                      >
                        {acc.isConnected ? "AKTIF" : "NONAKTIF"}
                      </span>
                      <button
                        type="button"
                        disabled={!canToggleChannel || togglingId === acc.id}
                        title={
                          canToggleChannel
                            ? "Ubah status koneksi kanal"
                            : "Khusus Owner/Admin untuk memutus atau menghubungkan kanal"
                        }
                        onClick={() => void handleToggleAccount(acc.id, !acc.isConnected)}
                        className="border border-border-strong bg-surface px-2.5 py-1 text-xs font-medium hover:border-ink disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        {togglingId === acc.id
                          ? "..."
                          : acc.isConnected
                            ? "Putuskan"
                            : "Hubungkan"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* BENTO CELL 5 (5 Cols - Asymmetric flip vs 7/5 above): Reminder & Antrean Prioritas */}
        <section className="lg:col-span-5 border-2 border-ink bg-surface">
          <div className="border-b border-ink px-4 py-3 flex items-center justify-between gap-2 bg-background/60">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" />
              <h2 className="font-display text-sm font-bold uppercase tracking-tight">
                Reminder &amp; Antrean Prioritas
              </h2>
            </div>
            <span className="font-mono text-xs px-2 py-0.5 border border-ink bg-surface font-bold tabular-nums">
              {reminders.length} ITEM
            </span>
          </div>

          <div className="p-4">
            {reminders.length === 0 ? (
              <div className="border border-border bg-background p-4 flex items-center gap-3 text-xs">
                <CheckCircle2 className="h-4 w-4 text-success shrink-0" />
                <span>
                  Tidak ada blocker aktif. Semua antrean approval, tugas design, dan katalog sudah rapi.
                </span>
              </div>
            ) : (
              <div className="space-y-2.5">
                {reminders.map((item) => {
                  const badgeTone =
                    item.tone === "primary"
                      ? "bg-primary text-primary-foreground border-ink"
                      : item.tone === "signal"
                        ? "bg-signal text-signal-foreground border-ink"
                        : item.tone === "warn"
                          ? "bg-warning/15 text-warning border-warning"
                          : "bg-surface text-muted-foreground border-border-strong";

                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      className="block border border-border bg-background p-3 hover:border-ink"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`font-mono text-xs font-bold px-1.5 py-0.5 border ${badgeTone}`}
                            >
                              {item.tag}
                            </span>
                            <span className="text-xs font-semibold text-foreground truncate">
                              {item.title}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground line-clamp-2">{item.detail}</p>
                        </div>
                        <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5" />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* BENTO CELL 6 (7 Cols): Log Approval & Aktivitas */}
        <section className="lg:col-span-7 border-2 border-ink bg-surface">
          <div className="border-b border-ink px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-background/60">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-primary" />
              <h2 className="font-display text-sm font-bold uppercase tracking-tight">
                Log Approval &amp; Aktivitas
              </h2>
            </div>

            <div className="flex items-center border border-ink bg-surface text-xs font-mono">
              <button
                type="button"
                onClick={() => setLogTab("approvals")}
                className={`px-2.5 py-1 font-bold ${
                  logTab === "approvals"
                    ? "bg-ink text-accent-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Approval ({snapshot.approvals.length})
              </button>
              <button
                type="button"
                onClick={() => setLogTab("audit")}
                className={`px-2.5 py-1 font-bold border-l border-ink ${
                  logTab === "audit"
                    ? "bg-ink text-accent-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Audit Log ({snapshot.auditLogs.length})
              </button>
            </div>
          </div>

          <div className="p-4 space-y-3">
            {logTab === "approvals" ? (
              snapshot.approvals.length === 0 ? (
                <div className="border border-border bg-background p-4 text-xs text-muted-foreground flex items-center gap-2.5">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>
                    Belum ada keputusan approval tercatat. Konten yang lolos QC akan muncul di halaman Approval.
                  </span>
                </div>
              ) : (
                <div className="divide-y divide-border border border-border max-h-72 overflow-y-auto">
                  {snapshot.approvals.map((ap) => {
                    const content = contentTitleMap.get(ap.contentItemId);
                    return (
                      <div key={ap.id} className="p-3 text-xs space-y-1 bg-background/40">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`font-mono font-bold px-1.5 py-0.5 border ${DECISION_STYLES[ap.decision]}`}
                            >
                              {ap.decision}
                            </span>
                            <span className="font-semibold text-foreground truncate">
                              {content?.title ?? ap.contentItemId}
                            </span>
                            <span className="font-mono text-muted-foreground">
                              v{ap.contentVersion}
                            </span>
                          </div>
                          <span className="font-mono text-muted-foreground tabular-nums">
                            {fmtWib(ap.createdAt)}
                          </span>
                        </div>
                        <p className="text-muted-foreground">
                          Oleh {ap.decidedByName} ({ap.decidedByRole})
                          {ap.reason ? ` | Catatan: ${ap.reason}` : ""}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )
            ) : snapshot.auditLogs.length === 0 ? (
              <div className="border border-border bg-background p-4 text-xs text-muted-foreground">
                Belum ada aktivitas audit tercatat.
              </div>
            ) : (
              <div className="divide-y divide-border border border-border max-h-72 overflow-y-auto">
                {snapshot.auditLogs.slice(0, 12).map((log) => (
                  <div
                    key={log.id}
                    className="p-3 text-xs flex flex-wrap items-center justify-between gap-2 bg-background/40"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-mono font-bold text-foreground truncate">{log.action}</p>
                      <p className="text-muted-foreground truncate">
                        {log.actorName} ({log.actorRole}) pada {log.entityType}:{log.entityId}
                      </p>
                    </div>
                    <span className="font-mono text-muted-foreground tabular-nums shrink-0">
                      {fmtWib(log.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs font-mono">
              <Link
                href={`${basePath}/approval`}
                className="inline-flex items-center gap-1 underline hover:text-primary"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Buka Antrean Approval</span>
              </Link>
              <Link
                href={`${basePath}/logs`}
                className="inline-flex items-center gap-1 underline hover:text-primary"
              >
                <span>Semua Audit Log</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
