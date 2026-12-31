"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight, Clock } from "lucide-react";
import {
  AGENDA_LEGEND,
  formatWibDateLong,
  getToneMeta,
  type CalendarAgendaItem,
} from "@/components/calendar/calendar-utils";

interface CalendarAgendaSidebarProps {
  basePath: "/workspace" | "/demo";
  selectedDateKey: string;
  todayKey: string;
  selectedItems: CalendarAgendaItem[];
  monthItemCount: number;
  quietHours: string;
  busyItemId: string | null;
  onShiftDays: (itemId: string, currentIso: string | null, deltaDays: number) => void;
}

export function CalendarAgendaSidebar({
  basePath,
  selectedDateKey,
  todayKey,
  selectedItems,
  monthItemCount,
  quietHours,
  busyItemId,
  onShiftDays,
}: CalendarAgendaSidebarProps) {
  const dateLabel = selectedDateKey ? formatWibDateLong(selectedDateKey) : "Pilih Tanggal";
  const isToday = selectedDateKey === todayKey;

  return (
    <aside className="editorial-frame bg-surface flex flex-col justify-between h-full overflow-hidden">
      {/* Top: Agenda of Selected Day */}
      <div className="flex-1 flex flex-col min-h-0">
        <div className="border-b border-border bg-surface-subtle/40 px-5 py-3.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
              <h2 className="font-display text-sm font-bold tracking-tight text-foreground truncate">
                Agenda · {dateLabel}
              </h2>
            </div>
            {isToday && (
              <p className="font-mono text-[11px] font-semibold text-primary mt-0.5">
                HARI INI (WIB)
              </p>
            )}
          </div>
          <span className="rounded-[2px] border border-border-strong bg-surface px-2 py-0.5 font-mono text-xs font-semibold text-foreground tabular-nums shrink-0">
            {selectedItems.length} ITEM
          </span>
        </div>

        <div className="p-4 sm:p-5 flex-1 overflow-y-auto">
          {selectedItems.length === 0 ? (
            <div className="rounded-[2px] border border-dashed border-border-strong bg-background p-4 text-xs text-muted-foreground space-y-1.5">
              <p className="font-semibold text-foreground">Tidak ada agenda di tanggal ini.</p>
              <p className="leading-relaxed">
                Pilih tanggal bertanda warna di kalender atau geser jadwal dari timeline di bawah.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border border-y border-border">
              {selectedItems.map((item) => {
                const meta = getToneMeta(item.tone);
                const isBusy = busyItemId === item.sourceId;
                const actionHref =
                  item.kind === "DESIGN_DEADLINE" ? `${basePath}/design` : `${basePath}/approval`;

                return (
                  <div key={item.id} className="py-3.5 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-foreground tabular-nums">
                        {item.timeLabel}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2 py-0.5 font-mono text-[11px] font-semibold ${meta.badgeClass}`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-[1px] ${meta.dotClass}`}
                          aria-hidden="true"
                        />
                        <span>{item.status}</span>
                      </span>
                    </div>

                    <div className="space-y-0.5">
                      <p className="font-semibold text-foreground leading-snug">{item.title}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">{item.subtitle}</p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      {item.kind === "CONTENT" ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onShiftDays(item.sourceId, item.iso, -1)}
                            className="min-h-[36px] rounded-[2px] border border-border-strong bg-background px-2.5 py-1 font-mono text-[11px] font-medium text-foreground hover:border-ink disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                          >
                            -1 Hari
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onShiftDays(item.sourceId, item.iso, 1)}
                            className="min-h-[36px] rounded-[2px] border border-border-strong bg-background px-2.5 py-1 font-mono text-[11px] font-medium text-foreground hover:border-ink disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                          >
                            +1 Hari
                          </button>
                        </div>
                      ) : (
                        <span className="font-mono text-[11px] text-muted-foreground">
                          Deadline Tugas Design
                        </span>
                      )}

                      <Link
                        href={actionHref}
                        className="inline-flex min-h-[36px] items-center gap-1 font-mono text-[11px] font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        <span>{item.kind === "DESIGN_DEADLINE" ? "Buka Design" : "Detail"}</span>
                        <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom: Compact Legend */}
      <div className="border-t border-border bg-surface-subtle/30 p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Legend Status
          </p>
          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
            {monthItemCount} agenda bulan ini
          </span>
        </div>

        <ul className="space-y-2 text-xs">
          {AGENDA_LEGEND.map((entry) => (
            <li key={entry.tone} className="flex items-start gap-2.5">
              <span
                className={`mt-1 h-2.5 w-2.5 rounded-[1px] shrink-0 ${entry.dotClass}`}
                aria-hidden="true"
              />
              <div className="min-w-0 leading-snug">
                <span className="font-semibold text-foreground">{entry.label}</span>
                <span className="text-muted-foreground"> · {entry.description}</span>
              </div>
            </li>
          ))}
        </ul>

        <p className="border-t border-border pt-2.5 font-mono text-[11px] text-muted-foreground">
          Jam tenang brand: {quietHours || "Belum diatur"}
        </p>
      </div>
    </aside>
  );
}
