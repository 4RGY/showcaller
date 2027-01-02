"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, RefreshCw, Search, X } from "lucide-react";
import { useDemo } from "@/components/DemoProvider";
import { fmtWib } from "@/lib/format";
import { formatRoleBadge } from "@/lib/security/role-ui";
import type { AuditLogRecord } from "@/lib/types";

type LogCategory = "ALL" | "CAMPAIGN" | "DESIGN" | "APPROVAL" | "BRAND_TEAM";

const ACTION_LABELS: Record<string, string> = {
  CAMPAIGN_CREATED: "Membuat room campaign baru",
  AGENT_CHAT_RUN: "Menjalankan ideasi & guardrail Showcaller",
  PROPOSED_CHANGE_CREATED: "Mengajukan usulan perubahan campaign",
  PROPOSED_CHANGE_RESOLVED: "Memutuskan usulan perubahan campaign",
  ASSET_UPLOADED: "Mengunggah aset desain ke QC teknis",
  CONTENT_COPY_UPDATED: "Mengubah copywriting konten",
  CONTENT_SCHEDULE_UPDATED: "Mengubah jadwal tayang konten",
  APPROVAL_RECORDED: "Mencatat keputusan approval konten",
  CONTENT_PUBLISHED: "Menjalankan publish konten",
  LANDING_PAGE_UPDATED: "Mengubah status halaman promo publik",
  LEAD_CAPTURED: "Menerima lead baru dari halaman promo",
  BRAND_UPDATED: "Memperbarui profil & aturan brand",
  PRODUCT_UPSERTED: "Menambah atau memperbarui produk katalog",
  PRODUCT_DELETED: "Menghapus produk dari katalog",
  CAMPAIGN_STATUS_UPDATED: "Mengubah status room campaign",
  META_INSIGHTS_SYNCED: "Menarik metrik aktual Instagram",
  ACCOUNT_ADDED: "Menambahkan kanal platform brand",
  ACCOUNT_TOGGLED: "Mengubah status koneksi kanal",
  MEMBER_INVITED: "Mengundang anggota tim baru",
  MEMBER_ROLES_UPDATED: "Mengubah peran anggota tim",
  MEMBER_ACCESS_REVOKED: "Mencabut akses anggota tim",
  MEMBER_INVITE_ACCEPTED: "Anggota mengaktifkan undangan workspace",
  WORKSPACE_REGISTERED: "Mendaftarkan workspace & brand baru",
  ANALYTICS_SIMULATION_7D_RUN: "Menjalankan simulasi analytics 7 hari",
};

function getActionCategory(action: string): Exclude<LogCategory, "ALL"> {
  if (
    action.includes("DESIGN") ||
    action.includes("ASSET") ||
    action.includes("QC")
  ) {
    return "DESIGN";
  }
  if (
    action.includes("APPROVAL") ||
    action.includes("PUBLISH") ||
    action.includes("CONTENT_")
  ) {
    return "APPROVAL";
  }
  if (
    action.includes("BRAND") ||
    action.includes("PRODUCT") ||
    action.includes("ACCOUNT") ||
    action.includes("MEMBER") ||
    action.includes("WORKSPACE")
  ) {
    return "BRAND_TEAM";
  }
  return "CAMPAIGN";
}

function formatActionLabel(log: AuditLogRecord): string {
  if (ACTION_LABELS[log.action]) return ACTION_LABELS[log.action];
  return log.action
    .toLowerCase()
    .split("_")
    .map((w) => (w ? `${w[0].toUpperCase()}${w.slice(1)}` : ""))
    .join(" ");
}

export default function ActivityLogsPage() {
  const { snapshot, loading, error, refreshState } = useDemo();
  const [category, setCategory] = useState<LogCategory>("ALL");
  const [query, setQuery] = useState("");

  const filteredLogs = useMemo(() => {
    const logs = snapshot?.auditLogs ?? [];
    const q = query.trim().toLowerCase();
    return logs.filter((log) => {
      if (category !== "ALL" && getActionCategory(log.action) !== category) {
        return false;
      }
      if (q) {
        const label = formatActionLabel(log).toLowerCase();
        const haystack = `${label} ${log.action} ${log.actorName} ${log.entityType} ${log.entityId}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [category, query, snapshot?.auditLogs]);

  if (loading && !snapshot) {
    return (
      <div
        className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6 space-y-6"
        aria-busy="true"
        aria-label="Memuat activity log"
      >
        <div className="space-y-2 border-b border-border pb-4">
          <div className="h-3 w-36 rounded-[2px] bg-surface-subtle animate-pulse" />
          <div className="h-7 w-72 rounded-[2px] bg-surface-subtle animate-pulse" />
        </div>
        <div className="editorial-frame bg-surface h-64 animate-pulse" />
      </div>
    );
  }

  if (error || !snapshot) {
    return (
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-10">
        <div role="alert" className="editorial-frame bg-surface p-6 max-w-xl space-y-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h1 className="font-display text-base font-bold text-foreground">
                Activity Log Gagal Dimuat
              </h1>
              <p className="text-sm text-muted-foreground">
                {error ?? "Catatan aktivitas workspace belum tersedia saat ini."}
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

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6 space-y-6 pb-24">
      <header className="border-b border-border pb-4 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
            Jejak Audit Workspace
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Activity &amp; Audit Log
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl">
            Rekam jejak aksi tim, perubahan usulan, approval terikat versi, dan eksekusi agent tanpa membocorkan kredensial.
          </p>
        </div>

        <span className="font-mono text-xs px-2.5 py-1 rounded-[2px] border border-border-strong bg-surface text-foreground tabular-nums">
          {filteredLogs.length} catatan
        </span>
      </header>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div role="group" aria-label="Filter kategori log" className="flex flex-wrap gap-1.5 text-xs">
          {[
            { key: "ALL", label: "Semua" },
            { key: "CAMPAIGN", label: "Campaign" },
            { key: "DESIGN", label: "Design" },
            { key: "APPROVAL", label: "Approval & Publish" },
            { key: "BRAND_TEAM", label: "Brand & Tim" },
          ].map((tab) => {
            const active = category === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                aria-pressed={active}
                onClick={() => setCategory(tab.key as LogCategory)}
                className={`min-h-[38px] rounded-[2px] border px-3 py-1.5 font-mono font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                  active
                    ? "border-ink bg-ink text-accent-foreground"
                    : "border-border-strong bg-surface text-foreground hover:border-ink"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <label htmlFor="logs-search-input" className="sr-only">
            Cari aktivitas
          </label>
          <Search
            className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="logs-search-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari aksi atau pelaku..."
            className="w-full min-h-[40px] sm:min-h-[36px] rounded-[2px] border border-border-strong bg-input pl-8 pr-8 py-1.5 text-base sm:text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
          />
          {query && (
            <button
              type="button"
              aria-label="Hapus pencarian log"
              onClick={() => setQuery("")}
              className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {snapshot.auditLogs.length === 0 ? (
        <div className="editorial-frame bg-surface p-6 text-xs text-muted-foreground space-y-1.5">
          <p className="font-semibold text-foreground">Belum ada aktivitas tercatat</p>
          <p>
            Aktivitas akan muncul otomatis saat tim menambahkan produk, membuat room campaign, atau melakukan approval.
          </p>
        </div>
      ) : filteredLogs.length === 0 ? (
        <div className="editorial-frame bg-surface p-6 text-xs text-muted-foreground space-y-2">
          <p className="font-semibold text-foreground">Tidak ada aktivitas yang cocok</p>
          <button
            type="button"
            onClick={() => {
              setCategory("ALL");
              setQuery("");
            }}
            className="font-mono font-semibold text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
          >
            Reset Filter
          </button>
        </div>
      ) : (
        <section className="editorial-frame bg-surface divide-y divide-border overflow-hidden">
          {filteredLogs.map((log) => (
            <div
              key={log.id}
              className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-sm text-foreground">
                    {formatActionLabel(log)}
                  </span>
                  <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-[2px] border border-border-strong bg-surface-subtle text-muted-foreground">
                    {log.action}
                  </span>
                </div>
                <p className="text-muted-foreground">
                  Oleh <span className="font-medium text-foreground">{log.actorName}</span> (
                  {formatRoleBadge([log.actorRole])}) · {log.entityType}
                </p>
              </div>
              <span className="font-mono text-muted-foreground tabular-nums shrink-0">
                {fmtWib(log.createdAt)}
              </span>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
