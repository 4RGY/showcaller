"use client";

import React from "react";
import { Moon, Sun } from "lucide-react";
import { useThemeTransition } from "@/components/ThemeTransitionProvider";

export function ThemeToggle() {
  const { dark, isTransitioning, toggleTheme } = useThemeTransition();

  return (
    <button
      type="button"
      onClick={(e) => toggleTheme(e)}
      disabled={isTransitioning}
      aria-label={dark ? "Aktifkan mode terang" : "Aktifkan mode gelap"}
      className="relative z-[110] inline-flex min-h-[40px] items-center gap-1.5 rounded-[2px] border border-border-strong bg-surface px-3 py-2 text-sm font-mono font-medium text-foreground hover:border-ink transition-colors disabled:opacity-90"
    >
      {dark ? (
        <Sun className="h-4 w-4 text-signal transition-transform duration-300" />
      ) : (
        <Moon className="h-4 w-4 text-muted-foreground transition-transform duration-300" />
      )}
      <span className="hidden sm:inline">{dark ? "Terang" : "Gelap"}</span>
    </button>
  );
}
