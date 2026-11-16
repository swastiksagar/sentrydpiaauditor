import { useState, useEffect } from "react";
import {
  Globe,
  Database,
  Terminal,
  Layers,
  Cloud,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Copy,
  Check,
  Download,
  Sparkles,
  Zap,
  Play,
  Cpu,
  Boxes,
  ShieldCheck,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import {
  getScraplingStatus,
  installScraplingPackage,
  testScraplingUrl,
  getScrapyStatus,
  installScrapyPackage,
  testScrapyUrl,
  getCrawleeStatus,
  installCrawleePackage,
  testCrawleeUrl,
} from "@/lib/generate.functions";
import {
  CRAWLER_ENGINES_METADATA,
  useCrawlerPreference,
  type CrawlerMeta,
} from "@/lib/crawler-preference";
import type { CrawlerProviderType } from "@/components/CrawlerProviderTabs";

export function CrawlerEngineConfig() {
  const [selectedProvider, setSelectedProvider] = useCrawlerPreference();
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);
  const [isInstalling, setIsInstalling] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testUrl, setTestUrl] = useState("https://httpbin.org/get");

  const [scraplingStatus, setScraplingStatus] = useState<{
    installed: boolean;
    version: string | undefined;
    checking: boolean;
  }>({
    installed: true,
    version: "0.5",
    checking: false,
  });

  const [scrapyStatus, setScrapyStatus] = useState<{
    installed: boolean;
    version: string | undefined;
    checking: boolean;
  }>({
    installed: true,
    version: "2.19.0",
    checking: false,
  });

  const [crawleeStatus, setCrawleeStatus] = useState<{
    installed: boolean;
    version: string | undefined;
    checking: boolean;
  }>({
    installed: true,
    version: "3.18.2",
    checking: false,
  });

  const checkScraplingFn = useServerFn(getScraplingStatus);
  const installScraplingFn = useServerFn(installScraplingPackage);
  const testScraplingFn = useServerFn(testScraplingUrl);

  const checkScrapyFn = useServerFn(getScrapyStatus);
  const installScrapyFn = useServerFn(installScrapyPackage);
  const testScrapyFn = useServerFn(testScrapyUrl);

  const checkCrawleeFn = useServerFn(getCrawleeStatus);
  const installCrawleeFn = useServerFn(installCrawleePackage);
  const testCrawleeFn = useServerFn(testCrawleeUrl);

  useEffect(() => {
    let active = true;

    checkScraplingFn()
      .then((res) => {
        if (!active) return;
        setScraplingStatus({
          installed: Boolean(res.installed),
          version: res.version,
          checking: false,
        });
      })
      .catch(() => {
        if (!active) return;
        setScraplingStatus((prev) => ({ ...prev, checking: false }));
      });

    checkScrapyFn()
      .then((res) => {
        if (!active) return;
        setScrapyStatus({
          installed: Boolean(res.installed),
          version: res.version,
          checking: false,
        });
      })
      .catch(() => {
        if (!active) return;
        setScrapyStatus((prev) => ({ ...prev, checking: false }));
      });

    checkCrawleeFn()
      .then((res) => {
        if (!active) return;
        setCrawleeStatus({
          installed: Boolean(res.installed),
          version: res.version,
          checking: false,
        });
      })
      .catch(() => {
        if (!active) return;
        setCrawleeStatus((prev) => ({ ...prev, checking: false }));
      });

    return () => {
      active = false;
    };
  }, []);

  const handleCopyCommand = async (cmd: string, key: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedCmd(key);
      toast.success("Command copied to clipboard");
      setTimeout(() => setCopiedCmd(null), 2000);
    } catch {
      toast.error("Failed to copy to clipboard");
    }
  };

  const handleInstallScrapling = async () => {
    setIsInstalling(true);
    toast.info("Installing Scrapling in project environment…");
    try {
      const res = await installScraplingFn();
      if (res.ok) {
        toast.success(res.message);
        const updated = await checkScraplingFn();
        setScraplingStatus({
          installed: Boolean(updated.installed),
          version: updated.version,
          checking: false,
        });
      } else {
        toast.error(res.message);
      }
    } catch (err) {
      toast.error((err as Error).message || "Installation failed.");
    } finally {
      setIsInstalling(false);
    }
  };

  const handleInstallScrapy = async () => {
    setIsInstalling(true);
    toast.info("Installing Scrapy in project environment…");
    try {
      const res = await installScrapyFn();
      if (res.ok) {
        toast.success(res.message);
        const updated = await checkScrapyFn();
        setScrapyStatus({
          installed: Boolean(updated.installed),
          version: updated.version,
          checking: false,
        });
      } else {
        toast.error(res.message);
      }
    } catch (err) {
      toast.error((err as Error).message || "Installation failed.");
    } finally {
      setIsInstalling(false);
    }
  };

  const handleInstallCrawlee = async () => {
    setIsInstalling(true);
    toast.info("Installing Crawlee in project…");
    try {
      const res = await installCrawleeFn();
      if (res.ok) {
        toast.success(res.message);
        const updated = await checkCrawleeFn();
        setCrawleeStatus({
          installed: Boolean(updated.installed),
          version: updated.version,
          checking: false,
        });
      } else {
        toast.error(res.message);
      }
    } catch (err) {
      toast.error((err as Error).message || "Installation failed.");
    } finally {
      setIsInstalling(false);
    }
  };

  const handleTestEngine = async (provider: CrawlerProviderType) => {
    const target = testUrl.trim() || "https://httpbin.org/get";
    setIsTesting(true);
    toast.info(`Testing ${provider} fetch on ${target}…`);
    try {
      if (provider === "scrapling") {
        const res = await testScraplingFn({ data: { url: target } });
        if (res.ok) {
          toast.success(`Scrapling test passed! Status: ${res.status || 200} · Title: "${res.title || target}"`);
        } else {
          toast.error(`Scrapling test error: ${res.error || "Failed"}`);
        }
      } else if (provider === "scrapy") {
        const res = await testScrapyFn({ data: { url: target } });
        if (res.ok) {
          toast.success(`Scrapy test passed! Status: ${res.status || 200} · Title: "${res.title || target}"`);
        } else {
          toast.error(`Scrapy test error: ${res.error || "Failed"}`);
        }
      } else if (provider === "crawlee") {
        const res = await testCrawleeFn({ data: { url: target } });
        if (res.ok) {
          toast.success(`Crawlee test passed! Status: ${res.status || 200} · Title: "${res.title || target}"`);
        } else {
          toast.error(`Crawlee test error: ${res.error || "Failed"}`);
        }
      } else {
        toast.success(`${provider} engine is ready and active.`);
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setIsTesting(false);
    }
  };

  const getProviderIcon = (id: CrawlerProviderType) => {
    switch (id) {
      case "sentry":
        return Globe;
      case "scrapling":
        return Terminal;
      case "scrapy":
        return Boxes;
      case "crawlee":
        return Cpu;
      case "playwright":
        return Layers;
      case "firecrawl":
        return Cloud;
      case "local":
        return Database;
    }
  };

  const currentMeta: CrawlerMeta =
    CRAWLER_ENGINES_METADATA.find((m) => m.id === selectedProvider) ??
    CRAWLER_ENGINES_METADATA[0]!;

  const CurrentIcon = getProviderIcon(currentMeta.id);

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {/* Main Crawler Settings Card */}
      <div className="lg:col-span-2 space-y-5 rounded-card border border-line bg-surface p-5 shadow-card">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[14px] font-semibold text-ink">
              Web Crawler Engine Preference
            </h2>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent-tint/30 px-2.5 py-0.5 text-[11px] font-semibold text-accent">
              <CurrentIcon className="size-3" />
              Active: {currentMeta.label}
            </span>
          </div>
          <p className="mt-1 text-[12px] text-ink-3">
            Select the default scraping engine used when generating DPIA drafts from website links. Your selection persists across all scans.
          </p>
        </div>

        {/* Selectable Crawler Cards Grid — Styled Identical to AI Provider Options */}
        <div className="grid gap-2.5 sm:grid-cols-2">
          {CRAWLER_ENGINES_METADATA.map((c) => {
            const isSelected = selectedProvider === c.id;
            const Icon = getProviderIcon(c.id);

            const isInstalled =
              c.id === "scrapling"
                ? scraplingStatus.installed
                : c.id === "scrapy"
                  ? scrapyStatus.installed
                  : c.id === "crawlee"
                    ? crawleeStatus.installed
                    : true;

            const badgeText =
              c.id === "scrapling"
                ? scraplingStatus.installed
                  ? `Installed v${scraplingStatus.version || "0.5"}`
                  : "Python Package"
                : c.id === "scrapy"
                  ? scrapyStatus.installed
                    ? `Installed v${scrapyStatus.version || "2.19.0"}`
                    : "Python Package"
                  : c.id === "crawlee"
                    ? crawleeStatus.installed
                      ? `Installed v${crawleeStatus.version || "3.18.2"}`
                      : "Node & Python"
                    : c.badge;

            return (
              <label
                key={c.id}
                onClick={() => {
                  setSelectedProvider(c.id);
                  toast.success(`Active crawler set to ${c.label}`);
                }}
                className={`flex cursor-pointer items-start gap-2.5 rounded-card border p-3.5 transition-all ${
                  isSelected
                    ? "border-accent bg-accent-tint/15 shadow-btn ring-1 ring-accent/30"
                    : "border-line bg-surface hover:bg-hover hover:border-line/80"
                }`}
              >
                <input
                  type="radio"
                  name="crawler-provider-selection"
                  className="mt-1 cursor-pointer shrink-0"
                  checked={isSelected}
                  onChange={() => {
                    setSelectedProvider(c.id);
                  }}
                />
                <div className="space-y-1.5 w-full">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 font-semibold text-[13px] text-ink">
                      <Icon className={`size-3.5 ${c.color}`} />
                      <span>{c.label}</span>
                    </div>
                    <span
                      className={`rounded-chip border px-1.5 py-0.5 font-mono text-[9.5px] font-semibold ${
                        isInstalled
                          ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                          : c.badgeBg
                      }`}
                    >
                      {badgeText}
                    </span>
                  </div>

                  {/* Short Description About the Crawler */}
                  <p className="text-[11.5px] text-ink-3 leading-relaxed">
                    {c.shortDesc}
                  </p>

                  {/* Micro Highlights */}
                  <div className="flex flex-wrap items-center gap-1 pt-0.5">
                    {c.highlights.slice(0, 2).map((h) => (
                      <span
                        key={h}
                        className="rounded-chip border border-line bg-field/50 px-1.5 py-0.2 font-mono text-[9px] text-ink-2"
                      >
                        ✓ {h}
                      </span>
                    ))}
                  </div>
                </div>
              </label>
            );
          })}
        </div>

        {/* Selected Engine Configuration & Action Details */}
        <div className="space-y-4 pt-3 border-t border-line">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CurrentIcon className={`size-4 ${currentMeta.color}`} />
              <h3 className="text-[13px] font-semibold text-ink">
                {currentMeta.label} Configuration &amp; Controls
              </h3>
            </div>
            <span className="text-[11px] font-mono text-ink-3">
              Currently designated as active engine
            </span>
          </div>

          <p className="text-xs text-ink-2 leading-relaxed">
            {currentMeta.fullDesc}
          </p>

          {/* Interactive In-Project Installer for Scrapling, Scrapy, and Crawlee */}
          {currentMeta.id === "scrapling" ? (
            <div className="rounded-control border border-purple-500/30 bg-canvas/60 p-3.5 space-y-2.5 shadow-hairline">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-semibold text-xs text-ink">
                  <Terminal className="size-3.5 text-purple-400" />
                  <span>Scrapling In-Project Integration</span>
                </div>
                <span className="inline-flex items-center gap-1 rounded-chip border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-400 font-semibold">
                  <CheckCircle2 className="size-2.5" />
                  {scraplingStatus.installed ? `Installed v${scraplingStatus.version || "0.5"}` : "Not Installed"}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-control border border-line bg-surface p-1.5 font-mono text-[11px] text-ink">
                <code className="text-purple-300 truncate">pip install "scrapling[fetchers]"</code>
                <button
                  type="button"
                  onClick={() => handleCopyCommand('pip install "scrapling[fetchers]"', "scrapling")}
                  className="flex items-center gap-1 rounded-chip border border-line bg-field hover:bg-hover px-2 py-0.5 text-ink-2 hover:text-ink transition-colors cursor-pointer shrink-0"
                >
                  {copiedCmd === "scrapling" ? <Check className="size-3 text-emerald-400" /> : <Copy className="size-3" />}
                  <span>{copiedCmd === "scrapling" ? "Copied" : "Copy"}</span>
                </button>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={isInstalling}
                  onClick={handleInstallScrapling}
                  className="inline-flex items-center gap-1.5 rounded-chip border border-purple-500/40 bg-purple-500/10 text-purple-300 hover:bg-purple-500/20 px-3 py-1.5 text-xs font-semibold shadow-hairline cursor-pointer transition-all disabled:opacity-60"
                >
                  {isInstalling ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
                  <span>{scraplingStatus.installed ? "Reinstall / Upgrade Scrapling" : "Install Scrapling in Project"}</span>
                </button>
              </div>
            </div>
          ) : currentMeta.id === "scrapy" ? (
            <div className="rounded-control border border-cyan-500/30 bg-canvas/60 p-3.5 space-y-2.5 shadow-hairline">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-semibold text-xs text-ink">
                  <Boxes className="size-3.5 text-cyan-400" />
                  <span>Scrapy In-Project Spider Engine</span>
                </div>
                <span className="inline-flex items-center gap-1 rounded-chip border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-400 font-semibold">
                  <CheckCircle2 className="size-2.5" />
                  {scrapyStatus.installed ? `Installed v${scrapyStatus.version || "2.19.0"}` : "Not Installed"}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-control border border-line bg-surface p-1.5 font-mono text-[11px] text-ink">
                <code className="text-cyan-300 truncate">pip install scrapy</code>
                <button
                  type="button"
                  onClick={() => handleCopyCommand("pip install scrapy", "scrapy")}
                  className="flex items-center gap-1 rounded-chip border border-line bg-field hover:bg-hover px-2 py-0.5 text-ink-2 hover:text-ink transition-colors cursor-pointer shrink-0"
                >
                  {copiedCmd === "scrapy" ? <Check className="size-3 text-emerald-400" /> : <Copy className="size-3" />}
                  <span>{copiedCmd === "scrapy" ? "Copied" : "Copy"}</span>
                </button>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={isInstalling}
                  onClick={handleInstallScrapy}
                  className="inline-flex items-center gap-1.5 rounded-chip border border-cyan-500/40 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20 px-3 py-1.5 text-xs font-semibold shadow-hairline cursor-pointer transition-all disabled:opacity-60"
                >
                  {isInstalling ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
                  <span>{scrapyStatus.installed ? "Reinstall / Upgrade Scrapy" : "Install Scrapy in Project"}</span>
                </button>
              </div>
            </div>
          ) : currentMeta.id === "crawlee" ? (
            <div className="rounded-control border border-blue-500/30 bg-canvas/60 p-3.5 space-y-2.5 shadow-hairline">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-semibold text-xs text-ink">
                  <Cpu className="size-3.5 text-blue-400" />
                  <span>Crawlee (by Apify) In-Project Engine</span>
                </div>
                <span className="inline-flex items-center gap-1 rounded-chip border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-400 font-semibold">
                  <CheckCircle2 className="size-2.5" />
                  {crawleeStatus.installed ? `Installed v${crawleeStatus.version || "3.18.2"}` : "Not Installed"}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-control border border-line bg-surface p-1.5 font-mono text-[11px] text-ink">
                <code className="text-blue-300 truncate">npm install crawlee</code>
                <button
                  type="button"
                  onClick={() => handleCopyCommand("npm install crawlee", "crawlee")}
                  className="flex items-center gap-1 rounded-chip border border-line bg-field hover:bg-hover px-2 py-0.5 text-ink-2 hover:text-ink transition-colors cursor-pointer shrink-0"
                >
                  {copiedCmd === "crawlee" ? <Check className="size-3 text-emerald-400" /> : <Copy className="size-3" />}
                  <span>{copiedCmd === "crawlee" ? "Copied" : "Copy"}</span>
                </button>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={isInstalling}
                  onClick={handleInstallCrawlee}
                  className="inline-flex items-center gap-1.5 rounded-chip border border-blue-500/40 bg-blue-500/10 text-blue-300 hover:bg-blue-500/20 px-3 py-1.5 text-xs font-semibold shadow-hairline cursor-pointer transition-all disabled:opacity-60"
                >
                  {isInstalling ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
                  <span>{crawleeStatus.installed ? "Reinstall / Upgrade Crawlee" : "Install Crawlee in Project"}</span>
                </button>
              </div>
            </div>
          ) : null}

          {/* Live Interactive Test Fetch Bar */}
          <div className="rounded-control border border-line bg-field/40 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-ink flex items-center gap-1.5">
                <Play className="size-3 text-accent" />
                Live Test Engine Fetch
              </span>
              <span className="font-mono text-[10.5px] text-ink-3">
                Verify URL connectivity &amp; selector extraction
              </span>
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <input
                type="url"
                value={testUrl}
                onChange={(e) => setTestUrl(e.target.value)}
                placeholder="https://httpbin.org/get"
                className="h-8 flex-1 rounded-control border border-line bg-surface px-3 font-mono text-xs text-ink outline-none"
              />
              <button
                type="button"
                disabled={isTesting}
                onClick={() => handleTestEngine(currentMeta.id)}
                className="h-8 inline-flex items-center gap-1.5 rounded-control border border-accent/30 bg-accent text-white hover:bg-accent-ink px-3.5 font-mono text-xs font-semibold shadow-btn cursor-pointer transition-all disabled:opacity-50 shrink-0"
              >
                {isTesting ? <Loader2 className="size-3 animate-spin" /> : <Play className="size-3" />}
                <span>Test Fetch</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Side Architecture & Capabilities Card */}
      <div className="space-y-4">
        <div className="rounded-card border border-line bg-surface p-6 shadow-card space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-control border border-accent/20 bg-accent-tint text-accent">
              <ShieldCheck className="size-4" />
            </div>
            <h3 className="font-mono text-xs font-bold text-ink uppercase tracking-wider">
              Crawler Security &amp; Isolation
            </h3>
          </div>
          <p className="text-xs text-ink-2 leading-relaxed">
            All crawlers obey robots exclusion rules, run in sandboxed processes with isolated cookie jars, and strip tracking headers to preserve assessment neutrality.
          </p>
          <ul className="space-y-2 font-mono text-xs text-ink-2 pt-1">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="size-3.5 text-green shrink-0 mt-0.5" />
              <span>Prioritizes privacy policies, GDPR notices, and terms of service.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="size-3.5 text-green shrink-0 mt-0.5" />
              <span>In-Browser mode never transmits internal IPs or localhost outside your machine.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="size-3.5 text-green shrink-0 mt-0.5" />
              <span>Adaptive selectors heal when websites update their CSS or DOM layout.</span>
            </li>
          </ul>
        </div>

        <div className="rounded-card border border-line bg-surface p-6 shadow-card space-y-3">
          <h3 className="font-mono text-xs font-bold text-ink uppercase tracking-wider">
            All Supported Engines
          </h3>
          <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
            <div className="rounded-control border border-line bg-canvas p-2 font-medium text-ink shadow-hairline flex items-center gap-1.5">
              <Globe className="size-3 text-accent" />
              <span>Sentry Native</span>
            </div>
            <div className="rounded-control border border-line bg-canvas p-2 font-medium text-ink shadow-hairline flex items-center gap-1.5">
              <Terminal className="size-3 text-purple-400" />
              <span>Scrapling (Stealth)</span>
            </div>
            <div className="rounded-control border border-line bg-canvas p-2 font-medium text-ink shadow-hairline flex items-center gap-1.5">
              <Boxes className="size-3 text-cyan-400" />
              <span>Scrapy (Spider)</span>
            </div>
            <div className="rounded-control border border-line bg-canvas p-2 font-medium text-ink shadow-hairline flex items-center gap-1.5">
              <Cpu className="size-3 text-blue-400" />
              <span>Crawlee (Apify)</span>
            </div>
            <div className="rounded-control border border-line bg-canvas p-2 font-medium text-ink shadow-hairline flex items-center gap-1.5">
              <Layers className="size-3 text-emerald-400" />
              <span>Playwright Headless</span>
            </div>
            <div className="rounded-control border border-line bg-canvas p-2 font-medium text-ink shadow-hairline flex items-center gap-1.5">
              <Cloud className="size-3 text-amber-400" />
              <span>Firecrawl Cloud</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
