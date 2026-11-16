# Sentry DPIA — Design System Specification & Implementation Guide

> **Version:** 1.0.0  
> **Aesthetic Standard:** AI-Native Swiss Precision & Beautiful UI ([beautifului.dev](https://www.beautifului.dev/))  
> **Core Framework:** React 19 / Vite / TanStack / Tailwind CSS (v4 & v3 compatible)  
> **Design Philosophy:** Minimalist high-density layouts, perceptually uniform OKLCH color palettes, crafted micro-typography, physical hairlines, and physics-driven micro-interactions.

---

## 1. Overview & Core Philosophy

This document defines the exact design language, styling tokens, UI components, AI interaction patterns, and layout architectures used in **Sentry DPIA**. 

Any developer, designer, or AI agent building a new **chatbot**, **AI assistant**, **SaaS dashboard**, or **marketing website** can follow this specification to achieve 100% visual and behavioral parity with Sentry DPIA.

### Key Tenets
1. **Perceptually Uniform Color (OKLCH):** Smooth, predictable contrast across both light and dark themes without muddy intermediate grays.
2. **Physical Hairlines & Layered Elevation:** Elimination of blunt, heavy shadows in favor of subtle 1px hairlines paired with multi-stop ambient diffuse shadows (`--shadow-hairline`, `--shadow-card`, `--shadow-btn`).
3. **Crafted Micro-Typography:** Base typography tuned at `13.5px` with tight tracking (`-0.01em`) in `Inter`, expressive headings in `Space Grotesk`, and monospaced technical telemetry/counters in `JetBrains Mono` / `SF Mono`.
4. **AI-Native Primitives:** First-class visual patterns for generative AI states: reasoning/thinking disclosure trees, tool call chips, real-time streaming caret, elapsed timers, confidence progress meters, and human-in-the-loop approval cards.
5. **Fluid Tactile Physics:** Micro-interactions powered by natural bezier easing (`cubic-bezier(0.23, 1, 0.32, 1)`) and physical active press states (`active:scale-[0.97]`).

---

## 2. Design Tokens & CSS Architecture

### 2.1 Complete CSS Variables Block (`styles.css`)

Copy and paste this stylesheet foundation into your project's main CSS entry point:

```css
@import "tailwindcss";
@import "tw-animate-css";

@custom-variant dark (&:is(.dark *));

/* ─────────────────────────────────────────────────────────────
 * SENTRY DPIA DESIGN TOKENS
 * ───────────────────────────────────────────────────────────── */

@theme inline {
  --font-sans: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --font-mono: ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace;
  --font-display: "Space Grotesk", "Inter", sans-serif;

  /* Radius Tokens */
  --radius-chip: 6px;
  --radius-control: 8px;
  --radius-card: 10px;
  --radius-window: 14px;
  --radius: 8px;
  --radius-sm: 6px;
  --radius-md: 8px;
  --radius-lg: 10px;
  --radius-xl: 14px;
  --radius-2xl: 18px;
  --radius-3xl: 22px;
  --radius-4xl: 28px;

  /* Shadow Tokens */
  --shadow-hairline: var(--shadow-hairline);
  --shadow-btn: var(--shadow-btn);
  --shadow-card: var(--shadow-card);
  --shadow-raised: var(--shadow-raised);
  --shadow-overlay: var(--shadow-overlay);
  --shadow-inset-field: var(--shadow-inset-field);

  /* Easing Curves */
  --ease-out-strong: cubic-bezier(0.23, 1, 0.32, 1);
  --ease-in-out-strong: cubic-bezier(0.77, 0, 0.175, 1);
  --ease-link: cubic-bezier(0.16, 1, 0.3, 1);

  /* Surface & Ink Tokens */
  --color-page: var(--page);
  --color-canvas: var(--canvas);
  --color-surface: var(--surface);
  --color-inset: var(--inset);
  --color-hover: var(--hover);
  --color-hover-2: var(--hover-2);
  --color-field: var(--field);
  --color-ink: var(--ink);
  --color-ink-2: var(--ink-2);
  --color-ink-3: var(--ink-3);
  --color-line: var(--line);
  --color-line-strong: var(--line-strong);
  --color-line-soft: var(--line-soft);
  --color-stripe: var(--stripe);
  --color-stripe-bg: var(--stripe-bg);

  /* Accent & Semantic Tokens */
  --color-accent: var(--accent);
  --color-accent-ink: var(--accent-ink);
  --color-accent-tint: var(--accent-tint);
  --color-accent-contrast: #ffffff;
  --color-green: var(--green);
  --color-green-tint: var(--green-tint);
  --color-orange: var(--orange);
  --color-orange-tint: var(--orange-tint);
  --color-red: var(--red);
  --color-red-tint: var(--red-tint);

  /* Semantic UI Bridges (shadcn & standard tailwind) */
  --color-background: var(--page);
  --color-foreground: var(--ink);
  --color-card: var(--surface);
  --color-card-foreground: var(--ink);
  --color-popover: var(--surface);
  --color-popover-foreground: var(--ink);
  --color-primary: var(--accent);
  --color-primary-foreground: #ffffff;
  --color-secondary: var(--field);
  --color-secondary-foreground: var(--ink);
  --color-muted: var(--canvas);
  --color-muted-foreground: var(--ink-2);
  --color-destructive: var(--red);
  --color-destructive-foreground: #ffffff;
  --color-border: var(--line);
  --color-input: var(--line-strong);
  --color-ring: var(--accent);
  --color-glass: var(--surface);
  --color-glass-strong: var(--surface);
  --color-glass-border: var(--line);
  --color-success: var(--green);
  --color-warning: var(--orange);
  --color-risk: var(--red);
  --color-sidebar: var(--page);
  --color-sidebar-foreground: var(--ink);
  --color-sidebar-primary: var(--accent);
  --color-sidebar-primary-foreground: #ffffff;
  --color-sidebar-accent: var(--hover-2);
  --color-sidebar-accent-foreground: var(--ink);
  --color-sidebar-border: var(--line);
  --color-sidebar-ring: var(--accent);
}

:root {
  /* LIGHT THEME (OKLCH) */
  --page: oklch(98.5% .001 286.376);
  --canvas: oklch(96.1% .002 247.84);
  --surface: oklch(100% 0 0);
  --inset: oklch(97.9% .002 247.839);
  --hover: oklch(97% .002 247.839);
  --hover-2: oklch(93.3% .003 247.86);
  --ink: oklch(24.7% .006 258.361);
  --ink-2: oklch(50.6% .01 264.477);
  --ink-3: oklch(69.5% .009 264.505);
  --line: oklch(94.6% .003 264.542);
  --line-strong: oklch(91.2% .005 258.326);
  --line-soft: oklch(96.6% .002 264.542);
  --field: oklch(96.1% .001 286.375);
  --stripe: oklch(40.5% 0 0 / .075);
  --stripe-bg: oklch(97% 0 0);

  /* Primary Accent: Electric Cobalt Blue */
  --accent: oklch(62.6% .205 254.947);
  --accent-ink: oklch(55.6% .187 255.617);
  --accent-tint: oklch(96% .019 252.878);

  /* Semantic Feedback */
  --green: oklch(60.3% .155 150.883);
  --green-tint: oklch(95.8% .017 159.118);
  --orange: oklch(68.9% .179 49.902);
  --orange-tint: oklch(96.4% .021 67.581);
  --red: oklch(62.1% .192 23.042);
  --red-tint: oklch(95.6% .017 17.462);

  /* Multi-stop Ambient Shadows */
  --shadow-xs: 0 0 4px 0 #0000000a;
  --shadow-sm: 0 18px 47px 0 #00000008, 0 7.5px 19px 0 #00000005, 0 4px 10.5px 0 #00000005, 0 2.3px 5.8px 0 #00000003;
  --shadow-md: 0 17.54px 23.39px 0 #0000000a, 0 9.4px 12.5px 0 #00000008, 0 5.25px 7px 0 #00000005;
  --shadow-lg: 0 25px 50px 0 #0000000d, 0 12px 24px 0 #0000000a, 0 6px 12px 0 #00000008;

  --shadow-hairline: 0 0 0 1px var(--line);
  --shadow-btn: 0 0 0 1px var(--line-strong), var(--shadow-xs);
  --shadow-card: 0 0 0 1px var(--line), var(--shadow-sm);
  --shadow-raised: 0 0 0 1px var(--line), var(--shadow-md);
  --shadow-overlay: 0 0 0 1px var(--line), var(--shadow-lg);
  --shadow-inset-field: inset 0 1px 2px oklch(0% 0 0 / .12);

  --tooltip-bg: oklch(20% .004 264.48);
  --tooltip-muted: oklch(70% .008 264.48);
}

.dark {
  /* DARK THEME (OKLCH) */
  --page: oklch(20.9% .004 264.477);
  --canvas: oklch(23.1% .004 264.487);
  --surface: oklch(26% .006 271.191);
  --inset: oklch(24.3% .004 264.492);
  --hover: oklch(28.9% .006 271.22);
  --hover-2: oklch(31.8% .007 274.747);
  --ink: oklch(96.4% .002 247.839);
  --ink-2: oklch(73.1% .008 260.731);
  --ink-3: oklch(54.1% .01 264.484);
  --line: oklch(30.8% .006 258.354);
  --line-strong: oklch(35.6% .007 264.474);
  --line-soft: oklch(27.8% .006 258.354);
  --field: oklch(29.3% .006 271.223);
  --stripe: oklch(100% 0 0 / .055);
  --stripe-bg: oklch(22.6% .004 264.485);

  /* Primary Accent Dark: Glowing Tech Cobalt */
  --accent: oklch(68% .173 253.301);
  --accent-ink: oklch(78.8% .113 248.33);
  --accent-tint: oklch(68% .173 253.301 / .16);

  /* Semantic Feedback Dark */
  --green: oklch(70.5% .154 153.814);
  --green-tint: oklch(70.5% .154 153.814 / .14);
  --orange: oklch(74.6% .156 55.642);
  --orange-tint: oklch(74.6% .156 55.642 / .14);
  --red: oklch(66.6% .18 21.433);
  --red-tint: oklch(66.6% .18 21.433 / .14);

  --shadow-hairline: 0 0 0 1px var(--line);
  --shadow-btn: 0 0 0 1px oklch(100% 0 0 / .1), 0 1px 2px oklch(0% 0 0 / .3);
  --shadow-card: 0 0 0 1px oklch(100% 0 0 / .11), 0 1px 2px oklch(0% 0 0 / .2), 0 2px 6px oklch(0% 0 0 / .2);
  --shadow-raised: 0 0 0 1px oklch(100% 0 0 / .13), 0 2px 10px oklch(0% 0 0 / .22);
  --shadow-overlay: 0 0 0 1px oklch(100% 0 0 / .15), 0 8px 28px oklch(0% 0 0 / .34);
  --shadow-inset-field: inset 0 1px 2px oklch(0% 0 0 / .4);

  --tooltip-bg: oklch(16% .004 264.48);
  --tooltip-muted: oklch(54% .01 264.48);
}

/* ─────────────────────────────────────────────────────────────
 * BASE STYLES & INTERACTION DEFAULTS
 * ───────────────────────────────────────────────────────────── */
@layer base {
  * {
    border-color: var(--line);
  }

  body {
    background-color: var(--page);
    color: var(--ink);
    font-family: var(--font-sans);
    font-size: 13.5px;
    line-height: 1.5;
    min-width: 320px;
    letter-spacing: -0.01em;
  }

  button, [role="button"] {
    cursor: pointer;
  }
}

/* ─────────────────────────────────────────────────────────────
 * KEYFRAME ANIMATIONS & UTILITIES
 * ───────────────────────────────────────────────────────────── */
@keyframes shimmer-text {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

@keyframes pixel-on {
  0%, 100% { opacity: 0.15; }
  50% { opacity: 0.95; }
}

@keyframes pop-in {
  0% { opacity: 0; transform: scale(0.95); }
  100% { opacity: 1; transform: scale(1); }
}

@keyframes fade-up {
  0% { opacity: 0; transform: translateY(8px); }
  100% { opacity: 1; transform: translateY(0); }
}

@keyframes fade-in {
  0% { opacity: 0; }
  100% { opacity: 1; }
}

@keyframes caret-blink {
  0%, 100% { opacity: 1; }
  50% { opacity: 0; }
}

.animate-shimmer-text {
  background-image: linear-gradient(90deg, var(--ink-3) 35%, var(--ink) 50%, var(--ink-3) 65%);
  background-size: 200% 100%;
  animation: shimmer-text 1.4s linear infinite;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.animate-pop-in {
  animation: pop-in 250ms cubic-bezier(0.23, 1, 0.32, 1) both;
}

.animate-fade-up {
  animation: fade-up 350ms cubic-bezier(0.23, 1, 0.32, 1) both;
}

.no-scrollbar::-webkit-scrollbar {
  display: none;
}
.no-scrollbar {
  -ms-overflow-style: none;
  scrollbar-width: none;
}
```

---

## 3. Typography & Micro-Typography Rules

Font imports in HTML/Head:
```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap" rel="stylesheet">
```

### Hierarchy & Style Scale

| Role | Font Family | Size / Leading | Weight / Tracking | Usage Example |
| :--- | :--- | :--- | :--- | :--- |
| **Hero Display** | `Space Grotesk` (`font-display`) | `text-4xl sm:text-6xl` / `leading-[1.12]` | `font-bold` / `-0.02em` | Main landing headline |
| **Section Title** | `Space Grotesk` (`font-display`) | `text-lg sm:text-2xl` / `leading-snug` | `font-bold` / `-0.015em` | Page header, modal title |
| **Card Heading** | `Inter` (`font-sans`) | `text-[13.5px]` to `text-[14px]` | `font-semibold` / `-0.01em` | Card title, drawer header |
| **Body Primary** | `Inter` (`font-sans`) | `text-[13px]` to `text-[13.5px]` / `1.5` | `font-normal` / `-0.01em` | Chat messages, description |
| **Body Secondary**| `Inter` (`font-sans`) | `text-[12px]` to `text-[12.5px]` / `1.5` | `font-normal` (`text-ink-2`) | Explanations, subtexts |
| **Mono Telemetry**| Monospace (`font-mono`) | `text-[10px]` to `text-[11.5px]` | `font-medium` / tabular-nums | Timestamps, step indices, tags |
| **Category Pill** | Monospace (`font-mono`) | `text-[10px]` to `text-[11px]` | `font-semibold` / `uppercase tracking-wider` | `01 / RECON`, `AI-NATIVE` |

---

## 4. Brand Asset & Shield Pointer

As specified in project rules:
- **Shared Shield Asset:** Keep website logo placements sourced from the shared shield asset pointer (`/safe-shield-blue-circle-20605.svg` or `@/assets/sentry-shield.png.asset.json`).
- **Favicon:** Always derived from the exact same shield icon.
- **Brand Lockup Structure:**
```tsx
<div className="flex items-center gap-2.5">
  <div className="relative flex size-8 items-center justify-center rounded-control bg-field p-1 shadow-hairline">
    <img src="/safe-shield-blue-circle-20605.svg" alt="Sentry DPIA" className="size-6 object-contain" />
  </div>
  <div className="leading-tight">
    <div className="flex items-center gap-1.5 text-[13.5px] font-semibold text-ink tracking-tight font-sans">
      <span>Sentry DPIA</span>
      <span className="rounded-chip border border-accent/20 bg-accent-tint px-1.5 py-0.5 font-mono text-[10px] font-semibold text-accent">
        AI-Native
      </span>
    </div>
    <div className="text-[11px] text-ink-3 font-normal font-sans">
      Autonomous Privacy Engineering
    </div>
  </div>
</div>
```

---

## 5. Core UI Primitives

### 5.1 Button Component (`Button.tsx`)
```tsx
import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 font-medium select-none transition-[transform,background-color,color,border-color,box-shadow] duration-150 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-accent",
  {
    variants: {
      variant: {
        default:
          "bg-accent text-white shadow-btn hover:bg-accent-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]",
        primary:
          "bg-accent text-white shadow-btn hover:bg-accent-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]",
        glass:
          "border border-line bg-surface text-ink shadow-btn hover:bg-hover hover:border-line-strong",
        ghost:
          "text-ink-2 hover:bg-hover hover:text-ink",
        outline:
          "border border-line bg-surface text-ink shadow-btn hover:bg-hover",
        secondary:
          "bg-field text-ink shadow-btn hover:bg-hover",
        tonal:
          "bg-hover-2 text-ink hover:bg-line-strong",
        link:
          "text-accent underline-offset-4 hover:underline p-0 h-auto",
        destructive:
          "bg-red text-white shadow-btn hover:bg-red/90",
      },
      size: {
        default: "h-8 rounded-control px-3 text-[12.5px]",
        sm: "h-7 rounded-control px-2.5 text-[11.5px]",
        lg: "h-9 rounded-control px-4 text-[13px]",
        icon: "size-7 rounded-control p-0 flex items-center justify-center",
      },
    },
    defaultVariants: { variant: "primary", size: "default" },
  }
);
```

### 5.2 Badge Component (`Badge.tsx`)
```tsx
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium tracking-tight transition-colors leading-none",
  {
    variants: {
      variant: {
        default: "bg-accent-tint text-accent border border-accent/20",
        secondary: "bg-field text-ink-2 border border-line",
        destructive: "bg-red-tint text-red border border-red/20",
        outline: "border border-line bg-surface text-ink-2 shadow-2xs",
        success: "bg-green-tint text-green border border-green/20",
        warning: "bg-orange-tint text-orange border border-orange/20",
      },
    },
    defaultVariants: { variant: "default" },
  }
);
```

### 5.3 Theme Toggle Component (`ThemeToggle.tsx`)
Dual-pill sliding theme switcher with cubic-bezier spring physics:
```tsx
import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("bui-theme");
      const isDark =
        saved === "dark" ||
        (!saved && window.matchMedia("(prefers-color-scheme: dark)").matches);
      if (isDark) {
        document.documentElement.classList.add("dark");
        setTheme("dark");
      } else {
        document.documentElement.classList.remove("dark");
        setTheme("light");
      }
    } catch {}
  }, []);

  function toggle(mode: "light" | "dark") {
    setTheme(mode);
    try {
      localStorage.setItem("bui-theme", mode);
      if (mode === "dark") document.documentElement.classList.add("dark");
      else document.documentElement.classList.remove("dark");
    } catch {}
  }

  return (
    <div className="relative inline-grid h-8 grid-cols-2 items-center rounded-full bg-field p-0.5 shadow-hairline">
      <span
        aria-hidden="true"
        className="absolute inset-y-0.5 left-0.5 w-7 rounded-full bg-surface shadow-btn transition-transform duration-200"
        style={{
          transform: theme === "dark" ? "translateX(28px)" : "translateX(0)",
          transitionTimingFunction: "cubic-bezier(0.23, 1, 0.32, 1)",
        }}
      />
      <button
        type="button"
        aria-label="Light mode"
        onClick={() => toggle("light")}
        className={`relative z-10 flex size-7 items-center justify-center rounded-full transition-colors duration-150 ${
          theme === "light" ? "text-ink font-semibold" : "text-ink-3 hover:text-ink-2"
        }`}
      >
        <Sun className="size-3.5" />
      </button>
      <button
        type="button"
        aria-label="Dark mode"
        onClick={() => toggle("dark")}
        className={`relative z-10 flex size-7 items-center justify-center rounded-full transition-colors duration-150 ${
          theme === "dark" ? "text-ink font-semibold" : "text-ink-3 hover:text-ink-2"
        }`}
      >
        <Moon className="size-3.5" />
      </button>
    </div>
  );
}
```

---

## 6. AI & Chatbot Primitives Suite

This suite provides the signature Beautiful UI primitives specifically engineered for AI chatbots, copilots, and autonomous assistants.

### 6.1 PromptBar (`PromptBar.tsx`)
The primary chat / instruction input with multi-line autosize, model selector pill, quick tokens, dictation trigger, and animated submit button.

```tsx
import { useState } from "react";
import { ArrowUp, Mic, Sparkles } from "lucide-react";

export function PromptBar({
  placeholder = "Ask or prompt AI to audit, crawl, or analyze…",
  onSend,
  loading = false,
  models = ["Sentry Precision Engine", "Claude 3.5 Sonnet", "GPT-4o", "Ollama Local"],
}: {
  placeholder?: string;
  onSend?: (prompt: string, model: string) => void;
  loading?: boolean;
  models?: string[];
}) {
  const [value, setValue] = useState("");
  const [selectedModel, setSelectedModel] = useState(models[0] || "AI Engine");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!value.trim() || loading) return;
    onSend?.(value.trim(), selectedModel);
    setValue("");
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="relative flex flex-col rounded-[16px] border border-line bg-surface p-2 shadow-card transition-all focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/10"
    >
      <textarea
        rows={2}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSubmit(e);
          }
        }}
        placeholder={placeholder}
        className="w-full resize-none bg-transparent px-2.5 py-1 text-[13px] text-ink outline-none placeholder:text-ink-3"
      />

      <div className="flex items-center justify-between border-t border-line/60 pt-2 px-1">
        {/* Model Selector & Chips */}
        <div className="flex items-center gap-1.5">
          <select
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            className="h-6 rounded-full border border-line bg-field px-2 text-[11px] font-medium text-ink outline-none cursor-pointer hover:bg-hover"
          >
            {models.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-ink-3">
            <span className="rounded bg-hover px-1 py-0.5 font-mono text-[10px]">@</span> sources
            <span className="rounded bg-hover px-1 py-0.5 font-mono text-[10px]">/</span> commands
          </span>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Voice input"
            className="flex size-7 items-center justify-center rounded-full text-ink-3 hover:bg-hover hover:text-ink transition-colors cursor-pointer"
          >
            <Mic className="size-3.5" />
          </button>
          <button
            type="submit"
            disabled={!value.trim() || loading}
            aria-label="Send prompt"
            className="flex size-7 items-center justify-center rounded-full bg-accent text-white shadow-btn transition-transform hover:bg-accent-ink disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed active:scale-95"
          >
            {loading ? (
              <Sparkles className="size-3.5 animate-spin" />
            ) : (
              <ArrowUp className="size-3.5 stroke-[2.5]" />
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
```

### 6.2 StreamingText (`StreamingText.tsx`)
Streaming message bubble with active caret animation, copy action with checkmark flash, regenerate trigger, sentiment thumbs, and source pill.

```tsx
import { useState } from "react";
import { Check, Copy, Globe, RefreshCw, ThumbsDown, ThumbsUp } from "lucide-react";

export function StreamingText({
  text,
  isStreaming = false,
  sources = [],
  onRetry,
}: {
  text: string;
  isStreaming?: boolean;
  sources?: { title: string; url?: string }[];
  onRetry?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [liked, setLiked] = useState<boolean | null>(null);

  function handleCopy() {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="flex w-full flex-col text-ink">
      <div className="text-[13px] leading-relaxed whitespace-pre-wrap font-sans text-ink">
        {text}
        {isStreaming && (
          <span
            aria-hidden="true"
            className="ml-1 inline-block h-3.5 w-1 translate-y-0.5 rounded-full bg-ink"
            style={{ animation: "caret-blink 800ms infinite" }}
          />
        )}
      </div>

      {/* Action Bar & Source Pill */}
      <div className="mt-2.5 flex items-center justify-between border-t border-line/60 pt-1.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleCopy}
            title="Copy text"
            className="flex size-6 items-center justify-center rounded-[6px] text-ink-3 hover:bg-hover hover:text-ink transition-colors cursor-pointer"
          >
            {copied ? <Check className="size-3 text-green" /> : <Copy className="size-3" />}
          </button>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              title="Regenerate"
              className="flex size-6 items-center justify-center rounded-[6px] text-ink-3 hover:bg-hover hover:text-ink transition-colors cursor-pointer"
            >
              <RefreshCw className="size-3" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setLiked(liked === true ? null : true)}
            title="Good response"
            className={`flex size-6 items-center justify-center rounded-[6px] transition-colors cursor-pointer ${
              liked === true ? "text-accent bg-accent-tint" : "text-ink-3 hover:bg-hover hover:text-ink"
            }`}
          >
            <ThumbsUp className="size-3" />
          </button>
          <button
            type="button"
            onClick={() => setLiked(liked === false ? null : false)}
            title="Poor response"
            className={`flex size-6 items-center justify-center rounded-[6px] transition-colors cursor-pointer ${
              liked === false ? "text-red bg-red-tint" : "text-ink-3 hover:bg-hover hover:text-ink"
            }`}
          >
            <ThumbsDown className="size-3" />
          </button>
        </div>

        {sources.length > 0 && (
          <div className="flex items-center gap-1.5 rounded-full bg-field px-2 py-0.5 text-[11px] font-medium text-ink-2 shadow-hairline">
            <Globe className="size-3 text-ink-3" />
            <span>
              {sources.length} {sources.length === 1 ? "source" : "sources"}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
```

### 6.3 ThinkingState (`ThinkingState.tsx`)
Chain-of-thought accordion with shimmering gradient header, vertical connecting hairline, pulsating status dots, and execution time badges.

```tsx
import { useState } from "react";
import { ChevronDown, Sparkles } from "lucide-react";

export interface ThinkingStep {
  title: string;
  detail?: string;
  status?: "pending" | "running" | "done";
  time?: string;
}

export function ThinkingState({
  title = "Thinking",
  steps = [],
  defaultExpanded = true,
}: {
  title?: string;
  steps?: ThinkingStep[];
  defaultExpanded?: boolean;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <div className="flex w-full flex-col text-ink">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
        className="-mx-1.5 flex w-fit items-center gap-2 rounded-control px-2 py-1 text-left transition-colors duration-100 hover:bg-hover cursor-pointer"
      >
        <Sparkles className="size-4 text-ink-2" />
        <span className="animate-shimmer-text text-[13px] font-medium whitespace-nowrap">
          {title}
        </span>
        <ChevronDown
          className="size-3.5 text-ink-3 transition-transform duration-300"
          style={{ transform: expanded ? "rotate(180deg)" : "rotate(0)" }}
        />
      </button>

      {expanded && (
        <div className="relative mt-2 ml-2 pl-4 animate-fade-up">
          {/* Vertical connecting hairline */}
          <span
            aria-hidden="true"
            className="absolute left-[3px] top-1.5 bottom-1.5 w-px bg-line"
          />

          <div className="flex flex-col gap-2 py-1">
            {steps.map((step, idx) => (
              <div key={idx} className="relative flex items-start gap-2.5 text-[12.5px]">
                {/* Status dot */}
                <span
                  className={`mt-1 size-2 rounded-full ring-2 ring-page shrink-0 ${
                    step.status === "running"
                      ? "bg-accent animate-pulse"
                      : step.status === "done"
                      ? "bg-green"
                      : "bg-ink-3/40"
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-ink truncate">{step.title}</span>
                    {step.time && (
                      <span className="font-mono text-[11px] tabular-nums text-ink-3 shrink-0">
                        {step.time}
                      </span>
                    )}
                  </div>
                  {step.detail && (
                    <p className="mt-0.5 text-[12px] text-ink-2 leading-relaxed">
                      {step.detail}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
```

### 6.4 ToolChips (`ToolChips.tsx`)
Collapsible list of tool calls showing terminal icons, monospace names, target arguments, and execution statuses.

```tsx
import { useState } from "react";
import { ChevronDown, Terminal, CheckCircle2 } from "lucide-react";

export interface ToolCallItem {
  id: string;
  name: string;
  target?: string;
  status?: "done" | "running" | "error";
  time?: string;
}

export function ToolChips({
  title = "Tool executions",
  tools,
}: {
  title?: string;
  tools: ToolCallItem[];
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="flex w-full flex-col">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
        className="-mx-1.5 flex w-fit items-center gap-1.5 rounded-control px-2 py-1 text-[12.5px] text-ink-2 transition-colors duration-100 hover:bg-hover cursor-pointer"
      >
        <ChevronDown
          className="size-3 transition-transform duration-200"
          style={{ transform: expanded ? "rotate(180deg)" : "rotate(0)" }}
        />
        <span className="font-mono tabular-nums text-ink">
          {tools.length} tool {tools.length === 1 ? "call" : "calls"}
        </span>
      </button>

      {expanded && (
        <div className="mt-2 flex flex-wrap gap-1.5 animate-fade-in">
          {tools.map((t) => (
            <div
              key={t.id}
              className="flex items-center gap-1.5 rounded-chip border border-line bg-surface px-2.5 py-1 text-[11.5px] shadow-btn transition-colors hover:bg-hover"
            >
              <Terminal className="size-3 text-ink-3" />
              <span className="font-mono font-medium text-ink">{t.name}</span>
              {t.target && (
                <span className="max-w-[140px] truncate text-ink-3 font-mono">
                  ({t.target})
                </span>
              )}
              {t.status === "done" && (
                <CheckCircle2 className="size-3 text-green ml-0.5" />
              )}
              {t.time && (
                <span className="font-mono text-[10px] text-ink-3 tabular-nums ml-1">
                  {t.time}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
```

### 6.5 RecommendationCard (`RecommendationCard.tsx`)
Card highlighting an AI insight or mitigation control with confidence percentage progress bar and one-click apply action.

```tsx
import { Check, X, ShieldAlert } from "lucide-react";

export function RecommendationCard({
  title,
  confidence, // 0 to 100
  rationale,
  actionLabel = "Apply mitigation",
  onApply,
  onDismiss,
}: {
  title: string;
  confidence: number;
  rationale: string;
  actionLabel?: string;
  onApply?: () => void;
  onDismiss?: () => void;
}) {
  return (
    <div className="relative overflow-hidden rounded-card bg-surface p-4 shadow-card border border-line text-ink animate-fade-up">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex size-6 items-center justify-center rounded-full bg-accent-tint text-accent">
            <ShieldAlert className="size-3.5" />
          </span>
          <span className="text-[13px] font-semibold text-ink">{title}</span>
        </div>

        {/* Confidence Meter */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-field">
            <div
              className="h-full bg-accent transition-all duration-500 rounded-full"
              style={{ width: `${Math.min(100, Math.max(0, confidence))}%` }}
            />
          </div>
          <span className="font-mono text-[11px] font-medium tabular-nums text-ink-3">
            {confidence}%
          </span>
        </div>
      </div>

      <p className="mt-2 text-[12.5px] leading-relaxed text-ink-2">
        {rationale}
      </p>

      {/* Action Buttons */}
      <div className="mt-3.5 flex items-center justify-end gap-2 border-t border-line pt-2.5">
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="flex h-6.5 items-center gap-1 rounded-full px-2.5 text-[11.5px] font-medium text-ink-3 hover:bg-hover hover:text-ink transition-colors cursor-pointer"
          >
            <X className="size-3" />
            Dismiss
          </button>
        )}
        {onApply && (
          <button
            type="button"
            onClick={onApply}
            className="flex h-6.5 items-center gap-1.5 rounded-full bg-accent px-3 text-[11.5px] font-medium text-white shadow-btn hover:bg-accent-ink transition-colors cursor-pointer"
          >
            <Check className="size-3 stroke-[2.5]" />
            {actionLabel}
          </button>
        )}
      </div>
    </div>
  );
}
```

### 6.6 ApprovalCard (`ApprovalCard.tsx`)
Human-in-the-loop interactive form card to pause AI execution until a user selects an option or provides custom input.

```tsx
import { useState } from "react";
import { Check, ChevronRight, X } from "lucide-react";

export interface ApprovalQuestion {
  id: string;
  title: string;
  options: { id: string; label: string }[];
  allowCustom?: boolean;
}

export function ApprovalCard({
  questions,
  onComplete,
  onDismiss,
}: {
  questions: ApprovalQuestion[];
  onComplete?: (answers: Record<string, string>) => void;
  onDismiss?: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [customText, setCustomText] = useState("");

  const currentQ = questions[index];
  if (!currentQ) return null;

  const currentSelected = answers[currentQ.id] || "";

  function handleSelect(val: string) {
    setAnswers((prev) => ({ ...prev, [currentQ.id]: val }));
  }

  function handleNext() {
    if (index < questions.length - 1) {
      setIndex(index + 1);
      setCustomText("");
    } else {
      onComplete?.(answers);
    }
  }

  return (
    <div className="relative overflow-hidden rounded-card bg-surface p-4 shadow-card text-ink animate-fade-up border border-line">
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="absolute right-3 top-3 text-ink-3 hover:text-ink transition-colors cursor-pointer"
        >
          <X className="size-3.5" />
        </button>
      )}

      <div className="pr-6 text-[13.5px] font-semibold text-ink font-sans">
        {currentQ.title}
      </div>

      <div className="mt-3 flex flex-col gap-1">
        {currentQ.options.map((opt) => {
          const isSelected = currentSelected === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleSelect(opt.id)}
              className={`flex items-center gap-2 rounded-control px-2.5 py-1.5 text-left text-[12.5px] transition-colors cursor-pointer ${
                isSelected
                  ? "bg-hover text-ink font-medium"
                  : "text-ink-2 hover:bg-hover/60 hover:text-ink"
              }`}
            >
              <span
                className={`flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                  isSelected
                    ? "border-accent bg-accent text-white"
                    : "border-line-strong bg-canvas"
                }`}
              >
                {isSelected && <span className="size-1.5 rounded-full bg-white" />}
              </span>
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-3.5 flex items-center justify-between border-t border-line pt-2.5 text-xs text-ink-3">
        <span>Step {index + 1} of {questions.length}</span>
        <button
          type="button"
          disabled={!currentSelected}
          onClick={handleNext}
          className="flex h-6.5 items-center gap-1 rounded-full bg-accent px-3 text-[11.5px] font-medium text-white shadow-btn hover:bg-accent-ink disabled:opacity-40 cursor-pointer"
        >
          <span>{index === questions.length - 1 ? "Confirm" : "Next"}</span>
          <ChevronRight className="size-3" />
        </button>
      </div>
    </div>
  );
}
```

### 6.7 LoadingState (`LoadingState.tsx`)
Pixel-grid wave loader for background tasks with live elapsed timer.

```tsx
import { useEffect, useState } from "react";

function useElapsed() {
  const [ds, setDs] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setDs((d) => d + 1), 100);
    return () => clearInterval(t);
  }, []);
  const total = ds / 10;
  if (total < 60) return `${total.toFixed(1)}s`;
  return `${Math.floor(total / 60)}m ${(total % 60).toFixed(1)}s`;
}

const chevron = [0, 90, 180, 90, 180, 270, 180, 270, 360];

export function LoadingState({ label = "Synthesizing" }: { label?: string }) {
  const elapsed = useElapsed();

  return (
    <div className="flex items-center gap-2 rounded-chip border border-line bg-surface px-3 py-1.5 shadow-card w-fit">
      <span aria-hidden className="grid shrink-0 grid-cols-[repeat(3,4px)] gap-[1.5px]">
        {chevron.map((delay, index) => (
          <span
            key={index}
            className="size-[4px] rounded-[1px] bg-ink"
            style={{
              animation: `pixel-on 650ms ease-in-out ${delay}ms infinite`,
            }}
          />
        ))}
      </span>
      <span className="animate-shimmer-text text-[12px] font-medium">{label}</span>
      <span className="font-mono text-[11px] tabular-nums text-ink-3 ml-1">{elapsed}</span>
    </div>
  );
}
```

---

## 7. Application Shell & Navigation Layout

### 7.1 Master Header (`Shell.tsx`)
The top header provides glassmorphism blur, the brand lockup, segmented gliding pills navigation, theme switcher, and profile avatar.

```tsx
import { Link } from "@tanstack/react-router";
import { ThemeToggle } from "@/components/beautiful-ui/ThemeToggle";

export function AppHeader({ activePath }: { activePath: string }) {
  const navItems = [
    { to: "/register", label: "Register" },
    { to: "/generate", label: "Generate" },
    { to: "/templates", label: "Questionnaires" },
    { to: "/ai-provider", label: "AI Engine" },
    { to: "/integrations", label: "Integrations" },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur-md transition-colors">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-8">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-2.5 group shrink-0">
          <div className="relative flex size-8 items-center justify-center rounded-control bg-field p-1 shadow-hairline transition-transform duration-150 group-hover:scale-105">
            <img src="/safe-shield-blue-circle-20605.svg" alt="Sentry DPIA" className="size-6 object-contain" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5 text-[13.5px] font-semibold text-ink tracking-tight font-sans">
              <span>Sentry DPIA</span>
              <span className="rounded-chip border border-accent/20 bg-accent-tint px-1.5 py-0.5 font-mono text-[10px] font-semibold text-accent">
                AI-Native
              </span>
            </div>
            <div className="text-[11px] text-ink-3 font-normal">
              Autonomous Privacy Engineering
            </div>
          </div>
        </Link>

        {/* Gliding Segmented Pill Navigation */}
        <nav
          className="hidden items-center gap-1 rounded-full bg-field p-0.5 shadow-hairline md:flex"
          aria-label="Workspace navigation"
        >
          {navItems.map((item) => {
            const active = activePath.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`rounded-full px-3.5 py-1 text-[12px] font-medium transition-all duration-150 ${
                  active
                    ? "bg-surface text-ink font-semibold shadow-btn"
                    : "text-ink-3 hover:text-ink"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Utility Cluster */}
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[12px] font-medium text-ink shadow-btn hover:bg-hover">
            <span className="size-4 rounded-full bg-accent/20 text-accent flex items-center justify-center text-[10px] font-mono">U</span>
            <span>Account</span>
          </button>
        </div>
      </div>
    </header>
  );
}
```

---

## 8. Complete Implementation Blueprints

### 8.1 Blueprint A: Creating an Identical AI Chatbot

Here is a turnkey, complete Chatbot Page component that uses all Sentry DPIA design primitives:

```tsx
import { useState } from "react";
import { Sparkles, Bot, User, Trash2 } from "lucide-react";
import { PromptBar } from "@/components/beautiful-ui/PromptBar";
import { StreamingText } from "@/components/beautiful-ui/StreamingText";
import { ThinkingState, type ThinkingStep } from "@/components/beautiful-ui/ThinkingState";
import { ToolChips, type ToolCallItem } from "@/components/beautiful-ui/ToolChips";
import { RecommendationCard } from "@/components/beautiful-ui/RecommendationCard";
import { ThemeToggle } from "@/components/beautiful-ui/ThemeToggle";

interface ChatMessage {
  id: string;
  sender: "user" | "bot";
  content: string;
  isStreaming?: boolean;
  thinkingSteps?: ThinkingStep[];
  toolCalls?: ToolCallItem[];
  recommendation?: {
    title: string;
    confidence: number;
    rationale: string;
  };
}

export function SentryChatbot() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "1",
      sender: "bot",
      content: "Hello! I am your Sentry Privacy Assistant. Ask me to crawl an endpoint, synthesize an Article 35 DPIA, or evaluate vendor tracking scripts.",
    },
  ]);
  const [isBusy, setIsBusy] = useState(false);

  async function handleSend(prompt: string, model: string) {
    const userMsg: ChatMessage = { id: Date.now().toString(), sender: "user", content: prompt };
    setMessages((prev) => [...prev, userMsg]);
    setIsBusy(true);

    // Mock AI Agent response with reasoning, tool calls, and recommendation
    setTimeout(() => {
      const botMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: "bot",
        content: `I've analyzed "${prompt}" against GDPR Art. 35 and detected two third-party analytics cookies transferring telemetry across international jurisdictions without adequate standard contractual clauses (SCCs).`,
        thinkingSteps: [
          { title: "Parsing input syntax & targeting host", status: "done", time: "0.1s" },
          { title: "Querying internal risk register & ISO 27701 controls", status: "done", time: "0.3s" },
          { title: "Drafting TOMs & risk mitigation controls", status: "done", time: "0.2s" },
        ],
        toolCalls: [
          { id: "t1", name: "crawl_endpoint", target: "https://api.target.com", status: "done", time: "240ms" },
          { id: "t2", name: "inspect_cookies", target: "SessionStorage", status: "done", time: "85ms" },
        ],
        recommendation: {
          title: "Implement Zero-Data Consent Barrier",
          confidence: 94,
          rationale: "Block cookie injection until affirmative opt-in consent is obtained from the data subject.",
        },
      };
      setMessages((prev) => [...prev, botMsg]);
      setIsBusy(false);
    }, 1200);
  }

  return (
    <div className="flex h-screen w-full flex-col bg-page text-ink antialiased">
      {/* Chat Header */}
      <header className="flex h-14 items-center justify-between border-b border-line bg-surface/90 px-4 sm:px-6 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <div className="flex size-7 items-center justify-center rounded-control bg-field shadow-hairline">
            <img src="/safe-shield-blue-circle-20605.svg" alt="Sentry" className="size-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 font-sans text-[13px] font-semibold text-ink">
              <span>Sentry AI Assistant</span>
              <span className="rounded-chip border border-accent/20 bg-accent-tint px-1.5 py-0.2 font-mono text-[9.5px] font-semibold text-accent">
                ONLINE
              </span>
            </div>
            <div className="text-[10.5px] text-ink-3">Precision Autonomous Reasoning</div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            onClick={() => setMessages([messages[0]!])}
            title="Reset conversation"
            className="flex size-7 items-center justify-center rounded-control text-ink-3 hover:bg-hover hover:text-ink transition-colors"
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
      </header>

      {/* Message Feed */}
      <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
        <div className="mx-auto flex max-w-3xl flex-col gap-6">
          {messages.map((msg) => (
            <div key={msg.id} className="flex gap-3 text-ink">
              <div
                className={`flex size-7 shrink-0 items-center justify-center rounded-control border text-[11px] font-mono shadow-hairline ${
                  msg.sender === "bot"
                    ? "border-accent/20 bg-accent-tint text-accent"
                    : "border-line bg-field text-ink-2"
                }`}
              >
                {msg.sender === "bot" ? <Bot className="size-4" /> : <User className="size-4" />}
              </div>

              <div className="flex-1 space-y-3 pt-0.5">
                {/* Thinking Disclosure */}
                {msg.thinkingSteps && msg.thinkingSteps.length > 0 && (
                  <ThinkingState steps={msg.thinkingSteps} defaultExpanded={false} />
                )}

                {/* Tool Calls */}
                {msg.toolCalls && msg.toolCalls.length > 0 && (
                  <ToolChips tools={msg.toolCalls} />
                )}

                {/* Body Content */}
                <StreamingText text={msg.content} isStreaming={msg.isStreaming} />

                {/* Optional Recommendation Card */}
                {msg.recommendation && (
                  <div className="pt-1">
                    <RecommendationCard
                      title={msg.recommendation.title}
                      confidence={msg.recommendation.confidence}
                      rationale={msg.recommendation.rationale}
                      onApply={() => alert("Mitigation applied to risk register!")}
                    />
                  </div>
                )}
              </div>
            </div>
          ))}

          {isBusy && (
            <div className="flex items-center gap-2 text-ink-3">
              <Sparkles className="size-3.5 animate-spin text-accent" />
              <span className="font-mono text-[11px] animate-shimmer-text">Sentry reasoning...</span>
            </div>
          )}
        </div>
      </main>

      {/* Prompt Bar Fixed Footer */}
      <footer className="border-t border-line/60 bg-surface/80 p-3 sm:p-5 backdrop-blur-md">
        <div className="mx-auto max-w-3xl">
          <PromptBar onSend={handleSend} loading={isBusy} />
        </div>
      </footer>
    </div>
  );
}
```

---

### 8.2 Blueprint B: Creating an Identical Web Application / Landing Page

Use this blueprint to build marketing homepages, assessment registers, or analytics dashboards:

```tsx
import { ArrowRight, Cpu, ShieldCheck, Sparkles, ScanSearch } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppHeader } from "./Shell";

export function SentryWebsite() {
  return (
    <div className="min-h-screen bg-page text-ink antialiased selection:bg-accent/15 selection:text-accent">
      <AppHeader activePath="/" />

      <main className="mx-auto max-w-6xl px-5 sm:px-8 py-16 sm:py-24 text-center">
        {/* Category Pill Tag */}
        <div className="inline-flex items-center gap-2 rounded-chip border border-line bg-canvas px-3 py-1 text-[11px] font-mono text-ink-2 shadow-hairline">
          <span className="size-1.5 rounded-full bg-accent animate-pulse" />
          <span className="text-accent font-semibold">00 / AI-NATIVE</span>
          <span className="text-ink-3">·</span>
          <span>GDPR Art. 35 · ISO 27701 · NIST Privacy Framework</span>
        </div>

        {/* Hero Title */}
        <h1 className="mx-auto mt-6 max-w-3xl font-display text-4xl sm:text-6xl font-bold tracking-tight text-ink sm:leading-[1.12]">
          Privacy impact assessments crafted for AI-native teams
        </h1>

        <p className="mx-auto mt-5 max-w-2xl text-base sm:text-lg leading-relaxed text-ink-2 font-sans">
          Scan web applications, map sensitive data flows, synthesize auditor-grade DPIAs with AI reasoning, and maintain an immutable cryptographic risk register.
        </p>

        {/* Dual Actions */}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button size="lg" className="shadow-btn px-6 font-semibold">
            <Sparkles className="size-4" />
            Generate Assessment
            <ArrowRight className="size-4" />
          </Button>
          <Button variant="outline" size="lg" className="shadow-btn px-6 font-semibold gap-2">
            <ShieldCheck className="size-4 text-accent" />
            <span>Open Risk Register</span>
          </Button>
        </div>

        {/* Live Card Showcase */}
        <div className="mt-14 mx-auto max-w-4xl text-left rounded-card border border-line bg-surface p-5 sm:p-7 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex size-7 items-center justify-center rounded-control bg-accent-tint text-accent border border-accent/20">
                <Cpu className="size-4" />
              </div>
              <div>
                <div className="flex items-center gap-2 font-mono text-[12px] font-semibold text-ink">
                  <span>AUTONOMOUS DPIA ENGINE</span>
                  <span className="rounded-chip border border-green/20 bg-green-tint px-1.5 py-0.5 text-[10px] font-mono text-green">
                    ACTIVE RUN
                  </span>
                </div>
                <div className="text-[11px] font-mono text-ink-3">Target: https://portal.enterprise-health.io/api</div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="rounded-chip border border-line bg-canvas px-2.5 py-1 font-mono text-[11px] text-ink-2 shadow-hairline">
                Model: claude-3-5-sonnet
              </span>
              <span className="rounded-chip border border-line bg-field px-2.5 py-1 font-mono text-[11px] text-ink-2">
                4 Tasks · 0 Errors
              </span>
            </div>
          </div>

          {/* Feature Grid */}
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-control border border-line bg-canvas/60 p-4 shadow-hairline">
              <div className="flex items-center gap-2 font-mono text-[11px] text-accent font-semibold">
                <ScanSearch className="size-3.5" />
                <span>01 / RECON CRAWLER</span>
              </div>
              <h3 className="mt-1 text-[13.5px] font-semibold text-ink">Autonomous Probe</h3>
              <p className="mt-1 text-[12px] text-ink-2 leading-relaxed">
                Inspects forms, headers, session storage, and third-party tracking beacons.
              </p>
            </div>

            <div className="rounded-control border border-line bg-canvas/60 p-4 shadow-hairline">
              <div className="flex items-center gap-2 font-mono text-[11px] text-accent font-semibold">
                <Sparkles className="size-3.5" />
                <span>02 / SYNTHESIS</span>
              </div>
              <h3 className="mt-1 text-[13.5px] font-semibold text-ink">AI-Drafted DPIAs</h3>
              <p className="mt-1 text-[12px] text-ink-2 leading-relaxed">
                Extracts legal bases, data subjects, processing scopes, and technical TOMs.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
```

---

## 9. Quality Verification & Design Checklist

Before publishing any new chatbot or website derived from this system, verify each item:

- [ ] **OKLCH Color Fidelity:** Ensure variables are defined in OKLCH (`--page`, `--canvas`, `--surface`, `--ink`, `--line`, `--accent`).
- [ ] **Dark Mode Parity:** Toggle to `.dark` class and ensure all text remains crisp (`--ink` is `oklch(96.4%...)`), backgrounds shift to deep charcoal (`oklch(20.9%...)`), and borders use subtle contrast (`oklch(30.8%...)`).
- [ ] **No Generic Colors:** Zero raw CSS `red`, `blue`, `green`, or uncalibrated hex colors. All feedback uses semantic tokens (`--green`, `--orange`, `--red`, and their respective `-tint` counterparts).
- [ ] **Shield Brand Logo:** All website logo instances point to the shared shield SVG asset (`/safe-shield-blue-circle-20605.svg`), and the favicon is derived from it.
- [ ] **Typography Hierarchy:** `Space Grotesk` is loaded and applied to headers (`font-display`), `Inter` for body (`13.5px`), and tabular monospace for numbers, counters, timestamps, and model chips.
- [ ] **Hairline Borders:** Borders are styled with `border-line` or physical `1px` hairlines with ambient diffuse shadows rather than heavy drop shadows.
- [ ] **Tactile Scale:** Buttons and interactive elements use `active:scale-[0.97]` and `cursor-pointer`.
- [ ] **AI State Components:** Generative states utilize `ThinkingState` with shimmer animation, `StreamingText` with blinking caret, `ToolChips` for background tasks, and `RecommendationCard` with confidence bar.
