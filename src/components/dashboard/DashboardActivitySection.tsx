"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  CheckSquare,
  Clock,
} from "lucide-react";
import { fmtWib } from "@/lib/format";
import type {
  ApprovalDecision,
  ApprovalRecord,
  AuditLogRecord,
  ContentItemRecord,
} from "@/lib/types";

export interface ReminderItem {
  id: string;
  tag: "APPROVAL" | "DESIGN" | "PERUBAHAN" | "KATALOG" | "KANAL";
  title: string;
  detail: string;
  href: string;
  tone: "primary" | "signal" | "warn" | "neutral";
}

const DECISION_STYLES: Record<ApprovalDecision, string> = {
  APPROVED: "border-success/40 text-success bg-success/10",
  REJECTED: "border-destructive/40 text-destructive bg-destructive/10",
  REVISION_REQUESTED: "border-warning/40 text-warning bg-warning/10",
  DEFERRED: "border-border-strong text-muted-foreground bg-background",
  INVALIDATED: "border-destructive/40 text-destructive bg-destructive/10",
};

export function DashboardPriorityQueue({ reminders }: { reminders: ReminderItem[] }) {
  return (
    <section className="editorial-frame bg-surface flex flex-col h-full">
      <div className="border-b border-border bg-surface-subtle/40 px-5 py-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
          <h2 className="font-display text-sm font-bold tracking-tight text-foreground">
            Antrean Prioritas
          </h2>
        </div>
        <span className="rounded-[2px] border border-border-strong bg-surface px-2 py-0.5 font-mono text-xs font-semibold text-foreground tabular-nums">
          {reminders.length} ITEM
        </span>
      </div>

      <div className="p-5 flex-1">
        {reminders.length === 0 ? (
          <div className="rounded-[2px] border border-border bg-background p-4 flex items-center gap-3 text-xs text-foreground">
            <CheckCircle2 className="h-4 w-4 text-success shrink-0" aria-hidden="true" />
            <span>
              Tidak ada blocker aktif. Semua antrean approval, tugas design, dan katalog sudah rapi.
            </span>
          </div>
        ) : (
          <div className="divide-y divide-border border-y border-border">
            {reminders.map((item) => {
              const badgeTone =
                item.tone === "primary"
                  ? "bg-primary/15 text-primary border-primary/40"
                  : item.tone === "signal"
                    ? "bg-signal text-signal-foreground border-ink"
                    : item.tone === "warn"
                      ? "bg-warning/15 text-warning border-warning/40"
                      : "bg-surface-subtle text-muted-foreground border-border-strong";

              return (
                <Link
                  key={item.id}
                  href={item.href}
                  className="block py-3 px-2 hover:bg-surface-subtle/60 transition-colors focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`font-mono text-xs font-semibold px-1.5 py-0.5 rounded-[2px] border ${badgeTone}`}
                        >
                          {item.tag}
                        </span>
                        <span className="text-xs font-semibold text-foreground truncate">
                          {item.title}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2">{item.detail}</p>
                    </div>
                    <ArrowUpRight
                      className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

interface DashboardActivityLogsProps {
  basePath: "/workspace" | "/demo";
  approvals: ApprovalRecord[];
  auditLogs: AuditLogRecord[];
  contentItems: ContentItemRecord[];
}

export function DashboardActivityLogs({
  basePath,
  approvals,
  auditLogs,
  contentItems,
}: DashboardActivityLogsProps) {
  const [logTab, setLogTab] = useState<"approvals" | "audit">("approvals");
  const contentTitleMap = new Map(contentItems.map((c) => [c.id, c]));

  return (
    <section className="editorial-frame bg-surface flex flex-col h-full">
      <div className="border-b border-border bg-surface-subtle/40 px-5 py-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
          <h2 className="font-display text-sm font-bold tracking-tight text-foreground">
            Log Approval &amp; Aktivitas
          </h2>
        </div>

        <div
          role="tablist"
          aria-label="Filter log dashboard"
          className="inline-flex items-center rounded-[2px] border border-border-strong bg-surface text-xs font-mono"
        >
          <button
            id="tab-approvals"
            type="button"
            role="tab"
            aria-selected={logTab === "approvals"}
            aria-controls="panel-dashboard-logs"
            onClick={() => setLogTab("approvals")}
            className={`min-h-[40px] sm:min-h-[36px] px-3 py-1 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
              logTab === "approvals"
                ? "bg-ink text-accent-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Approval ({approvals.length})
          </button>
          <button
            id="tab-audit"
            type="button"
            role="tab"
            aria-selected={logTab === "audit"}
            aria-controls="panel-dashboard-logs"
            onClick={() => setLogTab("audit")}
            className={`min-h-[40px] sm:min-h-[36px] px-3 py-1 font-semibold border-l border-border-strong transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
              logTab === "audit"
                ? "bg-ink text-accent-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Audit Log ({auditLogs.length})
          </button>
        </div>
      </div>

      <div
        id="panel-dashboard-logs"
        role="tabpanel"
        aria-labelledby={logTab === "approvals" ? "tab-approvals" : "tab-audit"}
        className="p-5 space-y-3.5 flex-1 flex flex-col justify-between"
      >
        {logTab === "approvals" ? (
          approvals.length === 0 ? (
            <div className="rounded-[2px] border border-border bg-background p-4 text-xs text-muted-foreground flex items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Belum ada keputusan approval tercatat. Konten yang lolos QC akan muncul di halaman Approval.
              </span>
            </div>
          ) : (
            <div className="divide-y divide-border border-y border-border max-h-80 overflow-y-auto">
              {approvals.map((ap) => {
                const content = contentTitleMap.get(ap.contentItemId);
                return (
                  <div key={ap.id} className="py-3 text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`font-mono font-semibold px-1.5 py-0.5 rounded-[2px] border ${DECISION_STYLES[ap.decision]}`}
                        >
                          {ap.decision}
                        </span>
                        <span className="font-semibold text-foreground truncate">
                          {content?.title ?? ap.contentItemId}
                        </span>
                        <span className="font-mono text-muted-foreground">v{ap.contentVersion}</span>
                      </div>
                      <span className="font-mono text-muted-foreground tabular-nums">
                        {fmtWib(ap.createdAt)}
                      </span>
                    </div>
                    <p className="text-muted-foreground">
                      Oleh {ap.decidedByName} ({ap.decidedByRole})
                      {ap.reason ? ` · Catatan: ${ap.reason}` : ""}
                    </p>
                  </div>
                );
              })}
            </div>
          )
        ) : auditLogs.length === 0 ? (
          <div className="rounded-[2px] border border-border bg-background p-4 text-xs text-muted-foreground">
            Belum ada aktivitas audit tercatat.
          </div>
        ) : (
          <div className="divide-y divide-border border-y border-border max-h-80 overflow-y-auto">
            {auditLogs.slice(0, 12).map((log) => (
              <div
                key={log.id}
                className="py-3 text-xs flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="font-mono font-semibold text-foreground truncate">{log.action}</p>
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
            className="inline-flex items-center gap-1.5 underline underline-offset-4 hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
          >
            <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Buka Antrean Approval</span>
          </Link>
          <Link
            href={`${basePath}/logs`}
            className="inline-flex items-center gap-1 underline underline-offset-4 hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
          >
            <span>Semua Audit Log</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

interface DashboardActivitySectionProps extends DashboardActivityLogsProps {
  reminders: ReminderItem[];
}

export function DashboardActivitySection({
  basePath,
  reminders,
  approvals,
  auditLogs,
  contentItems,
}: DashboardActivitySectionProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-5">
        <DashboardPriorityQueue reminders={reminders} />
      </div>
      <div className="lg:col-span-7">
        <DashboardActivityLogs
          basePath={basePath}
          approvals={approvals}
          auditLogs={auditLogs}
          contentItems={contentItems}
        />
      </div>
    </div>
  );
}
