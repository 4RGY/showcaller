"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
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
  Menu,
  MessageSquare,
  Moon,
  Palette,
  RotateCcw,
  Store,
  Sun,
  Users,
  X,
} from "lucide-react";
import { useDemo } from "@/components/DemoProvider";
import { ShowcallerMark } from "@/components/ShowcallerMark";
import { useThemeTransition } from "@/components/ThemeTransitionProvider";
import { formatRoleBadge, getRoleCapabilities } from "@/lib/security/role-ui";
import type { DemoPersonaKey, MemberRole } from "@/lib/types";

interface WorkspaceSwitchItem {
  workspaceId: string;
  workspaceName: string;
  brandId: string;
  brandName: string;
  roles: MemberRole[];
}

const FloatingShowcallerWidget = dynamic(
  () => import("@/components/FloatingShowcallerWidget").then((m) => m.FloatingShowcallerWidget),
  { ssr: false }
);

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    mode,
    basePath,
    persona,
    actorName,
    actorRoles,
    snapshot,
    loading,
    setPersona,
    resetDemo,
    logout,
  } = useDemo();
  const { dark, isTransitioning, toggleTheme } = useThemeTransition();
  const caps = useMemo(() => getRoleCapabilities(actorRoles), [actorRoles]);
  const roleBadge = useMemo(() => formatRoleBadge(actorRoles), [actorRoles]);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuBtnRef = useRef<HTMLButtonElement | null>(null);
  const prevMobileMenuOpenRef = useRef(false);
  const [workspaces, setWorkspaces] = useState<WorkspaceSwitchItem[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [switchingWorkspace, setSwitchingWorkspace] = useState(false);

  useEffect(() => {
    if (mode !== "live") return;
    let cancelled = false;
    fetch("/api/auth/workspaces", { cache: "no-store" })
      .then((res) => res.json().catch(() => null))
      .then((json) => {
        if (cancelled || !json?.ok) return;
        if (Array.isArray(json.workspaces)) {
          setWorkspaces(json.workspaces);
        }
        setActiveWorkspaceId(json.activeWorkspaceId ?? null);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [mode]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (prevMobileMenuOpenRef.current && !mobileMenuOpen) {
      mobileMenuBtnRef.current?.focus();
    }
    prevMobileMenuOpenRef.current = mobileMenuOpen;
  }, [mobileMenuOpen]);

  const handleSwitchWorkspace = async (nextWorkspaceId: string) => {
    if (!nextWorkspaceId || nextWorkspaceId === activeWorkspaceId || switchingWorkspace) return;
    setSwitchingWorkspace(true);
    try {
      const res = await fetch("/api/auth/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId: nextWorkspaceId }),
      });
      if (res.ok) {
        window.location.reload();
      }
    } finally {
      setSwitchingWorkspace(false);
    }
  };

  const pendingDesignCount = useMemo(
    () =>
      snapshot?.designTasks.filter(
        (t) => t.status === "MENUNGGU_DESIGN" || t.status === "PERLU_REVISI"
      ).length ?? 0,
    [snapshot?.designTasks]
  );

  const pendingApprovalCount = useMemo(
    () => snapshot?.contentItems.filter((c) => c.status === "MENUNGGU_APPROVAL").length ?? 0,
    [snapshot?.contentItems]
  );

  const navGroups = useMemo(
    () => [
      {
        label: "Operasional",
        items: [
          { num: "00", href: `${basePath}/dashboard`, label: "Dashboard", icon: LayoutDashboard, badge: 0 },
          { num: "01", href: `${basePath}/chat`, label: "Ideasi & Chat", icon: MessageSquare, badge: 0 },
          { num: "03", href: `${basePath}/design`, label: "Tugas Design", icon: Palette, badge: pendingDesignCount },
          ...(!caps.isDesignerOnly
            ? [
                {
                  num: "04",
                  href: `${basePath}/approval`,
                  label: "Approval",
                  icon: CheckSquare,
                  badge: pendingApprovalCount,
                },
              ]
            : []),
          { num: "05", href: `${basePath}/calendar`, label: "Kalender", icon: CalendarDays, badge: 0 },
        ],
      },
      {
        label: "Aset & Data",
        items: [
          { num: "02", href: `${basePath}/brand`, label: "Brand & Katalog", icon: Store, badge: 0 },
          ...(!caps.isDesignerOnly
            ? [
                { num: "06", href: `${basePath}/landing`, label: "Landing & Leads", icon: Globe, badge: 0 },
                { num: "07", href: `${basePath}/analytics`, label: "Analytics", icon: BarChart3, badge: 0 },
              ]
            : []),
        ],
      },
      {
        label: "Sistem",
        items: [
          ...(caps.canManageWorkspace
            ? [{ num: "08", href: `${basePath}/team`, label: "Tim & Akses", icon: Users, badge: 0 }]
            : []),
          { num: "09", href: `${basePath}/logs`, label: "Activity Log", icon: Activity, badge: 0 },
          ...(mode === "demo"
            ? [{ num: "10", href: "/demo/guide", label: "Panduan Demo", icon: FlaskConical, badge: 0 }]
            : []),
        ],
      },
    ],
    [
      basePath,
      caps.canManageWorkspace,
      caps.isDesignerOnly,
      mode,
      pendingApprovalCount,
      pendingDesignCount,
    ]
  );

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
          {mode === "live" && workspaces.length > 1 && (
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="hidden sm:inline font-mono uppercase">Workspace:</span>
              <select
                aria-label="Pindah Workspace"
                value={activeWorkspaceId ?? ""}
                disabled={switchingWorkspace}
                onChange={(e) => void handleSwitchWorkspace(e.target.value)}
                className="min-h-[44px] sm:min-h-[36px] max-w-[180px] rounded-[2px] border border-border-strong bg-input px-2.5 py-1.5 text-xs font-semibold text-foreground focus:outline-none focus:border-primary"
              >
                {workspaces.map((w) => (
                  <option key={w.workspaceId} value={w.workspaceId}>
                    {w.workspaceName} ({w.brandName})
                  </option>
                ))}
              </select>
            </label>
          )}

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
        {/* Mobile Compact Quick Bar + Drawer Trigger */}
        <div className="md:hidden border-b border-border bg-surface px-3 py-2 flex items-center justify-between gap-2 shrink-0">
          <nav aria-label="Menu cepat mobile" className="flex items-center gap-1.5 min-w-0">
            {[
              { href: `${basePath}/dashboard`, label: "Dashboard" },
              { href: `${basePath}/chat`, label: "Chat" },
              {
                href: caps.isDesignerOnly ? `${basePath}/design` : `${basePath}/approval`,
                label: caps.isDesignerOnly ? "Design" : "Approval",
              },
            ].map((quick) => {
              const active = pathname === quick.href;
              return (
                <Link
                  key={quick.href}
                  href={quick.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex min-h-[44px] items-center rounded-[2px] border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                    active
                      ? "border-ink bg-ink text-accent-foreground"
                      : "border-border-strong bg-background text-foreground"
                  }`}
                >
                  {quick.label}
                </Link>
              );
            })}
          </nav>

          <button
            ref={mobileMenuBtnRef}
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-expanded={mobileMenuOpen}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[2px] border border-border-strong bg-surface-subtle px-3 py-1.5 text-xs font-semibold text-foreground hover:border-ink shrink-0 focus-visible:outline-2 focus-visible:outline-ring"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
            <span>Menu</span>
          </button>
        </div>

        {/* Desktop Editorial Navigation Sidebar */}
        <aside className="hidden md:block md:w-56 shrink-0 border-r border-border bg-surface px-3 py-3 overflow-y-auto">
          <div className="mb-2 px-2 border-b border-border pb-2.5">
            <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
              {mode === "demo" ? "Sandbox · Simulasi" : "Workspace · Live"}
            </p>
            <p className="text-xs font-semibold text-foreground mt-0.5 truncate">{actorName}</p>
            <p className="text-[11px] font-mono text-muted-foreground mt-0.5 truncate">
              {roleBadge}
            </p>
          </div>
          <nav aria-label="Navigasi workspace" className="flex flex-col gap-0.5">
            {navGroups.map((group, groupIdx) => (
              <div
                key={group.label}
                className={`flex flex-col gap-0.5 ${groupIdx > 0 ? "mt-2 pt-2 border-t border-border/70" : ""}`}
              >
                <p className="px-3 pb-1 text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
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
                      className={`flex items-center justify-between gap-2 whitespace-nowrap px-3 min-h-[36px] py-2 text-xs transition-colors border-l-2 focus-visible:outline-2 focus-visible:outline-ring ${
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

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden bg-black/50 flex justify-start"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu Navigasi Workspace"
            className="w-72 max-w-[85vw] bg-surface h-full flex flex-col border-r border-border-strong"
          >
            <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground truncate">{actorName}</p>
                <p className="text-[11px] font-mono text-muted-foreground truncate">{roleBadge}</p>
              </div>
              <button
                type="button"
                aria-label="Tutup menu navigasi"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[2px] text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <nav aria-label="Menu lengkap workspace" className="flex-1 overflow-y-auto p-3 space-y-3">
              {navGroups.map((group) => (
                <div key={group.label} className="space-y-1">
                  <p className="px-3 text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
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
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex items-center justify-between gap-2 px-3 min-h-[44px] py-2 text-xs border-l-2 focus-visible:outline-2 focus-visible:outline-ring ${
                          active
                            ? mode === "demo"
                              ? "border-signal bg-signal/15 text-foreground font-semibold"
                              : "border-primary bg-surface-subtle text-foreground font-semibold"
                            : "border-transparent text-muted-foreground hover:bg-surface-subtle/60 hover:text-foreground font-medium"
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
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
          </div>
        </div>
      )}
      {pathname !== `${basePath}/chat` && <FloatingShowcallerWidget />}
    </div>
  );
}
