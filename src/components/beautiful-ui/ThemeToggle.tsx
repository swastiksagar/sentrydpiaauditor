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
    } catch {
      // ignore
    }
  }, []);

  function toggle(mode: "light" | "dark") {
    setTheme(mode);
    try {
      localStorage.setItem("bui-theme", mode);
      if (mode === "dark") {
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.classList.remove("dark");
      }
    } catch {
      // ignore
    }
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
