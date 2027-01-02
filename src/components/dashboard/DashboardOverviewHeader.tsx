"use client";

import React from "react";
import Link from "next/link";
import { MessageSquare, RefreshCw } from "lucide-react";
import { fmtIdr, fmtNum } from "@/lib/format";
import type { BrandRecord, ContentItemRecord, ContentStatus } from "@/lib/types";
import type { AppMode } from "@/components/DemoProvider";

interface DashboardOverviewHeaderProps {
  mode: AppMode;
  basePath: "/workspace" | "/demo";
  brand: BrandRecord;
  campaignCount: number;
  isDesignerOnly: boolean;
  hasSnapshots: boolean;
  totalImpressions: number | null;
  totalClicks: number | null;
  leadsCount: number;
  simulatedLeads: number;
  totalSpend: number | null;
  chartDaysCount: number;
  contentItems: ContentItemRecord[];
  simBusy: boolean;
  onSimulate: () => void;
}

function countByStatus(statuses: ContentStatus[], group: ContentStatus[]) {
  return statuses.filter((s) => group.includes(s)).length;
}

export function DashboardOverviewHeader({
  mode,
  basePath,
  brand,
  campaignCount,
  isDesignerOnly,
  hasSnapshots,
  totalImpressions,
  totalClicks,
  leadsCount,
  simulatedLeads,
  totalSpend,
  chartDaysCount,
  contentItems,
  simBusy,
  onSimulate,
}: DashboardOverviewHeaderProps) {
  const statuses = contentItems.map((c) => c.status);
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
  const totalContent = Math.max(1, contentItems.length);

  return (
    <div className="space-y-5">
      {/* Top Editorial Header Row */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
            Control Room · {brand.region || "Indonesia"}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            {brand.name}
          </h1>
          <p className="font-mono text-xs text-muted-foreground">
            Batas margin minimum {brand.minMarginPct}% · {campaignCount} campaign aktif
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {mode === "demo" ? (
            <button
              type="button"
              disabled={simBusy}
              onClick={onSimulate}
              className="neo-btn inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] bg-signal px-4 py-2 text-xs font-bold text-signal-foreground disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${simBusy ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span>{simBusy ? "Menjalankan..." : "Simulasi 7 Hari"}</span>
            </button>
          ) : (
            <Link
              href={`${basePath}/chat`}
              className="neo-btn inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[40px] bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Buka Ideasi &amp; Chat</span>
            </Link>
          )}
        </div>
      </header>

      {/* Unified Telemetry & Pipeline Frame */}
      <section aria-label="Ringkasan KPI dan pipeline konten" className="editorial-frame bg-surface overflow-hidden">
        <div className="border-b border-border bg-surface-subtle/40 px-4 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
          <span className="uppercase font-semibold text-muted-foreground">
            Ringkasan Metrik Campaign
          </span>
          <span className="text-muted-foreground">
            Sumber: {hasSnapshots ? (mode === "demo" ? "Simulasi 7 hari" : "Data aktual kanal") : "Menunggu metrik kanal"}
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-border tabular-nums">
          <div className="bg-surface p-4 sm:p-5">
            <p className="text-xs font-mono uppercase text-muted-foreground">Impresi</p>
            <p className="font-display text-2xl font-bold mt-1 text-foreground">
              {fmtNum(totalImpressions)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {hasSnapshots ? (mode === "demo" ? "IG + TikTok (Simulasi)" : "Data aktual kanal") : "Belum tersedia"}
            </p>
          </div>
          <div className="bg-surface p-4 sm:p-5">
            <p className="text-xs font-mono uppercase text-muted-foreground">Total Klik</p>
            <p className="font-display text-2xl font-bold mt-1 text-foreground">
              {fmtNum(totalClicks)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {hasSnapshots ? `${chartDaysCount} hari tercatat` : "Belum tersedia"}
            </p>
          </div>
          <div className="bg-surface p-4 sm:p-5">
            <p className="text-xs font-mono uppercase text-muted-foreground">Leads Masuk</p>
            <p className="font-display text-2xl font-bold mt-1 text-foreground">
              {fmtNum(leadsCount)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {mode === "demo" && simulatedLeads > 0
                ? `+ ${fmtNum(simulatedLeads)} simulasi`
                : "Leads landing QR aktual"}
            </p>
          </div>
          <div className="bg-surface p-4 sm:p-5">
            <p className="text-xs font-mono uppercase text-muted-foreground">Estimasi Spend</p>
            <p className="font-display text-xl sm:text-2xl font-bold mt-1 truncate text-foreground">
              {isDesignerOnly ? "Tersembunyi" : fmtIdr(totalSpend)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {isDesignerOnly ? "Disembunyikan untuk Designer" : "Akumulasi kanal"}
            </p>
          </div>
        </div>

        <div className="border-t border-border bg-surface-subtle/30 px-4 sm:px-5 py-3.5 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono uppercase font-semibold text-muted-foreground">
              Pipeline Konten ({contentItems.length} item)
            </span>
            <Link
              href={`${basePath}/calendar`}
              className="font-mono font-medium underline underline-offset-4 hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
            >
              Lihat Kalender
            </Link>
          </div>

          <div
            className="h-2.5 w-full rounded-[2px] border border-border-strong bg-background flex overflow-hidden"
            role="img"
            aria-label={`Pipeline konten: ${designDraftCount} design atau draft, ${approvalCount} menunggu approval, ${liveOrScheduledCount} terjadwal atau tayang, ${issueCount} revisi atau tertahan`}
          >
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
                title={`Revisi / Tertahan: ${issueCount}`}
              />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-0.5">
            <Link
              href={`${basePath}/design`}
              className="inline-flex items-center gap-1.5 py-1 text-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
            >
              <span className="h-2 w-2 rounded-[1px] bg-signal border border-ink" aria-hidden="true" />
              <span>Design &amp; Draft:</span>
              <strong className="font-mono tabular-nums">{designDraftCount}</strong>
            </Link>
            <Link
              href={`${basePath}/approval`}
              className="inline-flex items-center gap-1.5 py-1 text-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
            >
              <span className="h-2 w-2 rounded-[1px] bg-primary border border-ink" aria-hidden="true" />
              <span>Menunggu Approval:</span>
              <strong className="font-mono tabular-nums">{approvalCount}</strong>
            </Link>
            <Link
              href={`${basePath}/calendar`}
              className="inline-flex items-center gap-1.5 py-1 text-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
            >
              <span className="h-2 w-2 rounded-[1px] bg-success border border-ink" aria-hidden="true" />
              <span>Terjadwal / Tayang:</span>
              <strong className="font-mono tabular-nums">{liveOrScheduledCount}</strong>
            </Link>
            {issueCount > 0 && (
              <Link
                href={`${basePath}/design`}
                className="inline-flex items-center gap-1.5 py-1 text-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="h-2 w-2 rounded-[1px] bg-ink" aria-hidden="true" />
                <span>Revisi / Tertahan:</span>
                <strong className="font-mono tabular-nums">{issueCount}</strong>
              </Link>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
