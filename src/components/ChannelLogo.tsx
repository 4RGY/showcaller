"use client";

import React from "react";

interface ChannelLogoProps {
  platform: string;
  size?: "xs" | "sm" | "md";
  className?: string;
}

const SIZE_MAP = {
  xs: 14,
  sm: 16,
  md: 20,
} as const;

export function ChannelLogo({ platform, size = "sm", className = "" }: ChannelLogoProps) {
  const px = SIZE_MAP[size];
  const key = platform.trim().toLowerCase();

  if (key === "instagram") {
    return (
      <svg
        width={px}
        height={px}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={`shrink-0 ${className}`}
      >
        <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#E1306C" />
        <rect
          x="5.5"
          y="5.5"
          width="13"
          height="13"
          rx="3.5"
          stroke="#FFFFFF"
          strokeWidth="1.8"
        />
        <circle cx="12" cy="12" r="3.1" stroke="#FFFFFF" strokeWidth="1.8" />
        <circle cx="16.2" cy="7.8" r="1" fill="#FFFFFF" />
      </svg>
    );
  }

  if (key === "tiktok") {
    return (
      <svg
        width={px}
        height={px}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={`shrink-0 ${className}`}
      >
        <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#111114" />
        <path
          d="M14.3 6.2c.4 1.6 1.5 2.7 3.1 3v2.3c-1.1 0-2.1-.3-3-.9v4.1a4.2 4.2 0 1 1-4.2-4.2c.3 0 .6 0 .9.1v2.3a1.9 1.9 0 1 0 1 1.7V6.2h2.2Z"
          fill="#25F4EE"
        />
        <path
          d="M13.6 6.2c.4 1.6 1.5 2.7 3.1 3v2.3c-1.1 0-2.1-.3-3-.9v4.1a4.2 4.2 0 1 1-4.2-4.2c.3 0 .6 0 .9.1v2.3a1.9 1.9 0 1 0 1 1.7V6.2h2.2Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (key === "threads") {
    return (
      <svg
        width={px}
        height={px}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={`shrink-0 ${className}`}
      >
        <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#18181B" />
        <path
          d="M15.4 11.4c-.2-2-1.4-3.2-3.4-3.2-1.9 0-3.2 1-3.6 2.5l1.7.4c.3-.8.9-1.3 1.9-1.3 1 0 1.6.5 1.7 1.4-.7-.2-1.5-.2-2.3-.1-1.9.3-3.1 1.4-3.1 3 0 1.7 1.3 2.8 3.2 2.8 1.5 0 2.7-.7 3.3-1.9.4-.7.6-1.6.6-2.7 0-.3 0-.6 0-.9Zm-1.8 2.4c-.3.9-1 1.5-2 1.5-.9 0-1.5-.5-1.5-1.2 0-.8.7-1.3 1.9-1.5.6-.1 1.2 0 1.7.1 0 .4 0 .8-.1 1.1Z"
          fill="#FFFFFF"
        />
        <circle
          cx="12"
          cy="12"
          r="6.6"
          stroke="#FFFFFF"
          strokeWidth="1.5"
          strokeDasharray="34 7"
        />
      </svg>
    );
  }

  if (key === "whatsapp") {
    return (
      <svg
        width={px}
        height={px}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={`shrink-0 ${className}`}
      >
        <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#25D366" />
        <path
          d="M12 6.2a5.7 5.7 0 0 0-4.9 8.6l-.7 2.6 2.7-.7A5.7 5.7 0 1 0 12 6.2Z"
          stroke="#FFFFFF"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <path
          d="M10 9.6c-.2-.4-.4-.4-.6-.4h-.4c-.2 0-.5.1-.7.4-.2.3-.8.8-.8 1.9 0 1.1.8 2.2.9 2.3.1.2 1.5 2.4 3.8 3.2 1.8.7 2.2.6 2.6.5.4-.1 1.3-.5 1.5-1 .2-.5.2-.9.1-1 0-.1-.2-.2-.5-.3l-1.3-.6c-.2-.1-.4-.1-.5.1l-.6.7c-.1.1-.3.2-.5.1-.2-.1-.9-.3-1.7-1.1-.6-.6-1-1.3-1.2-1.5-.1-.2 0-.3.1-.5l.4-.5c.1-.1.2-.3.2-.4 0-.2 0-.3-.1-.4l-.6-1.4Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
      <path d="M3.5 12h17M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
