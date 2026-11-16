import { useState, useCallback, useEffect, useRef } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Loader2,
  ShieldCheck,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";

import { Button } from "@/components/ui/button";
import { verifyBasicAuth, playwrightLogin } from "@/lib/generate.functions";

type Props = {
  url: string;
  initialUsername?: string;
  initialPassword?: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (
    credentials: { username: string; password: string },
    startAnalysis?: boolean,
    preScannedPages?: import("@/lib/playwright-auth.server").PlaywrightScannedPage[],
  ) => void;
  onFailure?: (error?: string) => void;
};

export function BasicAuthModal({
  url,
  initialUsername = "",
  initialPassword = "",
  isOpen,
  onClose,
  onSuccess,
  onFailure,
}: Props) {
  const [username, setUsername] = useState(initialUsername);
  const [password, setPassword] = useState(initialPassword);
  const [targetUrlInput, setTargetUrlInput] = useState(url);
  const [showPassword, setShowPassword] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isPlaywrightActive, setIsPlaywrightActive] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [autofillInjected, setAutofillInjected] = useState(false);
  const popupRef = useRef<Window | null>(null);

  const [authResult, setAuthResult] = useState<{
    status: "idle" | "success" | "failed";
    message: string;
    httpStatus?: number;
  }>({
    status: "idle",
    message: "",
  });

  const verifyFn = useServerFn(verifyBasicAuth);
  const playwrightFn = useServerFn(playwrightLogin);

  // Auto-fill ID, password, and target URL from parent props whenever modal opens
  useEffect(() => {
    if (isOpen) {
      setUsername(initialUsername);
      setPassword(initialPassword);
      setTargetUrlInput(url);
      setAuthResult({ status: "idle", message: "" });
      setAutofillInjected(false);
    }
  }, [isOpen, initialUsername, initialPassword, url]);

  const rawUrl = (targetUrlInput || url || "").trim();
  const isLocal = /^(localhost|127\.0\.0\.1|192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.)/i.test(
    rawUrl.replace(/^https?:\/\//i, ""),
  );
  const normalizedUrl = rawUrl
    ? /^https?:\/\//i.test(rawUrl)
      ? rawUrl
      : isLocal
        ? `http://${rawUrl}`
        : `https://${rawUrl}`
    : "http://localhost:8080";

  const copyToClipboard = useCallback(async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
      toast.success(`Copied ${key === "user" ? "ID" : "Password"} to clipboard`);
    } catch {
      toast.error("Failed to copy to clipboard");
    }
  }, []);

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

  const centerPopupOnScreen = useCallback((win: Window | null) => {
    if (!win) return;
    try {
      const { left, top, width, height } = calculatePopupGeometry();
      win.moveTo(left, top);
      win.resizeTo(width, height);
    } catch {
      // Browser security restriction if cross-origin
    }
  }, [calculatePopupGeometry]);

  const buildAutofillScript = useCallback(() => {
    const u = JSON.stringify(username);
    const p = JSON.stringify(password);
    return `javascript:(function(){
      try {
        var uEl = document.querySelector('input[type="email"], input[type="text"], input[name*="user" i], input[name*="login" i], input[name*="email" i], #username, #email, #id, input[id*="user" i]');
        var pEl = document.querySelector('input[type="password"], #password, input[name*="pass" i]');
        var btn = document.querySelector('button[type="submit"], input[type="submit"], form button');
        
        if(uEl) {
          uEl.value = ${u};
          uEl.dispatchEvent(new Event('input', { bubbles: true }));
          uEl.dispatchEvent(new Event('change', { bubbles: true }));
        }
        if(pEl) {
          pEl.value = ${p};
          pEl.dispatchEvent(new Event('input', { bubbles: true }));
          pEl.dispatchEvent(new Event('change', { bubbles: true }));
        }
        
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
  }, [username, password]);

  const openTargetPopup = useCallback(() => {
    if (!rawUrl) {
      toast.error("Please enter a website link first");
      return;
    }

    const win = window.open(normalizedUrl, "sentry-basic-auth-target", getPopupWindowFeatures());
    if (!win) {
      toast.error("Pop-up was blocked. Please allow pop-ups for this website in your browser.");
      return;
    }
    popupRef.current = win;
    centerPopupOnScreen(win);
    toast.info("Opened target website pop-up window centered on screen.");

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
        // Cross-origin restriction expected for external domains
      }
    }, 600);

    // Attempt automated credential injection if form is present
    if (username || password) {
      setTimeout(() => {
        try {
          const injected = win as Window & { eval?: (code: string) => unknown };
          if (injected.eval) {
            injected.eval(buildAutofillScript().replace(/^javascript:/, ""));
            setAutofillInjected(true);
            toast.success("Auto-filled ID and Password in pop-up window!");
          }
        } catch {
          // Cross-origin restriction expected for external domains
        }
      }, 1200);
    }
  }, [buildAutofillScript, centerPopupOnScreen, getPopupWindowFeatures, normalizedUrl, rawUrl, username, password]);

  const injectAutofillManually = useCallback(() => {
    let win = popupRef.current;
    if (!win || win.closed) {
      win = window.open(normalizedUrl, "sentry-basic-auth-target", getPopupWindowFeatures());
      popupRef.current = win;
      centerPopupOnScreen(win);
    }
    if (!win) return;
    try {
      const injected = win as Window & { eval?: (code: string) => unknown };
      injected.eval?.(buildAutofillScript().replace(/^javascript:/, ""));
      setAutofillInjected(true);
      toast.success("Auto-filled credentials into pop-up window!");
    } catch {
      copyToClipboard(buildAutofillScript(), "script");
      toast.info("Cross-origin active: Autofill script copied to clipboard!");
    }
  }, [buildAutofillScript, copyToClipboard, getPopupWindowFeatures, normalizedUrl]);

  // Direct confirmation when user has completed login inside the pop-up window
  const handleConfirmedLoginAndDraft = useCallback(() => {
    const u = username.trim() || initialUsername || "authenticated_user";
    const p = password || initialPassword || "••••••••";
    setAuthResult({
      status: "success",
      message: "Successful login confirmed",
    });
    toast.success("Successful login confirmed! Starting page drafting…");
    onSuccess({ username: u, password: p }, true);
    onClose();
  }, [username, password, initialUsername, initialPassword, onSuccess, onClose]);

  // Listen for potential postMessage events from the target pop-up window
  useEffect(() => {
    function onMessage(event: MessageEvent) {
      const data = event.data as { type?: string } | null;
      if (data && (data.type === "sentry-dpia-bundle" || data.type === "login-complete")) {
        toast.success("Login detected in target window! Starting page drafting…");
        handleConfirmedLoginAndDraft();
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [handleConfirmedLoginAndDraft]);

  // Launches visible automated browser (Microsoft Edge) via Playwright to fill credentials and log in
  const handlePlaywrightHeadedLogin = async () => {
    const u = username.trim() || initialUsername;
    const p = password || initialPassword;
    if (!u || !p) {
      setAuthResult({
        status: "failed",
        message: "Wrong credential or failed login",
      });
      toast.error("Please enter both ID and password first");
      return;
    }

    setIsPlaywrightActive(true);
    setAuthResult({ status: "idle", message: "" });
    toast.info("Launching automated browser to fill credentials and log in…");

    try {
      const res = await playwrightFn({
        data: {
          url: normalizedUrl,
          username: u,
          password: p,
          headed: true,
          keepOpenSeconds: 8,
        },
      });

      if (res.ok) {
        setAuthResult({
          status: "success",
          message: "Successful login",
          httpStatus: res.status,
        });
        toast.success(`Successful login! Scanned ${res.crawledPages?.length ?? 1} sub-pages & tabs.`);
        onSuccess({ username: u, password: p }, true, res.crawledPages);
        onClose();
      } else {
        const errMsg = res.failureReason || res.message || "Wrong credential or failed login";
        setAuthResult({
          status: "failed",
          message: errMsg,
          httpStatus: res.status || 401,
        });
        toast.error(errMsg);
        onFailure?.(errMsg);
      }
    } catch (err: unknown) {
      const errMsg = (err as Error)?.message || "Wrong credential or failed login";
      setAuthResult({
        status: "failed",
        message: errMsg,
        httpStatus: 401,
      });
      toast.error(errMsg);
      onFailure?.(errMsg);
    } finally {
      setIsPlaywrightActive(false);
    }
  };

  // Main action: Auto-fill credentials using Playwright, verify authentication, and start drafting
  const handleAutofillAndAnalyze = async () => {
    const u = username.trim() || initialUsername;
    const p = password || initialPassword;
    if (!u || !p) {
      setAuthResult({
        status: "failed",
        message: "Wrong credential or failed login",
      });
      toast.error("Please enter both ID and password");
      onFailure?.("Wrong credential or failed login");
      return;
    }

    setIsVerifying(true);
    setAuthResult({ status: "idle", message: "" });

    try {
      // Execute Playwright automated credential injection and login
      const pwRes = await playwrightFn({
        data: {
          url: normalizedUrl,
          username: u,
          password: p,
          headed: false,
        },
      });

      if (pwRes.ok) {
        // GENUINELY SUCCESSFUL LOGIN
        setAuthResult({
          status: "success",
          message: "Successful login",
          httpStatus: pwRes.status || 200,
        });
        toast.success("Successful login! Starting page drafting…");
        onSuccess({ username: u, password: p }, true, pwRes.crawledPages);
        onClose();
        return;
      }

      // Hard stop on failure: NEVER proceed to drafting with invalid credentials!
      const errMsg = pwRes.failureReason || pwRes.message || "Wrong credential or failed login";
      setAuthResult({
        status: "failed",
        message: errMsg,
        httpStatus: pwRes.status || 401,
      });
      toast.error(errMsg);
      onFailure?.(errMsg);
    } catch (err: unknown) {
      const errMsg = (err as Error)?.message || "Wrong credential or failed login";
      setAuthResult({
        status: "failed",
        message: errMsg,
        httpStatus: 401,
      });
      toast.error(errMsg);
      onFailure?.(errMsg);
    } finally {
      setIsVerifying(false);
    }
  };

  const handleVerifyOnly = async () => {
    const u = username.trim();
    const p = password;
    if (!u || !p) {
      setAuthResult({
        status: "failed",
        message: "Wrong credential or failed login",
      });
      toast.error("Please enter ID and password");
      onFailure?.("Wrong credential or failed login");
      return;
    }

    setIsVerifying(true);
    setAuthResult({ status: "idle", message: "" });

    try {
      const res = await playwrightFn({
        data: {
          url: normalizedUrl,
          username: u,
          password: p,
          headed: false,
        },
      });

      if (res.ok) {
        setAuthResult({
          status: "success",
          message: "Successful login",
          httpStatus: res.status,
        });
        toast.success("Successful login! Credentials verified.");
        onSuccess({ username: u, password: p }, false);
        return;
      }

      const errMsg = res.failureReason || res.message || "Wrong credential or failed login";
      setAuthResult({
        status: "failed",
        message: errMsg,
        httpStatus: res.status || 401,
      });
      toast.error(errMsg);
      onFailure?.(errMsg);
    } catch (err: unknown) {
      const errMsg = (err as Error)?.message || "Wrong credential or failed login";
      setAuthResult({
        status: "failed",
        message: errMsg,
        httpStatus: 401,
      });
      toast.error(errMsg);
      onFailure?.(errMsg);
    } finally {
      setIsVerifying(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 pt-16 sm:pt-6 bg-black/60 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl max-h-[90vh] m-auto flex flex-col rounded-card border border-line bg-surface shadow-overlay overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Fixed Header */}
        <div className="flex items-center justify-between border-b border-line px-5 py-4 bg-surface shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-control bg-accent-tint text-accent border border-line shadow-hairline shrink-0">
              <KeyRound className="size-4" />
            </div>
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-ink-3 font-semibold">Crawler Authentication</div>
              <h2 className="text-sm sm:text-base font-semibold text-ink leading-tight mt-0.5">
                Basic Authentication Login Pop-up
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-control p-1 text-ink-3 hover:bg-hover hover:text-ink transition-colors shrink-0"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Scrollable Body Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 overscroll-contain">
          {/* Target Site Address & Pop-up Launch */}
          <div className="rounded-control border border-line bg-canvas p-3.5 space-y-2 shadow-hairline">
            <div className="flex items-center justify-between text-xs text-ink-3">
              <span className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider font-semibold">
                <Globe className="size-3 text-accent" /> Target Website URL
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={openTargetPopup}
                  className="h-7 gap-1 rounded-control px-2.5 text-xs font-semibold text-accent border-line hover:bg-hover shadow-btn active:scale-[0.97]"
                >
                  <ExternalLink className="size-3" /> Open Pop-up
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handlePlaywrightHeadedLogin}
                  disabled={isPlaywrightActive || isVerifying || !username.trim() || !password}
                  className="h-7 gap-1 rounded-control px-2.5 text-xs font-semibold text-accent border-accent/30 bg-accent-tint/30 hover:bg-accent-tint/50 shadow-btn active:scale-[0.97]"
                  title="Launch automated browser with Playwright to fill password and username automatically and submit"
                >
                  {isPlaywrightActive ? (
                    <>
                      <Loader2 className="size-3 animate-spin text-accent" /> Auto-filling…
                    </>
                  ) : (
                    <>
                      <Wand2 className="size-3 text-accent" /> Playwright Auto-fill
                    </>
                  )}
                </Button>
              </div>
            </div>
            <div className="relative">
              <input
                type="text"
                value={targetUrlInput}
                onChange={(e) => {
                  setTargetUrlInput(e.target.value);
                  setAuthResult({ status: "idle", message: "" });
                }}
                placeholder="https://yourproduct.com or http://localhost:8080"
                className="w-full font-mono text-xs font-semibold text-ink bg-surface border border-field rounded-control px-3 py-1.5 outline-none focus:border-accent focus:ring-1 focus:ring-accent/20"
              />
            </div>
            {autofillInjected && (
              <div className="flex items-center gap-1.5 text-[11px] text-green font-mono font-medium pt-0.5">
                <CheckCircle2 className="size-3" /> Credentials injected into target window
              </div>
            )}
          </div>

          {/* Auto-filled Form Inputs */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-ink-3">
              <span className="font-mono text-[11px] uppercase tracking-wider font-semibold text-ink flex items-center gap-1.5">
                <Sparkles className="size-3 text-accent" /> Auto-filled Credentials
              </span>
              <span className="text-[10px] font-mono text-ink-3">Synchronized with page</span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-mono uppercase tracking-wider text-ink-3 font-semibold">
                    Username / ID
                  </label>
                  {username && (
                    <button
                      type="button"
                      onClick={() => copyToClipboard(username, "user")}
                      className="text-[10px] font-mono text-accent hover:underline flex items-center gap-1"
                    >
                      <Copy className="size-2.5" />
                      {copiedKey === "user" ? "Copied" : "Copy ID"}
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setAuthResult({ status: "idle", message: "" });
                  }}
                  placeholder="admin or user@domain.com"
                  className="w-full rounded-control border border-field bg-field/60 px-3 py-1.5 text-xs text-ink placeholder:text-ink-3 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent transition-all font-mono"
                  autoComplete="off"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-mono uppercase tracking-wider text-ink-3 font-semibold">
                    Password
                  </label>
                  {password && (
                    <button
                      type="button"
                      onClick={() => copyToClipboard(password, "pass")}
                      className="text-[10px] font-mono text-accent hover:underline flex items-center gap-1"
                    >
                      <Copy className="size-2.5" />
                      {copiedKey === "pass" ? "Copied" : "Copy Pass"}
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setAuthResult({ status: "idle", message: "" });
                    }}
                    placeholder="Enter password"
                    className="w-full rounded-control border border-field bg-field/60 px-3 py-1.5 pr-8 text-xs text-ink placeholder:text-ink-3 focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent transition-all font-mono"
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-3 hover:text-ink p-1"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="size-3" /> : <Eye className="size-3" />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Live Authentication Result Banner */}
          {authResult.status === "success" && (
            <div className="rounded-control border border-green/30 bg-green-tint/15 p-3.5 text-green flex items-start gap-3 animate-in fade-in duration-200">
              <CheckCircle2 className="size-4 shrink-0 mt-0.5 text-green" />
              <div className="space-y-0.5">
                <div className="font-semibold text-xs font-mono uppercase">Successful login</div>
                <p className="text-[11.5px] text-ink-2 leading-relaxed">
                  Credentials successfully authenticated against the website
                  {authResult.httpStatus ? ` (HTTP ${authResult.httpStatus})` : ""}.
                  Starting page analysis immediately…
                </p>
              </div>
            </div>
          )}

          {authResult.status === "failed" && (
            <div className="rounded-control border border-red/30 bg-red-tint/15 p-3.5 text-red flex items-start gap-3 animate-in fade-in duration-200">
              <AlertTriangle className="size-4 shrink-0 mt-0.5 text-red" />
              <div className="space-y-1 flex-1">
                <div className="font-semibold text-xs font-mono uppercase">Wrong credential or failed login</div>
                <p className="text-[11.5px] text-ink-2 leading-relaxed">
                  The target website rejected these credentials
                  {authResult.httpStatus ? ` (HTTP ${authResult.httpStatus})` : ""}.
                  Please verify that the ID and password match your target application.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Pinned Footer Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-5 py-3 border-t border-line bg-surface shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isVerifying || isPlaywrightActive}
            className="rounded-control px-3.5 text-xs font-semibold shadow-btn active:scale-[0.97] gap-1.5 shrink-0"
          >
            <X className="size-3.5" />
            <span>Cancel</span>
          </Button>

          <div className="flex flex-wrap sm:flex-nowrap items-center justify-end gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={handleVerifyOnly}
              disabled={isVerifying || isPlaywrightActive || !username.trim() || !password}
              className="rounded-control px-3 text-xs font-semibold shadow-btn gap-1.5 active:scale-[0.97] shrink-0"
              title="Test credentials against target endpoint without starting drafting"
            >
              <ShieldCheck className="size-3.5 text-accent" />
              <span>Verify Only</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={handleConfirmedLoginAndDraft}
              disabled={isVerifying || isPlaywrightActive}
              className="rounded-control px-3 text-xs font-semibold shadow-btn gap-1.5 border-green/30 text-green hover:bg-green-tint/20 active:scale-[0.97] shrink-0 whitespace-nowrap"
              title="Proceed if you have already completed sign-in in the target browser window"
            >
              <CheckCircle2 className="size-3.5 text-green" />
              <span>I&apos;ve Signed In</span>
            </Button>

            <Button
              type="button"
              onClick={handleAutofillAndAnalyze}
              disabled={isVerifying || isPlaywrightActive}
              className="rounded-control px-4 text-xs font-semibold shadow-btn gap-1.5 active:scale-[0.97] bg-accent text-white hover:bg-accent-ink shrink-0 whitespace-nowrap"
            >
              {isVerifying ? (
                <>
                  <Loader2 className="size-3.5 animate-spin text-white" />
                  <span>Authenticating…</span>
                </>
              ) : (
                <>
                  <Wand2 className="size-3.5 text-white" />
                  <span>Auto-fill & Start Drafting</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
