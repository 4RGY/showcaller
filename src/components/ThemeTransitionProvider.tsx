"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { DynamicFavicon } from "@/components/DynamicFavicon";

interface ThemeTransitionContextValue {
  dark: boolean;
  isTransitioning: boolean;
  toggleTheme: (e?: React.MouseEvent<HTMLElement>) => void;
}

const ThemeTransitionContext = createContext<ThemeTransitionContextValue>({
  dark: false,
  isTransitioning: false,
  toggleTheme: () => {},
});

export function useThemeTransition() {
  return useContext(ThemeTransitionContext);
}

interface ViewTransitionLike {
  ready: Promise<void>;
  finished: Promise<void>;
}

type DocumentWithVT = Document & {
  startViewTransition?: (updateCallback: () => void) => ViewTransitionLike;
};

function buildVenomWavePolygon(originX: number, originY: number, radius: number): string {
  const pointsCount = 32;
  const pts: string[] = [];

  for (let i = 0; i < pointsCount; i++) {
    const angle = (i / pointsCount) * Math.PI * 2;
    const organic =
      1 +
      0.14 * Math.sin(angle * 5 + 0.7) +
      0.08 * Math.sin(angle * 11 - 1.2) +
      0.05 * Math.cos(angle * 17);
    const r = radius * organic;
    const x = Math.round(originX + Math.cos(angle) * r);
    const y = Math.round(originY + Math.sin(angle) * r);
    pts.push(`${x}px ${y}px`);
  }

  return `polygon(${pts.join(", ")})`;
}

export function ThemeTransitionProvider({ children }: { children: React.ReactNode }) {
  const [dark, setDark] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);

  const applyThemeDom = useCallback((nextDark: boolean) => {
    setDark(nextDark);
    document.documentElement.classList.toggle("dark", nextDark);
    try {
      localStorage.setItem("showcaller-theme", nextDark ? "dark" : "light");
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleTheme = useCallback(
    (e?: React.MouseEvent<HTMLElement>) => {
      if (isTransitioning) return;

      const nextDark = !document.documentElement.classList.contains("dark");
      const reducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      const docWithVt = document as DocumentWithVT;
      if (reducedMotion || typeof docWithVt.startViewTransition !== "function") {
        applyThemeDom(nextDark);
        return;
      }

      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 720;
      let originX = vw - 48;
      let originY = 24;
      const triggerEl = e?.currentTarget ?? null;

      if (triggerEl) {
        const rect = triggerEl.getBoundingClientRect();
        originX = rect.left + rect.width / 2;
        originY = rect.top + rect.height / 2;
        triggerEl.style.viewTransitionName = "theme-toggle-btn";
      }

      setIsTransitioning(true);

      const maxRadius = Math.max(
        Math.hypot(originX, originY),
        Math.hypot(vw - originX, originY),
        Math.hypot(originX, vh - originY),
        Math.hypot(vw - originX, vh - originY),
        1
      );

      const keyframes = [0, 0.15, 0.35, 0.58, 0.82, 1.12, 1.48].map((mult) => ({
        clipPath: buildVenomWavePolygon(originX, originY, maxRadius * mult),
      }));

      const vt = docWithVt.startViewTransition(() => {
        applyThemeDom(nextDark);
      });

      vt.ready
        .then(() => {
          document.documentElement.animate(keyframes, {
            duration: 640,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            fill: "both",
            pseudoElement: "::view-transition-new(root)",
          });
        })
        .catch(() => {
          // ignore animation cancellation
        });

      vt.finished.finally(() => {
        if (triggerEl) {
          triggerEl.style.viewTransitionName = "";
        }
        setIsTransitioning(false);
      });
    },
    [applyThemeDom, isTransitioning]
  );

  const contextValue = useMemo(
    () => ({
      dark,
      isTransitioning,
      toggleTheme,
    }),
    [dark, isTransitioning, toggleTheme]
  );

  return (
    <ThemeTransitionContext.Provider value={contextValue}>
      <DynamicFavicon />
      {children}
    </ThemeTransitionContext.Provider>
  );
}
