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
    <div className="rounded border border-border-strong bg-surface p-5 space-y-4">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
            Simulasi Guardrail Deterministik
          </p>
          <p className="text-sm font-semibold mt-0.5">Kopi Susu Gula Aren (HPP Rp9.000)</p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-mono font-semibold px-2.5 py-1 rounded border ${
            result.verdict === "DITOLAK"
              ? "border-destructive/40 bg-destructive/10 text-destructive"
              : result.verdict === "PERINGATAN"
                ? "border-warning/40 bg-warning/10 text-warning"
                : "border-success/40 bg-success/10 text-success"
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

      <div className="grid grid-cols-2 gap-2 text-xs">
        <button
          type="button"
          onClick={() => setMode("discount")}
          className={`rounded border px-3 py-2 font-medium text-left transition-colors ${
            mode === "discount"
              ? "border-primary bg-primary/10 text-foreground"
              : "border-border bg-background text-muted-foreground hover:text-foreground"
          }`}
        >
          Diskon Persen (%)
        </button>
        <button
          type="button"
          onClick={() => setMode("bundle")}
          className={`rounded border px-3 py-2 font-medium text-left transition-colors ${
            mode === "bundle"
              ? "border-primary bg-primary/10 text-foreground"
              : "border-border bg-background text-muted-foreground hover:text-foreground"
          }`}
        >
          Bundle 2 Cup Rp32.000
        </button>
      </div>

      {mode === "discount" && (
        <div className="space-y-1.5 text-xs">
          <div className="flex justify-between tabular-nums">
            <span className="text-muted-foreground">Uji Besaran Diskon</span>
            <span className="font-mono font-semibold">{discountPct}%</span>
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
        <span className="text-muted-foreground">Budget Campaign (30 voucher):</span>
        <div className="flex gap-1.5 font-mono">
          {[400000, 500000].map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => setBudgetIdr(val)}
              className={`px-2 py-1 rounded border ${
                budgetIdr === val
                  ? "border-primary bg-primary/10 text-primary font-semibold"
                  : "border-border bg-background text-muted-foreground"
              }`}
            >
              {fmtIdr(val)}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 border-t border-border pt-3 text-xs tabular-nums">
        <div>
          <p className="text-muted-foreground">Harga Promo</p>
          <p className="font-mono font-semibold text-sm mt-0.5">{fmtIdr(result.hargaPromoIdr)}</p>
        </div>
        <div>
          <p className="text-muted-foreground">Margin Unit</p>
          <p className="font-mono font-semibold text-sm mt-0.5">
            {fmtIdr(result.marginUnitIdr)} ({fmtPercent(result.marginPersen)})
          </p>
        </div>
        <div>
          <p className="text-muted-foreground">Total Margin</p>
          <p className="font-mono font-semibold text-sm mt-0.5">
            {fmtIdr(result.totalMarginProyeksiIdr)}
          </p>
        </div>
      </div>

      <p className="text-xs leading-relaxed rounded border border-border bg-background p-2.5 text-foreground">
        {result.reasons[0]}
      </p>
    </div>
  );
}
