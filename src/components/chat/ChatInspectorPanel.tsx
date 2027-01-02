"use client";

import React from "react";
import { Activity } from "lucide-react";
import { fmtIdr } from "@/lib/format";
import type {
  AgentRunRecord,
  BrandRecord,
  CampaignRecord,
  ProductRecord,
} from "@/lib/types";
import { formatHitlStatus, getCampaignStatusMeta } from "@/components/chat/chat-helpers";

interface ChatInspectorPanelProps {
  rightTab: "trace" | "context";
  onTabChange: (tab: "trace" | "context") => void;
  campaignRunsCount: number;
  latestRun: AgentRunRecord | undefined;
  activeCampaign: CampaignRecord | undefined;
  brand: BrandRecord;
  products: ProductRecord[];
  isDesignerOnly: boolean;
}

export function ChatInspectorPanel({
  rightTab,
  onTabChange,
  campaignRunsCount,
  latestRun,
  activeCampaign,
  brand,
  products,
  isDesignerOnly,
}: ChatInspectorPanelProps) {
  const activeStatusLabel = getCampaignStatusMeta(activeCampaign?.status).label;

  return (
    <div className="flex flex-col h-full min-h-0 bg-surface">
      <div
        role="tablist"
        aria-label="Inspektor room campaign"
        className="flex border-b border-border bg-surface px-4 pt-2 gap-5 shrink-0"
      >
        <button
          id="chat-tab-trace"
          type="button"
          role="tab"
          aria-selected={rightTab === "trace"}
          aria-controls="chat-right-tabpanel"
          onClick={() => onTabChange("trace")}
          className={`min-h-[44px] sm:min-h-[40px] pb-2 px-1 text-xs font-mono uppercase tracking-wider font-semibold border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
            rightTab === "trace"
              ? "border-primary text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          Live Trace ({campaignRunsCount})
        </button>
        <button
          id="chat-tab-context"
          type="button"
          role="tab"
          aria-selected={rightTab === "context"}
          aria-controls="chat-right-tabpanel"
          onClick={() => onTabChange("context")}
          className={`min-h-[44px] sm:min-h-[40px] pb-2 px-1 text-xs font-mono uppercase tracking-wider font-semibold border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
            rightTab === "context"
              ? "border-primary text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          Konteks Brand
        </button>
      </div>

      <div
        id="chat-right-tabpanel"
        role="tabpanel"
        aria-labelledby={rightTab === "trace" ? "chat-tab-trace" : "chat-tab-context"}
        className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0"
      >
        {rightTab === "trace" ? (
          latestRun ? (
            <div className="space-y-4">
              <div className="rounded-[2px] border border-border-strong bg-background p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-bold text-foreground truncate">
                    {latestRun.id}
                  </span>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded-[2px] border border-ink bg-signal text-signal-foreground font-bold shrink-0">
                    {formatHitlStatus(latestRun.hitlGateStatus)}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Dipicu oleh {latestRun.actorName}
                </p>
                <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-border text-xs font-mono tabular-nums">
                  <div>
                    <p className="text-[11px] text-muted-foreground">LATENSI</p>
                    <p className="font-bold text-foreground">{latestRun.durationMs} ms</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">TOKEN</p>
                    <p className="font-bold text-foreground">
                      {latestRun.promptTokens + latestRun.completionTokens}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">BIAYA</p>
                    <p className="font-bold text-foreground">
                      ${latestRun.estimatedCostUsd.toFixed(4)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="border-t border-border pt-3 space-y-2">
                <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                  Pemecahan Tugas
                </p>
                <ul className="space-y-1.5">
                  {latestRun.subtasks.map((st) => (
                    <li key={st.id} className="flex items-start gap-2 text-xs">
                      <span
                        className={`font-mono font-bold mt-0.5 shrink-0 ${
                          st.status === "COMPLETED"
                            ? "text-success"
                            : st.status === "BLOCKED"
                              ? "text-destructive"
                              : "text-warning"
                        }`}
                      >
                        [{st.status === "COMPLETED" ? "OK" : st.status === "BLOCKED" ? "BLK" : "HITL"}]
                      </span>
                      <span className="text-foreground leading-relaxed">{st.label}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="border-t border-border pt-3 space-y-2.5">
                <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                  Pemeriksaan &amp; Tool ({latestRun.toolCalls.length})
                </p>
                {latestRun.toolCalls.map((tc, idx) => (
                  <div
                    key={`${tc.toolName}-${idx}`}
                    className="rounded-[2px] border border-border bg-background p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-foreground truncate">
                        {tc.toolName}
                      </span>
                      <span
                        className={`text-[11px] font-mono px-1.5 py-0.5 rounded-[2px] border shrink-0 ${
                          tc.status === "OK"
                            ? "border-success/50 bg-success/10 text-success"
                            : tc.status === "REJECTED_BY_POLICY"
                              ? "border-destructive/50 bg-destructive/10 text-destructive"
                              : "border-warning/50 bg-warning/10 text-warning"
                        }`}
                      >
                        {tc.status}
                      </span>
                    </div>
                    <p className="text-xs text-foreground leading-relaxed">{tc.outputSummary}</p>
                    <details className="text-xs">
                      <summary className="font-mono text-[11px] text-muted-foreground hover:text-foreground select-none">
                        Lihat input JSON
                      </summary>
                      <pre className="mt-2 text-[11px] font-mono bg-surface border border-border rounded-[2px] p-2 overflow-x-auto text-muted-foreground">
                        {JSON.stringify(tc.input, null, 2)}
                      </pre>
                    </details>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-[2px] border border-border bg-background p-4 text-xs text-muted-foreground space-y-2">
              <div className="flex items-center gap-2 text-foreground font-semibold">
                <Activity className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Menunggu Ideasi / Brief</span>
              </div>
              <p className="leading-relaxed">
                Kirim brief di room chat untuk melihat pemecahan tugas dan pemeriksaan guardrail secara langsung.
              </p>
            </div>
          )
        ) : (
          <div className="space-y-4">
            <div className="rounded-[2px] border border-border-strong bg-background p-3.5 space-y-2.5">
              <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                Ringkasan Room
              </p>
              <p className="font-display text-sm font-bold text-foreground">
                {activeCampaign?.title ?? "Belum ada campaign"}
              </p>
              <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums pt-2.5 border-t border-border">
                <div>
                  <span className="text-muted-foreground">Status</span>
                  <p className="font-mono font-bold text-foreground">{activeStatusLabel}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Budget</span>
                  <p className="font-mono font-bold text-foreground">
                    {fmtIdr(activeCampaign?.budgetIdr)}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Kuota</span>
                  <p className="font-mono font-bold text-foreground">
                    {activeCampaign?.quota ?? "Belum diisi"}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Periode</span>
                  <p className="font-mono font-bold text-foreground">
                    {activeCampaign?.periodDays
                      ? `${activeCampaign.periodDays} hari`
                      : "Belum diisi"}
                  </p>
                </div>
              </div>
            </div>

            <div className="border-t border-border pt-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                  Katalog ({brand.name})
                </p>
                {isDesignerOnly && (
                  <span className="text-xs font-mono text-warning font-bold">HPP Dibatasi</span>
                )}
              </div>
              {products.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Belum ada produk. Tambahkan produk di menu Brand &amp; Katalog.
                </p>
              ) : (
                <div className="divide-y divide-border border-y border-border">
                  {products.map((p) => (
                    <div key={p.id} className="py-2.5 text-xs space-y-0.5 tabular-nums">
                      <p className="font-semibold text-foreground">{p.name}</p>
                      <p className="text-muted-foreground">
                        Harga: {fmtIdr(p.priceIdr)} · HPP:{" "}
                        {p.hppIdr !== null ? fmtIdr(p.hppIdr) : "Dibatasi / Kosong"}
                      </p>
                      <p className="text-muted-foreground">
                        Stok: {p.stock ?? "Kosong"} · Kapasitas: {p.dailyCapacity ?? "Kosong"}/hari
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
