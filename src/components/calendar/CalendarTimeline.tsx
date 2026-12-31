"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight, ListOrdered } from "lucide-react";
import {
  formatWibDateLong,
  getToneMeta,
  type CalendarAgendaItem,
  type PlatformFilter,
} from "@/components/calendar/calendar-utils";

interface CalendarTimelineProps {
  basePath: "/workspace" | "/demo";
  items: CalendarAgendaItem[];
  todayKey: string;
  selectedDateKey: string;
  platformFilter: PlatformFilter;
  busyItemId: string | null;
  onSelectDate: (dateKey: string) => void;
  onResetFilter: () => void;
  onShiftDays: (itemId: string, currentIso: string | null, deltaDays: number) => void;
}

export function CalendarTimeline({
  basePath,
  items,
  todayKey,
  selectedDateKey,
  platformFilter,
  busyItemId,
  onSelectDate,
  onResetFilter,
  onShiftDays,
}: CalendarTimelineProps) {
  const grouped = new Map<string, CalendarAgendaItem[]>();
  const unscheduled: CalendarAgendaItem[] = [];

  for (const item of items) {
    if (!item.dateKey) {
      unscheduled.push(item);
      continue;
    }
    const list = grouped.get(item.dateKey) ?? [];
    list.push(item);
    grouped.set(item.dateKey, list);
  }

  const orderedDates = Array.from(grouped.keys()).sort((a, b) => a.localeCompare(b));

  return (
    <section className="editorial-frame bg-surface overflow-hidden">
      <div className="border-b border-border bg-surface-subtle/40 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ListOrdered className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
          <h2 className="font-display text-sm sm:text-base font-bold tracking-tight text-foreground">
            Timeline Jadwal &amp; Deadline
          </h2>
        </div>

        <div className="flex items-center gap-2.5">
          {platformFilter !== "all" && (
            <span className="font-mono text-xs text-muted-foreground uppercase">
              Filter: {platformFilter}
            </span>
          )}
          <span className="rounded-[2px] border border-border-strong bg-surface px-2.5 py-0.5 font-mono text-xs font-semibold text-foreground tabular-nums">
            {items.length} AGENDA
          </span>
        </div>
      </div>

      <div className="p-5 sm:p-6">
        {items.length === 0 ? (
          <div className="rounded-[2px] border border-dashed border-border-strong bg-background p-5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="space-y-1">
              <p className="font-semibold text-foreground">
                {platformFilter === "all"
                  ? "Belum ada jadwal konten atau deadline design."
                  : `Tidak ada jadwal pada kanal ${platformFilter.toUpperCase()}.`}
              </p>
              <p className="text-muted-foreground">
                {platformFilter === "all"
                  ? "Susun brief campaign di Ideasi & Chat untuk membuat rencana konten terjadwal."
                  : "Reset filter kanal untuk melihat semua jadwal lintas platform."}
              </p>
            </div>
            {platformFilter !== "all" ? (
              <button
                type="button"
                onClick={onResetFilter}
                className="min-h-[40px] rounded-[2px] border border-border-strong bg-surface px-3.5 py-1.5 font-semibold text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
              >
                Reset Filter
              </button>
            ) : (
              <Link
                href={`${basePath}/chat`}
                className="neo-btn inline-flex min-h-[40px] items-center bg-primary px-4 py-1.5 font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                Buka Ideasi &amp; Chat
              </Link>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {orderedDates.map((dateKey) => {
              const dayItems = grouped.get(dateKey) ?? [];
              const isToday = dateKey === todayKey;
              const isSelected = dateKey === selectedDateKey;

              return (
                <div key={dateKey} className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onSelectDate(dateKey)}
                      className={`inline-flex items-center gap-2 rounded-[2px] px-2.5 py-1 font-mono text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                        isSelected
                          ? "bg-ink text-accent-foreground"
                          : "bg-surface-subtle text-foreground hover:bg-secondary"
                      }`}
                    >
                      <span>{formatWibDateLong(dateKey)}</span>
                    </button>
                    {isToday && (
                      <span className="rounded-[2px] border border-primary/40 bg-primary/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-primary">
                        HARI INI
                      </span>
                    )}
                  </div>

                  <div className="ml-2 border-l border-border-strong pl-5 space-y-3">
                    {dayItems.map((item) => {
                      const meta = getToneMeta(item.tone);
                      const isBusy = busyItemId === item.sourceId;
                      const actionHref =
                        item.kind === "DESIGN_DEADLINE"
                          ? `${basePath}/design`
                          : `${basePath}/approval`;

                      return (
                        <div
                          key={item.id}
                          className="relative rounded-[2px] border border-border bg-background p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
                        >
                          {/* Square rail node */}
                          <span
                            aria-hidden="true"
                            className={`absolute -left-[25px] top-5 h-2.5 w-2.5 rounded-[1px] ${meta.dotClass}`}
                          />

                          <div className="min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-bold text-foreground tabular-nums">
                                {item.timeLabel}
                              </span>
                              <span className="font-mono uppercase px-1.5 py-0.5 rounded-[2px] border border-border-strong bg-surface text-foreground">
                                {item.kind === "DESIGN_DEADLINE"
                                  ? `DESIGN · ${item.platform}`
                                  : item.platform}
                              </span>
                              {item.versionLabel && (
                                <span className="font-mono text-muted-foreground">
                                  {item.versionLabel}
                                </span>
                              )}
                            </div>

                            <p className="text-sm font-semibold text-foreground">{item.title}</p>
                            <p className="font-mono text-[11px] text-muted-foreground">
                              {item.subtitle}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <span
                              className={`font-mono px-2.5 py-1 rounded-[2px] border text-[11px] font-semibold ${meta.badgeClass}`}
                            >
                              {item.status}
                            </span>

                            {item.kind === "CONTENT" && (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => onShiftDays(item.sourceId, item.iso, -1)}
                                  className="min-h-[38px] rounded-[2px] border border-border-strong bg-surface px-2.5 py-1 font-mono font-medium text-foreground hover:border-ink disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                                >
                                  -1 Hari
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => onShiftDays(item.sourceId, item.iso, 1)}
                                  className="min-h-[38px] rounded-[2px] border border-border-strong bg-surface px-2.5 py-1 font-mono font-medium text-foreground hover:border-ink disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                                >
                                  +1 Hari
                                </button>
                              </>
                            )}

                            <Link
                              href={actionHref}
                              className="inline-flex min-h-[38px] items-center gap-1 rounded-[2px] border border-border-strong bg-surface px-3 py-1 font-mono font-semibold text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
                            >
                              <span>{item.kind === "DESIGN_DEADLINE" ? "Design" : "Approval"}</span>
                              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {unscheduled.length > 0 && (
              <div className="space-y-3 border-t border-border pt-5">
                <p className="font-mono text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Belum Dijadwalkan ({unscheduled.length})
                </p>
                <div className="space-y-2.5">
                  {unscheduled.map((item) => {
                    const meta = getToneMeta(item.tone);
                    const isBusy = busyItemId === item.sourceId;
                    return (
                      <div
                        key={item.id}
                        className="rounded-[2px] border border-dashed border-border-strong bg-background p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-foreground">{item.title}</p>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            {item.platform.toUpperCase()} · {item.subtitle}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-mono px-2 py-0.5 rounded-[2px] border text-[11px] font-semibold ${meta.badgeClass}`}
                          >
                            {item.status}
                          </span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onShiftDays(item.sourceId, item.iso, 1)}
                            className="min-h-[38px] rounded-[2px] border border-border-strong bg-surface px-3 py-1 font-mono font-medium text-foreground hover:border-ink disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                          >
                            Jadwalkan Besok
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
