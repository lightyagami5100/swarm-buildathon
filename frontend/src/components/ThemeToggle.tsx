"use client";

import React, { useEffect, useState } from "react";
import { Palette } from "lucide-react";

export type ThemeId = "studio" | "ios" | "midnight";

const THEMES: {
  id: ThemeId;
  label: string;
  primaryHex: string;
  secondaryHex: string;
  isDark: boolean;
}[] = [
  {
    id: "studio",
    label: "Studio",
    primaryHex: "#EAE3FA",
    secondaryHex: "#FDD6B5",
    isDark: false,
  },
  {
    id: "ios",
    label: "iOS Glass",
    primaryHex: "#0A84FF",
    secondaryHex: "#7DD3FC",
    isDark: true,
  },
  {
    id: "midnight",
    label: "Midnight",
    primaryHex: "#1E293B",
    secondaryHex: "#34D399",
    isDark: true,
  },
];

function applyTheme(id: ThemeId) {
  const meta = THEMES.find((t) => t.id === id) ?? THEMES[0];
  document.documentElement.setAttribute("data-theme", meta.id);
  document.documentElement.classList.toggle("dark", meta.isDark);
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<ThemeId>("studio");

  useEffect(() => {
    const saved = window.localStorage.getItem("swarm-theme-v3") as ThemeId | null;
    const valid = THEMES.some((t) => t.id === saved) ? (saved as ThemeId) : "studio";
    setTheme(valid);
    applyTheme(valid);
  }, []);

  const selectTheme = (next: ThemeId) => {
    setTheme(next);
    window.localStorage.setItem("swarm-theme-v3", next);
    applyTheme(next);
  };

  return (
    <div
      role="group"
      aria-label="Appearance theme selector"
      className="liquid-inset inline-flex items-center gap-1 rounded-full p-1"
    >
      <span className="hidden items-center pl-2 pr-1 text-[11px] font-medium text-labelTertiary sm:inline-flex">
        <Palette className="h-3.5 w-3.5 text-appleBlue" />
      </span>
      {THEMES.map((item) => {
        const active = theme === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => selectTheme(item.id)}
            aria-pressed={active}
            title={`${item.label} theme`}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
              active ? "apple-active-pill" : "text-labelSecondary hover:text-label"
            }`}
          >
            <span
              className="h-2.5 w-2.5 rounded-full ring-1 ring-black/15"
              style={{
                background: `linear-gradient(135deg, ${item.primaryHex} 0%, ${item.secondaryHex} 100%)`,
              }}
            />
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
