"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, ImageIcon, RefreshCw, Upload, XCircle } from "lucide-react";
import { useDemo } from "@/components/DemoProvider";
import { fmtWib } from "@/lib/format";
import { getRoleCapabilities } from "@/lib/security/role-ui";
import type { ContentStatus } from "@/lib/types";

const TASK_STATUS_STYLES: Partial<Record<ContentStatus, string>> = {
  MENUNGGU_DESIGN: "border-ink bg-signal/25 text-foreground",
  PERLU_REVISI: "border-destructive/40 bg-destructive/10 text-destructive",
  MENUNGGU_APPROVAL: "border-primary/40 bg-primary/10 text-primary",
  TERJADWAL: "border-success/40 bg-success/10 text-success",
  TAYANG: "border-success/40 bg-success/10 text-success",
  SANDBOX: "border-ink bg-signal/25 text-foreground",
};

export default function DesignTasksPage() {
  const {
    mode,
    basePath,
    apiHeaders,
    persona,
    actorRoles,
    snapshot,
    loading,
    error,
    setSnapshot,
    setPersona,
    refreshState,
  } = useDemo();
  const caps = getRoleCapabilities(actorRoles);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTION" | "DONE">("ALL");
  const [campaignFilter, setCampaignFilter] = useState<string>("ALL");
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  if (loading && !snapshot) {
    return (
      <div
        className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6 space-y-6"
        aria-busy="true"
        aria-label="Memuat antrean tugas design"
      >
        <div className="space-y-2 border-b border-border pb-4">
          <div className="h-3 w-36 rounded-[2px] bg-surface-subtle animate-pulse" />
          <div className="h-7 w-72 rounded-[2px] bg-surface-subtle animate-pulse" />
        </div>
        {[1, 2].map((n) => (
          <div key={n} className="editorial-frame bg-surface h-64 animate-pulse" />
        ))}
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
                Tugas Design Gagal Dimuat
              </h1>
              <p className="text-sm text-muted-foreground">
                {error ?? "Data antrean design belum tersedia saat ini."}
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

  const runFixtureUpload = async (taskId: string, fixture: "fail_1x1_png" | "pass_4x5_jpeg") => {
    setBusyTaskId(taskId);
    setFeedback(null);
    try {
      const res = await fetch("/api/design/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...apiHeaders },
        body: JSON.stringify({
          designTaskId: taskId,
          fixture,
          role: mode === "demo" ? persona : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, text: json.error ?? "Upload ditolak server." });
        return;
      }
      setSnapshot(json.snapshot);
      setFeedback({
        ok: Boolean(json.qc?.passed),
        text: json.qc?.passed
          ? "QC Teknis & Claim Checker LOLOS. Konten berpindah ke MENUNGGU_APPROVAL."
          : `QC Teknis MENOLAK asset (${json.qc?.issues?.join(" ") ?? ""}). Status kembali ke PERLU_REVISI.`,
      });
    } catch {
      setFeedback({ ok: false, text: "Gagal menghubungi endpoint upload QC." });
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleRealFileUpload = async (taskId: string, file: File | null) => {
    if (!file) return;
    setBusyTaskId(taskId);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("designTaskId", taskId);
      if (mode === "demo") {
        fd.append("role", persona);
      }

      const res = await fetch("/api/design/upload", {
        method: "POST",
        headers: { ...apiHeaders },
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, text: json.error ?? "Upload gagal." });
        return;
      }
      setSnapshot(json.snapshot);
      setFeedback({
        ok: Boolean(json.qc?.passed),
        text: json.qc?.passed
          ? "Upload berhasil dan LOLOS QC teknis."
          : `Upload diterima namun DITOLAK QC: ${json.qc?.issues?.join(" ") ?? ""}`,
      });
    } catch {
      setFeedback({ ok: false, text: "Gagal mengunggah file visual." });
    } finally {
      setBusyTaskId(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6 space-y-6 pb-24">
      <header className="border-b border-border pb-4 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
            Produksi Visual · QC Teknis
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Tugas Design &amp; QC Teknis
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl">
            Visual final dibuat oleh designer manusia. Showcaller menyusun design brief, storyboard, dan memvalidasi spesifikasi teknis sebelum masuk approval.
          </p>
        </div>

        {mode === "demo" && !caps.canUploadDesign && (
          <button
            type="button"
            onClick={() => setPersona("DESIGNER")}
            className="neo-btn min-h-[44px] sm:min-h-[38px] bg-signal px-3.5 py-2 text-xs font-bold text-signal-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            Beralih ke Peran Designer untuk Upload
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

      {snapshot.designTasks.length === 0 ? (
        <div className="editorial-frame bg-surface p-6 space-y-3">
          <h2 className="font-display text-base font-bold text-foreground">
            Belum ada tugas design aktif
          </h2>
          <p className="text-sm text-muted-foreground">
            Susun brief campaign di ruang Ideasi &amp; Chat terlebih dahulu agar Showcaller membuatkan design brief dan target rasio asset.
          </p>
          <Link
            href={`${basePath}/chat`}
            className="neo-btn inline-flex min-h-[44px] items-center bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            Buka Ideasi &amp; Chat
          </Link>
        </div>
      ) : (
        (() => {
          const filteredTasks = snapshot.designTasks.filter((t) => {
            if (campaignFilter !== "ALL" && t.campaignId !== campaignFilter) return false;
            const needsAction = t.status === "MENUNGGU_DESIGN" || t.status === "PERLU_REVISI";
            if (statusFilter === "ACTION") return needsAction;
            if (statusFilter === "DONE") return !needsAction;
            return true;
          });

          return (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[2px] border border-border bg-surface px-4 py-3 text-xs">
                <div role="group" aria-label="Filter status tugas design" className="flex flex-wrap gap-1.5">
                  {[
                    { key: "ALL", label: "Semua" },
                    { key: "ACTION", label: "Perlu Aksi" },
                    { key: "DONE", label: "Selesai / Approval" },
                  ].map((tab) => {
                    const active = statusFilter === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setStatusFilter(tab.key as "ALL" | "ACTION" | "DONE")}
                        className={`min-h-[38px] rounded-[2px] border px-3 py-1.5 font-mono font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                          active
                            ? "border-ink bg-ink text-accent-foreground"
                            : "border-border-strong bg-background text-foreground hover:border-ink"
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  <label htmlFor="design-campaign-filter" className="font-mono text-muted-foreground">
                    Campaign:
                  </label>
                  <select
                    id="design-campaign-filter"
                    value={campaignFilter}
                    onChange={(e) => setCampaignFilter(e.target.value)}
                    className="min-h-[38px] rounded-[2px] border border-border-strong bg-input px-2.5 py-1 text-foreground focus:outline-none focus:border-primary"
                  >
                    <option value="ALL">Semua Campaign</option>
                    {snapshot.campaigns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {filteredTasks.length === 0 ? (
                <div className="editorial-frame bg-surface p-6 text-xs text-muted-foreground space-y-2">
                  <p className="font-semibold text-foreground">
                    Tidak ada tugas design yang cocok dengan filter aktif.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter("ALL");
                      setCampaignFilter("ALL");
                    }}
                    className="font-mono font-semibold text-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    Reset Filter
                  </button>
                </div>
              ) : (
                <div className="space-y-6">
                  {filteredTasks.map((task) => {
            const content = snapshot.contentItems.find((c) => c.id === task.contentItemId);
            const asset = content?.assetId
              ? snapshot.assets.find((a) => a.id === content.assetId)
              : null;
            const qc = content?.qcResult;
            const statusClass =
              TASK_STATUS_STYLES[task.status] ??
              "border-border-strong bg-background text-foreground";

            return (
              <section key={task.id} className="editorial-frame bg-surface overflow-hidden">
                <div className="border-b border-border bg-surface-subtle/40 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <h2 className="font-display text-base font-bold text-foreground">
                      {task.brief.keyMessage}
                    </h2>
                    <p className="text-xs font-mono text-muted-foreground">
                      PIC: {task.assignedToName} · {task.targetPlatform.toUpperCase()} ({task.targetRatio}) ·{" "}
                      {task.deadline ? fmtWib(task.deadline) : "Tanpa deadline"}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-mono font-semibold px-2.5 py-1 rounded-[2px] border shrink-0 ${statusClass}`}
                  >
                    {task.status} (v{task.currentVersion})
                  </span>
                </div>

                <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-6 text-xs">
                  <div className="md:col-span-5 space-y-2.5">
                    <p className="font-mono uppercase font-semibold text-primary">Design Brief</p>
                    <div className="space-y-2 border-t border-border pt-2.5 leading-relaxed text-foreground">
                      <p>
                        <span className="font-semibold">Tujuan:</span> {task.brief.goal}
                      </p>
                      <p>
                        <span className="font-semibold">Teks di Visual:</span>{" "}
                        {task.brief.onImageText}
                      </p>
                      <p>
                        <span className="font-semibold">Sumber Asset:</span>{" "}
                        {task.brief.sourceAssetNote}
                      </p>
                      <p>
                        <span className="font-semibold">Spesifikasi QC:</span> {task.brief.ratio} (
                        {task.brief.formatHint})
                      </p>
                    </div>
                  </div>

                  <div className="md:col-span-4 space-y-2.5">
                    <p className="font-mono uppercase font-semibold text-muted-foreground">
                      Storyboard Video
                    </p>
                    {(task.storyboard ?? []).length === 0 ? (
                      <p className="border-t border-border pt-2.5 text-muted-foreground">
                        Format gambar statis (tanpa storyboard video).
                      </p>
                    ) : (
                      <div className="divide-y divide-border border-t border-border">
                        {(task.storyboard ?? []).map((s) => (
                          <div key={s.scene} className="py-2 leading-relaxed">
                            <span className="font-mono font-bold text-primary">0{s.scene}</span>{" "}
                            <span className="font-mono text-muted-foreground">
                              ({s.durationSec}s)
                            </span>{" "}
                            <span className="text-foreground">{s.visual}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="md:col-span-3 space-y-2.5">
                    <p className="font-mono uppercase font-semibold text-muted-foreground">
                      Visual Preview
                    </p>
                    {asset ? (
                      <div className="rounded-[2px] border border-border-strong bg-background overflow-hidden max-w-[200px]">
                        <img
                          src={asset.fileUrl}
                          alt={asset.name}
                          width={asset.width ?? 400}
                          height={asset.height ?? 500}
                          className="w-full aspect-[4/5] object-cover block"
                        />
                        <p className="px-2.5 py-1.5 border-t border-border font-mono text-xs truncate text-foreground">
                          {asset.name}
                        </p>
                      </div>
                    ) : (
                      <div className="h-44 rounded-[2px] border border-dashed border-border-strong bg-background flex flex-col items-center justify-center text-muted-foreground p-3 text-center gap-1.5">
                        <ImageIcon className="h-6 w-6" aria-hidden="true" />
                        <span>Menunggu upload designer</span>
                      </div>
                    )}
                  </div>
                </div>

                {qc && (
                  <div
                    className={`mx-5 mb-5 rounded-[2px] border p-3.5 text-xs space-y-1.5 ${
                      qc.passed
                        ? "border-success/40 bg-success/10 text-foreground"
                        : "border-destructive/40 bg-destructive/10 text-foreground"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-bold font-mono uppercase">
                      {qc.passed ? (
                        <CheckCircle2 className="h-4 w-4 text-success shrink-0" aria-hidden="true" />
                      ) : (
                        <XCircle className="h-4 w-4 text-destructive shrink-0" aria-hidden="true" />
                      )}
                      <span>QC Teknis: {qc.passed ? "LOLOS" : "DITOLAK (Perlu Revisi)"}</span>
                    </div>
                    {qc.issues.map((issue, i) => (
                      <p key={i}>• {issue}</p>
                    ))}
                    {asset && (
                      <p className="font-mono text-muted-foreground pt-1">
                        Dimensi: {asset.width ?? "?"}x{asset.height ?? "?"} px · {asset.mimeType}
                      </p>
                    )}
                  </div>
                )}

                <div className="px-5 py-3.5 border-t border-border bg-surface-subtle/30 flex flex-wrap items-center gap-2.5 text-xs">
                  {caps.canUploadDesign ? (
                    <>
                      <label className="inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-[2px] border border-border-strong bg-surface px-3.5 py-2 font-semibold text-foreground hover:border-ink cursor-pointer focus-within:outline-2 focus-within:outline-ring">
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Upload Gambar Asli (JPEG/PNG)</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="sr-only"
                          disabled={busyTaskId === task.id}
                          onChange={(e) =>
                            void handleRealFileUpload(task.id, e.target.files?.[0] ?? null)
                          }
                        />
                      </label>

                      {mode === "demo" && (
                        <>
                          <button
                            type="button"
                            disabled={busyTaskId === task.id}
                            onClick={() => void runFixtureUpload(task.id, "fail_1x1_png")}
                            className="min-h-[44px] sm:min-h-[38px] rounded-[2px] border border-destructive/40 bg-surface px-3.5 py-2 font-semibold text-destructive hover:bg-destructive/10 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                          >
                            Uji Gagal QC (1:1 PNG)
                          </button>

                          <button
                            type="button"
                            disabled={busyTaskId === task.id}
                            onClick={() => void runFixtureUpload(task.id, "pass_4x5_jpeg")}
                            className="neo-btn min-h-[44px] sm:min-h-[38px] bg-primary px-4 py-2 font-bold text-primary-foreground disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                          >
                            Uji Lolos QC (4:5 JPEG)
                          </button>
                        </>
                      )}
                    </>
                  ) : (
                    <span className="text-muted-foreground font-mono">
                      Upload aset visual hanya untuk peran Designer atau Owner / Admin.
                    </span>
                  )}
                </div>
              </section>
            );
          })}
                </div>
              )}
            </div>
          );
        })()
      )}
    </div>
  );
}
