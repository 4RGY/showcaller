"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { useDemo } from "@/components/DemoProvider";
import { fmtIdr, fmtWib } from "@/lib/format";
import { getRoleCapabilities } from "@/lib/security/role-ui";
import type { ApprovalDecision, ContentItemRecord, ContentStatus } from "@/lib/types";

const CONTENT_STATUS_STYLES: Partial<Record<ContentStatus, string>> = {
  MENUNGGU_APPROVAL: "border-primary/40 bg-primary/10 text-primary",
  TERJADWAL: "border-success/40 bg-success/10 text-success",
  TAYANG: "border-success/40 bg-success/10 text-success",
  SANDBOX: "border-ink bg-signal/25 text-foreground",
  PERLU_REVISI: "border-warning/40 bg-warning/10 text-warning",
  DITOLAK: "border-destructive/40 bg-destructive/10 text-destructive",
  TIDAK_PASTI: "border-warning/40 bg-warning/10 text-warning",
};

export default function ApprovalInboxPage() {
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
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftCopy, setDraftCopy] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PENDING" | "PROCESSED">("ALL");
  const [campaignFilter, setCampaignFilter] = useState<string>("ALL");
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  if (loading && !snapshot) {
    return (
      <div
        className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6 space-y-6"
        aria-busy="true"
        aria-label="Memuat antrean approval"
      >
        <div className="space-y-2 border-b border-border pb-4">
          <div className="h-3 w-36 rounded-[2px] bg-surface-subtle animate-pulse" />
          <div className="h-7 w-72 rounded-[2px] bg-surface-subtle animate-pulse" />
        </div>
        {[1, 2].map((n) => (
          <div key={n} className="editorial-frame bg-surface h-56 animate-pulse" />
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
                Approval Inbox Gagal Dimuat
              </h1>
              <p className="text-sm text-muted-foreground">
                {error ?? "Data antrean approval belum tersedia saat ini."}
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

  const handleDecision = async (contentItemId: string, decision: ApprovalDecision) => {
    setBusyId(contentItemId);
    setFeedback(null);
    try {
      const res = await fetch("/api/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...apiHeaders },
        body: JSON.stringify({
          role: mode === "demo" ? persona : undefined,
          contentItemId,
          decision,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, text: json.error ?? "Keputusan approval ditolak." });
        return;
      }
      setSnapshot(json.snapshot);
      setFeedback({ ok: true, text: `Status konten diperbarui ke ${json.status}.` });
    } catch {
      setFeedback({ ok: false, text: "Gagal mengirim keputusan approval." });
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
        headers: { "Content-Type": "application/json", ...apiHeaders },
        body: JSON.stringify({
          role: mode === "demo" ? persona : undefined,
          copyText: draftCopy,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, text: json.error ?? "Gagal mengubah copy." });
        return;
      }
      setEditingId(null);
      setSnapshot(json.snapshot);
      setFeedback({
        ok: true,
        text: json.invalidatedPreviousApproval
          ? "Copy diubah: hash versi berubah dan approval sebelumnya otomatis DIBATALKAN."
          : "Copy diperbarui dengan hash versi baru.",
      });
    } catch {
      setFeedback({ ok: false, text: "Gagal menyimpan perubahan copy." });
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
        headers: { "Content-Type": "application/json", ...apiHeaders },
        body: JSON.stringify({
          role: mode === "demo" ? persona : undefined,
          contentItemId,
          simulateTimeout: opts?.simulateTimeout,
          verifyUncertain: opts?.verifyUncertain,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, text: json.error ?? "Publish ditolak server." });
        return;
      }
      setSnapshot(json.snapshot);
      setFeedback({
        ok: true,
        text: `Hasil publish: ${json.status} (Attempt: ${json.attemptId}).`,
      });
    } catch {
      setFeedback({ ok: false, text: "Gagal menghubungi endpoint publish." });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-6 space-y-6 pb-24">
      <header className="border-b border-border pb-4 space-y-1">
        <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
          Approval &amp; Publish Gate
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          Approval Inbox &amp; Publish Gate
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl">
          Setiap keputusan terikat ke version hash SHA-256 konten. Perubahan copy atau jadwal otomatis membatalkan approval lama.
        </p>
      </header>

      {!caps.canApprove && (
        <div className="rounded-[2px] border border-warning/40 bg-warning/10 px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2 text-foreground">
          <span>
            Mode lihat saja: keputusan Approve, Revisi, Tolak, Edit Copy, dan Publish hanya tersedia untuk peran Owner / Admin.
          </span>
          {mode === "demo" && (
            <button
              type="button"
              onClick={() => setPersona("OWNER")}
              className="font-mono font-bold underline underline-offset-4 text-primary focus-visible:outline-2 focus-visible:outline-ring"
            >
              Switch ke Owner
            </button>
          )}
        </div>
      )}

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

      {snapshot.contentItems.length === 0 ? (
        <div className="editorial-frame bg-surface p-6 space-y-3">
          <h2 className="font-display text-base font-bold text-foreground">
            Belum ada konten di antrean approval
          </h2>
          <p className="text-sm text-muted-foreground">
            Buat rencana konten lewat Ideasi &amp; Chat atau selesaikan unggahan visual di Tugas Design terlebih dahulu.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href={`${basePath}/chat`}
              className="neo-btn inline-flex min-h-[44px] items-center bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              Buka Ideasi &amp; Chat
            </Link>
            <Link
              href={`${basePath}/design`}
              className="inline-flex min-h-[44px] items-center rounded-[2px] border border-border-strong bg-surface px-4 py-2 text-xs font-semibold text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
            >
              Buka Tugas Design
            </Link>
          </div>
        </div>
      ) : (
        (() => {
          const filteredItems = snapshot.contentItems.filter((item) => {
            if (campaignFilter !== "ALL" && item.campaignId !== campaignFilter) return false;
            const needsDecision =
              item.status === "MENUNGGU_APPROVAL" || item.status === "TIDAK_PASTI";
            if (statusFilter === "PENDING") return needsDecision;
            if (statusFilter === "PROCESSED") return !needsDecision;
            return true;
          });

          return (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[2px] border border-border bg-surface px-4 py-3 text-xs">
                <div role="group" aria-label="Filter status approval" className="flex flex-wrap gap-1.5">
                  {[
                    { key: "ALL", label: "Semua" },
                    { key: "PENDING", label: "Perlu Keputusan" },
                    { key: "PROCESSED", label: "Sudah Diproses" },
                  ].map((tab) => {
                    const active = statusFilter === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          setStatusFilter(tab.key as "ALL" | "PENDING" | "PROCESSED")
                        }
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
                  <label htmlFor="approval-campaign-filter" className="font-mono text-muted-foreground">
                    Campaign:
                  </label>
                  <select
                    id="approval-campaign-filter"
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

              {filteredItems.length === 0 ? (
                <div className="editorial-frame bg-surface p-6 text-xs text-muted-foreground space-y-2">
                  <p className="font-semibold text-foreground">
                    Tidak ada konten yang cocok dengan filter aktif.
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
                <div className="space-y-5">
                  {filteredItems.map((item) => {
            const account = snapshot.connectedAccounts.find((a) => a.id === item.targetAccountId);
            const attempt = snapshot.publishAttempts.find((p) => p.contentItemId === item.id);
            const asset = item.assetId
              ? snapshot.assets.find((a) => a.id === item.assetId)
              : null;
            const statusClass =
              CONTENT_STATUS_STYLES[item.status] ??
              "border-border-strong bg-background text-foreground";
            const exportHref =
              mode === "demo"
                ? `/api/export/${item.id}?role=${persona}`
                : `/api/export/${item.id}`;

            return (
              <section key={item.id} className="editorial-frame bg-surface overflow-hidden">
                <div className="px-5 py-3.5 border-b border-border bg-surface-subtle/40 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="font-display text-base font-bold text-foreground">
                      {item.title}
                    </h2>
                    <p className="text-xs text-muted-foreground font-mono mt-0.5">
                      VERSI v{item.version} · HASH {item.versionHash} ·{" "}
                      {item.scheduledAt ? fmtWib(item.scheduledAt) : "Belum dijadwalkan"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-mono px-2 py-0.5 rounded-[2px] border border-border-strong bg-background text-muted-foreground">
                      {account?.mode ?? "SANDBOX"}
                    </span>
                    <span
                      className={`text-xs font-mono font-semibold px-2.5 py-0.5 rounded-[2px] border ${statusClass}`}
                    >
                      {item.status}
                    </span>
                  </div>
                </div>

                <div className="p-5 flex flex-col sm:flex-row gap-5 items-start">
                  {asset && (
                    <div className="w-28 shrink-0 rounded-[2px] border border-border-strong bg-background overflow-hidden">
                      <img
                        src={asset.fileUrl}
                        alt={asset.name}
                        width={asset.width ?? 400}
                        height={asset.height ?? 500}
                        className="w-full aspect-[4/5] object-cover block"
                      />
                      <p className="px-2 py-1 border-t border-border font-mono text-xs truncate text-foreground">
                        {asset.width ?? "?"}x{asset.height ?? "?"}
                      </p>
                    </div>
                  )}

                  <div className="flex-1 min-w-0 space-y-4">
                    {caps.canApprove && editingId === item.id ? (
                      <div className="space-y-2.5">
                        <label
                          htmlFor={`copy-edit-${item.id}`}
                          className="block text-xs font-mono uppercase text-muted-foreground"
                        >
                          Edit Copy Konten
                        </label>
                        <textarea
                          id={`copy-edit-${item.id}`}
                          rows={3}
                          value={draftCopy}
                          onChange={(e) => setDraftCopy(e.target.value)}
                          className="w-full rounded-[2px] border border-border-strong bg-input p-3 text-xs sm:text-sm text-foreground focus:outline-none focus:border-primary"
                        />
                        <div className="flex flex-wrap gap-2 text-xs">
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => void handleSaveCopy(item)}
                            className="neo-btn min-h-[44px] sm:min-h-[38px] bg-primary px-3.5 py-1.5 font-semibold text-primary-foreground disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                          >
                            Simpan Copy Baru (Reset Approval)
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="min-h-[44px] sm:min-h-[38px] rounded-[2px] border border-border-strong bg-surface px-3.5 py-1.5 font-medium text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
                          >
                            Batal
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <p className="text-xs sm:text-sm leading-relaxed text-foreground">
                          {item.copyText}
                        </p>
                        {caps.canApprove && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(item.id);
                              setDraftCopy(item.copyText);
                            }}
                            className="text-xs font-mono underline underline-offset-4 text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                          >
                            Edit Copy (uji invalidasi approval versi)
                          </button>
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-border pt-3.5 text-xs tabular-nums">
                      <div>
                        <p className="font-mono uppercase text-muted-foreground">
                          Akun &amp; Format
                        </p>
                        <p className="font-medium capitalize mt-0.5 text-foreground">
                          {account?.accountHandle ?? item.platform} ({item.format})
                        </p>
                      </div>
                      <div>
                        <p className="font-mono uppercase text-muted-foreground">
                          Batas Biaya Konten
                        </p>
                        <p className="font-mono font-semibold mt-0.5 text-foreground">
                          {fmtIdr(item.maxBudgetIdr)}
                        </p>
                      </div>
                      <div>
                        <p className="font-mono uppercase text-muted-foreground">QC &amp; Claim</p>
                        <p className="font-mono mt-0.5 text-foreground">
                          {item.qcResult?.passed ? "QC LOLOS" : "Menunggu QC"} ·{" "}
                          {item.claimResult?.passed ? "CLAIM LOLOS" : "Menunggu Cek"}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {attempt && (
                  <div className="mx-5 mb-4 rounded-[2px] border border-border bg-background px-3.5 py-2.5 text-xs font-mono text-foreground">
                    ATTEMPT {attempt.id}: {attempt.status} · KEY {attempt.idempotencyKey}
                    {attempt.platformPostUrl ? ` · URL ${attempt.platformPostUrl}` : ""}
                  </div>
                )}

                <div className="px-5 py-3.5 border-t border-border bg-surface-subtle/30 flex flex-wrap items-center justify-between gap-3 text-xs">
                  {caps.canApprove ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleDecision(item.id, "APPROVED")}
                        className="neo-btn min-h-[44px] sm:min-h-[38px] bg-primary px-4 py-1.5 font-semibold text-primary-foreground disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleDecision(item.id, "REVISION_REQUESTED")}
                        className="min-h-[44px] sm:min-h-[38px] rounded-[2px] border border-border-strong bg-surface px-3 py-1.5 font-medium text-foreground hover:border-ink disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        Minta Revisi
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleDecision(item.id, "DEFERRED")}
                        className="min-h-[44px] sm:min-h-[38px] rounded-[2px] border border-border-strong bg-surface px-3 py-1.5 font-medium text-foreground hover:border-ink disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        Tunda
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleDecision(item.id, "REJECTED")}
                        className="min-h-[44px] sm:min-h-[38px] rounded-[2px] border border-destructive/40 bg-surface px-3 py-1.5 font-medium text-destructive hover:bg-destructive/10 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        Tolak
                      </button>
                    </div>
                  ) : (
                    <span className="text-muted-foreground font-mono">
                      Menunggu keputusan Owner / Admin
                    </span>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    {caps.canPublish && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void handlePublish(item.id)}
                          className="min-h-[44px] sm:min-h-[38px] rounded-[2px] border border-success bg-success/10 px-3.5 py-1.5 font-semibold text-success hover:bg-success/15 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                        >
                          {account
                            ? `Publish (${account.mode})`
                            : mode === "demo"
                              ? "Publish (SANDBOX)"
                              : "Publish"}
                        </button>

                        {mode === "demo" && (
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => void handlePublish(item.id, { simulateTimeout: true })}
                            className="min-h-[44px] sm:min-h-[38px] rounded-[2px] border border-border-strong bg-surface px-3 py-1.5 text-muted-foreground hover:text-foreground hover:border-ink disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                          >
                            Simulasi Timeout
                          </button>
                        )}

                        {item.status === "TIDAK_PASTI" && (
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => void handlePublish(item.id, { verifyUncertain: true })}
                            className="neo-btn min-h-[44px] sm:min-h-[38px] bg-signal px-3 py-1.5 font-bold text-signal-foreground disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
                          >
                            Verifikasi Platform &amp; Retry
                          </button>
                        )}
                      </>
                    )}

                    <a
                      href={exportHref}
                      className="inline-flex min-h-[44px] sm:min-h-[38px] items-center rounded-[2px] border border-border-strong bg-surface px-3 py-1.5 font-medium text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      Export Paket
                    </a>
                  </div>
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
