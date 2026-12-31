"use client";

import React from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import {
  MONTH_NAMES_ID,
  WEEKDAY_SHORT_MON_FIRST,
  buildMonthGrid,
  formatWibDateLong,
  getToneMeta,
  type CalendarAgendaItem,
} from "@/components/calendar/calendar-utils";

interface CalendarMonthGridProps {
  viewYear: number;
  viewMonth: number;
  todayKey: string;
  selectedDateKey: string;
  itemsByDate: Map<string, CalendarAgendaItem[]>;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onGoToday: () => void;
  onSelectDate: (dateKey: string, year: number, month: number) => void;
}

export function CalendarMonthGrid({
  viewYear,
  viewMonth,
  todayKey,
  selectedDateKey,
  itemsByDate,
  onPrevMonth,
  onNextMonth,
  onGoToday,
  onSelectDate,
}: CalendarMonthGridProps) {
  const cells = buildMonthGrid(viewYear, viewMonth);
  const monthLabel = `${MONTH_NAMES_ID[viewMonth]} ${viewYear}`;

  return (
    <section className="editorial-frame bg-surface overflow-hidden flex flex-col h-full">
      {/* Month Navigation Header */}
      <div className="border-b border-border bg-surface-subtle/40 px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
          <h2 className="font-display text-base sm:text-lg font-bold tracking-tight text-foreground">
            {monthLabel}
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onPrevMonth}
            aria-label="Bulan sebelumnya"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[2px] border border-border-strong bg-surface text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onGoToday}
            className="inline-flex min-h-[40px] items-center rounded-[2px] border border-border-strong bg-surface px-3 py-1.5 font-mono text-xs font-semibold text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
          >
            Hari Ini
          </button>
          <button
            type="button"
            onClick={onNextMonth}
            aria-label="Bulan depan"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[2px] border border-border-strong bg-surface text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Weekday Labels */}
      <div className="grid grid-cols-7 border-b border-border bg-surface-subtle/20 text-center">
        {WEEKDAY_SHORT_MON_FIRST.map((dayName) => (
          <div
            key={dayName}
            className="py-2 font-mono text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-muted-foreground"
          >
            {dayName}
          </div>
        ))}
      </div>

      {/* Calendar Cells */}
      <div
        role="grid"
        aria-label={`Kalender ${monthLabel}`}
        className="grid grid-cols-7 auto-rows-fr gap-px bg-border flex-1"
      >
        {cells.map((cell) => {
          const dayItems = itemsByDate.get(cell.dateKey) ?? [];
          const isToday = cell.dateKey === todayKey;
          const isSelected = cell.dateKey === selectedDateKey;
          const visibleItems = dayItems.slice(0, 2);
          const overflowCount = dayItems.length - visibleItems.length;

          return (
            <button
              key={cell.dateKey}
              type="button"
              aria-pressed={isSelected}
              aria-label={`${formatWibDateLong(cell.dateKey)}${
                dayItems.length > 0 ? `, ${dayItems.length} agenda` : ", tidak ada agenda"
              }`}
              onClick={() => onSelectDate(cell.dateKey, cell.year, cell.month)}
              className={`min-h-[68px] sm:min-h-[92px] p-1.5 sm:p-2 text-left flex flex-col justify-between transition-colors focus-visible:outline-2 focus-visible:outline-ring focus-visible:z-10 ${
                isSelected
                  ? "bg-surface-subtle/75 ring-1 ring-inset ring-primary"
                  : cell.inCurrentMonth
                    ? "bg-surface hover:bg-surface-subtle/35"
                    : "bg-background/60 text-muted-foreground hover:bg-surface-subtle/25"
              }`}
            >
              <div className="flex items-center justify-between gap-1 w-full">
                <span
                  className={`inline-flex h-6 min-w-6 items-center justify-center rounded-[2px] px-1 font-mono text-xs tabular-nums ${
                    isToday
                      ? "bg-primary text-primary-foreground font-bold"
                      : isSelected
                        ? "font-bold text-foreground"
                        : cell.inCurrentMonth
                          ? "font-medium text-foreground"
                          : "text-muted-foreground/70"
                  }`}
                >
                  {cell.day}
                </span>

                {dayItems.length > 0 && (
                  <span className="sm:hidden font-mono text-[10px] font-bold text-muted-foreground tabular-nums">
                    {dayItems.length}
                  </span>
                )}
              </div>

              {/* Desktop / Tablet: concise agenda pills */}
              {dayItems.length > 0 && (
                <div className="hidden sm:flex flex-col gap-1 w-full mt-1.5">
                  {visibleItems.map((item) => {
                    const meta = getToneMeta(item.tone);
                    return (
                      <div
                        key={item.id}
                        className="flex items-center gap-1.5 rounded-[2px] bg-background/80 border border-border px-1.5 py-0.5 min-w-0"
                      >
                        <span
                          className={`h-2 w-2 rounded-[1px] shrink-0 ${meta.dotClass}`}
                          aria-hidden="true"
                        />
                        <span className="text-[11px] leading-tight text-foreground truncate">
                          {item.platform.toUpperCase()}
                        </span>
                      </div>
                    );
                  })}
                  {overflowCount > 0 && (
                    <span className="font-mono text-[10px] text-muted-foreground pl-0.5">
                      +{overflowCount} lagi
                    </span>
                  )}
                </div>
              )}

              {/* Mobile: clean horizontal color bars so 7 columns stay airy */}
              {dayItems.length > 0 && (
                <div className="flex sm:hidden items-center gap-1 mt-1.5 flex-wrap">
                  {dayItems.slice(0, 4).map((item) => {
                    const meta = getToneMeta(item.tone);
                    return (
                      <span
                        key={item.id}
                        className={`h-1.5 w-3 rounded-[1px] ${meta.dotClass}`}
                        aria-hidden="true"
                      />
                    );
                  })}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
