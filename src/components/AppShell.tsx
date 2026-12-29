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
  LogIn,
  LogOut,
  MessageSquare,
  Moon,
  Palette,
  RotateCcw,
  ShieldCheck,
  Store,
  Sun,
} from "lucide-react";
import { useDemo } from "@/components/DemoProvider";
import type { DemoPersonaKey } from "@/lib/types";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { persona, isAuthenticated, actorName, snapshot, loading, setPersona, resetDemo, logout } =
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
    { href: "/workspace/chat", label: "AI Chatbot", icon: MessageSquare, badge: 0 },
    { href: "/workspace/brand", label: "Brand & Katalog", icon: Store, badge: 0 },
    { href: "/workspace/design", label: "Tugas Design", icon: Palette, badge: pendingDesignCount },
    { href: "/workspace/approval", label: "Approval", icon: CheckSquare, badge: pendingApprovalCount },
    { href: "/workspace/calendar", label: "Kalender", icon: CalendarDays, badge: 0 },
    { href: "/workspace/landing", label: "Landing & Leads", icon: Globe, badge: 0 },
    { href: "/workspace/analytics", label: "Analytics", icon: BarChart3, badge: 0 },
    { href: "/workspace/logs", label: "Activity Log", icon: Activity, badge: 0 },
    { href: "/workspace/demo", label: "Demo", icon: FlaskConical, badge: 0 },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="border-b border-border bg-surface px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight text-foreground">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded border border-primary/40 bg-primary/10 text-primary">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <span className="font-display text-xl leading-none">Showcaller</span>
          </Link>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider px-2 py-0.5 rounded border border-primary/30 bg-primary/10 text-primary">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
            <span>{isAuthenticated ? "WORKSPACE AKTIF" : "ON-AIR DEMO"}</span>
          </span>
          <span className="hidden md:inline-block text-xs text-muted-foreground">
            Brand: <strong className="font-semibold text-foreground">{snapshot?.brand.name ?? "Kopi Senja Bogor"}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isAuthenticated && (
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>Peran:</span>
              <select
                aria-label="Instant Role Switcher"
                value={persona}
                onChange={(e) => setPersona(e.target.value as DemoPersonaKey)}
                className="rounded border border-border-strong bg-input px-2.5 py-1.5 text-xs font-medium text-foreground focus:outline-none focus:border-primary"
              >
                <option value="MARKETER">Nadia (Marketer)</option>
                <option value="OWNER">Raka (Owner / Approver)</option>
                <option value="DESIGNER">Bima (Designer)</option>
              </select>
            </label>
          )}

          {!isAuthenticated && (
            <button
              type="button"
              onClick={() => void resetDemo()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded border border-border-strong bg-secondary px-2.5 py-1.5 text-xs font-medium text-secondary-foreground hover:border-primary/60 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Demo</span>
            </button>
          )}

          {isAuthenticated ? (
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 rounded border border-border-strong bg-secondary px-2.5 py-1.5 text-xs font-medium text-secondary-foreground hover:border-primary/60"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Keluar</span>
            </button>
          ) : (
            <Link
              href="/masuk"
              className="inline-flex items-center gap-1.5 rounded border border-border-strong bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground hover:border-primary/60"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Masuk / Daftar</span>
            </Link>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Ganti Tema"
            className="inline-flex items-center justify-center rounded border border-border bg-surface p-1.5 text-muted-foreground hover:text-foreground"
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        <aside className="lg:w-56 shrink-0 border-b lg:border-b-0 lg:border-r border-border bg-surface px-3 py-3">
          <div className="mb-3 px-2 hidden lg:block border-b border-border pb-2.5">
            <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              Control Deck
            </p>
            <p className="text-xs font-medium text-foreground mt-0.5 truncate">{actorName}</p>
          </div>
          <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-between gap-2 whitespace-nowrap rounded px-2.5 py-2 text-xs font-medium transition-colors ${
                    active
                      ? "bg-primary/12 text-primary border border-primary/30"
                      : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground border border-transparent"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge > 0 && (
                    <span className="font-mono text-xs px-1.5 py-0.2 rounded bg-primary/15 text-primary tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </aside>

        <main className="flex-1 min-w-0 min-h-0">{children}</main>
      </div>
    </div>
  );
}
