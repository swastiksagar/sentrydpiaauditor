import { useEffect, useState, useRef } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import {
  RotateCcw,
  Sparkles,
  Globe,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  FileCheck,
  ShieldCheck,
  Layers,
  HelpCircle,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/Shell";
import {
  rescanAndResynthesizeAssessment,
  type RescanResult,
} from "@/lib/rescan.functions";

interface RescanModalProps {
  assessmentId: string;
  assessmentTitle: string;
  defaultUrl?: string | undefined;
  open: boolean;
  onClose: () => void;
  onSuccess?: (res: RescanResult) => void;
}

export function RescanModal({
  assessmentId,
  assessmentTitle,
  defaultUrl,
  open,
  onClose,
  onSuccess,
}: RescanModalProps) {
  const queryClient = useQueryClient();
  const runRescan = useServerFn(rescanAndResynthesizeAssessment);

  const [targetUrl, setTargetUrl] = useState(defaultUrl || "");
  const [depth, setDepth] = useState<number>(30);
  const [thorough, setThorough] = useState<boolean>(true);
  const [busy, setBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<RescanResult | null>(null);

  // Live timer state
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Auto-discover target URL if not provided
  useEffect(() => {
    if (defaultUrl) {
      setTargetUrl(defaultUrl);
      return;
    }

    try {
      const saved = JSON.parse(
        localStorage.getItem(`dpia-lookup-${assessmentId}`) ?? "{}",
      ) as { target?: string; links?: string };
      if (saved.target && /^https?:\/\//i.test(saved.target)) {
        setTargetUrl(saved.target);
        return;
      }
      if (saved.links) {
        const first = saved.links
          .split(/\r?\n/)
          .find((l) => /^https?:\/\//i.test(l.trim()));
        if (first) {
          setTargetUrl(first.trim());
          return;
        }
      }
    } catch {
      // ignore
    }

    // Check title if looks like domain or URL
    if (/^https?:\/\//i.test(assessmentTitle)) {
      setTargetUrl(assessmentTitle.trim());
    } else if (/\.[a-z]{2,}/i.test(assessmentTitle)) {
      setTargetUrl(`https://${assessmentTitle.trim()}`);
    }
  }, [assessmentId, assessmentTitle, defaultUrl]);

  // Handle timer
  useEffect(() => {
    if (busy) {
      setElapsedMs(0);
      const start = Date.now();
      timerRef.current = setInterval(() => {
        setElapsedMs(Date.now() - start);
      }, 100);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [busy]);

  if (!open) return null;

  const formatTimer = (ms: number) => {
    const totalSec = Math.floor(ms / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    const tenths = Math.floor((ms % 1000) / 100);
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}.${tenths}`;
  };

  const handleStartScan = async () => {
    const raw = targetUrl.trim();
    if (!raw) {
      setErrorMsg("Please enter a valid website URL to scan.");
      return;
    }

    let urlToScan = raw;
    if (!/^https?:\/\//i.test(urlToScan)) {
      urlToScan = `https://${urlToScan}`;
    }

    setErrorMsg(null);
    setResult(null);
    setBusy(true);

    try {
      const res = await runRescan({
        data: {
          assessmentId,
          targetUrl: urlToScan,
          depth,
          thorough,
        },
      });

      setResult(res);
      setBusy(false);

      // Invalidate all related caches to refresh all tabs
      queryClient.invalidateQueries({ queryKey: ["assessment", assessmentId] });
      queryClient.invalidateQueries({ queryKey: ["answers", assessmentId] });
      queryClient.invalidateQueries({ queryKey: ["controls", assessmentId] });
      queryClient.invalidateQueries({ queryKey: ["assessment-compliance", assessmentId] });
      queryClient.invalidateQueries({ queryKey: ["assessment-vendors", assessmentId] });
      queryClient.invalidateQueries({ queryKey: ["risks", assessmentId] });
      queryClient.invalidateQueries({ queryKey: ["documents", assessmentId] });
      queryClient.invalidateQueries({ queryKey: ["activity", assessmentId] });

      toast.success(
        `Re-scan completed in ${(res.durationMs / 1000).toFixed(1)}s! Updated answers, controls, and compliance.`,
      );

      if (onSuccess) {
        onSuccess(res);
      }
    } catch (err) {
      setBusy(false);
      const msg = err instanceof Error ? err.message : "Failed to re-scan website";
      setErrorMsg(msg);
      toast.error(msg);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/60 p-4 pt-16 backdrop-blur-sm animate-in fade-in">
      <div className="relative w-full max-w-xl rounded-2xl border border-line bg-surface p-6 shadow-2xl transition-all">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-line pb-4">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-accent/10 text-accent">
              <RotateCcw className={`size-5 ${busy ? "animate-spin" : ""}`} />
            </div>
            <div>
              <h2 className="text-base font-semibold text-ink">
                Re-Scan Link & Update DPIA
              </h2>
              <p className="text-xs text-ink-3">
                Scans live findings again to re-answer questionnaire, evaluate 93 controls & compliance.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={busy}
            className="rounded-lg p-1.5 text-ink-3 hover:bg-field hover:text-ink disabled:opacity-50"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 py-4">
          {/* Target URL input */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-ink-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Globe className="size-3.5 text-accent" />
                Target Website URL
              </span>
              {targetUrl && (
                <span className="text-[11px] text-accent/80 font-mono">
                  Verified endpoint
                </span>
              )}
            </label>
            <input
              type="text"
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              disabled={busy}
              placeholder="https://example.com"
              className={inputClass}
            />
          </div>

          {/* Depth & options */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-ink-3">
                Crawler Depth
              </label>
              <select
                value={depth}
                onChange={(e) => setDepth(Number(e.target.value))}
                disabled={busy}
                className="w-full rounded-lg border border-line bg-field px-3 py-1.5 text-xs text-ink outline-none"
              >
                <option value={10}>Quick (up to 10 pages)</option>
                <option value={30}>Standard (up to 30 pages)</option>
                <option value={60}>Thorough (up to 60 pages)</option>
                <option value={100}>Deep Audit (up to 100 pages)</option>
              </select>
            </div>

            <div className="flex items-center gap-2 pt-5">
              <input
                type="checkbox"
                id="thorough-toggle"
                checked={thorough}
                onChange={(e) => setThorough(e.target.checked)}
                disabled={busy}
                className="size-4 rounded border-line text-accent accent-accent"
              />
              <label
                htmlFor="thorough-toggle"
                className="text-xs text-ink-2 select-none cursor-pointer"
              >
                Scan sub-domains & policy paths
              </label>
            </div>
          </div>

          {/* Progress / Timer Status Box */}
          {busy && (
            <div className="rounded-xl border border-accent/30 bg-accent/5 p-4 space-y-3 animate-in fade-in">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-medium text-accent">
                  <Loader2 className="size-4 animate-spin" />
                  <span>Re-scanning target and synthesizing findings…</span>
                </div>
                <div className="inline-flex items-center gap-1.5 rounded-full border border-accent/20 bg-accent/10 px-2.5 py-0.5 font-mono text-xs text-accent">
                  <Clock className="size-3 text-accent" />
                  <span>{formatTimer(elapsedMs)}</span>
                </div>
              </div>

              <div className="space-y-1.5 text-[11px] text-ink-3">
                <div className="flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-accent animate-ping" />
                  <span>1. Crawling target endpoint & discovering route traces</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-accent/60" />
                  <span>2. Inspecting forms, cookie telemetry & third-party hosts</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-accent/60" />
                  <span>3. Re-answering questionnaire with grounded evidence</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-accent/60" />
                  <span>4. Re-evaluating 93 ISO 27001 / GDPR controls & compliance</span>
                </div>
              </div>
            </div>
          )}

          {/* Result view */}
          {result && !busy && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-3 animate-in fade-in">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                  <CheckCircle2 className="size-4" />
                  <span>Re-Scan & Synthesis Complete!</span>
                </div>
                <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-xs text-emerald-400">
                  <Clock className="size-3 text-emerald-400" />
                  <span>{(result.durationMs / 1000).toFixed(1)}s</span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-center">
                <div className="rounded-lg bg-surface border border-line p-2">
                  <div className="text-base font-bold text-ink">{result.pagesScanned}</div>
                  <div className="text-[10px] text-ink-3">Pages Scanned</div>
                </div>
                <div className="rounded-lg bg-surface border border-line p-2">
                  <div className="text-base font-bold text-ink">{result.questionsUpdated}</div>
                  <div className="text-[10px] text-ink-3">Answers Updated</div>
                </div>
                <div className="rounded-lg bg-surface border border-line p-2">
                  <div className="text-base font-bold text-ink">{result.controlsUpdated}</div>
                  <div className="text-[10px] text-ink-3">Controls Updated</div>
                </div>
                <div className="rounded-lg bg-surface border border-line p-2">
                  <div className="text-base font-bold text-ink">{result.complianceUpdated}</div>
                  <div className="text-[10px] text-ink-3">Compliance Items</div>
                </div>
              </div>
            </div>
          )}

          {/* Error Message */}
          {errorMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400">
              <AlertCircle className="size-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
          <Button
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={busy}
          >
            {result ? "Close" : "Cancel"}
          </Button>

          <Button
            size="sm"
            onClick={handleStartScan}
            disabled={busy || !targetUrl.trim()}
            className="gap-2 bg-accent text-white hover:bg-accent-ink shadow-btn font-medium transition-colors"
          >
            {busy ? (
              <>
                <Loader2 className="size-3.5 animate-spin text-white" />
                <span className="text-white">Scanning Website…</span>
              </>
            ) : (
              <>
                <RotateCcw className="size-3.5 text-white" />
                <span className="text-white">{result ? "Re-Scan Again" : "Start Re-Scan & Update"}</span>
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
