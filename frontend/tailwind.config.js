/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "Menlo", "Monaco", "Consolas", "monospace"],
      },
      colors: {
        surface: {
          DEFAULT: "rgb(var(--surface) / <alpha-value>)",
          muted: "rgb(var(--surface-muted) / <alpha-value>)",
          elevated: "rgb(var(--surface-elevated) / <alpha-value>)",
        },
        line: {
          DEFAULT: "rgb(var(--line) / <alpha-value>)",
          strong: "rgb(var(--line-strong) / <alpha-value>)",
        },
        ink: {
          DEFAULT: "rgb(var(--ink) / <alpha-value>)",
          secondary: "rgb(var(--ink-secondary) / <alpha-value>)",
          muted: "rgb(var(--ink-muted) / <alpha-value>)",
        },
        accent: {
          DEFAULT: "rgb(var(--accent) / <alpha-value>)",
          hover: "rgb(var(--accent-hover) / <alpha-value>)",
          soft: "rgb(var(--accent-soft) / <alpha-value>)",
        },
      },
      keyframes: {
        transferPulse: {
          "0%": { transform: "scale(1) translateX(0)", opacity: "0.7" },
          "30%": { transform: "scale(1.16) translateX(4px)", opacity: "1" },
          "60%": { transform: "scale(1.06) translateX(2px)", opacity: "0.95" },
          "100%": { transform: "scale(1) translateX(0)", opacity: "1" },
        },
        transferPulseVertical: {
          "0%": { transform: "scale(1) translateY(0)", opacity: "0.7" },
          "30%": { transform: "scale(1.16) translateY(4px)", opacity: "1" },
          "60%": { transform: "scale(1.06) translateY(2px)", opacity: "0.95" },
          "100%": { transform: "scale(1) translateY(0)", opacity: "1" },
        },
        flowRing: {
          "0%": { transform: "scale(0.85)", opacity: "0.8" },
          "100%": { transform: "scale(1.65)", opacity: "0" },
        },
      },
      animation: {
        "transfer-pulse": "transferPulse 620ms cubic-bezier(0.22, 1, 0.36, 1)",
        "transfer-pulse-vertical": "transferPulseVertical 620ms cubic-bezier(0.22, 1, 0.36, 1)",
        "flow-ring": "flowRing 680ms ease-out forwards",
      },
    },
  },
  plugins: [],
};

