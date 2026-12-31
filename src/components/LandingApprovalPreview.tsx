"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Lock, RotateCcw, ShieldAlert } from "lucide-react";

const COPY_V1 =
  "Tutup tahun bareng Kopi Senja. Bundle 2 Cup Kopi Susu Gula Aren Rp32.000, kuota 30 voucher sampai 2 Jan.";
const COPY_V2 =
  "Tutup tahun bareng Kopi Senja! Bundle 2 Cup Kopi Susu Rp32.000, khusus 30 pemesan pertama di Bogor.";

export function LandingApprovalPreview() {
  const [edited, setEdited] = useState(false);
  const [reapproved, setReapproved] = useState(false);

  const versionLabel = edited ? "v2" : "v1";
  const hashLabel = edited ? "#4b91e0" : "#8f3a2c";
  const status: "APPROVED" | "INVALIDATED" = edited && !reapproved ? "INVALIDATED" : "APPROVED";

  const handleToggleEdit = () => {
    if (!edited) {
      setEdited(true);
      setReapproved(false);
    } else {
      setEdited(false);
      setReapproved(false);
    }
  };

  return (
    <div className="editorial-frame bg-surface flex flex-col justify-between h-full">
      <div className="border-b border-border px-6 py-4 flex items-center justify-between gap-2">
        <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
          Simulasi Approval Lock
        </span>
        <span
          className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2.5 py-0.5 text-xs font-mono font-semibold ${
            status === "APPROVED"
              ? "border-success/40 bg-success/15 text-success"
              : "border-destructive/40 bg-destructive/15 text-destructive"
          }`}
        >
          {status === "APPROVED" ? (
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{status === "APPROVED" ? `APPROVED (${versionLabel})` : "INVALIDATED"}</span>
        </span>
      </div>

      <div className="p-6 space-y-5 text-sm">
        <div>
          <p className="font-display text-base font-bold text-foreground">
            IG Feed: Bundle 2 Cup Kopi Susu Akhir Tahun
          </p>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Jadwal: 31 Des 2026, 17.00 WIB · Kanal: Instagram Sandbox
          </p>
        </div>

        <div className="border-t border-border pt-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono text-muted-foreground">
            <span>Copy aktif ({versionLabel})</span>
            <span>Hash {hashLabel}</span>
          </div>
          <p className="text-sm text-foreground leading-relaxed">{edited ? COPY_V2 : COPY_V1}</p>
        </div>

        <div className="grid grid-cols-2 gap-4 border-t border-border pt-4 font-mono tabular-nums">
          <div>
            <p className="text-xs text-muted-foreground">Margin Bundle</p>
            <p className="text-sm font-semibold text-success mt-0.5">43,8% (LOLOS)</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">QC Media &amp; Klaim</p>
            <p className="text-sm font-semibold text-success mt-0.5">4:5 JPEG (LOLOS)</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleToggleEdit}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[2px] border border-border-strong bg-background px-4 py-2 text-xs sm:text-sm font-semibold text-foreground hover:border-ink transition-colors focus-visible:outline-2 focus-visible:outline-ring"
          >
            {edited ? (
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{edited ? "Reset ke v1" : "Uji Edit Copy"}</span>
          </button>

          {edited && !reapproved && (
            <button
              type="button"
              onClick={() => setReapproved(true)}
              className="neo-btn min-h-[44px] bg-primary px-4 py-2 text-xs sm:text-sm font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              Approve Versi v2
            </button>
          )}
        </div>
      </div>

      <div className="border-t border-border px-6 py-3.5 flex items-center justify-between gap-2 text-xs sm:text-sm">
        <span className="text-muted-foreground">
          {status === "INVALIDATED"
            ? "Hash berubah: publish diblokir server sampai owner approve ulang."
            : "Terkunci ke hash versi aktif di server."}
        </span>
        <Link
          href="/demo/approval"
          className="font-mono font-semibold text-primary hover:underline shrink-0 focus-visible:outline-2 focus-visible:outline-ring"
        >
          Lihat di Demo
        </Link>
      </div>
    </div>
  );
}
