"use client";

import React, { useState } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { useDemo } from "@/components/DemoProvider";
import { fmtIdr, fmtNum } from "@/lib/format";

export default function AnalyticsPage() {
  const {
    mode,
    apiHeaders,
    persona,
    snapshot,
    loading,
    error,
    setSnapshot,
    refreshState,
  } = useDemo();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  if (loading && !snapshot) {
    return (
      <div
        className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6 space-y-6"
        aria-busy="true"
        aria-label="Memuat analytics campaign"
      >
        <div className="space-y-2 border-b border-border pb-4">
          <div className="h-3 w-36 rounded-[2px] bg-surface-subtle animate-pulse" />
          <div className="h-7 w-72 rounded-[2px] bg-surface-subtle animate-pulse" />
        </div>
        <div className="editorial-frame bg-surface h-48 animate-pulse" />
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
                Analytics Gagal Dimuat
              </h1>
              <p className="text-sm text-muted-foreground">
                {error ?? "Data metrik analytics belum tersedia saat ini."}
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

  const runAction = async (action: "simulate_7d" | "propose_replan") => {
    if (mode !== "demo") return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/analytics/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...apiHeaders },
        body: JSON.stringify({
          role: mode === "demo" ? persona : undefined,
          action,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, text: json.error ?? "Gagal memproses simulasi analytics." });
        return;
      }
      if (json.snapshot) {
        setSnapshot(json.snapshot);
        setFeedback({
          ok: true,
          text:
            action === "simulate_7d"
              ? "Simulasi 7 hari selesai dibuat dan diberi label SIMULASI."
              : "Usulan iterasi (propose_replan) dikirim ke Thread Chat dan menunggu Approval Owner.",
        });
      }
    } catch {
      setFeedback({ ok: false, text: "Gagal menghubungi server analytics." });
    } finally {
      setBusy(false);
    }
  };

  const runMetaSync = async () => {
    if (mode !== "live") return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/integrations/meta/sync", {
        method: "POST",
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setFeedback({
          ok: false,
          text: json?.error ?? "Gagal menarik metrik Instagram live.",
        });
        return;
      }
      if (json?.snapshot) {
        setSnapshot(json.snapshot);
      }
      setFeedback({
        ok: true,
        text: json?.message ?? "Sinkronisasi metrik Instagram selesai.",
      });
    } catch {
      setFeedback({ ok: false, text: "Gagal menghubungi server sinkronisasi Meta." });
    } finally {
      setBusy(false);
    }
  };

  const hasSnapshots = snapshot.metricSnapshots.length > 0;
  const igSnaps = snapshot.metricSnapshots.filter((m) => m.platform === "instagram");
  const ttSnaps = snapshot.metricSnapshots.filter((m) => m.platform === "tiktok");

  const sumField = (
    rows: typeof igSnaps,
    key: "impressions" | "clicks" | "leadsCount" | "spendIdr"
  ) => {
    if (rows.length === 0) return null;
    return rows.reduce((acc, r) => acc + (r[key] ?? 0), 0);
  };

  const maxClicks = Math.max(1, ...snapshot.metricSnapshots.map((m) => m.clicks ?? 0));

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6 space-y-6 pb-24">
      <header className="border-b border-border pb-4 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
            {mode === "demo" ? "Analytics & Simulasi" : "Analytics Campaign"}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            {mode === "demo"
              ? "Analytics, Simulasi 7 Hari & Iterasi"
              : "Analytics Performa Campaign"}
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl">
            {mode === "demo"
              ? 'Metrik yang belum tersedia dari API platform ditulis "Tidak tersedia", bukan 0. Data simulasi selalu berlabel eksplisit.'
              : 'Menampilkan metrik aktual dari kanal terhubung dan leads landing page. Metrik yang belum tersedia dari API platform ditulis "Tidak tersedia", bukan 0.'}
          </p>
        </div>

        {mode === "demo" ? (
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void runAction("simulate_7d")}
              className="neo-btn min-h-[44px] sm:min-h-[38px] bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
            >
              Jalankan Simulasi 7 Hari
            </button>
            <button
              type="button"
              disabled={busy || !hasSnapshots}
              onClick={() => void runAction("propose_replan")}
              className="min-h-[44px] sm:min-h-[38px] rounded-[2px] border border-border-strong bg-surface px-4 py-2 text-xs font-semibold text-foreground hover:border-ink disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
            >
              Ajukan Iterasi (propose_replan)
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => void runMetaSync()}
            className="neo-btn inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} aria-hidden="true" />
            <span>{busy ? "Menarik Metrik..." : "Tarik Metrik IG"}</span>
          </button>
        )}
      </header>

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

      {/* Channel Telemetry Grid */}
      <div className="editorial-frame bg-surface overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-border">
          <div className="bg-surface p-5 space-y-4 text-xs tabular-nums">
            <div className="flex justify-between items-center border-b border-border pb-3">
              <span className="font-display text-sm font-bold uppercase text-foreground">
                Instagram
              </span>
              <span
                className={`font-mono px-2 py-0.5 rounded-[2px] border font-semibold ${
                  hasSnapshots
                    ? "border-ink bg-signal/20 text-foreground"
                    : "border-border-strong bg-background text-muted-foreground"
                }`}
              >
                {hasSnapshots ? (mode === "demo" ? "SIMULASI" : "AKTUAL") : "BELUM TERSEDIA"}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-muted-foreground uppercase font-mono">Impresi</p>
                <p className="text-2xl font-mono font-bold mt-1 text-foreground">
                  {fmtNum(sumField(igSnaps, "impressions"))}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground uppercase font-mono">Klik</p>
                <p className="text-2xl font-mono font-bold mt-1 text-foreground">
                  {fmtNum(sumField(igSnaps, "clicks"))}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground uppercase font-mono">
                  {mode === "demo" ? "Leads Simulasi" : "Leads Tercatat"}
                </p>
                <p className="text-base font-mono font-semibold mt-1 text-foreground">
                  {fmtNum(sumField(igSnaps, "leadsCount"))}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground uppercase font-mono">Estimasi Spend</p>
                <p className="text-base font-mono font-semibold mt-1 text-foreground">
                  {fmtIdr(sumField(igSnaps, "spendIdr"))}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-surface p-5 space-y-4 text-xs tabular-nums">
            <div className="flex justify-between items-center border-b border-border pb-3">
              <span className="font-display text-sm font-bold uppercase text-foreground">
                TikTok
              </span>
              <span
                className={`font-mono px-2 py-0.5 rounded-[2px] border font-semibold ${
                  hasSnapshots
                    ? "border-ink bg-signal/20 text-foreground"
                    : "border-border-strong bg-background text-muted-foreground"
                }`}
              >
                {hasSnapshots ? (mode === "demo" ? "SANDBOX (SIMULASI)" : "AKTUAL") : "BELUM TERSEDIA"}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-muted-foreground uppercase font-mono">Impresi</p>
                <p className="text-2xl font-mono font-bold mt-1 text-foreground">
                  {fmtNum(sumField(ttSnaps, "impressions"))}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground uppercase font-mono">Klik</p>
                <p className="text-2xl font-mono font-bold mt-1 text-foreground">
                  {fmtNum(sumField(ttSnaps, "clicks"))}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground uppercase font-mono">
                  {mode === "demo" ? "Leads Simulasi" : "Leads Tercatat"}
                </p>
                <p className="text-base font-mono font-semibold mt-1 text-foreground">
                  {fmtNum(sumField(ttSnaps, "leadsCount"))}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground uppercase font-mono">Estimasi Spend</p>
                <p className="text-base font-mono font-semibold mt-1 text-foreground">
                  {fmtIdr(sumField(ttSnaps, "spendIdr"))}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {mode === "live" && !hasSnapshots && (
        <div className="rounded-[2px] border border-dashed border-border-strong bg-surface p-5 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="space-y-1">
            <p className="font-mono font-bold uppercase text-foreground">
              Menunggu Metrik Aktual Platform
            </p>
            <p className="text-muted-foreground">
              Belum ada snapshot metrik aktual yang ditarik dari Instagram/TikTok untuk workspace ini.
            </p>
          </div>
          <div className="font-mono text-foreground tabular-nums">
            Leads landing page aktual:{" "}
            <span className="font-bold">{fmtNum(snapshot.leads.length)}</span>
          </div>
        </div>
      )}

      {hasSnapshots && (
        <section className="editorial-frame bg-surface overflow-hidden text-xs">
          <div className="px-5 py-3.5 border-b border-border bg-surface-subtle/40 flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold tracking-tight text-foreground">
              Perbandingan klik harian Instagram vs TikTok
            </h2>
            <span className="font-mono px-2 py-0.5 rounded-[2px] border border-ink bg-signal/20 text-foreground font-semibold">
              {mode === "demo" ? "SIMULASI" : "DATA AKTUAL"}
            </span>
          </div>
          <div className="p-5 space-y-3 tabular-nums">
            {igSnaps.map((ig, idx) => {
              const tt = ttSnaps[idx];
              const igW = Math.round(((ig.clicks ?? 0) / maxClicks) * 100);
              const ttW = Math.round(((tt?.clicks ?? 0) / maxClicks) * 100);
              return (
                <div key={ig.id} className="grid grid-cols-12 items-center gap-2">
                  <span className="col-span-3 sm:col-span-2 font-mono text-muted-foreground">
                    {ig.snapshotDate}
                  </span>
                  <div className="col-span-9 sm:col-span-10 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="w-16 font-mono text-foreground">IG ({ig.clicks})</span>
                      <div className="flex-1 h-2.5 rounded-[1px] bg-background overflow-hidden">
                        <div className="h-full bg-primary" style={{ width: `${igW}%` }} />
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-16 font-mono text-muted-foreground">
                        TT ({tt?.clicks ?? 0})
                      </span>
                      <div className="flex-1 h-2.5 rounded-[1px] bg-background overflow-hidden">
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
        <section className="editorial-frame bg-surface overflow-hidden text-xs">
          <div className="px-5 py-3.5 border-b border-border bg-surface-subtle/40 flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold tracking-tight text-foreground">
              Insight &amp; Rekomendasi Iterasi
            </h2>
            <span className="font-mono px-2 py-0.5 rounded-[2px] border border-ink bg-signal/20 text-foreground font-semibold">
              {mode === "demo" ? "SIMULASI 7 HARI" : "DATA AKTUAL"}
            </span>
          </div>
          <div className="p-5 space-y-4">
            {snapshot.insights.map((ins) => (
              <div key={ins.id} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="border-t border-border pt-3 space-y-1.5">
                    <p className="font-mono uppercase font-bold text-foreground">Fakta Terukur</p>
                    {ins.facts.map((f, i) => (
                      <p key={i} className="text-foreground leading-relaxed">
                        • {f}
                      </p>
                    ))}
                  </div>
                  <div className="border-t border-border pt-3 space-y-1.5">
                    <p className="font-mono uppercase font-bold text-muted-foreground">
                      Dugaan / Hipotesis
                    </p>
                    {ins.hypotheses.map((h, i) => (
                      <p key={i} className="text-muted-foreground leading-relaxed">
                        • {h}
                      </p>
                    ))}
                  </div>
                </div>
                <div className="rounded-[2px] border border-primary/35 bg-primary-soft/50 px-4 py-3">
                  <p className="font-mono uppercase font-bold text-primary">
                    Usulan Aksi (Berhenti di Approval)
                  </p>
                  <p className="mt-1 text-foreground leading-relaxed">{ins.recommendedAction}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
