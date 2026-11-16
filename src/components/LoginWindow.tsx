import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bookmark,
  Check,
  Copy,
  Database,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  Layers,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  Terminal,
  Wand2,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  BUNDLE_MESSAGE,
  buildBookmarklet,
  buildCollectorSource,
  type CollectedBundle,
} from "@/lib/collector-snippet";

type Props = {
  url: string;
  depth: number;
  busy?: boolean | undefined;
  credentials?: { username: string; password: string } | undefined;
  onCancel: () => void;
  onCollected: (bundle: CollectedBundle) => void;
};

/**
 * Opens the application's login screen in a dedicated browser window.
 * Provides automated ID/Password filling and credential assistance, then
 * collects the session bundle for full authenticated DPIA crawling.
 */
export function LoginWindow({ url, depth, busy, credentials, onCancel, onCollected }: Props) {
  const popup = useRef<Window | null>(null);
  const [opened, setOpened] = useState(false);
  const [manual, setManual] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [pasted, setPasted] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [autofillSuccess, setAutofillSuccess] = useState(false);

  const buildAutofillScript = useCallback(() => {
    if (!credentials) return "";
    const u = JSON.stringify(credentials.username);
    const p = JSON.stringify(credentials.password);
    return `javascript:(function(){
      try {
        var uEl = document.querySelector('input[type="email"], input[type="text"], input[name*="user" i], input[name*="login" i], input[name*="email" i], #username, #email, #id');
        var pEl = document.querySelector('input[type="password"], #password');
        if(uEl) {
          uEl.focus();
          uEl.value = ${u};
          uEl.dispatchEvent(new Event('input', { bubbles: true }));
          uEl.dispatchEvent(new Event('change', { bubbles: true }));
        }
        if(pEl) {
          pEl.value = ${p};
          pEl.dispatchEvent(new Event('input', { bubbles: true }));
          pEl.dispatchEvent(new Event('change', { bubbles: true }));
        }
        var btn = document.querySelector('button[type="submit"], input[type="submit"], form button');
        
        // Scroll target login form smoothly into the vertical center of the viewport
        var targetEl = uEl || pEl || btn || document.querySelector('form');
        if(targetEl) {
          try {
            targetEl.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
          } catch(e) {}
        }
        if(uEl) {
          try { uEl.focus({ preventScroll: true }); } catch(e) { uEl.focus(); }
        } else if(btn) {
          try { btn.focus({ preventScroll: true }); } catch(e) { btn.focus(); }
        }
      } catch(e) { console.error('Autofill error:', e); }
    })();`;
  }, [credentials]);

  const calculatePopupGeometry = useCallback(() => {
    if (typeof window === "undefined") {
      return { width: 1080, height: 800, left: 100, top: 100 };
    }
    const dualScreenLeft = window.screenLeft !== undefined ? window.screenLeft : (window.screenX ?? 0);
    const dualScreenTop = window.screenTop !== undefined ? window.screenTop : (window.screenY ?? 0);

    const screenW = window.innerWidth || document.documentElement.clientWidth || window.screen.availWidth || 1440;
    const screenH = window.innerHeight || document.documentElement.clientHeight || window.screen.availHeight || 900;

    const width = Math.min(1200, Math.max(680, Math.floor(screenW * 0.82)));
    const height = Math.min(840, Math.max(540, Math.floor(screenH * 0.84)));

    const left = Math.max(0, Math.floor(dualScreenLeft + (screenW - width) / 2));
    const top = Math.max(0, Math.floor(dualScreenTop + (screenH - height) / 2));

    return { width, height, left, top };
  }, []);

  const getPopupWindowFeatures = useCallback(() => {
    const { width, height, left, top } = calculatePopupGeometry();
    return `width=${width},height=${height},left=${left},top=${top},screenX=${left},screenY=${top},resizable=yes,scrollbars=yes,status=yes`;
  }, [calculatePopupGeometry]);

  const open = useCallback(() => {
    const win = window.open(url, "sentry-dpia-login", getPopupWindowFeatures());
    if (!win) {
      setError("Your browser blocked the pop-up window. Please allow pop-ups for this site and retry.");
      return;
    }
    popup.current = win;
    setOpened(true);
    setError(null);

    try {
      const { left, top, width, height } = calculatePopupGeometry();
      win.moveTo(left, top);
      win.resizeTo(width, height);
    } catch {
      /* cross-origin */
    }

    // Scroll form into center of pop-up window
    setTimeout(() => {
      try {
        const injected = win as Window & { eval?: (code: string) => unknown };
        if (injected.eval) {
          injected.eval(`(function(){
            var el = document.querySelector('form') || document.querySelector('input[type="password"]') || document.querySelector('main');
            if (el) {
              try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch(e) {}
            }
          })()`);
        }
      } catch {
        /* cross-origin */
      }
    }, 600);

    // If credentials were provided, attempt auto-injection once DOM loads
    if (credentials?.username || credentials?.password) {
      setTimeout(() => {
        try {
          const injected = win as Window & { eval?: (code: string) => unknown };
          if (injected.eval) {
            injected.eval(buildAutofillScript().replace(/^javascript:/, ""));
            setAutofillSuccess(true);
          }
        } catch {
          // Cross-origin restriction expected for different domains
        }
      }, 1500);
    }
  }, [url, credentials, buildAutofillScript, calculatePopupGeometry, getPopupWindowFeatures]);

  useEffect(() => {
    open();
    return () => {
      try {
        popup.current?.close();
      } catch {
        /* already closed */
      }
    };
  }, [open]);

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      const data = event.data as { type?: string; bundle?: CollectedBundle } | null;
      if (!data || data.type !== BUNDLE_MESSAGE || !data.bundle) return;
      try {
        popup.current?.close();
      } catch {
        /* ignore */
      }
      onCollected(data.bundle);
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [onCollected]);

  function triggerAutofill() {
    const win = popup.current;
    if (!win || win.closed) {
      setError("The login window was closed. Open it again to autofill credentials.");
      return;
    }
    try {
      const injected = win as Window & { eval?: (code: string) => unknown };
      injected.eval?.(buildAutofillScript().replace(/^javascript:/, ""));
      setAutofillSuccess(true);
      setError(null);
    } catch {
      // Browser cross-origin security
      copyToClipboard(buildAutofillScript(), "autofill-script");
      setError(
        "Cross-origin security active: We copied the 1-click Autofill script to your clipboard! Paste into your browser address bar or console to autofill instantly.",
      );
    }
  }

  function startScanning() {
    const win = popup.current;
    if (!win || win.closed) {
      setError("The sign-in window is closed. Open it again and sign in first.");
      return;
    }
    try {
      const injected = win as Window & { eval?: (code: string) => unknown };
      void injected.location.href;
      injected.eval?.(buildCollectorSource(depth));
      setError(null);
    } catch {
      setManual(true);
      setError(null);
    }
  }

  async function copyToClipboard(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(null), 2500);
    } catch {
      setError("Clipboard write failed. Please copy manually.");
    }
  }

  function usePasted() {
    try {
      const value = JSON.parse(pasted.trim()) as CollectedBundle;
      if (!value || !Array.isArray(value.pages)) throw new Error("bad");
      onCollected(value);
    } catch {
      setError(
        "That is not the collected result. Copy everything the collector put on your clipboard.",
      );
    }
  }

  return (
    <div className="space-y-4 rounded-card border border-line bg-surface p-5 shadow-card">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2 text-xs text-ink-3">
          <Lock className="size-4 shrink-0 text-accent" />
          <span className="font-mono text-xs font-semibold text-ink">Target Login Endpoint:</span>
          <span className="truncate rounded-chip border border-line bg-canvas px-2.5 py-1 font-mono text-[11px] text-ink shadow-hairline">
            {url}
          </span>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="shrink-0 rounded-control border border-line bg-canvas p-1.5 text-ink-3 transition-colors hover:text-ink hover:bg-hover"
          aria-label="Close sign-in helper"
        >
          <X className="size-4" />
        </button>
      </div>

      {/* Credential Autofill Assistant Bar */}
      {credentials && (credentials.username || credentials.password) && (
        <div className="rounded-control border border-accent/25 bg-accent-tint/30 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-accent" />
              <span className="font-mono text-xs font-semibold text-ink">
                Automated Login &amp; Credential Assistant
              </span>
            </div>
            {autofillSuccess && (
              <span className="rounded-chip border border-green/30 bg-green-tint px-2 py-0.5 font-mono text-[10px] font-bold text-green flex items-center gap-1">
                <Check className="size-3" /> Credentials Injected
              </span>
            )}
          </div>

          <p className="text-xs text-ink-2">
            The target login pop-up has been initialized. Use the 1-click autofill button or copy credentials directly:
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button size="sm" onClick={triggerAutofill} className="rounded-control shadow-btn font-mono text-xs">
              <Wand2 className="size-3.5" />
              Auto-Fill Credentials in Pop-Up
            </Button>

            {credentials.username && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => copyToClipboard(credentials.username, "user")}
                className="rounded-control font-mono text-xs shadow-btn"
              >
                {copied === "user" ? <Check className="size-3 text-green" /> : <Copy className="size-3" />}
                Copy ID: <span className="font-mono ml-1 font-semibold">{credentials.username}</span>
              </Button>
            )}

            {credentials.password && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => copyToClipboard(credentials.password, "pass")}
                className="rounded-control font-mono text-xs shadow-btn"
              >
                {copied === "pass" ? <Check className="size-3 text-green" /> : <Copy className="size-3" />}
                Copy Password
              </Button>
            )}
          </div>
        </div>
      )}

      <ol className="list-decimal space-y-1.5 pl-4 text-xs text-ink-2 leading-relaxed">
        <li>A browser window opened at your target application.</li>
        <li>
          Auto-fill or enter your login credentials, then complete sign-in in that window.
        </li>
        <li>
          Once signed in, click <strong className="text-ink">Start Scanning</strong> below to
          harvest authenticated pages and generate the DPIA draft.
        </li>
      </ol>

      {error && (
        <div className="rounded-control border border-red/30 bg-red-tint/30 p-3 font-mono text-xs text-red">
          {error}
        </div>
      )}

      {manual ? (
        <div className="space-y-4 rounded-control border border-line bg-canvas p-5 text-xs text-ink shadow-hairline">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-line pb-3">
            <div>
              <h3 className="font-mono text-xs font-bold text-ink flex items-center gap-1.5">
                <Terminal className="size-4 text-accent" />
                Where to Paste Collector Script &amp; What Data is Harvested
              </h3>
              <p className="text-[11px] text-ink-3 mt-0.5">
                Run the non-invasive crawler inside your authenticated session to analyze application architecture.
              </p>
            </div>
            <button
              onClick={() => setManual(false)}
              className="font-mono text-[11px] text-accent hover:underline shrink-0 self-start sm:self-auto cursor-pointer"
            >
              Switch to Standard Pop-Up Scan
            </button>
          </div>

          {/* 3 Step Use-Case Walkthrough */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-control border border-line bg-surface p-3.5 space-y-2 shadow-hairline">
              <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-ink">
                <span className="grid size-5 place-items-center rounded-chip border border-accent/20 bg-accent-tint text-[10px] font-bold text-accent">1</span>
                <span>Open DevTools Console</span>
              </div>
              <p className="text-[11px] text-ink-2 leading-relaxed">
                In your logged-in app window, press <kbd className="rounded-chip border border-line bg-field px-1 py-0.5 font-mono text-[10px]">F12</kbd> (or Right Click &rarr; <strong>Inspect</strong>) and select the <strong>Console</strong> tab.
              </p>
            </div>

            <div className="rounded-control border border-line bg-surface p-3.5 space-y-2 shadow-hairline">
              <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-ink">
                <span className="grid size-5 place-items-center rounded-chip border border-accent/20 bg-accent-tint text-[10px] font-bold text-accent">2</span>
                <span>Paste &amp; Run Collector</span>
              </div>
              <p className="text-[11px] text-ink-2 leading-relaxed">
                Click <strong>Copy Collector Script</strong> below, paste it into the Console prompt, and press <kbd className="rounded-chip border border-line bg-field px-1 py-0.5 font-mono text-[10px]">Enter</kbd>.
              </p>
            </div>

            <div className="rounded-control border border-line bg-surface p-3.5 space-y-2 shadow-hairline">
              <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-ink">
                <span className="grid size-5 place-items-center rounded-chip border border-accent/20 bg-accent-tint text-[10px] font-bold text-accent">3</span>
                <span>Auto-Fetch Findings</span>
              </div>
              <p className="text-[11px] text-ink-2 leading-relaxed">
                The script crawls the site and copies findings to clipboard. Click <strong>Auto-Fetch from Clipboard</strong> below!
              </p>
            </div>
          </div>

          {/* What Data is Being Processed in the Whole Website */}
          <div className="rounded-control border border-line bg-field/40 p-3.5 space-y-2">
            <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-ink-3 flex items-center gap-1.5">
              <Database className="size-3.5 text-accent" />
              What Data is Automatically Harvested Across the Whole Application:
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 font-mono text-[11px]">
              <div className="flex items-center gap-1.5 text-ink-2">
                <Globe className="size-3 text-accent shrink-0" />
                <span>All authenticated routes</span>
              </div>
              <div className="flex items-center gap-1.5 text-ink-2">
                <FileSpreadsheet className="size-3 text-accent shrink-0" />
                <span>Form fields &amp; inputs</span>
              </div>
              <div className="flex items-center gap-1.5 text-ink-2">
                <Layers className="size-3 text-accent shrink-0" />
                <span>Data table schemas</span>
              </div>
              <div className="flex items-center gap-1.5 text-ink-2">
                <ShieldCheck className="size-3 text-accent shrink-0" />
                <span>Session cookies &amp; trackers</span>
              </div>
              <div className="flex items-center gap-1.5 text-ink-2">
                <Sparkles className="size-3 text-accent shrink-0" />
                <span>Third-party API endpoints</span>
              </div>
              <div className="flex items-center gap-1.5 text-ink-2">
                <Lock className="size-3 text-accent shrink-0" />
                <span>Privacy disclosures</span>
              </div>
            </div>
          </div>

          {/* Action Row */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              variant="outline"
              size="sm"
              onClick={() => copyToClipboard(buildCollectorSource(depth), "collector")}
              className="rounded-control font-mono text-xs shadow-btn"
            >
              {copied === "collector" ? <Check className="size-3 text-green" /> : <Copy className="size-3" />}
              Copy Collector Script (Depth: {depth})
            </Button>

            <a
              href={buildBookmarklet(depth)}
              onClick={(e) => {
                e.preventDefault();
                copyToClipboard(buildBookmarklet(depth), "bm");
              }}
              className="inline-flex items-center gap-1.5 rounded-control border border-line bg-surface hover:bg-hover px-3 py-1.5 font-mono text-xs font-semibold text-ink transition-all shadow-btn"
              title="Drag to your Bookmarks Bar or click to copy bookmarklet"
            >
              <Bookmark className="size-3.5 text-accent" />
              {copied === "bm" ? "Copied Bookmarklet!" : "One-Click Bookmarklet"}
            </a>

            <Button
              size="sm"
              onClick={async () => {
                try {
                  const text = await navigator.clipboard.readText();
                  if (!text || !text.trim()) {
                    toast.error("Clipboard is empty. Run the script in your app window first.");
                    return;
                  }
                  const parsed = JSON.parse(text) as CollectedBundle;
                  if (parsed.v !== 1 || !Array.isArray(parsed.pages)) {
                    toast.error("Clipboard content does not contain a valid Sentry DPIA crawl bundle.");
                    return;
                  }
                  toast.success(`Auto-fetched ${parsed.pages.length} pages from clipboard!`);
                  onCollected(parsed);
                } catch {
                  toast.error("Clipboard access was blocked by browser. Please paste into the box below.");
                }
              }}
              className="rounded-control shadow-btn font-mono text-xs ml-auto"
            >
              <Sparkles className="size-3.5" />
              Auto-Fetch from Clipboard
            </Button>
          </div>

          {/* Manual JSON Fallback Area */}
          <div className="space-y-2 pt-2 border-t border-line">
            <label className="text-[11px] font-mono text-ink-3">
              Or manually paste the JSON bundle returned by the collector script:
            </label>
            <textarea
              rows={3}
              placeholder="Paste the collector bundle JSON here…"
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
              className="w-full rounded-control border border-field bg-field p-2.5 font-mono text-[11px] text-ink focus:border-accent focus:ring-1 focus:ring-accent outline-none"
            />
            <div className="flex justify-end">
              <Button size="sm" onClick={usePasted} disabled={!pasted.trim()} className="rounded-control font-mono text-xs shadow-btn">
                Import JSON Bundle
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={open} className="rounded-control font-mono text-xs">
              <ExternalLink className="size-3.5" />
              Re-open Pop-Up Window
            </Button>
            <Button variant="outline" size="sm" onClick={() => setManual(true)} className="rounded-control font-mono text-xs shadow-btn">
              <Terminal className="size-3.5 text-accent" />
              Collector Script Instructions
            </Button>
          </div>

          <Button onClick={startScanning} disabled={busy} className="rounded-control shadow-btn font-mono text-xs">
            {busy ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                Crawling Authenticated Pages…
              </>
            ) : (
              "Start Scanning Authenticated App"
            )}
          </Button>
        </div>
      )}
    </div>
  );
}
