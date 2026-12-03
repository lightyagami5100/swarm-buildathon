"use client";

import React from "react";

export type BentoVariant = "lavender" | "peach" | "mint" | "butter";

interface BentoCardProps {
  variant: BentoVariant;
  eyebrow: string;
  sublabel?: string;
  value: string;
  footerLeft?: React.ReactNode;
  footerRight?: React.ReactNode;
  onClick?: () => void;
  className?: string;
}

export function BentoCard({
  variant,
  eyebrow,
  sublabel,
  value,
  footerLeft,
  footerRight,
  onClick,
  className = "",
}: BentoCardProps) {
  const Tag = onClick ? "button" : "div";

  return (
    <Tag
      {...(onClick ? { type: "button" as const, onClick } : {})}
      className={`bento-card bento-${variant} group relative flex min-h-[148px] flex-col justify-between overflow-hidden rounded-[28px] p-5 text-left transition duration-200 ${
        onClick ? "cursor-pointer hover:-translate-y-0.5" : ""
      } ${className}`}
    >
      {/* Decorative Organic Looping Ribbon SVG (Signature Studio Bento Motif) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 180 120"
        className="pointer-events-none absolute -bottom-3 -right-3 h-28 w-36 opacity-85 transition-transform duration-300 group-hover:scale-105"
      >
        <path
          d="M 18 112 C 32 68, 72 52, 86 78 C 98 100, 62 114, 58 84 C 54 46, 108 18, 154 38 C 174 47, 178 74, 152 84"
          fill="none"
          stroke="var(--bento-ribbon)"
          strokeWidth="15"
          strokeLinecap="round"
        />
      </svg>

      <div className="relative z-10">
        <div className="text-xs font-semibold tracking-tight opacity-85">{eyebrow}</div>
        {sublabel && (
          <div className="mt-0.5 text-[11px] font-medium opacity-65">{sublabel}</div>
        )}
        <div className="mt-2.5 text-[28px] font-bold leading-none tracking-tight tabular-nums sm:text-[32px]">
          {value}
        </div>
      </div>

      {(footerLeft || footerRight) && (
        <div className="relative z-10 mt-4 flex items-center justify-between gap-2 text-[11px] font-semibold">
          <div className="opacity-85">{footerLeft}</div>
          <div>{footerRight}</div>
        </div>
      )}
    </Tag>
  );
}

