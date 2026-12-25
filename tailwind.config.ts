import type { Config } from "tailwindcss";

/** Colour that changes between day (light) and night (dark). Values live in app/globals.css. */
const themed = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

/**
 * Text shades that must stay readable on both backgrounds. A class such as
 * text-amber-300 is a dark amber by day and a light amber at night.
 */
const readable = (name: string) =>
  Object.fromEntries([200, 300, 400, 600, 700].map((shade) => [shade, themed(`text-${name}`)]));

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Brand green: deep on white by day, bright on black at night
        emerald: {
          DEFAULT: themed("brand"),
          50: "#f0fdf4",
          100: "#dcfce7",
          200: "#bbf7d0",
          300: "#86efac",
          400: "#4ade80",
          500: "#16a34a",
          600: "#15803d",
          700: "#166534",
          800: "#14532d",
          900: "#0f3d22",
          950: "#062413",
        },
        // Neutral greys with a green tint
        slate: {
          50: "#f4f9f6",
          100: "#eaf2ed",
          200: "#dbe7e0",
          300: "#c2d2c8",
          400: "#93a79b",
          500: "#64786c",
          600: "#4a5c51",
          700: "#34443b",
          800: "#1f2d25",
          900: "#0f1c15",
          950: "#07100b",
        },
        tick: "#0d9488",
        ink: {
          DEFAULT: "#0A0F0D",
          soft: "#0E1512",
        },
        page: themed("page"),
        surface: themed("surface-rgb"),
        line: "var(--line)",
      },
      textColor: {
        slate: {
          200: themed("text-slate-strong"),
          300: themed("text-slate-strong"),
          400: themed("text-slate"),
          500: themed("text-slate"),
          600: themed("text-slate-strong"),
        },
        emerald: { DEFAULT: themed("text-emerald"), ...readable("emerald") },
        amber: readable("amber"),
        red: readable("red"),
        sky: readable("sky"),
      },
      opacity: { 12: "0.12" },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        sans: ["var(--font-body)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      borderRadius: {
        "4xl": "2rem",
      },
      boxShadow: {
        glow: "0 0 0 1px rgb(var(--brand) / .18), 0 18px 60px -20px rgb(var(--brand) / .45)",
        card: "0 1px 0 0 rgba(255,255,255,.04) inset, 0 24px 60px -32px rgb(var(--shadow) / .6)",
      },
      backgroundImage: {
        "grid-dark":
          "linear-gradient(to right, rgba(255,255,255,.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,.035) 1px, transparent 1px)",
        "radial-glow":
          "radial-gradient(60% 60% at 50% 0%, rgb(var(--brand) / .16), transparent 70%)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(18px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        float: {
          "0%,100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-12px)" },
        },
        "pop-in": {
          "0%": { opacity: "0", transform: "translateY(8px) scale(.96)" },
          "100%": { opacity: "1", transform: "translateY(0) scale(1)" },
        },
        marquee: {
          "0%": { transform: "translateX(0)" },
          "100%": { transform: "translateX(-50%)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
        "pulse-ring": {
          "0%": { transform: "scale(.85)", opacity: "0.7" },
          "100%": { transform: "scale(1.6)", opacity: "0" },
        },
      },
      animation: {
        "fade-up": "fade-up .6s cubic-bezier(.2,.7,.2,1) both",
        float: "float 6s ease-in-out infinite",
        "pop-in": "pop-in .4s cubic-bezier(.2,.7,.2,1) both",
        marquee: "marquee 28s linear infinite",
        shimmer: "shimmer 2.4s linear infinite",
        "pulse-ring": "pulse-ring 2.2s ease-out infinite",
      },
    },
  },
  plugins: [],
};
export default config;
