"use client";

import React, { useState } from "react";
import { useDemo } from "@/components/DemoProvider";
import { fmtIdr, fmtNum } from "@/lib/format";

export default function AnalyticsPage() {
  const { persona, snapshot, setSnapshot } = useDemo();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!snapshot) {
    return <div className="p-6 text-sm text-muted-foreground">Memuat analytics...</div>;
  }

  const runAction = async (action: "simulate_7d" | "propose_replan") => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/analytics/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: persona, action }),
      });
      const json = await res.json();
      if (res.ok && json.snapshot) {
        setSnapshot(json.snapshot);
        setFeedback(
          action === "simulate_7d"
            ? "Simulasi 7 hari selesai dibuat dan diberi label SIMULASI."
            : "Usulan iterasi (propose_replan) dikirim ke Thread Chat dan menunggu Approval Owner."
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const hasSnapshots = snapshot.metricSnapshots.length > 0;
  const igSnaps = snapshot.metricSnapshots.filter((m) => m.platform === "instagram");
  const ttSnaps = snapshot.metricSnapshots.filter((m) => m.platform === "tiktok");

  const sumField = (rows: typeof igSnaps, key: "impressions" | "clicks" | "leadsCount" | "spendIdr") => {
    if (rows.length === 0) return null;
    return rows.reduce((acc, r) => acc + (r[key] ?? 0), 0);
  };

  const maxClicks = Math.max(1, ...snapshot.metricSnapshots.map((m) => m.clicks ?? 0));

  return (
    <div className="p-6 max-w-5xl space-y-6">
      {/* Pure Swiss-Minimal Metrics Header */}
      <div className="border-b border-border pb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-muted-foreground">
            07 / ANALYTICS &amp; SIMULASI
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight mt-0.5">
            Analytics, Simulasi 7 Hari &amp; Iterasi
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Metrik yang belum tersedia dari API platform ditulis &quot;Tidak tersedia&quot;, bukan 0. Data simulasi selalu berlabel eksplisit.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void runAction("simulate_7d")}
            className="bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50"
          >
            Jalankan Simulasi 7 Hari
          </button>
          <button
            type="button"
            disabled={busy || !hasSnapshots}
            onClick={() => void runAction("propose_replan")}
            className="border border-border-strong bg-surface px-3.5 py-2 text-xs font-semibold hover:border-ink disabled:opacity-50"
          >
            Ajukan Iterasi (propose_replan)
          </button>
        </div>
      </div>

      {feedback && (
        <div className="border border-border-strong bg-surface px-3.5 py-2.5 text-xs border-l-4 border-l-primary">
          {feedback}
        </div>
      )}

      {/* Swiss Hairline Metric Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 border-t border-l border-border bg-surface">
        <div className="border-r border-b border-border p-5 space-y-4 text-xs tabular-nums">
          <div className="flex justify-between items-center border-b border-border pb-2.5">
            <span className="font-display text-sm font-bold uppercase">Instagram</span>
            <span className="font-mono px-2 py-0.5 border border-border bg-background">
              {hasSnapshots ? "SIMULASI" : "BELUM TERSEDIA"}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-muted-foreground uppercase font-mono">Impresi</p>
              <p className="text-2xl font-mono font-bold mt-0.5">{fmtNum(sumField(igSnaps, "impressions"))}</p>
            </div>
            <div>
              <p className="text-muted-foreground uppercase font-mono">Klik</p>
              <p className="text-2xl font-mono font-bold mt-0.5">{fmtNum(sumField(igSnaps, "clicks"))}</p>
            </div>
            <div>
              <p className="text-muted-foreground uppercase font-mono">Leads Simulasi</p>
              <p className="text-base font-mono font-semibold mt-0.5">{fmtNum(sumField(igSnaps, "leadsCount"))}</p>
            </div>
            <div>
              <p className="text-muted-foreground uppercase font-mono">Estimasi Spend</p>
              <p className="text-base font-mono font-semibold mt-0.5">{fmtIdr(sumField(igSnaps, "spendIdr"))}</p>
            </div>
          </div>
        </div>

        <div className="border-r border-b border-border p-5 space-y-4 text-xs tabular-nums">
          <div className="flex justify-between items-center border-b border-border pb-2.5">
            <span className="font-display text-sm font-bold uppercase">TikTok</span>
            <span className="font-mono px-2 py-0.5 border border-border bg-background">
              {hasSnapshots ? "SANDBOX (SIMULASI)" : "BELUM TERSEDIA"}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-muted-foreground uppercase font-mono">Impresi</p>
              <p className="text-2xl font-mono font-bold mt-0.5">{fmtNum(sumField(ttSnaps, "impressions"))}</p>
            </div>
            <div>
              <p className="text-muted-foreground uppercase font-mono">Klik</p>
              <p className="text-2xl font-mono font-bold mt-0.5">{fmtNum(sumField(ttSnaps, "clicks"))}</p>
            </div>
            <div>
              <p className="text-muted-foreground uppercase font-mono">Leads Simulasi</p>
              <p className="text-base font-mono font-semibold mt-0.5">{fmtNum(sumField(ttSnaps, "leadsCount"))}</p>
            </div>
            <div>
              <p className="text-muted-foreground uppercase font-mono">Estimasi Spend</p>
              <p className="text-base font-mono font-semibold mt-0.5">{fmtIdr(sumField(ttSnaps, "spendIdr"))}</p>
            </div>
          </div>
        </div>
      </div>

      {hasSnapshots && (
        <section className="border border-border bg-surface p-5 space-y-3 text-xs">
          <div className="flex items-center justify-between border-b border-border pb-2.5">
            <h2 className="font-display text-sm font-bold uppercase">
              Tren Klik Harian (IG vs TikTok Sandbox)
            </h2>
            <span className="font-mono px-2 py-0.5 border border-border bg-background">
              SIMULASI
            </span>
          </div>
          <div className="space-y-2.5 tabular-nums">
            {igSnaps.map((ig, idx) => {
              const tt = ttSnaps[idx];
              const igW = Math.round(((ig.clicks ?? 0) / maxClicks) * 100);
              const ttW = Math.round((((tt?.clicks ?? 0)) / maxClicks) * 100);
              return (
                <div key={ig.id} className="grid grid-cols-12 items-center gap-2">
                  <span className="col-span-3 sm:col-span-2 font-mono text-muted-foreground">
                    {ig.snapshotDate}
                  </span>
                  <div className="col-span-9 sm:col-span-10 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="w-14 font-mono">IG ({ig.clicks})</span>
                      <div className="flex-1 h-2 bg-background overflow-hidden">
                        <div className="h-full bg-primary" style={{ width: `${igW}%` }} />
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-14 font-mono text-muted-foreground">TT ({tt?.clicks ?? 0})</span>
                      <div className="flex-1 h-2 bg-background overflow-hidden">
                        <div className="h-full bg-ink" style={{ width: `${ttW}%` }} />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {snapshot.insights.length > 0 && (
        <section className="border border-border bg-surface p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between border-b border-border pb-2.5">
            <h2 className="font-display text-sm font-bold uppercase">
              Insight &amp; Rekomendasi Iterasi
            </h2>
            <span className="font-mono px-2 py-0.5 border border-border bg-background">
              SIMULASI 7 HARI
            </span>
          </div>
          {snapshot.insights.map((ins) => (
            <div key={ins.id} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border border-border bg-background p-3 space-y-1.5">
                  <p className="font-mono uppercase font-bold text-foreground">Fakta Terukur</p>
                  {ins.facts.map((f, i) => (
                    <p key={i}>• {f}</p>
                  ))}
                </div>
                <div className="border border-border bg-background p-3 space-y-1.5">
                  <p className="font-mono uppercase font-bold text-muted-foreground">Dugaan / Hipotesis</p>
                  {ins.hypotheses.map((h, i) => (
                    <p key={i}>• {h}</p>
                  ))}
                </div>
              </div>
              <div className="border-l-4 border-primary bg-background px-3.5 py-2.5">
                <p className="font-mono uppercase font-bold text-primary">
                  Usulan Aksi (Berhenti di Approval)
                </p>
                <p className="mt-1">{ins.recommendedAction}</p>
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
