"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  CalendarDays,
  CheckSquare,
  FlaskConical,
  Globe,
  LayoutDashboard,
  LogIn,
  LogOut,
  MessageSquare,
  Moon,
  Palette,
  RotateCcw,
  Store,
  Sun,
} from "lucide-react";
import { useDemo } from "@/components/DemoProvider";
import { FloatingShowcallerWidget } from "@/components/FloatingShowcallerWidget";
import { ShowcallerMark } from "@/components/ShowcallerMark";
import { useThemeTransition } from "@/components/ThemeTransitionProvider";
import type { DemoPersonaKey } from "@/lib/types";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { mode, basePath, persona, actorName, snapshot, loading, setPersona, resetDemo, logout } =
    useDemo();
  const { dark, isTransitioning, toggleTheme } = useThemeTransition();

  const pendingDesignCount =
    snapshot?.designTasks.filter(
      (t) => t.status === "MENUNGGU_DESIGN" || t.status === "PERLU_REVISI"
    ).length ?? 0;

  const pendingApprovalCount =
    snapshot?.contentItems.filter((c) => c.status === "MENUNGGU_APPROVAL").length ?? 0;

  const navGroups = [
    {
      label: "Operasional",
      items: [
        { num: "00", href: `${basePath}/dashboard`, label: "Dashboard", icon: LayoutDashboard, badge: 0 },
        { num: "01", href: `${basePath}/chat`, label: "Ideasi & Chat", icon: MessageSquare, badge: 0 },
        { num: "03", href: `${basePath}/design`, label: "Tugas Design", icon: Palette, badge: pendingDesignCount },
        { num: "04", href: `${basePath}/approval`, label: "Approval", icon: CheckSquare, badge: pendingApprovalCount },
        { num: "05", href: `${basePath}/calendar`, label: "Kalender", icon: CalendarDays, badge: 0 },
      ],
    },
    {
      label: "Aset & Data",
      items: [
        { num: "02", href: `${basePath}/brand`, label: "Brand & Katalog", icon: Store, badge: 0 },
        { num: "06", href: `${basePath}/landing`, label: "Landing & Leads", icon: Globe, badge: 0 },
        { num: "07", href: `${basePath}/analytics`, label: "Analytics", icon: BarChart3, badge: 0 },
      ],
    },
    {
      label: "Sistem",
      items: [
        { num: "08", href: `${basePath}/logs`, label: "Activity Log", icon: Activity, badge: 0 },
        ...(mode === "demo"
          ? [{ num: "09", href: "/demo/guide", label: "Panduan Demo", icon: FlaskConical, badge: 0 }]
          : []),
      ],
    },
  ];

  return (
    <div className="min-h-screen md:h-screen flex flex-col md:overflow-hidden bg-background text-foreground">
      {mode === "demo" && (
        <div className="border-b border-ink bg-signal/20 text-foreground px-4 sm:px-6 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-[2px] border border-ink bg-signal px-2 py-0.5 font-mono text-xs font-bold text-signal-foreground">
              SANDBOX DEMO
            </span>
            <span className="font-medium">
              Data simulasi Kopi Senja Bogor. Tidak memposting ke akun media sosial asli.
            </span>
          </div>
          <Link
            href="/daftar"
            className="font-mono font-semibold underline underline-offset-4 hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
          >
            Buka Sistem Live
          </Link>
        </div>
      )}

      {/* Editorial Control Room Header */}
      <header className="border-b border-border bg-surface px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/"
            className="flex items-center gap-2.5 font-semibold tracking-tight text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <ShowcallerMark variant={mode === "demo" ? "sandbox" : "live"} size="sm" />
            <span className="font-display text-base font-bold uppercase tracking-tight leading-none">
              Showcaller
            </span>
          </Link>
          {mode === "demo" ? (
            <span className="hidden sm:inline-flex items-center rounded-[2px] border border-ink bg-signal px-2 py-0.5 text-xs font-mono font-bold uppercase tracking-wider text-signal-foreground">
              DEMO SANDBOX
            </span>
          ) : (
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-[2px] border border-success/40 bg-success/10 px-2 py-0.5 text-xs font-mono font-semibold uppercase tracking-wider text-success">
              <span className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />
              <span>LIVE WORKSPACE</span>
            </span>
          )}
          <span className="hidden md:inline-block text-xs text-muted-foreground font-mono truncate">
            {snapshot?.brand.name ?? (mode === "demo" ? "Kopi Senja Bogor" : "Memuat...")}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === "demo" && (
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="font-mono uppercase">Peran:</span>
              <select
                aria-label="Instant Role Switcher"
                value={persona}
                onChange={(e) => setPersona(e.target.value as DemoPersonaKey)}
                className="min-h-[44px] sm:min-h-[36px] rounded-[2px] border border-border-strong bg-input px-2.5 py-1.5 text-xs font-semibold text-foreground focus:outline-none focus:border-primary focus-visible:outline-2 focus-visible:outline-ring"
              >
                <option value="MARKETER">Nadia (Marketer)</option>
                <option value="OWNER">Raka (Owner / Approver)</option>
                <option value="DESIGNER">Bima (Designer)</option>
              </select>
            </label>
          )}

          {mode === "demo" && (
            <button
              type="button"
              onClick={() => void resetDemo()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] rounded-[2px] border border-border-strong bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:border-ink disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Demo</span>
            </button>
          )}

          {mode === "live" ? (
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] rounded-[2px] border border-border-strong bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          ) : (
            <Link
              href="/masuk"
              className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] rounded-[2px] border border-border-strong bg-surface px-3 py-1.5 text-xs font-medium text-foreground hover:border-ink focus-visible:outline-2 focus-visible:outline-ring"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Masuk / Daftar</span>
            </Link>
          )}

          <button
            type="button"
            onClick={(e) => toggleTheme(e)}
            disabled={isTransitioning}
            aria-label="Ganti Tema"
            className="relative z-[110] inline-flex items-center justify-center min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] rounded-[2px] border border-border-strong bg-surface p-1.5 text-muted-foreground hover:text-foreground hover:border-ink disabled:opacity-90 focus-visible:outline-2 focus-visible:outline-ring"
          >
            {dark ? (
              <Sun className="h-4 w-4 text-signal transition-transform duration-300" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4 transition-transform duration-300" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      <div className="flex-1 flex flex-col md:flex-row min-h-0">
        {/* Editorial Navigation Sidebar */}
        <aside className="md:w-56 shrink-0 border-b md:border-b-0 md:border-r border-border bg-surface px-3 py-2 md:py-3 md:overflow-y-auto">
          <div className="mb-2 px-2 hidden md:block border-b border-border pb-2.5">
            <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              {mode === "demo" ? "Sandbox · Simulasi" : "Workspace · Live"}
            </p>
            <p className="text-xs font-semibold text-foreground mt-0.5 truncate">{actorName}</p>
          </div>
          <nav aria-label="Navigasi workspace" className="no-scrollbar flex md:flex-col gap-0.5 overflow-x-auto">
            {navGroups.map((group, groupIdx) => (
              <div
                key={group.label}
                className={`flex md:flex-col gap-0.5 ${groupIdx > 0 ? "md:mt-2 md:pt-2 md:border-t md:border-border/70" : ""}`}
              >
                <p className="hidden md:block px-3 pb-1 text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                  {group.label}
                </p>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center justify-between gap-2 whitespace-nowrap px-3 py-2.5 min-h-[44px] md:min-h-[36px] md:py-2 text-xs transition-colors border-l-2 focus-visible:outline-2 focus-visible:outline-ring ${
                        active
                          ? mode === "demo"
                            ? "border-signal bg-signal/15 text-foreground font-semibold"
                            : "border-primary bg-surface-subtle text-foreground font-semibold"
                          : "border-transparent text-muted-foreground hover:bg-surface-subtle/60 hover:text-foreground font-medium"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon
                          className={`h-3.5 w-3.5 shrink-0 ${
                            active
                              ? mode === "demo"
                                ? "text-foreground"
                                : "text-primary"
                              : "text-muted-foreground"
                          }`}
                          aria-hidden="true"
                        />
                        <span>{item.label}</span>
                      </span>
                      {item.badge > 0 && (
                        <span className="font-mono text-xs px-1.5 py-0.5 rounded-[2px] border border-ink bg-signal text-signal-foreground font-bold tabular-nums">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>
        </aside>

        <main className="flex-1 min-w-0 min-h-0 overflow-y-auto bg-background">
          {children}
        </main>
      </div>
      <FloatingShowcallerWidget />
    </div>
  );
}
