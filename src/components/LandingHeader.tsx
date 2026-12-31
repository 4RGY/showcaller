"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ShowcallerMark } from "@/components/ShowcallerMark";
import { ThemeToggle } from "@/components/ThemeToggle";

const NAV_ITEMS = [
  { id: "tentang", label: "Tentang" },
  { id: "cara-kerja", label: "Cara Kerja" },
  { id: "akses", label: "Demo & Sistem" },
] as const;

export function LandingHeader() {
  const [scrollPct, setScrollPct] = useState(0);
  const [activeId, setActiveId] = useState<string>("");
  const [indicator, setIndicator] = useState({ left: 0, width: 0, visible: false });
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});

  const updateIndicator = useCallback((id: string) => {
    const el = id ? linkRefs.current[id] : null;
    if (!el) {
      setIndicator((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }
    setIndicator({
      left: el.offsetLeft,
      width: el.offsetWidth,
      visible: true,
    });
  }, []);

  useEffect(() => {
    const updateScroll = () => {
      const doc = document.documentElement;
      const y = window.scrollY;
      const scrollable = doc.scrollHeight - window.innerHeight;
      const pct = scrollable > 0 ? Math.min(100, Math.max(0, (y / scrollable) * 100)) : 0;

      setScrollPct(pct);

      let current = "";
      const nearBottom = scrollable > 0 && window.innerHeight + y >= doc.scrollHeight - 48;

      if (nearBottom) {
        current = "akses";
      } else {
        const marker = y + Math.min(window.innerHeight * 0.35, 280);
        for (const item of NAV_ITEMS) {
          const el = document.getElementById(item.id);
          if (el && el.offsetTop <= marker) {
            current = item.id;
          }
        }
      }

      setActiveId(current);
      updateIndicator(current);
    };

    updateScroll();
    window.addEventListener("scroll", updateScroll, { passive: true });
    window.addEventListener("resize", updateScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateScroll);
      window.removeEventListener("resize", updateScroll);
    };
  }, [updateIndicator]);

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    const target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    setActiveId(id);
    updateIndicator(id);
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    if (window.location.hash !== `#${id}`) {
      window.history.replaceState(null, "", `#${id}`);
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface transition-colors duration-200">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12 py-3.5 flex items-center justify-between gap-4">
        <Link
          href="/"
          className="flex items-center gap-3 min-w-0 focus-visible:outline-2 focus-visible:outline-ring"
        >
          <ShowcallerMark variant="brand" size="md" />
          <span className="font-display text-lg sm:text-xl font-bold uppercase tracking-tight text-foreground leading-none">
            Showcaller
          </span>
        </Link>

        <nav
          aria-label="Navigasi utama"
          className="relative hidden md:flex items-center gap-8 text-sm"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeId === item.id;
            return (
              <a
                key={item.id}
                ref={(el) => {
                  linkRefs.current[item.id] = el;
                }}
                href={`#${item.id}`}
                onClick={(e) => handleNavClick(e, item.id)}
                className={`py-2 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-ring ${
                  isActive
                    ? "text-foreground font-semibold"
                    : "text-muted-foreground font-medium hover:text-foreground"
                }`}
              >
                {item.label}
              </a>
            );
          })}

          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-0 h-[2px] bg-primary transition-[transform,width,opacity] duration-300 ease-out"
            style={{
              width: `${indicator.width}px`,
              transform: `translateX(${indicator.left}px)`,
              opacity: indicator.visible ? 1 : 0,
            }}
          />
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <ThemeToggle />
          <Link
            href="/masuk"
            className="inline-flex min-h-[44px] sm:min-h-[40px] items-center rounded-[2px] border border-border-strong bg-surface px-4 py-2 text-sm font-medium text-foreground hover:border-ink transition-colors focus-visible:outline-2 focus-visible:outline-ring"
          >
            Masuk
          </Link>
          <Link
            href="/demo/dashboard"
            className="neo-btn inline-flex min-h-[44px] sm:min-h-[40px] items-center bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            Coba Demo
          </Link>
        </div>
      </div>

      {/* 2px Scroll Progress Indicator */}
      <div
        aria-hidden="true"
        className="absolute bottom-0 left-0 right-0 h-[2px] bg-transparent pointer-events-none"
      >
        <div
          className="h-full bg-primary transition-[width] duration-75"
          style={{ width: `${scrollPct}%` }}
        />
      </div>
    </header>
  );
}
