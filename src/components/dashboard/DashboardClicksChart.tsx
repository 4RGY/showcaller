"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BarChart3 } from "lucide-react";
import { fmtNum } from "@/lib/format";
import type { AppMode } from "@/components/DemoProvider";

export interface DailyClickPoint {
  date: string;
  igClicks: number;
  ttClicks: number;
  impressions: number;
  leads: number;
}

interface DashboardClicksChartProps {
  mode: AppMode;
  basePath: "/workspace" | "/demo";
  hasSnapshots: boolean;
  chartSeries: DailyClickPoint[];
  simBusy: boolean;
  onSimulate: () => void;
}

export function DashboardClicksChart({
  mode,
  basePath,
  hasSnapshots,
  chartSeries,
  simBusy,
  onSimulate,
}: DashboardClicksChartProps) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const svgW = 600;
  const svgH = 220;
  const padLeft = 44;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 34;
  const plotW = svgW - padLeft - padRight;
  const plotH = svgH - padTop - padBottom;
  const maxVal = Math.max(10, ...chartSeries.flatMap((d) => [d.igClicks, d.ttClicks]));
  const niceMax = Math.ceil(maxVal / 10) * 10;
  const stepX = chartSeries.length > 0 ? plotW / chartSeries.length : plotW;
  const activePoint =
    selectedIdx !== null && chartSeries[selectedIdx]
      ? chartSeries[selectedIdx]
      : chartSeries[chartSeries.length - 1] ?? null;

  return (
    <section className="editorial-frame bg-surface flex flex-col h-full">
      <div className="border-b border-border bg-surface-subtle/40 px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <BarChart3 className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
          <h2 className="font-display text-sm font-bold tracking-tight text-foreground">
            Perbandingan klik harian Instagram vs TikTok
          </h2>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span
            className={`rounded-[2px] border px-2 py-0.5 font-mono text-xs font-semibold ${
              hasSnapshots
                ? "border-ink bg-signal/20 text-foreground"
                : "border-border-strong bg-background text-muted-foreground"
            }`}
          >
            {hasSnapshots ? (mode === "demo" ? "SIMULASI 7 HARI" : "DATA AKTUAL") : "BELUM TERSEDIA"}
          </span>
          <Link
            href={`${basePath}/analytics`}
            className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
          >
            <span>Detail</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
        {chartSeries.length > 0 ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-4 font-mono text-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-[1px] bg-primary inline-block border border-ink"
                    aria-hidden="true"
                  />
                  <span>Instagram</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-[1px] bg-ink inline-block border border-ink"
                    aria-hidden="true"
                  />
                  <span>{mode === "demo" ? "TikTok Sandbox" : "TikTok"}</span>
                </span>
              </div>

              {activePoint && (
                <div
                  aria-live="polite"
                  className="font-mono text-xs bg-background border border-border rounded-[2px] px-2.5 py-1 tabular-nums text-foreground"
                >
                  <span className="font-bold">{activePoint.date}</span>
                  {" · IG: "}
                  <span className="text-primary font-bold">{activePoint.igClicks}</span>
                  {" · TT: "}
                  <span className="font-bold">{activePoint.ttClicks}</span>
                  {" · Impresi: "}
                  <span>{fmtNum(activePoint.impressions)}</span>
                </div>
              )}
            </div>

            <div className="w-full">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-auto select-none"
              role="img"
              aria-label="Grafik perbandingan klik harian Instagram dan TikTok selama 7 hari"
            >
              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = padTop + plotH * (1 - ratio);
                const tickVal = Math.round(niceMax * ratio);
                return (
                  <g key={ratio}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={svgW - padRight}
                      y2={y}
                      stroke="var(--color-border)"
                      strokeWidth="1"
                      strokeDasharray={ratio === 0 ? undefined : "3 3"}
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      fill="var(--color-muted-foreground)"
                      fontSize="12"
                      fontFamily="var(--font-mono)"
                    >
                      {tickVal}
                    </text>
                  </g>
                );
              })}

              {chartSeries.map((d, i) => {
                const groupX = padLeft + i * stepX;
                const barW = Math.min(20, Math.max(10, stepX * 0.26));
                const gap = 4;
                const centerX = groupX + stepX / 2;
                const igX = centerX - barW - gap / 2;
                const ttX = centerX + gap / 2;
                const igH = Math.max(2, (d.igClicks / niceMax) * plotH);
                const ttH = Math.max(2, (d.ttClicks / niceMax) * plotH);
                const isSelected = selectedIdx === i;

                return (
                  <g
                    key={d.date}
                    tabIndex={0}
                    role="button"
                    aria-label={`${d.date}: Instagram ${d.igClicks} klik, TikTok ${d.ttClicks} klik, impresi ${fmtNum(d.impressions)}`}
                    onMouseEnter={() => setSelectedIdx(i)}
                    onMouseLeave={() => setSelectedIdx(null)}
                    onFocus={() => setSelectedIdx(i)}
                    onBlur={() => setSelectedIdx(null)}
                    onClick={() => setSelectedIdx(i)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedIdx(i);
                      }
                    }}
                    className="cursor-pointer focus:outline-none"
                  >
                    <rect
                      x={groupX + 2}
                      y={padTop}
                      width={Math.max(4, stepX - 4)}
                      height={plotH}
                      rx={2}
                      fill={isSelected ? "var(--color-surface-subtle)" : "transparent"}
                      stroke={isSelected ? "var(--color-ring)" : "transparent"}
                      strokeWidth={isSelected ? 1 : 0}
                    />
                    <rect
                      x={igX}
                      y={padTop + plotH - igH}
                      width={barW}
                      height={igH}
                      fill="var(--color-primary)"
                    />
                    <rect
                      x={ttX}
                      y={padTop + plotH - ttH}
                      width={barW}
                      height={ttH}
                      fill="var(--color-ink)"
                    />
                    <text
                      x={centerX}
                      y={svgH - 10}
                      textAnchor="middle"
                      fill={isSelected ? "var(--color-foreground)" : "var(--color-muted-foreground)"}
                      fontSize="12"
                      fontWeight={isSelected ? "700" : "400"}
                      fontFamily="var(--font-mono)"
                    >
                      {d.date.slice(5)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
          </>
        ) : (
          <div className="rounded-[2px] border border-dashed border-border-strong bg-background p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-mono font-bold uppercase text-foreground">
                Grafik Klik Harian Belum Tersedia
              </p>
              <p className="text-xs text-muted-foreground">
                {mode === "demo"
                  ? "Metrik platform eksternal belum ditarik. Jalankan simulasi untuk melihat perbandingan klik IG dan TikTok."
                  : "Metrik klik aktual dari kanal terhubung belum tersedia."}
              </p>
            </div>
            {mode === "demo" && (
              <button
                type="button"
                disabled={simBusy}
                onClick={onSimulate}
                className="min-h-[44px] sm:min-h-[38px] rounded-[2px] border border-ink bg-signal px-3.5 py-2 text-xs font-semibold text-signal-foreground hover:opacity-95 disabled:opacity-50 shrink-0 focus-visible:outline-2 focus-visible:outline-ring"
              >
                Jalankan Simulasi 7 Hari
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
