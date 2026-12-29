"use client";

import React, { useEffect, useState } from "react";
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
import type { DemoPersonaKey } from "@/lib/types";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { mode, basePath, persona, actorName, snapshot, loading, setPersona, resetDemo, logout } =
    useDemo();
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("showcaller-theme", next ? "dark" : "light");
    } catch {
      // ignore storage errors
    }
  };

  const pendingDesignCount =
    snapshot?.designTasks.filter(
      (t) => t.status === "MENUNGGU_DESIGN" || t.status === "PERLU_REVISI"
    ).length ?? 0;

  const pendingApprovalCount =
    snapshot?.contentItems.filter((c) => c.status === "MENUNGGU_APPROVAL").length ?? 0;

  const navItems = [
    { num: "00", href: `${basePath}/dashboard`, label: "Dashboard", icon: LayoutDashboard, badge: 0 },
    { num: "01", href: `${basePath}/chat`, label: "Ideasi & Chat", icon: MessageSquare, badge: 0 },
    { num: "02", href: `${basePath}/brand`, label: "Brand & Katalog", icon: Store, badge: 0 },
    { num: "03", href: `${basePath}/design`, label: "Tugas Design", icon: Palette, badge: pendingDesignCount },
    { num: "04", href: `${basePath}/approval`, label: "Approval", icon: CheckSquare, badge: pendingApprovalCount },
    { num: "05", href: `${basePath}/calendar`, label: "Kalender", icon: CalendarDays, badge: 0 },
    { num: "06", href: `${basePath}/landing`, label: "Landing & Leads", icon: Globe, badge: 0 },
    { num: "07", href: `${basePath}/analytics`, label: "Analytics", icon: BarChart3, badge: 0 },
    { num: "08", href: `${basePath}/logs`, label: "Activity Log", icon: Activity, badge: 0 },
    ...(mode === "demo"
      ? [{ num: "09", href: "/demo/guide", label: "Panduan Demo", icon: FlaskConical, badge: 0 }]
      : []),
  ];

  return (
    <div className="min-h-screen md:h-screen flex flex-col md:overflow-hidden bg-background text-foreground">
      {mode === "demo" && (
        <div className="bg-signal text-signal-foreground border-b border-ink px-4 py-1 text-xs font-mono font-bold flex flex-wrap items-center justify-between gap-2">
          <span>DEMO SANDBOX // Data simulasi Kopi Senja Bogor</span>
          <Link href="/daftar" className="underline hover:opacity-80">
            Buat Running Web -&gt;
          </Link>
        </div>
      )}

      {/* Swiss-Minimal Header */}
      <header className="border-b border-ink bg-surface px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight text-foreground">
            <span className="inline-flex h-7 w-7 items-center justify-center bg-primary text-primary-foreground font-display text-xs font-bold border border-ink">
              SC
            </span>
            <span className="font-display text-base font-bold uppercase tracking-tight leading-none">
              Showcaller
            </span>
          </Link>
          {mode === "demo" ? (
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider px-2 py-0.5 border border-ink bg-signal text-signal-foreground font-semibold">
              <span>DEMO SANDBOX</span>
            </span>
          ) : (
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider px-2 py-0.5 border border-success text-success bg-success/10 font-semibold">
              <span>LIVE WORKSPACE</span>
            </span>
          )}
          <span className="hidden md:inline-block text-xs text-muted-foreground font-mono">
            // {snapshot?.brand.name ?? (mode === "demo" ? "Kopi Senja Bogor" : "Memuat...")}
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
                className="border border-ink bg-input px-2.5 py-1.5 text-xs font-semibold text-foreground focus:outline-none focus:border-primary"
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
              className="inline-flex items-center gap-1.5 border border-border-strong bg-background px-2.5 py-1.5 text-xs font-medium text-foreground hover:border-ink disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Demo</span>
            </button>
          )}

          {mode === "live" ? (
            <>
              <Link
                href="/demo/dashboard"
                className="inline-flex items-center gap-1.5 border border-border-strong bg-background px-2.5 py-1.5 text-xs font-medium text-foreground hover:border-ink"
              >
                <FlaskConical className="h-3.5 w-3.5" />
                <span>Mode Demo</span>
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                className="inline-flex items-center gap-1.5 border border-border-strong bg-background px-2.5 py-1.5 text-xs font-medium text-foreground hover:border-ink"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Keluar</span>
              </button>
            </>
          ) : (
            <Link
              href="/masuk"
              className="inline-flex items-center gap-1.5 border border-border-strong bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground hover:border-ink"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Masuk / Daftar</span>
            </Link>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Ganti Tema"
            className="inline-flex items-center justify-center border border-border-strong bg-surface p-1.5 text-muted-foreground hover:text-foreground hover:border-ink"
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      <div className="flex-1 flex flex-col md:flex-row min-h-0">
        {/* Swiss Numbered Sidebar */}
        <aside className="md:w-56 shrink-0 border-b md:border-b-0 md:border-r border-ink bg-surface px-3 py-2.5 md:py-3">
          <div className="mb-3 px-2 hidden md:block border-b border-border pb-2.5">
            <p className="text-xs font-mono uppercase tracking-widest text-muted-foreground">
              00 / CONTROL DECK
            </p>
            <p className="text-xs font-semibold text-foreground mt-0.5 truncate">{actorName}</p>
          </div>
          <nav className="no-scrollbar flex md:flex-col gap-0.5 overflow-x-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-between gap-2 whitespace-nowrap px-2.5 py-2 text-xs transition-colors border-l-4 ${
                    active
                      ? "border-primary bg-background text-foreground font-bold"
                      : "border-transparent text-muted-foreground hover:bg-background/60 hover:text-foreground font-medium"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span className={`font-mono text-xs ${active ? "text-primary" : "text-muted-foreground"}`}>
                      {item.num}
                    </span>
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge > 0 && (
                    <span className="font-mono text-xs px-1.5 py-0.2 border border-ink bg-signal text-signal-foreground font-bold tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </aside>

        <main className="flex-1 min-w-0 min-h-0 overflow-y-auto">{children}</main>
      </div>
      <FloatingShowcallerWidget />
    </div>
  );
}
