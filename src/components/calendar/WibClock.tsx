"use client";

import React, { useEffect, useState } from "react";
import {
  formatWibClock,
  formatWibDateLong,
  toWibParts,
} from "@/components/calendar/calendar-utils";

export function WibClock() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const wibNow = now ? toWibParts(now) : null;

  return (
    <div className="rounded-[2px] border border-border-strong bg-surface px-4 py-2.5 flex items-center gap-3 shrink-0 tabular-nums">
      <span className="h-2 w-2 rounded-full bg-success shrink-0" aria-hidden="true" />
      <div className="text-right">
        <p className="font-mono text-sm font-bold text-foreground leading-tight">
          {formatWibClock(wibNow)}
        </p>
        <p className="font-mono text-[11px] text-muted-foreground">
          {wibNow ? formatWibDateLong(wibNow.dateKey) : "Menyelaraskan waktu..."}
        </p>
      </div>
    </div>
  );
}
