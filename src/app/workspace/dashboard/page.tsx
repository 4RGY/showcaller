"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, Circle, RefreshCw } from "lucide-react";
import { useDemo } from "@/components/DemoProvider";
import {
  DashboardActivityLogs,
  DashboardPriorityQueue,
  type ReminderItem,
} from "@/components/dashboard/DashboardActivitySection";
import {
  DashboardChannelsPanel,
  type ChannelPlatform,
} from "@/components/dashboard/DashboardChannelsPanel";
import {
  DashboardClicksChart,
  type DailyClickPoint,
} from "@/components/dashboard/DashboardClicksChart";
import { DashboardOverviewHeader } from "@/components/dashboard/DashboardOverviewHeader";
import { fmtWib } from "@/lib/format";
import type { IntegrationMode } from "@/lib/types";

const PLATFORM_LABELS: Record<ChannelPlatform, string> = {
  instagram: "Instagram",
  threads: "Threads",
  tiktok: "TikTok",
  whatsapp: "WhatsApp",
};

export default function WorkspaceDashboardPage() {
  const {
    mode,
    basePath,
    apiHeaders,
    persona,
    actorRoles,
    snapshot,
    loading,
    error,
    setSnapshot,
    refreshState,
  } = useDemo();

  const [showAddChannel, setShowAddChannel] = useState(false);
  const [channelBusy, setChannelBusy] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [channelFeedback, setChannelFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [simBusy, setSimBusy] = useState(false);
  const [simFeedback, setSimFeedback] = useState<string | null>(null);

  const isDesignerOnly =
    actorRoles.includes("DESIGNER") &&
    !actorRoles.includes("ADMIN") &&
    !actorRoles.includes("APPROVER") &&
    !actorRoles.includes("MARKETER");

  const canAddChannel = !isDesignerOnly;
  const canToggleChannel = actorRoles.includes("ADMIN") || actorRoles.includes("APPROVER");

  const chartSeries = useMemo<DailyClickPoint[]>(() => {
    if (!snapshot) return [];
    const byDate = new Map<string, DailyClickPoint>();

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

  if (loading && !snapshot) {
    return (
      <div
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-6"
        aria-busy="true"
        aria-label="Memuat data workspace dashboard"
      >
        <div className="space-y-2">
          <div className="h-3 w-36 rounded-[2px] bg-surface-subtle animate-pulse" />
          <div className="h-8 w-64 rounded-[2px] bg-surface-subtle animate-pulse" />
        </div>
        <div className="editorial-frame bg-surface p-5 grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="space-y-2">
              <div className="h-3 w-20 rounded-[2px] bg-surface-subtle animate-pulse" />
              <div className="h-7 w-24 rounded-[2px] bg-surface-subtle animate-pulse" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 h-64 editorial-frame bg-surface animate-pulse" />
          <div className="lg:col-span-7 h-64 editorial-frame bg-surface animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !snapshot) {
    return (
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
        <div
          role="alert"
          className="editorial-frame bg-surface p-6 max-w-xl space-y-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h1 className="font-display text-base font-bold text-foreground">
                Workspace Dashboard Gagal Dimuat
              </h1>
              <p className="text-sm text-muted-foreground">
                {error ?? "Data workspace belum tersedia saat ini."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void refreshState(null)}
            className="neo-btn inline-flex min-h-[44px] items-center gap-2 bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Muat Ulang</span>
          </button>
        </div>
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
  const simulatedLeads =
    mode === "demo" && hasSnapshots
      ? snapshot.metricSnapshots.reduce((acc, m) => acc + (m.leadsCount ?? 0), 0)
      : 0;

  const handleSimulate = async () => {
    if (mode !== "demo") return;
    setSimBusy(true);
    setSimFeedback(null);
    try {
      const res = await fetch("/api/analytics/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...apiHeaders },
        body: JSON.stringify({
          role: persona,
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
        setSimFeedback("Simulasi 7 hari selesai diperbarui dan ditandai sebagai SIMULASI.");
      }
    } finally {
      setSimBusy(false);
    }
  };

  const handleAddChannel = async (payload: {
    platform: ChannelPlatform;
    accountHandle: string;
    mode: Exclude<IntegrationMode, "UNCONNECTED">;
    accessScope: string;
  }): Promise<boolean> => {
    if (!canAddChannel) return false;
    setChannelBusy(true);
    setChannelFeedback(null);
    try {
      const res = await fetch("/api/brand", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...apiHeaders },
        body: JSON.stringify({
          action: "addAccount",
          role: mode === "demo" ? persona : undefined,
          platform: payload.platform,
          accountHandle: payload.accountHandle,
          mode: payload.mode,
          accessScope: payload.accessScope.trim() || undefined,
          isConnected: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setChannelFeedback({ ok: false, text: json.error ?? "Gagal menambah kanal brand." });
        return false;
      }
      setSnapshot(json.snapshot);
      setShowAddChannel(false);
      setChannelFeedback({
        ok: true,
        text: `Kanal ${PLATFORM_LABELS[payload.platform]} berhasil ditambahkan ke ${snapshot.brand.name}.`,
      });
      return true;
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

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-6 pb-24">
      {simFeedback && (
        <div
          role="status"
          className="rounded-[2px] border border-border-strong bg-surface px-4 py-3 text-xs flex items-center justify-between gap-3"
        >
          <span className="text-foreground">{simFeedback}</span>
          <Link
            href={`${basePath}/analytics`}
            className="font-mono font-semibold underline underline-offset-4 hover:text-primary shrink-0 focus-visible:outline-2 focus-visible:outline-ring"
          >
            Buka Analytics
          </Link>
        </div>
      )}

      <DashboardOverviewHeader
        mode={mode}
        basePath={basePath}
        brand={snapshot.brand}
        campaignCount={snapshot.campaigns.length}
        isDesignerOnly={isDesignerOnly}
        hasSnapshots={hasSnapshots}
        totalImpressions={totalImpressions}
        totalClicks={totalClicks}
        leadsCount={snapshot.leads.length}
        simulatedLeads={simulatedLeads}
        totalSpend={totalSpend}
        chartDaysCount={chartSeries.length}
        contentItems={snapshot.contentItems}
        simBusy={simBusy}
        onSimulate={() => void handleSimulate()}
      />

      {mode === "live" &&
        !isDesignerOnly &&
        (snapshot.products.length === 0 || snapshot.campaigns.length === 0) && (
          <section
            aria-label="Langkah awal workspace"
            className="editorial-frame bg-surface overflow-hidden"
          >
            <div className="border-b border-border bg-surface-subtle/40 px-5 py-3 flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <h2 className="font-display text-sm font-bold tracking-tight text-foreground">
                  Langkah Awal Menyiapkan Workspace
                </h2>
                <p className="text-xs text-muted-foreground">
                  Selesaikan 2 langkah wajib di bawah ini agar Showcaller dapat menghitung guardrail margin dan membuat draf campaign.
                </p>
              </div>
              <span className="font-mono text-xs px-2 py-0.5 rounded-[2px] border border-ink bg-signal text-signal-foreground font-bold tabular-nums">
                {(snapshot.products.length > 0 ? 1 : 0) + (snapshot.campaigns.length > 0 ? 1 : 0)}/2
                SIAP
              </span>
            </div>

            <div className="divide-y divide-border text-xs">
              {[
                {
                  key: "product",
                  title: "1. Isi minimal 1 produk lengkap dengan Harga & HPP",
                  desc: "Dipakai server untuk menjaga diskon agar tidak memakan margin minimum brand.",
                  done: snapshot.products.length > 0,
                  href: `${basePath}/brand`,
                  cta: "Isi Produk & HPP",
                },
                {
                  key: "campaign",
                  title: "2. Buat room campaign pertama di Ideasi & Chat",
                  desc: "Tulis brief promo untuk mendapatkan evaluasi guardrail dan draf konten otomatis.",
                  done: snapshot.campaigns.length > 0,
                  href: `${basePath}/chat`,
                  cta: "Buka Ideasi & Chat",
                },
                ...(actorRoles.includes("ADMIN")
                  ? [
                      {
                        key: "team",
                        title: "3. Undang anggota tim (opsional)",
                        desc: "Bagikan link undangan ke Marketer atau Designer sesuai peran masing-masing.",
                        done: snapshot.memberships.length > 1,
                        href: `${basePath}/team`,
                        cta: "Kelola Tim",
                      },
                    ]
                  : []),
              ].map((step) => (
                <div
                  key={step.key}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {step.done ? (
                      <CheckCircle2
                        className="h-4 w-4 text-success shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle
                        className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0 space-y-0.5">
                      <p
                        className={`font-semibold ${
                          step.done ? "line-through text-muted-foreground" : "text-foreground"
                        }`}
                      >
                        {step.title}
                      </p>
                      <p className="text-muted-foreground">{step.desc}</p>
                    </div>
                  </div>
                  <Link
                    href={step.href}
                    className={`inline-flex min-h-[40px] sm:min-h-[36px] items-center gap-1.5 rounded-[2px] px-3 py-1.5 font-semibold shrink-0 focus-visible:outline-2 focus-visible:outline-ring ${
                      step.done
                        ? "border border-border-strong bg-background text-muted-foreground hover:text-foreground"
                        : "neo-btn bg-primary text-primary-foreground"
                    }`}
                  >
                    <span>{step.done ? "Lihat" : step.cta}</span>
                    {!step.done && <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
                  </Link>
                </div>
              ))}
            </div>
          </section>
        )}

      {/* Primary Action Row: Blockers & Approvals Queue + Daily Clicks Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5">
          <DashboardPriorityQueue reminders={reminders} />
        </div>
        <div className="lg:col-span-7">
          <DashboardClicksChart
            mode={mode}
            basePath={basePath}
            hasSnapshots={hasSnapshots}
            chartSeries={chartSeries}
            simBusy={simBusy}
            onSimulate={() => void handleSimulate()}
          />
        </div>
      </div>

      {/* Operations Row: Approval/Audit Logs + Brand Channels */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7">
          <DashboardActivityLogs
            basePath={basePath}
            approvals={snapshot.approvals}
            auditLogs={snapshot.auditLogs}
            contentItems={snapshot.contentItems}
          />
        </div>
        <div className="lg:col-span-5">
          <DashboardChannelsPanel
            brandName={snapshot.brand.name}
            connectedAccounts={snapshot.connectedAccounts}
            showAddChannel={showAddChannel}
            onToggleAddChannel={() => setShowAddChannel((v) => !v)}
            canAddChannel={canAddChannel}
            canToggleChannel={canToggleChannel}
            channelBusy={channelBusy}
            togglingId={togglingId}
            channelFeedback={channelFeedback}
            onAddChannel={handleAddChannel}
            onToggleAccount={handleToggleAccount}
          />
        </div>
      </div>
    </div>
  );
}
