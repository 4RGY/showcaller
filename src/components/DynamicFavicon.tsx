"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useThemeTransition } from "@/components/ThemeTransitionProvider";

export function DynamicFavicon() {
  const pathname = usePathname();
  const { dark } = useThemeTransition();

  useEffect(() => {
    let href = dark ? "/favicons/dark.svg" : "/favicons/light.svg";
    if (pathname.startsWith("/demo")) {
      href = "/favicons/sandbox.svg";
    } else if (pathname.startsWith("/workspace")) {
      href = "/favicons/live.svg";
    }

    const existing = Array.from(
      document.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="shortcut icon"]')
    );

    if (existing.length === 0) {
      const link = document.createElement("link");
      link.rel = "icon";
      link.type = "image/svg+xml";
      link.href = href;
      document.head.appendChild(link);
      return;
    }

    existing.forEach((link) => {
      link.type = "image/svg+xml";
      if (link.getAttribute("href") !== href) {
        link.href = href;
      }
    });
  }, [dark, pathname]);

  return null;
}
