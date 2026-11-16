import { useState, useMemo } from "react";
import {
  ExternalLink,
  Search,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Pause,
  Play,
  Radio,
  Globe,
} from "lucide-react";
import { toast } from "sonner";
import type { CrawledPage } from "@/lib/auth-crawl";

export interface EnoughEvidenceNoticeData {
  pagesCount: number;
  charsCount: number;
  queuedCount: number;
  policyFound: boolean;
  policyUrl?: string | undefined;
  reasons: string[];
}

export interface CrawlSlidingWindowProps {
  pages: CrawledPage[];
  queued: string[];
  scanState: "idle" | "scanning" | "paused";
  busyMessage: string | null;
  targetUrl: string;
  onPauseResume?: () => void;
  onStop?: () => void;
  onContinueScan?: () => void;
  onDraftFromRead?: () => void;
  canDraft?: boolean;
  enoughEvidenceNotice?: EnoughEvidenceNoticeData | null;
  isDpdp?: boolean;
}

export function CrawlSlidingWindow({
  pages,
  queued,
  scanState,
  busyMessage,
  targetUrl,
  onPauseResume,
  onStop,
  onContinueScan,
  onDraftFromRead,
  canDraft = false,
  enoughEvidenceNotice,
  isDpdp = false,
}: CrawlSlidingWindowProps) {
  const [isOpen, setIsOpen] = useState(true);
  const [filter, setFilter] = useState("");
  const [activeTab, setActiveTab] = useState<"scanned" | "queued">("scanned");
  const [copied, setCopied] = useState(false);

  const isScanning = scanState === "scanning";
  const isPaused = scanState === "paused";
  const totalCount = pages.length;
  const totalChars = useMemo(() => pages.reduce((sum, p) => sum + (p.chars || 0), 0), [pages]);

  const filteredPages = useMemo(() => {
    if (!filter.trim()) return pages;
    const q = filter.toLowerCase();
    return pages.filter(
      (p) => p.url.toLowerCase().includes(q) || (p.title && p.title.toLowerCase().includes(q)),
    );
  }, [pages, filter]);

  const filteredQueued = useMemo(() => {
    if (!filter.trim()) return queued;
    const q = filter.toLowerCase();
    return queued.filter((url) => url.toLowerCase().includes(q));
  }, [queued, filter]);

  function copyLinks() {
    const list = pages.map((p) => p.url).join("\n");
    if (!list) return;
    navigator.clipboard.writeText(list);
    setCopied(true);
    toast.success(`${pages.length} crawled links copied to clipboard`);
    setTimeout(() => setCopied(false), 2000);
  }

  // Only render if scanning has started, pages exist, or queue has discovered items
  if (totalCount === 0 && queued.length === 0 && scanState === "idle") {
    return null;
  }

  return (
    <section
      className={`rounded-card border border-line bg-surface p-5 sm:p-7 shadow-card space-y-4 animate-fade-up transition-all duration-200 ${
        isOpen ? "" : "opacity-95"
      }`}
    >
      {/* Top Header — Identical Design Language to Hero Showcase Card & Autonomous DPIA Drafter */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex size-7 items-center justify-center rounded-control bg-accent-tint text-accent border border-accent/20">
            {isScanning ? (
              <Radio className="size-4 animate-spin text-accent" />
            ) : isPaused ? (
              <Pause className="size-4 text-orange" />
            ) : (
              <Globe className="size-4 text-green" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2 font-mono text-[12px] font-semibold text-ink">
              <span>LIVE CRAWL &amp; ARCHITECTURAL HARVEST</span>
              <span
                className={`rounded-chip px-1.5 py-0.5 text-[10px] font-mono ${
                  isScanning
                    ? "border border-accent/20 bg-accent-tint text-accent animate-pulse"
                    : isPaused
                      ? enoughEvidenceNotice
                        ? "border border-emerald-500/30 bg-emerald-500/20 text-emerald-400"
                        : "border border-orange/20 bg-orange-tint text-orange"
                      : "border border-green/20 bg-green-tint text-green"
                }`}
              >
                {isScanning
                  ? "SCANNING LIVE"
                  : isPaused
                    ? enoughEvidenceNotice
                      ? `PAUSED — ENOUGH EVIDENCE FOR ${isDpdp ? "DPDP" : "DPIA"}`
                      : "PAUSED"
                    : "HARVEST COMPLETED"}
              </span>
            </div>
            <div className="text-[11px] font-mono text-ink-3">
              Target: {targetUrl}
              {isScanning && busyMessage && (
                <span className="text-accent ml-2">· {busyMessage}</span>
              )}
            </div>
          </div>
        </div>

        {/* Metric Badges & Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-chip border border-line bg-canvas px-2.5 py-1 font-mono text-[11px] text-ink-2 shadow-hairline">
            <span className="text-accent font-semibold">{totalCount}</span> Scanned
            <span className="text-ink-3 ml-1.5 font-normal">({totalChars.toLocaleString()} chars read)</span>
          </span>
          {queued.length > 0 && (
            <span className="rounded-chip border border-line bg-field px-2.5 py-1 font-mono text-[11px] text-ink-2">
              <span className="text-orange font-semibold">{queued.length}</span> Queued
            </span>
          )}

          <button
            type="button"
            onClick={() => setIsOpen((open) => !open)}
            className="h-7 rounded-control border border-line bg-surface hover:bg-hover px-2.5 font-mono text-xs text-ink-2 shadow-hairline inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            title={isOpen ? "Collapse sliding window" : "Expand sliding window"}
          >
            {isOpen ? (
              <>
                <ChevronUp className="size-3.5" />
                <span className="hidden sm:inline">Minimize</span>
              </>
            ) : (
              <>
                <ChevronDown className="size-3.5" />
                <span className="hidden sm:inline">View links</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Expandable Body */}
      {isOpen && (
        <div className="space-y-3.5 animate-in fade-in duration-200">
          {/* Sub-toolbar: Segmented Tab Strip & Search Filter */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between pt-1">
            <div className="flex items-center gap-1 rounded-full border border-line bg-field/60 p-0.5 shadow-hairline">
              <button
                type="button"
                onClick={() => setActiveTab("scanned")}
                className={`rounded-full px-3 py-1 font-mono text-[11px] font-semibold transition-all cursor-pointer ${
                  activeTab === "scanned"
                    ? "border border-line bg-surface text-ink shadow-hairline"
                    : "text-ink-3 hover:text-ink"
                }`}
              >
                Scanned Links ({totalCount})
              </button>
              {queued.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab("queued")}
                  className={`rounded-full px-3 py-1 font-mono text-[11px] font-semibold transition-all cursor-pointer ${
                    activeTab === "queued"
                      ? "border border-orange/30 bg-surface text-orange shadow-hairline"
                      : "text-ink-3 hover:text-ink"
                  }`}
                >
                  Discovered Queue ({queued.length})
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex h-7.5 items-center rounded-control border border-line bg-canvas/80 px-2.5 shadow-hairline focus-within:border-accent focus-within:bg-surface transition-colors">
                <Search className="size-3 text-ink-3 mr-1.5 shrink-0" />
                <input
                  type="text"
                  placeholder="Filter scanned links…"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  className="h-full w-36 sm:w-48 bg-transparent font-mono text-xs text-ink outline-none placeholder:text-ink-3"
                />
              </div>

              {totalCount > 0 && (
                <button
                  type="button"
                  onClick={copyLinks}
                  className="h-7.5 rounded-control border border-line bg-surface hover:bg-hover px-2.5 font-mono text-xs text-ink shadow-hairline inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  title="Copy all scanned URLs"
                >
                  {copied ? <Check className="size-3 text-green" /> : <Copy className="size-3" />}
                  <span className="hidden sm:inline">{copied ? "Copied" : "Copy"}</span>
                </button>
              )}
            </div>
          </div>

          {/* Sufficient Evidence Notice inside Sliding Window */}
          {enoughEvidenceNotice && isPaused && (
            <div className="flex items-center gap-2.5 rounded-control border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs font-mono shadow-hairline">
              <Sparkles className="size-4 text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <div className="font-semibold text-ink flex flex-wrap items-center gap-2">
                  <span>Sufficient evidence collected for drafting {isDpdp ? "DPDP assessment" : "DPIA"}</span>
                  <span className="rounded-chip border border-emerald-500/30 bg-emerald-500/20 px-1.5 py-0.2 text-[9.5px] text-emerald-400">
                    {enoughEvidenceNotice.pagesCount} pages · {enoughEvidenceNotice.charsCount.toLocaleString()} chars
                  </span>
                </div>
                <div className="text-[11px] text-ink-3 mt-0.5">
                  We have gathered enough data for drafting the assessment. If you want, you can draft the assessment or continue scan further.
                </div>
              </div>
            </div>
          )}

          {/* Links Scroller Viewport — Clean Task Row Style */}
          <div className="max-h-80 overflow-y-auto space-y-2 pr-1 scrollbar-thin">
            {activeTab === "scanned" ? (
              filteredPages.length === 0 ? (
                <div className="py-8 text-center font-mono text-xs text-ink-3 rounded-control border border-dashed border-line bg-field/30">
                  {filter ? "No scanned links match that filter." : "Scanning pages… discovered endpoints will stream in here."}
                </div>
              ) : (
                <ul className="space-y-2">
                  {filteredPages.map((page, index) => {
                    const isPolicy =
                      /privacy|policy|terms|cookie|gdpr|legal/i.test(page.url) ||
                      (page.title && /privacy|policy|terms|cookie|gdpr|legal/i.test(page.title));

                    return (
                      <li
                        key={page.url}
                        className="group flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-control border border-line bg-canvas/80 px-3.5 py-2.5 text-xs shadow-hairline hover:border-line-strong hover:bg-surface transition-all"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-field border border-line font-mono text-[10px] font-bold text-ink-2 group-hover:border-accent/40 group-hover:text-accent transition-colors">
                            {index + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[12px] font-medium text-ink truncate max-w-xs sm:max-w-md">
                                {page.title || page.url}
                              </span>
                              <a
                                href={page.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="shrink-0 text-ink-3 hover:text-accent transition-colors"
                                title="Open link in new window"
                              >
                                <ExternalLink className="size-3" />
                              </a>
                            </div>
                            <div className="font-mono text-[10.5px] text-ink-3 truncate max-w-xs sm:max-w-xl">
                              {page.url}
                            </div>
                          </div>
                        </div>

                        {/* Status Badges */}
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0 self-end sm:self-center">
                          {isPolicy && (
                            <span className="rounded-chip border border-accent/20 bg-accent-tint px-2 py-0.5 font-mono text-[10px] font-semibold text-accent">
                              Policy evidence
                            </span>
                          )}
                          {page.loginWall ? (
                            <span className="rounded-chip border border-red/20 bg-red-tint px-2 py-0.5 font-mono text-[10px] font-semibold text-red">
                              Login screen
                            </span>
                          ) : page.authenticated ? (
                            <span className="rounded-chip border border-green/20 bg-green-tint px-2 py-0.5 font-mono text-[10px] font-semibold text-green">
                              Signed in
                            </span>
                          ) : null}
                          {typeof page.chars === "number" && page.chars > 0 ? (
                            <span className="rounded-chip border border-accent/20 bg-accent-tint/40 px-2 py-0.5 font-mono text-[10px] font-semibold text-accent">
                              {page.chars.toLocaleString()} characters read
                            </span>
                          ) : null}
                          {page.note && (
                            <span className="rounded-chip border border-line bg-canvas px-2 py-0.5 font-mono text-[10px] text-ink-3">
                              {page.note}
                            </span>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )
            ) : (
              /* Queued Links View */
              filteredQueued.length === 0 ? (
                <div className="py-8 text-center font-mono text-xs text-ink-3 rounded-control border border-dashed border-line bg-field/30">
                  No queued addresses found.
                </div>
              ) : (
                <div className="space-y-2">
                  {onContinueScan && scanState === "idle" && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-orange/30 bg-orange-tint/40 p-2.5 text-xs font-mono">
                      <span className="text-ink">
                        {queued.length} queued address{queued.length === 1 ? "" : "es"} discovered. Continue scan to read pending pages into evidence.
                      </span>
                      <button
                        type="button"
                        onClick={onContinueScan}
                        className="inline-flex items-center gap-1.5 rounded-chip border border-accent/40 bg-accent text-white hover:bg-accent-ink px-3 py-1 text-xs font-semibold shadow-btn cursor-pointer transition-all shrink-0"
                      >
                        <Play className="size-3" />
                        <span>Continue scanning</span>
                      </button>
                    </div>
                  )}
                  <ul className="space-y-2">
                  {filteredQueued.map((queuedUrl, index) => (
                    <li
                      key={queuedUrl}
                      className="group flex items-center justify-between gap-2.5 rounded-control border border-line bg-canvas/40 px-3.5 py-2 text-xs shadow-hairline hover:bg-surface transition-all"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-field/60 border border-line font-mono text-[10px] text-ink-3">
                          {index + 1}
                        </span>
                        <span className="font-mono text-[11px] text-ink-2 truncate">{queuedUrl}</span>
                      </div>
                      <span className="rounded-chip border border-orange/30 bg-orange-tint px-2 py-0.5 font-mono text-[10px] font-medium text-orange shrink-0">
                        Queued for deep extraction
                      </span>
                    </li>
                  ))}
                  </ul>
                </div>
              )
            )}
          </div>
        </div>
      )}
    </section>
  );
}
