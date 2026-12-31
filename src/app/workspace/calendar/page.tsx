"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { useDemo } from "@/components/DemoProvider";
import { CalendarAgendaSidebar } from "@/components/calendar/CalendarAgendaSidebar";
import { CalendarMonthGrid } from "@/components/calendar/CalendarMonthGrid";
import { CalendarTimeline } from "@/components/calendar/CalendarTimeline";
import {
  buildCalendarAgendaItems,
  formatWibClock,
  formatWibDateLong,
  pad2,
  toWibParts,
  type CalendarAgendaItem,
  type PlatformFilter,
} from "@/components/calendar/calendar-utils";

const PLATFORM_FILTERS: Array<{ value: PlatformFilter; label: string }> = [
  { value: "all", label: "Semua Kanal" },
  { value: "instagram", label: "Instagram" },
  { value: "tiktok", label: "TikTok" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "threads", label: "Threads" },
];

export default function CalendarPage() {
  const {
    mode,
    basePath,
    apiHeaders,
    persona,
    snapshot,
    loading,
    error,
    setSnapshot,
    refreshState,
  } = useDemo();

  const [now, setNow] = useState<Date | null>(null);
  const [viewYear, setViewYear] = useState<number>(2026);
  const [viewMonth, setViewMonth] = useState<number>(11);
  const [selectedDateKey, setSelectedDateKey] = useState<string>("");
  const [platformFilter, setPlatformFilter] = useState<PlatformFilter>("all");
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const syncNow = () => {
      const current = new Date();
      setNow(current);
      return toWibParts(current);
    };

    const initial = syncNow();
    setViewYear(initial.year);
    setViewMonth(initial.month);
    setSelectedDateKey((prev) => prev || initial.dateKey);

    const timer = window.setInterval(syncNow, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const wibNow = useMemo(() => (now ? toWibParts(now) : null), [now]);
  const todayKey = wibNow?.dateKey ?? "";

  const allAgendaItems = useMemo(() => {
    if (!snapshot) return [];
    return buildCalendarAgendaItems({
      contentItems: snapshot.contentItems,
      designTasks: snapshot.designTasks,
      connectedAccounts: snapshot.connectedAccounts,
    });
  }, [snapshot]);

  const filteredItems = useMemo(() => {
    if (platformFilter === "all") return allAgendaItems;
    return allAgendaItems.filter((item) => item.platform.toLowerCase() === platformFilter);
  }, [allAgendaItems, platformFilter]);

  const itemsByDate = useMemo(() => {
    const map = new Map<string, CalendarAgendaItem[]>();
    for (const item of filteredItems) {
      if (!item.dateKey) continue;
      const list = map.get(item.dateKey) ?? [];
      list.push(item);
      map.set(item.dateKey, list);
    }
    return map;
  }, [filteredItems]);

  const activeMonthPrefix = `${viewYear}-${pad2(viewMonth + 1)}-`;
  const monthItemCount = useMemo(
    () => filteredItems.filter((i) => i.dateKey?.startsWith(activeMonthPrefix)).length,
    [filteredItems, activeMonthPrefix]
  );

  const selectedItems = useMemo(
    () => (selectedDateKey ? itemsByDate.get(selectedDateKey) ?? [] : []),
    [itemsByDate, selectedDateKey]
  );

  if (loading && !snapshot) {
    return (
      <div
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-6"
        aria-busy="true"
        aria-label="Memuat kalender konten"
      >
        <div className="space-y-2 border-b border-border pb-4">
          <div className="h-3 w-36 rounded-[2px] bg-surface-subtle animate-pulse" />
          <div className="h-8 w-72 rounded-[2px] bg-surface-subtle animate-pulse" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 h-96 editorial-frame bg-surface animate-pulse" />
          <div className="lg:col-span-4 h-96 editorial-frame bg-surface animate-pulse" />
        </div>
        <div className="h-56 editorial-frame bg-surface animate-pulse" />
      </div>
    );
  }

  if (error || !snapshot) {
    return (
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
        <div role="alert" className="editorial-frame bg-surface p-6 max-w-xl space-y-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h1 className="font-display text-base font-bold text-foreground">
                Kalender Konten Gagal Dimuat
              </h1>
              <p className="text-sm text-muted-foreground">
                {error ?? "Data jadwal kalender belum tersedia saat ini."}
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

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleGoToday = () => {
    const parts = toWibParts(new Date());
    setViewYear(parts.year);
    setViewMonth(parts.month);
    setSelectedDateKey(parts.dateKey);
  };

  const handleSelectTimelineDate = (dateKey: string) => {
    const [y, m] = dateKey.split("-").map(Number);
    if (y && m) {
      setViewYear(y);
      setViewMonth(m - 1);
    }
    setSelectedDateKey(dateKey);
  };

  const handleShiftDays = async (
    itemId: string,
    currentIso: string | null,
    deltaDays: number
  ) => {
    setBusyItemId(itemId);
    setFeedback(null);
    try {
      const base = currentIso ? new Date(currentIso) : new Date();
      const nextDate = new Date(base.getTime() + deltaDays * 24 * 60 * 60 * 1000);
      const nextIso = nextDate.toISOString();

      const res = await fetch(`/api/content/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...apiHeaders },
        body: JSON.stringify({
          role: mode === "demo" ? persona : undefined,
          scheduledAt: nextIso,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, text: json.error ?? "Gagal menggeser jadwal konten." });
        return;
      }

      setSnapshot(json.snapshot);
      const nextWib = toWibParts(nextDate);
      setViewYear(nextWib.year);
      setViewMonth(nextWib.month);
      setSelectedDateKey(nextWib.dateKey);

      const dirLabel = deltaDays > 0 ? `+${deltaDays}` : String(deltaDays);
      setFeedback({
        ok: true,
        text: json.invalidatedPreviousApproval
          ? `Jadwal digeser ${dirLabel} hari (${formatWibDateLong(nextWib.dateKey)}). Approval versi lama dibatalkan otomatis untuk cek ulang.`
          : `Jadwal konten digeser ${dirLabel} hari ke ${formatWibDateLong(nextWib.dateKey)} (WIB).`,
      });
    } catch {
      setFeedback({ ok: false, text: "Gagal menghubungi server saat mengubah jadwal." });
    } finally {
      setBusyItemId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-6 pb-24">
      {/* Header + Real-Time WIB Clock */}
      <header className="border-b border-border pb-4 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
            Jadwal Tayang · Asia/Jakarta
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Kalender Konten &amp; Timeline
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Pantau jadwal publish dan deadline design dalam zona waktu WIB dengan kontrol geser terikat versi.
          </p>
        </div>

        <div className="rounded-[2px] border border-border-strong bg-surface px-4 py-2.5 flex items-center gap-3 shrink-0 tabular-nums">
          <span className="h-2 w-2 rounded-full bg-success shrink-0" aria-hidden="true" />
          <div className="text-right">
            <p className="font-mono text-sm font-bold text-foreground leading-tight">
              {formatWibClock(wibNow)}
            </p>
            <p className="font-mono text-[11px] text-muted-foreground">
              {todayKey ? formatWibDateLong(todayKey) : "Menyelaraskan waktu..."}
            </p>
          </div>
        </div>
      </header>

      {/* Platform Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filter kanal kalender"
          className="flex flex-wrap items-center gap-1.5"
        >
          {PLATFORM_FILTERS.map((f) => {
            const active = platformFilter === f.value;
            return (
              <button
                key={f.value}
                type="button"
                aria-pressed={active}
                onClick={() => setPlatformFilter(f.value)}
                className={`min-h-[38px] rounded-[2px] border px-3 py-1.5 text-xs font-mono font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                  active
                    ? "border-ink bg-ink text-accent-foreground"
                    : "border-border-strong bg-surface text-foreground hover:border-ink"
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        <span className="font-mono text-xs text-muted-foreground tabular-nums">
          Total tampil: {filteredItems.length} agenda
        </span>
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-[2px] border px-4 py-3 text-xs font-medium ${
            feedback.ok
              ? "border-success/40 bg-success/10 text-foreground"
              : "border-destructive/40 bg-destructive/10 text-destructive"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Primary Grid: 8 Cols Interactive Calendar + 4 Cols Agenda & Legend */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8">
          <CalendarMonthGrid
            viewYear={viewYear}
            viewMonth={viewMonth}
            todayKey={todayKey}
            selectedDateKey={selectedDateKey}
            itemsByDate={itemsByDate}
            onPrevMonth={handlePrevMonth}
            onNextMonth={handleNextMonth}
            onGoToday={handleGoToday}
            onSelectDate={(dateKey, y, m) => {
              setSelectedDateKey(dateKey);
              setViewYear(y);
              setViewMonth(m);
            }}
          />
        </div>

        <div className="lg:col-span-4">
          <CalendarAgendaSidebar
            basePath={basePath}
            selectedDateKey={selectedDateKey}
            todayKey={todayKey}
            selectedItems={selectedItems}
            monthItemCount={monthItemCount}
            quietHours={snapshot.brand.quietHours}
            busyItemId={busyItemId}
            onShiftDays={(id, iso, delta) => void handleShiftDays(id, iso, delta)}
          />
        </div>
      </div>

      {/* Bottom: Full-Width Chronological Timeline */}
      <CalendarTimeline
        basePath={basePath}
        items={filteredItems}
        todayKey={todayKey}
        selectedDateKey={selectedDateKey}
        platformFilter={platformFilter}
        busyItemId={busyItemId}
        onSelectDate={handleSelectTimelineDate}
        onResetFilter={() => setPlatformFilter("all")}
        onShiftDays={(id, iso, delta) => void handleShiftDays(id, iso, delta)}
      />
    </div>
  );
}
