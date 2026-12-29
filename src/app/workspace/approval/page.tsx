"use client";

import React, { useState } from "react";
import { useDemo } from "@/components/DemoProvider";
import { fmtIdr, fmtWib } from "@/lib/format";
import type { ApprovalDecision, ContentItemRecord } from "@/lib/types";

export default function ApprovalInboxPage() {
  const { persona, snapshot, setSnapshot, setPersona } = useDemo();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftCopy, setDraftCopy] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!snapshot) {
    return <div className="p-6 text-sm text-muted-foreground">Memuat antrean approval...</div>;
  }

  const handleDecision = async (contentItemId: string, decision: ApprovalDecision) => {
    setBusyId(contentItemId);
    setFeedback(null);
    try {
      const res = await fetch("/api/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: persona, contentItemId, decision }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback(json.error ?? "Keputusan approval ditolak.");
        return;
      }
      setSnapshot(json.snapshot);
      setFeedback(`Status konten diperbarui ke ${json.status}.`);
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveCopy = async (item: ContentItemRecord) => {
    setBusyId(item.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/content/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: persona, copyText: draftCopy }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback(json.error ?? "Gagal mengubah copy.");
        return;
      }
      setEditingId(null);
      setSnapshot(json.snapshot);
      setFeedback(
        json.invalidatedPreviousApproval
          ? "Copy diubah: hash versi berubah dan approval sebelumnya otomatis DIBATALKAN."
          : "Copy diperbarui dengan hash versi baru."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handlePublish = async (
    contentItemId: string,
    opts?: { simulateTimeout?: boolean; verifyUncertain?: boolean }
  ) => {
    setBusyId(contentItemId);
    setFeedback(null);
    try {
      const res = await fetch("/api/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: persona,
          contentItemId,
          simulateTimeout: opts?.simulateTimeout,
          verifyUncertain: opts?.verifyUncertain,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback(json.error ?? "Publish ditolak server.");
        return;
      }
      setSnapshot(json.snapshot);
      setFeedback(`Hasil publish: ${json.status} (Attempt: ${json.attemptId}).`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="p-6 max-w-5xl space-y-6">
      <div className="border-b border-border pb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold">Approval Inbox &amp; Publish Gate (Terikat Versi)</h1>
          <p className="text-xs text-muted-foreground">
            Setiap keputusan terikat ke version hash konten. Perubahan materi otomatis membatalkan approval lama.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono px-2.5 py-1 rounded border border-border bg-surface">
            Peran Aktif: {persona}
          </span>
          {persona !== "OWNER" && (
            <button
              type="button"
              onClick={() => setPersona("OWNER")}
              className="rounded bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground"
            >
              Switch ke Owner
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="rounded border border-primary/40 bg-primary/10 px-3 py-2 text-xs">
          {feedback}
        </div>
      )}

      <div className="space-y-4">
        {snapshot.contentItems.map((item) => {
          const account = snapshot.connectedAccounts.find((a) => a.id === item.targetAccountId);
          const attempt = snapshot.publishAttempts.find((p) => p.contentItemId === item.id);
          const asset = item.assetId
            ? snapshot.assets.find((a) => a.id === item.assetId)
            : null;

          return (
            <div key={item.id} className="rounded border border-border bg-surface p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
                <div>
                  <p className="text-sm font-semibold">{item.title}</p>
                  <p className="text-xs text-muted-foreground font-mono">
                    v{item.version} | Hash: {item.versionHash} | Jadwal: {fmtWib(item.scheduledAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono px-2 py-0.5 rounded border border-border bg-background">
                    {account?.mode ?? "SANDBOX"}
                  </span>
                  <span className="text-xs font-mono px-2 py-0.5 rounded border border-primary/40 bg-primary/10 text-primary">
                    {item.status}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                <div className={asset ? "md:col-span-9 space-y-2" : "md:col-span-12 space-y-2"}>
                  {editingId === item.id ? (
                    <div className="space-y-2">
                      <textarea
                        rows={3}
                        value={draftCopy}
                        onChange={(e) => setDraftCopy(e.target.value)}
                        className="w-full rounded border border-border-strong bg-input p-2.5 text-xs"
                      />
                      <div className="flex gap-2 text-xs">
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void handleSaveCopy(item)}
                          className="rounded bg-primary px-3 py-1.5 font-semibold text-primary-foreground"
                        >
                          Simpan Copy Baru (Reset Approval)
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded border border-border-strong px-3 py-1.5"
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <p className="text-xs leading-relaxed bg-background border border-border rounded p-3">
                        {item.copyText}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(item.id);
                          setDraftCopy(item.copyText);
                        }}
                        className="text-xs underline text-muted-foreground hover:text-foreground"
                      >
                        Edit Copy (uji invalidasi approval versi)
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs tabular-nums pt-1">
                    <div>
                      <span className="text-muted-foreground">Akun &amp; Format:</span>
                      <p className="font-medium capitalize">
                        {account?.accountHandle ?? item.platform} ({item.format})
                      </p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Batas Biaya Konten:</span>
                      <p className="font-mono font-semibold">{fmtIdr(item.maxBudgetIdr)}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Status QC / Claim:</span>
                      <p className="font-mono">
                        {item.qcResult?.passed ? "QC LOLOS" : "Menunggu QC / Asset"} |{" "}
                        {item.claimResult?.passed ? "CLAIM LOLOS" : "Menunggu Cek"}
                      </p>
                    </div>
                  </div>
                </div>

                {asset && (
                  <div className="md:col-span-3 rounded border border-border bg-background p-2 space-y-1">
                    <img
                      src={asset.fileUrl}
                      alt={asset.name}
                      className="w-full h-36 object-contain rounded bg-black/5"
                    />
                    <p className="font-mono text-xs truncate">
                      {asset.width ?? "?"}x{asset.height ?? "?"} px
                    </p>
                  </div>
                )}
              </div>

              {attempt && (
                <div className="rounded border border-border bg-background p-2.5 text-xs font-mono">
                  Attempt {attempt.id}: {attempt.status} | Idempotency: {attempt.idempotencyKey}
                  {attempt.platformPostUrl ? ` | URL: ${attempt.platformPostUrl}` : ""}
                </div>
              )}

              <div className="pt-3 border-t border-border flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => void handleDecision(item.id, "APPROVED")}
                  className="rounded bg-primary px-3 py-1.5 font-semibold text-primary-foreground disabled:opacity-50"
                >
                  Approve
                </button>
                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => void handleDecision(item.id, "REVISION_REQUESTED")}
                  className="rounded border border-border-strong bg-background px-2.5 py-1.5 font-medium"
                >
                  Minta Revisi
                </button>
                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => void handleDecision(item.id, "DEFERRED")}
                  className="rounded border border-border-strong bg-background px-2.5 py-1.5 font-medium"
                >
                  Tunda
                </button>
                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => void handleDecision(item.id, "REJECTED")}
                  className="rounded border border-destructive/40 bg-destructive/10 px-2.5 py-1.5 font-medium text-destructive"
                >
                  Tolak
                </button>

                <span className="text-muted-foreground mx-1">|</span>

                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => void handlePublish(item.id)}
                  className="rounded border border-success/50 bg-success/10 px-3 py-1.5 font-semibold text-success disabled:opacity-50"
                >
                  Publish ({account?.mode ?? "SANDBOX"})
                </button>

                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => void handlePublish(item.id, { simulateTimeout: true })}
                  className="rounded border border-warning/50 bg-warning/10 px-2.5 py-1.5 font-medium text-warning"
                >
                  Simulasi Timeout
                </button>

                {item.status === "TIDAK_PASTI" && (
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void handlePublish(item.id, { verifyUncertain: true })}
                    className="rounded bg-warning px-2.5 py-1.5 font-semibold text-black"
                  >
                    Verifikasi Platform &amp; Retry
                  </button>
                )}

                <a
                  href={`/api/export/${item.id}?role=${persona}`}
                  className="ml-auto rounded border border-border-strong bg-secondary px-2.5 py-1.5 font-medium"
                >
                  Export Paket
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
