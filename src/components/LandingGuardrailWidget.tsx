"use client";

import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, ShieldAlert } from "lucide-react";
import { fmtIdr, fmtPercent } from "@/lib/format";
import { checkMargin } from "@/lib/guardrails/engine";

export function LandingGuardrailWidget() {
  const [mode, setMode] = useState<"discount" | "bundle">("discount");
  const [discountPct, setDiscountPct] = useState(50);
  const [budgetIdr, setBudgetIdr] = useState(500000);

  const hargaJual = 20000;
  const hpp = 9000;
  const kuota = 30;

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
    <div className="neo-card bg-surface overflow-hidden">
      <div className="bg-ink text-background px-4 py-3 flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest opacity-80">
            LIVE GUARDRAIL CHECK
          </p>
          <p className="font-display text-sm font-bold">Kopi Susu Gula Aren (HPP Rp9.000)</p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-mono font-bold px-2.5 py-1 border-2 border-ink ${
            result.verdict === "DITOLAK"
              ? "bg-primary text-primary-foreground"
              : result.verdict === "PERINGATAN"
                ? "bg-signal text-signal-foreground"
                : "bg-success text-white"
          }`}
        >
          {result.verdict === "DITOLAK" ? (
            <ShieldAlert className="h-3.5 w-3.5" />
          ) : result.verdict === "PERINGATAN" ? (
            <AlertTriangle className="h-3.5 w-3.5" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5" />
          )}
          <span>{result.verdict}</span>
        </span>
      </div>

      <div className="p-4 space-y-3.5">
        <div className="grid grid-cols-2 gap-2 text-xs">
          <button
            type="button"
            onClick={() => setMode("discount")}
            className={`px-3 py-2 font-semibold text-left border-2 transition-colors ${
              mode === "discount"
                ? "border-ink bg-signal text-signal-foreground"
                : "border-border-strong bg-background text-foreground hover:border-ink"
            }`}
          >
            01. Diskon Persen (%)
          </button>
          <button
            type="button"
            onClick={() => setMode("bundle")}
            className={`px-3 py-2 font-semibold text-left border-2 transition-colors ${
              mode === "bundle"
                ? "border-ink bg-signal text-signal-foreground"
                : "border-border-strong bg-background text-foreground hover:border-ink"
            }`}
          >
            02. Bundle 2 Cup Rp32rb
          </button>
        </div>

        {mode === "discount" && (
          <div className="space-y-2 text-xs">
            <div className="flex justify-between tabular-nums">
              <span className="font-mono uppercase text-muted-foreground">Uji Besaran Diskon</span>
              <span className="font-mono font-bold text-sm">{discountPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={60}
              step={5}
              value={discountPct}
              onChange={(e) => setDiscountPct(Number(e.target.value))}
              aria-label="Persentase Diskon"
              className="w-full accent-primary cursor-pointer"
            />
            <div className="flex justify-between text-xs text-muted-foreground font-mono">
              <span>0%</span>
              <span>Batas aman: ~35,7%</span>
              <span>60%</span>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between text-xs border-t border-border pt-3">
          <span className="font-mono uppercase text-muted-foreground">Budget (30 voucher)</span>
          <div className="flex gap-1.5 font-mono">
            {[400000, 500000].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setBudgetIdr(val)}
                className={`px-2.5 py-1 border ${
                  budgetIdr === val
                    ? "border-ink bg-ink text-background font-bold"
                    : "border-border-strong bg-background text-foreground"
                }`}
              >
                {fmtIdr(val)}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 border-t border-border pt-3 text-xs tabular-nums">
          <div>
            <p className="font-mono uppercase text-muted-foreground">Harga Promo</p>
            <p className="font-mono font-bold text-sm mt-0.5">{fmtIdr(result.hargaPromoIdr)}</p>
          </div>
          <div>
            <p className="font-mono uppercase text-muted-foreground">Margin Unit</p>
            <p className="font-mono font-bold text-sm mt-0.5">
              {fmtIdr(result.marginUnitIdr)} ({fmtPercent(result.marginPersen)})
            </p>
          </div>
          <div>
            <p className="font-mono uppercase text-muted-foreground">Total Margin</p>
            <p className="font-mono font-bold text-sm mt-0.5">
              {fmtIdr(result.totalMarginProyeksiIdr)}
            </p>
          </div>
        </div>

        <p className="text-xs leading-relaxed border-l-4 border-primary bg-background px-3 py-2 text-foreground">
          {result.reasons[0]}
        </p>
        <p className="text-xs font-mono text-muted-foreground border-t border-border pt-2">
          formula: margin = (harga_promo - HPP) / harga_promo
        </p>
      </div>
    </div>
  );
}
