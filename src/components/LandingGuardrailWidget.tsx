"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, ShieldAlert } from "lucide-react";
import { fmtIdr, fmtPercent } from "@/lib/format";
import { checkMargin } from "@/lib/guardrails/engine";

export function LandingGuardrailWidget() {
  const [mode, setMode] = useState<"discount" | "bundle">("discount");
  const [discountPct, setDiscountPct] = useState(50);

  const hargaJual = 20000;
  const hpp = 9000;
  const kuota = 30;
  const budgetIdr = 500000;

  const result =
    mode === "discount"
      ? checkMargin({
          productName: "Kopi Susu Gula Aren",
          hargaJualIdr: hargaJual,
          hppIdr: hpp,
          diskonIdr: Math.round((hargaJual * discountPct) / 100),
          batasMinimumPersen: 30,
          kuota,
          biayaCampaignIdr: budgetIdr,
        })
      : checkMargin({
          productName: "Kopi Susu Gula Aren",
          hargaJualIdr: hargaJual,
          hppIdr: hpp,
          promoPriceOverrideIdr: 32000,
          unitPerVoucher: 2,
          batasMinimumPersen: 30,
          kuota,
          biayaCampaignIdr: budgetIdr,
        });

  return (
    <div className="editorial-frame bg-surface overflow-hidden">
      <div className="border-b border-border px-6 py-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
            Simulasi Guardrail Margin
          </p>
          <p className="font-display text-base font-bold text-foreground mt-0.5">
            Kopi Susu Gula Aren · HPP Rp9.000
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-[2px] text-xs font-mono font-semibold px-2.5 py-1 border shrink-0 ${
            result.verdict === "DITOLAK"
              ? "bg-destructive/15 text-destructive border-destructive/40"
              : result.verdict === "PERINGATAN"
                ? "bg-signal/25 text-foreground border-signal"
                : "bg-success/15 text-success border-success/40"
          }`}
        >
          {result.verdict === "DITOLAK" ? (
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
          ) : result.verdict === "PERINGATAN" ? (
            <AlertTriangle className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{result.verdict}</span>
        </span>
      </div>

      <div className="p-6 space-y-5">
        <div className="grid grid-cols-2 gap-3 text-sm" role="group" aria-label="Pilih skema promo">
          <button
            type="button"
            aria-pressed={mode === "discount"}
            onClick={() => setMode("discount")}
            className={`min-h-[44px] rounded-[2px] px-3.5 py-2.5 text-left border transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
              mode === "discount"
                ? "border-ink bg-signal/30 text-foreground font-semibold"
                : "border-border-strong bg-background text-foreground hover:border-ink"
            }`}
          >
            Diskon Persen (%)
          </button>
          <button
            type="button"
            aria-pressed={mode === "bundle"}
            onClick={() => setMode("bundle")}
            className={`min-h-[44px] rounded-[2px] px-3.5 py-2.5 text-left border transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
              mode === "bundle"
                ? "border-ink bg-signal/30 text-foreground font-semibold"
                : "border-border-strong bg-background text-foreground hover:border-ink"
            }`}
          >
            Bundle 2 Cup Rp32rb
          </button>
        </div>

        {mode === "discount" && (
          <div className="space-y-2 text-sm">
            <div className="flex justify-between items-baseline tabular-nums">
              <label htmlFor="landing-discount-range" className="font-mono text-xs uppercase text-muted-foreground">
                Uji Besaran Diskon
              </label>
              <span className="font-mono font-bold text-base text-foreground">
                {discountPct}%
              </span>
            </div>
            <div className="min-h-[44px] flex items-center">
              <input
                id="landing-discount-range"
                type="range"
                min={0}
                max={60}
                step={5}
                value={discountPct}
                onChange={(e) => setDiscountPct(Number(e.target.value))}
                className="w-full accent-primary cursor-pointer"
              />
            </div>
            <div className="flex justify-between text-xs text-muted-foreground font-mono">
              <span>0%</span>
              <span>Batas aman: 35,7%</span>
              <span>60%</span>
            </div>
          </div>
        )}

        <div className="grid grid-cols-3 gap-4 border-t border-border pt-4 tabular-nums">
          <div>
            <p className="font-mono text-xs uppercase text-muted-foreground">Harga Promo</p>
            <p className="font-mono font-bold text-base mt-1 text-foreground">
              {fmtIdr(result.hargaPromoIdr)}
            </p>
          </div>
          <div>
            <p className="font-mono text-xs uppercase text-muted-foreground">Margin Unit</p>
            <p className="font-mono font-bold text-base mt-1 text-foreground">
              {fmtIdr(result.marginUnitIdr)}{" "}
              <span className="block sm:inline text-xs font-medium text-muted-foreground">
                ({fmtPercent(result.marginPersen)})
              </span>
            </p>
          </div>
          <div>
            <p className="font-mono text-xs uppercase text-muted-foreground">Proyeksi (30x)</p>
            <p className="font-mono font-bold text-base mt-1 text-foreground">
              {fmtIdr(result.totalMarginProyeksiIdr)}
            </p>
          </div>
        </div>

        <p className="border-t border-border pt-4 text-sm leading-relaxed text-foreground">
          {result.reasons[0]}
        </p>

        <div className="flex items-center justify-between gap-3 pt-1 text-xs font-mono">
          <span className="text-muted-foreground">Budget acuan Rp500rb · Min margin 30%</span>
          <Link
            href="/demo/chat"
            className="font-semibold text-primary hover:underline shrink-0 focus-visible:outline-2 focus-visible:outline-ring"
          >
            Uji di Live Chat
          </Link>
        </div>
      </div>
    </div>
  );
}
