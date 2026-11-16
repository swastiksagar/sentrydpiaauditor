import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown, LogOut, Trash2, User } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import shieldLogo from "@/assets/sentry-shield.png.asset.json";
import { initials, useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { supabase } from "@/integrations/supabase/client";
import { ThemeToggle } from "@/components/beautiful-ui/ThemeToggle";

export function GlassBackdrop() {
  return null;
}

const NAV: {
  to: "/register" | "/generate" | "/templates" | "/ai-provider" | "/integrations" | "/privacy-policy";
  label: string;
  exact?: boolean;
}[] = [
  { to: "/register", label: "Register", exact: true },
  { to: "/generate", label: "Generate" },
  { to: "/templates", label: "Questionnaires" },
  { to: "/ai-provider", label: "AI & Crawler Engine" },
  { to: "/integrations", label: "Integrations" },
  { to: "/privacy-policy", label: "Policy Template" },
];

export function Shell({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const profile = useProfile();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const path = useRouterState({ select: (state) => state.location.pathname });
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/register", replace: true });
  }

  const name = profile.data?.full_name || user?.email?.split("@")[0] || "Account";
  const avatar = profile.data?.avatarSrc ?? null;
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatar]);

  return (
    <div className="relative min-h-screen bg-page text-ink antialiased selection:bg-accent/20 selection:text-accent">
      {/* Beautiful UI Crafted Top Header */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur-md transition-colors">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-8">
          {/* Brand Logo & Title sourced from shared shield */}
          <Link to="/register" className="flex items-center gap-2.5 group shrink-0">
            <div className="relative flex size-8 items-center justify-center rounded-control bg-field p-1 shadow-hairline transition-transform duration-150 group-hover:scale-105">
              <img src={shieldLogo.url} alt="Sentry DPIA" className="size-6 object-contain" />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-1.5 text-[13.5px] font-semibold text-ink tracking-tight">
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

          {/* Gliding Navigation Pills */}
          <nav
            className="hidden items-center gap-1 rounded-full bg-field p-0.5 shadow-hairline md:flex"
            aria-label="Workspace navigation"
          >
            {NAV.map((item) => {
              const active = item.exact ? path === item.to : path.startsWith(item.to);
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

          {/* Right Controls: ThemeToggle + Account Menu */}
          <div className="flex items-center gap-2">
            <ThemeToggle />

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-2 py-0.8 text-[12px] font-medium shadow-btn transition-colors hover:bg-hover focus:outline-none cursor-pointer"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
              >
                {avatar && !imgFailed ? (
                  <img
                    src={avatar}
                    alt=""
                    onError={() => setImgFailed(true)}
                    className="size-5.5 rounded-full object-cover ring-1 ring-line"
                  />
                ) : (
                  <span className="grid size-5.5 place-items-center rounded-full bg-accent text-[10.5px] font-semibold text-white shadow-2xs">
                    {initials(user)}
                  </span>
                )}
                <span className="hidden max-w-[100px] truncate sm:inline text-[12px] font-medium text-ink">
                  {name}
                </span>
                <ChevronDown className="size-3 text-ink-3" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 z-40 mt-1.5 w-56 rounded-card border border-line bg-surface p-1.5 shadow-overlay animate-pop-in"
                >
                  <div className="border-b border-line px-2.5 py-2 text-[11.5px] text-ink-3">
                    <div className="font-semibold text-ink truncate">{name}</div>
                    <div className="truncate text-[10.5px] font-mono mt-0.5">{user?.email}</div>
                  </div>
                  <div className="pt-1 space-y-0.5">
                    <Link
                      to="/profile"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2 rounded-control px-2.5 py-1.5 text-[12px] font-medium text-ink hover:bg-hover transition-colors"
                    >
                      <User className="size-3.5 text-accent" />
                      Account Profile
                    </Link>
                    <Link
                      to="/trash"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2 rounded-control px-2.5 py-1.5 text-[12px] font-medium text-ink-2 hover:bg-hover transition-colors"
                    >
                      <Trash2 className="size-3.5 text-ink-3" />
                      Recycle Bin
                    </Link>
                    <button
                      onClick={signOut}
                      className="flex w-full items-center gap-2 rounded-control px-2.5 py-1.5 text-left text-[12px] font-medium text-red hover:bg-red-tint transition-colors cursor-pointer"
                    >
                      <LogOut className="size-3.5" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Navigation Row */}
        <nav
          className="flex gap-1 overflow-x-auto border-t border-line/60 px-4 py-1.5 md:hidden"
          aria-label="Workspace navigation"
        >
          {NAV.map((item) => {
            const active = item.exact ? path === item.to : path.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`whitespace-nowrap rounded-full px-3 py-1 text-[11.5px] font-medium transition-colors ${
                  active
                    ? "bg-accent-tint text-accent font-semibold"
                    : "text-ink-3 hover:text-ink"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="relative mx-auto max-w-7xl px-4 py-6 sm:px-8">{children}</main>
    </div>
  );
}

export function Field({
  label,
  children,
  hint,
  action,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
  action?: ReactNode;
}) {
  return (
    <div className="block text-[12px] font-medium text-ink tracking-tight space-y-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-ink">{label}</span>
        {action}
      </div>
      {hint && <p className="text-[11px] font-normal leading-relaxed text-ink-3">{hint}</p>}
      <div className="pt-0.5">{children}</div>
    </div>
  );
}

export const inputClass =
  "h-8.5 w-full rounded-control border border-line bg-surface hover:border-line-strong px-3 text-[12.5px] text-ink outline-none transition-all placeholder:text-ink-3 focus:border-accent focus:ring-1 focus:ring-accent shadow-hairline";
export const textareaClass =
  "w-full resize-y rounded-control border border-line bg-surface hover:border-line-strong p-3 text-[12.5px] leading-relaxed text-ink outline-none transition-all placeholder:text-ink-3 focus:border-accent focus:ring-1 focus:ring-accent shadow-hairline";
export const selectClass =
  "h-8.5 w-full rounded-control border border-line bg-surface hover:border-line-strong px-3 pr-8 text-[12px] font-medium text-ink outline-none transition-all focus:border-accent focus:ring-1 focus:ring-accent shadow-hairline cursor-pointer";
