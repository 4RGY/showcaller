"use client";

import React, { useState } from "react";
import { CheckCircle2, ImageIcon, Upload, XCircle } from "lucide-react";
import { useDemo } from "@/components/DemoProvider";
import { fmtWib } from "@/lib/format";

export default function DesignTasksPage() {
  const { persona, snapshot, setSnapshot, setPersona } = useDemo();
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!snapshot) {
    return <div className="p-6 text-sm text-muted-foreground">Memuat antrean tugas design...</div>;
  }

  const runFixtureUpload = async (taskId: string, fixture: "fail_1x1_png" | "pass_4x5_jpeg") => {
    setBusyTaskId(taskId);
    setFeedback(null);
    try {
      const res = await fetch("/api/design/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ designTaskId: taskId, fixture, role: persona }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback(json.error ?? "Upload ditolak.");
        return;
      }
      setSnapshot(json.snapshot);
      setFeedback(
        json.qc?.passed
          ? "QC Teknis & Claim Checker LOLOS! Konten berpindah ke MENUNGGU_APPROVAL."
          : `QC Teknis MENOLAK asset (${json.qc?.issues?.join(" ") ?? ""}). Status kembali ke PERLU_REVISI.`
      );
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
      fd.append("role", persona);

      const res = await fetch("/api/design/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        setFeedback(json.error ?? "Upload gagal.");
        return;
      }
      setSnapshot(json.snapshot);
      setFeedback(
        json.qc?.passed
          ? "Upload berhasil dan LOLOS QC teknis!"
          : `Upload diterima namun DITOLAK QC: ${json.qc?.issues?.join(" ") ?? ""}`
      );
    } finally {
      setBusyTaskId(null);
    }
  };

  return (
    <div className="p-6 max-w-5xl space-y-6">
      {/* Constructivism-Editorial Studio Header */}
      <div className="border-b-2 border-ink pb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-primary font-bold">
            03 / PRODUKSI VISUAL
          </p>
          <h1 className="font-display text-2xl font-bold uppercase tracking-tight mt-0.5">
            Tugas Design &amp; QC Teknis
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Visual final dibuat oleh designer manusia. Showcaller menyusun design brief, storyboard, dan memvalidasi spesifikasi teknis.
          </p>
        </div>
        {persona !== "DESIGNER" && persona !== "OWNER" && (
          <button
            type="button"
            onClick={() => setPersona("DESIGNER")}
            className="neo-pill bg-signal px-3 py-1.5 text-xs font-bold text-signal-foreground"
          >
            Beralih ke Peran Designer untuk Upload
          </button>
        )}
      </div>

      {feedback && (
        <div className="border-2 border-ink bg-signal/25 px-3 py-2 text-xs font-semibold">
          {feedback}
        </div>
      )}

      <div className="space-y-6">
        {snapshot.designTasks.map((task) => {
          const content = snapshot.contentItems.find((c) => c.id === task.contentItemId);
          const asset = content?.assetId
            ? snapshot.assets.find((a) => a.id === content.assetId)
            : null;
          const qc = content?.qcResult;

          return (
            <div key={task.id} className="border-2 border-ink bg-surface overflow-hidden">
              <div className="bg-ink text-background px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-display text-sm font-bold uppercase">{task.brief.keyMessage}</p>
                  <p className="text-xs font-mono opacity-80">
                    PIC: {task.assignedToName} | {task.targetPlatform.toUpperCase()} ({task.targetRatio}) | {fmtWib(task.deadline)}
                  </p>
                </div>
                <span className="text-xs font-mono font-bold px-2.5 py-0.5 bg-signal text-signal-foreground border border-ink">
                  {task.status} (v{task.currentVersion})
                </span>
              </div>

              <div className="p-4 grid grid-cols-1 md:grid-cols-12 gap-5 text-xs">
                <div className="md:col-span-5 space-y-2">
                  <p className="font-mono uppercase font-bold text-primary">Design Brief</p>
                  <div className="space-y-1.5 border-l-2 border-primary pl-3">
                    <p><span className="font-semibold">Tujuan:</span> {task.brief.goal}</p>
                    <p><span className="font-semibold">Teks di Visual:</span> {task.brief.onImageText}</p>
                    <p><span className="font-semibold">Sumber Asset:</span> {task.brief.sourceAssetNote}</p>
                    <p><span className="font-semibold">Spesifikasi QC:</span> {task.brief.ratio} ({task.brief.formatHint})</p>
                  </div>
                </div>

                <div className="md:col-span-4 space-y-2">
                  <p className="font-mono uppercase font-bold text-muted-foreground">Storyboard Video</p>
                  {(task.storyboard ?? []).length === 0 ? (
                    <p className="text-muted-foreground">Format gambar statis (tanpa storyboard video).</p>
                  ) : (
                    <div className="space-y-1.5">
                      {(task.storyboard ?? []).map((s) => (
                        <div key={s.scene} className="border-b border-border pb-1.5">
                          <span className="font-mono font-bold text-primary">0{s.scene}</span>{" "}
                          <span className="font-mono text-muted-foreground">({s.durationSec}s)</span>{" "}
                          <span>{s.visual}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="md:col-span-3">
                  <p className="font-mono uppercase font-bold text-muted-foreground mb-2">
                    Visual Preview
                  </p>
                  {asset ? (
                    <div className="neo-card bg-background overflow-hidden max-w-[200px]">
                      <img
                        src={asset.fileUrl}
                        alt={asset.name}
                        className="w-full aspect-[4/5] object-cover block"
                      />
                      <p className="px-2 py-1 border-t border-ink font-mono text-xs truncate">
                        {asset.name}
                      </p>
                    </div>
                  ) : (
                    <div className="h-44 border-2 border-dashed border-border-strong bg-background flex flex-col items-center justify-center text-muted-foreground p-3 text-center gap-1.5">
                      <ImageIcon className="h-6 w-6" />
                      <span>Menunggu upload designer</span>
                    </div>
                  )}
                </div>
              </div>

              {qc && (
                <div
                  className={`mx-4 mb-4 border p-3 text-xs space-y-1 ${
                    qc.passed
                      ? "border-success bg-success/5"
                      : "border-primary bg-primary/5"
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold font-mono uppercase">
                    {qc.passed ? (
                      <CheckCircle2 className="h-4 w-4 text-success" />
                    ) : (
                      <XCircle className="h-4 w-4 text-primary" />
                    )}
                    <span>
                      QC Teknis: {qc.passed ? "LOLOS" : "DITOLAK (Perlu Revisi)"}
                    </span>
                  </div>
                  {qc.issues.map((issue, i) => (
                    <p key={i}>• {issue}</p>
                  ))}
                  {asset && (
                    <p className="font-mono text-muted-foreground pt-1">
                      Dimensi: {asset.width ?? "?"}x{asset.height ?? "?"} px | {asset.mimeType}
                    </p>
                  )}
                </div>
              )}

              <div className="px-4 py-3 border-t border-border bg-background flex flex-wrap items-center gap-2.5 text-xs">
                <label className="neo-pill inline-flex items-center gap-1.5 bg-surface px-3 py-1.5 font-semibold cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Upload Gambar Asli (JPEG/PNG)</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    disabled={busyTaskId === task.id}
                    onChange={(e) => void handleRealFileUpload(task.id, e.target.files?.[0] ?? null)}
                  />
                </label>

                <button
                  type="button"
                  disabled={busyTaskId === task.id}
                  onClick={() => void runFixtureUpload(task.id, "fail_1x1_png")}
                  className="border border-primary bg-surface px-3 py-1.5 font-semibold text-primary hover:bg-primary/10 disabled:opacity-50"
                >
                  Uji Gagal QC (1:1 PNG)
                </button>

                <button
                  type="button"
                  disabled={busyTaskId === task.id}
                  onClick={() => void runFixtureUpload(task.id, "pass_4x5_jpeg")}
                  className="neo-btn bg-primary px-3 py-1.5 font-bold text-primary-foreground disabled:opacity-50"
                >
                  Uji Lolos QC (4:5 JPEG)
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
