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
      <div className="border-b border-border pb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold">Tugas Design &amp; QC Teknis</h1>
          <p className="text-xs text-muted-foreground">
            Visual final dibuat oleh designer manusia. Showcaller menyusun design brief, storyboard, dan menjalankan QC rasio serta format API.
          </p>
        </div>
        {persona !== "DESIGNER" && persona !== "OWNER" && (
          <button
            type="button"
            onClick={() => setPersona("DESIGNER")}
            className="rounded border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary"
          >
            Beralih ke Peran Designer untuk Upload
          </button>
        )}
      </div>

      {feedback && (
        <div className="rounded border border-primary/40 bg-primary/10 px-3 py-2 text-xs">
          {feedback}
        </div>
      )}

      <div className="space-y-4">
        {snapshot.designTasks.map((task) => {
          const content = snapshot.contentItems.find((c) => c.id === task.contentItemId);
          const asset = content?.assetId
            ? snapshot.assets.find((a) => a.id === content.assetId)
            : null;
          const qc = content?.qcResult;

          return (
            <div key={task.id} className="rounded border border-border bg-surface p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
                <div>
                  <p className="text-sm font-semibold">{task.brief.keyMessage}</p>
                  <p className="text-xs text-muted-foreground">
                    PIC: {task.assignedToName} | Target: {task.targetPlatform.toUpperCase()} ({task.targetRatio}) | Deadline: {fmtWib(task.deadline)}
                  </p>
                </div>
                <span className="text-xs font-mono px-2 py-0.5 rounded border border-warning/40 bg-warning/10 text-warning">
                  {task.status} (v{task.currentVersion})
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 text-xs">
                <div className="md:col-span-5 space-y-1.5">
                  <p className="font-mono uppercase text-muted-foreground">Design Brief</p>
                  <p><span className="font-semibold">Tujuan:</span> {task.brief.goal}</p>
                  <p><span className="font-semibold">Teks di Visual:</span> {task.brief.onImageText}</p>
                  <p><span className="font-semibold">Sumber Asset:</span> {task.brief.sourceAssetNote}</p>
                  <p><span className="font-semibold">Spesifikasi QC:</span> {task.brief.ratio} ({task.brief.formatHint})</p>
                </div>

                <div className="md:col-span-4 space-y-1.5">
                  <p className="font-mono uppercase text-muted-foreground">Storyboard Video</p>
                  {(task.storyboard ?? []).length === 0 ? (
                    <p className="text-muted-foreground">Format gambar statis (tanpa storyboard video).</p>
                  ) : (
                    (task.storyboard ?? []).map((s) => (
                      <p key={s.scene}>
                        <span className="font-mono font-semibold">Scene {s.scene} ({s.durationSec}s):</span> {s.visual}
                      </p>
                    ))
                  )}
                </div>

                <div className="md:col-span-3">
                  <p className="font-mono uppercase text-muted-foreground mb-1.5">Preview Asset</p>
                  {asset ? (
                    <div className="rounded border border-border bg-background p-2 space-y-1.5">
                      <img
                        src={asset.fileUrl}
                        alt={asset.name}
                        className="w-full h-44 object-contain rounded bg-black/5"
                      />
                      <p className="font-mono text-xs truncate">{asset.name}</p>
                    </div>
                  ) : (
                    <div className="h-44 rounded border border-dashed border-border-strong bg-background flex flex-col items-center justify-center text-muted-foreground p-3 text-center gap-1.5">
                      <ImageIcon className="h-6 w-6" />
                      <span>Belum ada asset diunggah</span>
                    </div>
                  )}
                </div>
              </div>

              {qc && (
                <div
                  className={`rounded border p-3 text-xs space-y-1 ${
                    qc.passed
                      ? "border-success/40 bg-success/5"
                      : "border-destructive/40 bg-destructive/5"
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-semibold">
                    {qc.passed ? (
                      <CheckCircle2 className="h-4 w-4 text-success" />
                    ) : (
                      <XCircle className="h-4 w-4 text-destructive" />
                    )}
                    <span>
                      Hasil QC Teknis: {qc.passed ? "LOLOS" : "DITOLAK (Perlu Revisi)"}
                    </span>
                  </div>
                  {qc.issues.map((issue, i) => (
                    <p key={i}>• {issue}</p>
                  ))}
                  {asset && (
                    <p className="font-mono text-muted-foreground pt-1">
                      Dimensi terbaca: {asset.width ?? "?"}x{asset.height ?? "?"} px | {asset.mimeType}
                    </p>
                  )}
                </div>
              )}

              <div className="pt-3 border-t border-border flex flex-wrap items-center gap-2 text-xs">
                <label className="inline-flex items-center gap-1.5 rounded border border-border-strong bg-background px-3 py-1.5 font-medium cursor-pointer hover:border-primary/60">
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
                  className="rounded border border-destructive/40 bg-destructive/10 px-3 py-1.5 font-medium text-destructive disabled:opacity-50"
                >
                  Uji Gagal QC (1:1 PNG)
                </button>

                <button
                  type="button"
                  disabled={busyTaskId === task.id}
                  onClick={() => void runFixtureUpload(task.id, "pass_4x5_jpeg")}
                  className="rounded bg-primary px-3 py-1.5 font-semibold text-primary-foreground disabled:opacity-50"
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
