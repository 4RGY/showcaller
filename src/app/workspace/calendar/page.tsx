"use client";

import React, { useState } from "react";
import { useDemo } from "@/components/DemoProvider";
import { fmtWib } from "@/lib/format";

export default function CalendarPage() {
  const { persona, snapshot, setSnapshot } = useDemo();
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!snapshot) {
    return <div className="p-6 text-sm text-muted-foreground">Memuat kalender...</div>;
  }

  const handleShiftOneDay = async (itemId: string, currentIso: string | null) => {
    setFeedback(null);
    const base = currentIso ? new Date(currentIso) : new Date("2026-12-31T10:00:00.000Z");
    const next = new Date(base.getTime() + 24 * 60 * 60 * 1000).toISOString();
    const res = await fetch(`/api/content/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: persona, scheduledAt: next }),
    });
    const json = await res.json();
    if (res.ok) {
      setSnapshot(json.snapshot);
      setFeedback(
        json.invalidatedPreviousApproval
          ? "Jadwal digeser +1 hari. Approval versi lama otomatis dibatalkan untuk persetujuan ulang."
          : "Jadwal konten digeser +1 hari (Asia/Jakarta)."
      );
    }
  };

  return (
    <div className="p-6 max-w-5xl space-y-6">
      <div className="border-b border-border pb-4">
        <p className="text-xs font-mono uppercase tracking-widest text-muted-foreground">
          05 / KALENDER WIB
        </p>
        <h1 className="font-display text-2xl font-bold tracking-tight mt-0.5">
          Kalender Konten (Asia/Jakarta)
        </h1>
        <p className="text-xs text-muted-foreground mt-1">
          Jadwal tayang seluruh kanal dengan zona waktu WIB dan kontrol geser jadwal terikat versi.
        </p>
      </div>

      {feedback && (
        <div className="border border-border-strong bg-surface px-3.5 py-2.5 text-xs border-l-4 border-l-primary">
          {feedback}
        </div>
      )}

      <div className="border border-border bg-surface divide-y divide-border">
        {snapshot.contentItems.map((item) => {
          const acc = snapshot.connectedAccounts.find((a) => a.id === item.targetAccountId);
          return (
            <div key={item.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <p className="text-sm font-semibold">{item.title}</p>
                <p className="text-muted-foreground font-mono">
                  {fmtWib(item.scheduledAt)} | {item.platform.toUpperCase()} ({acc?.mode ?? "SANDBOX"})
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono px-2 py-0.5 border border-border bg-background font-semibold">
                  {item.status}
                </span>
                <button
                  type="button"
                  onClick={() => void handleShiftOneDay(item.id, item.scheduledAt)}
                  className="border border-border-strong bg-background px-2.5 py-1 font-medium hover:border-ink"
                >
                  Geser +1 Hari
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
