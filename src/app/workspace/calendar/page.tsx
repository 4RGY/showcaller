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
        <h1 className="text-lg font-bold">Kalender Konten (Asia/Jakarta)</h1>
        <p className="text-xs text-muted-foreground">
          Jadwal tayang seluruh kanal dengan zona waktu WIB dan kontrol geser jadwal terikat versi.
        </p>
      </div>

      {feedback && (
        <div className="rounded border border-primary/40 bg-primary/10 px-3 py-2 text-xs">
          {feedback}
        </div>
      )}

      <div className="rounded border border-border bg-surface divide-y divide-border">
        {snapshot.contentItems.map((item) => {
          const acc = snapshot.connectedAccounts.find((a) => a.id === item.targetAccountId);
          return (
            <div key={item.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <p className="text-sm font-semibold">{item.title}</p>
                <p className="text-muted-foreground font-mono">
                  {fmtWib(item.scheduledAt)} | Channel: {item.platform.toUpperCase()} ({acc?.mode ?? "SANDBOX"})
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono px-2 py-0.5 rounded border border-border bg-background">
                  {item.status}
                </span>
                <button
                  type="button"
                  onClick={() => void handleShiftOneDay(item.id, item.scheduledAt)}
                  className="rounded border border-border-strong bg-background px-2.5 py-1 font-medium hover:border-primary/60"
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
