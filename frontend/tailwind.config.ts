import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "rgb(var(--bg-canvas) / <alpha-value>)",
        surface: "rgb(var(--bg-surface) / <alpha-value>)",
        elevated: "rgb(var(--bg-elevated) / <alpha-value>)",
        separator: "var(--separator)",
        label: "rgb(var(--label-primary) / <alpha-value>)",
        labelSecondary: "rgb(var(--label-secondary) / <alpha-value>)",
        labelTertiary: "rgb(var(--label-tertiary) / <alpha-value>)",
        appleBlue: "rgb(var(--tint-primary) / <alpha-value>)",
        accent2: "rgb(var(--tint-secondary) / <alpha-value>)",
        appleGreen: "rgb(var(--tint-green) / <alpha-value>)",
        appleRed: "rgb(var(--tint-red) / <alpha-value>)",
        appleOrange: "rgb(var(--tint-orange) / <alpha-value>)",
        appleIndigo: "rgb(var(--tint-indigo) / <alpha-value>)",
      },
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          '"SF Pro Display"',
          '"SF Pro Text"',
          "Inter",
          "system-ui",
          "sans-serif",
        ],
        mono: [
          '"SF Mono"',
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Monaco",
          "Consolas",
          "monospace",
        ],
      },
      boxShadow: {
        appleCard: "var(--glass-shadow)",
        appleElevated: "var(--glass-shadow-strong)",
      },
      keyframes: {
        slideUpFade: {
          "0%": { opacity: "0", transform: "translateY(10px) scale(0.99)" },
          "100%": { opacity: "1", transform: "translateY(0) scale(1)" },
        },
        auroraDrift: {
          "0%, 100%": { transform: "translate3d(0, 0, 0) scale(1)" },
          "50%": { transform: "translate3d(24px, -18px, 0) scale(1.06)" },
        },
      },
      animation: {
        slideUpFade: "slideUpFade 0.34s cubic-bezier(0.22, 1, 0.36, 1) forwards",
        auroraSlow: "auroraDrift 18s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
