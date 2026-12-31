import React from "react";

interface ShowcallerMarkProps {
  variant?: "brand" | "sandbox" | "live";
  size?: "sm" | "md" | "lg";
}

export function ShowcallerMark({ variant = "brand", size = "md" }: ShowcallerMarkProps) {
  const boxSize = size === "sm" ? "h-7 w-7" : size === "lg" ? "h-11 w-11" : "h-9 w-9";
  const radiusClass = size === "lg" ? "rounded-[6px]" : "rounded-[4px]";
  const isSandbox = variant === "sandbox";
  const isLive = variant === "live";

  return (
    <span
      className={`relative inline-flex ${boxSize} shrink-0 items-center justify-center ${radiusClass} border border-ink ${
        isSandbox
          ? "bg-signal text-signal-foreground"
          : "bg-primary text-primary-foreground"
      }`}
    >
      <svg
        viewBox="0 0 64 64"
        className="h-[78%] w-[78%]"
        aria-hidden="true"
      >
        <path
          d="M19 36 L22 50 L29 50 L26 38 Z"
          fill={isSandbox ? "#1c1912" : "#1c1b19"}
        />
        <path
          d="M15 26.5 L40 14 L40 47 L15 34.5 Z"
          fill={isSandbox ? "#1c1912" : "#f5f2eb"}
          stroke={isSandbox ? "#1c1912" : "#1c1b19"}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <rect
          x="8.5"
          y="24"
          width="7.5"
          height="13"
          rx="3.75"
          fill={isSandbox ? "#fdfaf9" : "#e9c46a"}
          stroke={isSandbox ? "#1c1912" : "#1c1b19"}
          strokeWidth="2.2"
        />
        <path
          d="M45.5 24 A10 10 0 0 1 45.5 37"
          fill="none"
          stroke={isSandbox ? "#fdfaf9" : "#e9c46a"}
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M51 18.5 A16.5 16.5 0 0 1 51 42.5"
          fill="none"
          stroke={isSandbox ? "#1c1912" : "#f5f2eb"}
          strokeWidth="4"
          strokeLinecap="round"
        />
      </svg>

      {isLive && (
        <span
          aria-hidden="true"
          className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-success border border-ink"
        />
      )}
    </span>
  );
}
