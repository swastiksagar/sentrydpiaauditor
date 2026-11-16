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

export type CrawlerProviderType =
  | "sentry"
  | "scrapling"
  | "scrapy"
  | "crawlee"
  | "playwright"
  | "firecrawl"
  | "local";

interface CrawlerProviderTabsProps {
  selectedProvider: CrawlerProviderType;
  onSelectProvider: (provider: CrawlerProviderType) => void;
  onQuickFillUrl: (url: string) => void;
  currentUrl?: string;
}

export function CrawlerProviderTabs({
  selectedProvider,
  onSelectProvider,
  onQuickFillUrl,
  currentUrl = "",
}: CrawlerProviderTabsProps) {
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);
  const [isInstalling, setIsInstalling] = useState(false);
  const [isTesting, setIsTesting] = useState(false);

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

  // Check statuses on mount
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
    const target = currentUrl.trim() || "https://httpbin.org/get";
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
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setIsTesting(false);
    }
  };

  const providers = [
    {
      id: "sentry" as const,
      label: "Sentry Native",
      icon: Globe,
      color: "text-accent",
      badge: "Built-in · 45x Concurrency",
      badgeColor: "bg-accent-tint/40 text-accent border-accent/30",
      title: "Public Website Domain (Sentry Native Engine)",
      desc: (
        <>
          Multi-threaded native Node.js crawler with automatic 45-concurrent pipeline, sitemap &amp; client router mining, and prioritized DPIA privacy policy ranking.
        </>
      ),
      exampleUrl: "https://stripe.com/privacy",
      quickFills: [
        { label: "https://stripe.com/privacy", url: "https://stripe.com/privacy" },
        { label: "https://example.com", url: "https://example.com" },
      ],
      highlights: ["Zero extra setup", "Unlimited page discovery", "DPIA endpoint ranking"],
    },
    {
      id: "scrapling" as const,
      label: "Scrapling",
      tag: "Stealth",
      icon: Terminal,
      color: "text-purple-400",
      badge: scraplingStatus.installed ? `Installed v${scraplingStatus.version || "0.5"}` : "Python Package",
      badgeColor: scraplingStatus.installed
        ? "bg-purple-500/10 text-purple-400 border-purple-500/30"
        : "bg-orange/10 text-orange border-orange/30",
      title: "Scrapling Anti-Detection & Adaptive Crawler",
      desc: (
        <>
          Undetected Python scraping framework with adaptive selectors, TLS fingerprint impersonation, and anti-bot bypass for Cloudflare Turnstile &amp; protected web apps.
        </>
      ),
      exampleUrl: "https://cloudflare.com",
      quickFills: [
        { label: "https://stripe.com/privacy", url: "https://stripe.com/privacy" },
        { label: "https://httpbin.org", url: "https://httpbin.org" },
      ],
      highlights: ["Turnstile bypass", "Self-healing selectors", "curl_cffi TLS stealth"],
    },
    {
      id: "scrapy" as const,
      label: "Scrapy",
      tag: "Industrial",
      icon: Boxes,
      color: "text-cyan-400",
      badge: scrapyStatus.installed ? `Installed v${scrapyStatus.version || "2.19.0"}` : "Python Package",
      badgeColor: scrapyStatus.installed
        ? "bg-cyan-500/10 text-cyan-400 border-cyan-500/30"
        : "bg-orange/10 text-orange border-orange/30",
      title: "Scrapy Industrial Spider Framework",
      desc: (
        <>
          Industry-standard open-source web scraping framework. Features high-throughput asynchronous network handling, XPath &amp; CSS query parsers, and custom request pipelines.
        </>
      ),
      exampleUrl: "https://stripe.com",
      quickFills: [
        { label: "https://stripe.com", url: "https://stripe.com" },
        { label: "https://httpbin.org/get", url: "https://httpbin.org/get" },
      ],
      highlights: ["XPath & CSS extraction", "Twisted async engine", "Robust HTTP pipelines"],
    },
    {
      id: "crawlee" as const,
      label: "Crawlee",
      tag: "Apify",
      icon: Cpu,
      color: "text-blue-400",
      badge: crawleeStatus.installed ? `Installed v${crawleeStatus.version || "3.18.2"}` : "Node & Python",
      badgeColor: crawleeStatus.installed
        ? "bg-blue-500/10 text-blue-400 border-blue-500/30"
        : "bg-orange/10 text-orange border-orange/30",
      title: "Crawlee Production Web Scraping (by Apify)",
      desc: (
        <>
          Full-featured web scraping and browser automation library by Apify. Ships with <code className="rounded bg-canvas px-1 py-0.5 font-mono text-[10.5px] text-ink">got-scraping</code> TLS browser fingerprint emulation, proxy management, and automatic request queue management.
        </>
      ),
      exampleUrl: "https://example.com",
      quickFills: [
        { label: "https://example.com", url: "https://example.com" },
        { label: "https://httpbin.org/get", url: "https://httpbin.org/get" },
      ],
      highlights: ["TLS browser fingerprinting", "Request queueing", "Proxy & session pools"],
    },
    {
      id: "playwright" as const,
      label: "Playwright",
      tag: "Headless",
      icon: Layers,
      color: "text-emerald-400",
      badge: "Headless Chromium",
      badgeColor: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
      title: "Playwright Headless Chromium Engine",
      desc: (
        <>
          Full browser automation with interactive form authentication, cookie preservation, multi-tab exploration, and complete JavaScript DOM execution for SPAs.
        </>
      ),
      exampleUrl: "https://app.example.com/login",
      quickFills: [
        { label: "https://stripe.com/login", url: "https://stripe.com/login" },
        { label: "https://github.com/login", url: "https://github.com/login" },
      ],
      highlights: ["Full client JS execution", "Form sign-in automation", "Cookie harvesting"],
    },
    {
      id: "firecrawl" as const,
      label: "Firecrawl",
      tag: "Cloud",
      icon: Cloud,
      color: "text-amber-400",
      badge: "Cloud API",
      badgeColor: "bg-amber-500/10 text-amber-400 border-amber-500/30",
      title: "Firecrawl Cloud Intelligence API",
      desc: (
        <>
          Managed cloud scraping service offering deep site mapping (<code className="rounded bg-canvas px-1 py-0.5 font-mono text-[10px] text-ink">/map</code>) and clean markdown document synthesis (<code className="rounded bg-canvas px-1 py-0.5 font-mono text-[10px] text-ink">/scrape</code>).
        </>
      ),
      exampleUrl: "https://stripe.com",
      quickFills: [
        { label: "https://stripe.com", url: "https://stripe.com" },
        { label: "https://news.ycombinator.com", url: "https://news.ycombinator.com" },
      ],
      highlights: ["Site-wide /map", "Clean markdown output", "Cloud proxies"],
    },
    {
      id: "local" as const,
      label: "In-Browser Local",
      icon: Database,
      color: "text-green",
      badge: "Zero Cloud Leakage",
      badgeColor: "bg-green/10 text-green border-green/30",
      title: "Local Network IP or Localhost (In-Browser)",
      desc: (
        <>
          Audited directly inside your local browser window. Inspects internal servers (<code className="rounded bg-canvas px-1 py-0.5 font-mono text-[10.5px] text-ink">192.168.1.50:3000</code>) and localhost with <strong>zero cloud data leakage</strong>.
        </>
      ),
      exampleUrl: "http://localhost:8080",
      quickFills: [
        { label: "http://localhost:8080", url: "http://localhost:8080" },
        { label: "http://192.168.1.50:3000", url: "http://192.168.1.50:3000" },
      ],
      highlights: ["Zero outbound transmission", "Intranet access", "Local dev support"],
    },
  ];

  const current = (providers.find((p) => p.id === selectedProvider) ?? providers[0])!;

  return (
    <div className="rounded-control border border-line bg-field/40 p-3.5 space-y-3 shadow-hairline">
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex size-5 items-center justify-center rounded-chip bg-accent-tint text-accent">
            <Sparkles className="size-3" />
          </div>
          <span className="font-mono text-xs font-semibold text-ink">
            Web Crawler Provider &amp; Engine Selection
          </span>
        </div>
        <span className="font-mono text-[10.5px] text-ink-3 truncate hidden sm:inline">
          Select crawler engine below or click any quick fill
        </span>
      </div>

      {/* Segmented Provider Tabs Strip - All in one line */}
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar flex-nowrap rounded-control border border-line bg-surface p-1 shadow-hairline">
        {providers.map((p) => {
          const isSelected = selectedProvider === p.id;
          const Icon = p.icon;
          const isInstalled =
            p.id === "scrapling"
              ? scraplingStatus.installed
              : p.id === "scrapy"
                ? scrapyStatus.installed
                : p.id === "crawlee"
                  ? crawleeStatus.installed
                  : true;

          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectProvider(p.id)}
              className={`inline-flex items-center gap-1.5 rounded-chip px-2.5 py-1 font-mono text-[11px] sm:text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                isSelected
                  ? "bg-accent text-white shadow-btn"
                  : "text-ink-2 hover:bg-hover hover:text-ink"
              }`}
            >
              <Icon className={`size-3.5 shrink-0 ${isSelected ? "text-white" : p.color}`} />
              <span>{p.label}</span>
              {"tag" in p && p.tag && (
                <span className={`text-[10px] font-normal ${isSelected ? "text-white/80" : "text-ink-3"} hidden 2xl:inline`}>
                  ({p.tag})
                </span>
              )}
              {isInstalled && (p.id === "scrapling" || p.id === "scrapy" || p.id === "crawlee") && (
                <span className="ml-0.5 size-1.5 rounded-full bg-emerald-400 shrink-0" title={`${p.label} installed`} />
              )}
            </button>
          );
        })}
      </div>

      {/* Active Provider Cards (Matching screenshot layout) */}
      <div className="grid gap-2.5 sm:grid-cols-2 text-[11.5px]">
        {/* Card 1: Selected Provider Details */}
        <div className="rounded-control border border-line bg-surface p-3 space-y-2 shadow-hairline">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-semibold text-ink">
              <current.icon className={`size-3.5 ${current.color}`} />
              <span>{current.title}</span>
            </div>
            <span className={`inline-flex items-center gap-1 rounded-chip border px-2 py-0.5 font-mono text-[10px] font-semibold ${current.badgeColor}`}>
              <CheckCircle2 className="size-2.5" />
              <span>{current.badge}</span>
            </span>
          </div>

          <p className="text-ink-3 leading-relaxed text-[11px]">
            {current.desc}
          </p>

          {/* Feature Badges */}
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {current.highlights.map((h) => (
              <span
                key={h}
                className="rounded-chip border border-line bg-field/60 px-1.5 py-0.5 font-mono text-[10px] text-ink-2"
              >
                ✓ {h}
              </span>
            ))}
          </div>

          {/* Quick Fills */}
          <div className="pt-1 flex flex-wrap items-center gap-1.5 font-mono text-[10.5px] border-t border-line/60">
            <span className="text-ink-3">Quick fill:</span>
            {current.quickFills.map((qf) => (
              <button
                key={qf.url}
                type="button"
                onClick={() => onQuickFillUrl(qf.url)}
                className="inline-flex items-center gap-1 rounded-chip border border-line bg-field/60 hover:bg-hover px-1.5 py-0.5 text-ink-2 hover:text-ink transition-colors cursor-pointer"
              >
                <current.icon className={`size-2.5 ${current.color}`} />
                <span>{qf.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Card 2: Interactive In-Project Installer & Control for Scrapling, Scrapy, or Crawlee */}
        {selectedProvider === "scrapling" ? (
          <div className="rounded-control border border-purple-500/30 bg-surface p-3 space-y-2 shadow-hairline">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-semibold text-ink">
                <Terminal className="size-3.5 text-purple-400" />
                <span>Install Scrapling Inside Project</span>
              </div>
              <span className={`inline-flex items-center gap-1 rounded-chip border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                scraplingStatus.installed
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                  : "bg-orange/10 text-orange border-orange/30"
              }`}>
                {scraplingStatus.installed ? (
                  <>
                    <CheckCircle2 className="size-2.5 text-emerald-400" />
                    <span>Installed (v{scraplingStatus.version || "0.5"})</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="size-2.5 text-orange" />
                    <span>Not Installed</span>
                  </>
                )}
              </span>
            </div>

            <p className="text-ink-3 leading-relaxed text-[11px]">
              Scrapling installs with stealth fetchers (<code className="rounded bg-canvas px-1 py-0.5 font-mono text-[10.5px] text-ink">curl_cffi</code>, <code className="rounded bg-canvas px-1 py-0.5 font-mono text-[10.5px] text-ink">patchright</code>, <code className="rounded bg-canvas px-1 py-0.5 font-mono text-[10.5px] text-ink">browserforge</code>) to evade Cloudflare Turnstile.
            </p>

            <div className="flex items-center justify-between gap-2 rounded-control border border-line bg-canvas p-1.5 font-mono text-[10.5px] text-ink">
              <code className="text-purple-300 truncate">pip install "scrapling[fetchers]"</code>
              <button
                type="button"
                onClick={() => handleCopyCommand('pip install "scrapling[fetchers]"', "scrapling")}
                className="flex items-center gap-1 rounded-chip border border-line bg-surface hover:bg-hover px-1.5 py-0.5 text-ink-2 hover:text-ink transition-colors cursor-pointer shrink-0"
              >
                {copiedCmd === "scrapling" ? <Check className="size-3 text-emerald-400" /> : <Copy className="size-3" />}
                <span>{copiedCmd === "scrapling" ? "Copied" : "Copy"}</span>
              </button>
            </div>

            <div className="pt-1 flex flex-wrap items-center gap-2 border-t border-line/60">
              <button
                type="button"
                disabled={isInstalling}
                onClick={handleInstallScrapling}
                className="inline-flex items-center gap-1.5 rounded-chip border border-purple-500/40 bg-purple-500/10 text-purple-300 hover:bg-purple-500/20 px-2.5 py-1 text-xs font-semibold shadow-hairline cursor-pointer transition-all disabled:opacity-60"
              >
                {isInstalling ? (
                  <>
                    <Loader2 className="size-3 animate-spin text-purple-300" />
                    <span>Installing Scrapling…</span>
                  </>
                ) : (
                  <>
                    <Download className="size-3 text-purple-300" />
                    <span>{scraplingStatus.installed ? "Reinstall / Update Scrapling" : "Install Scrapling inside project"}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={isTesting || !scraplingStatus.installed}
                onClick={() => handleTestEngine("scrapling")}
                className="inline-flex items-center gap-1 rounded-chip border border-line bg-field/80 hover:bg-hover px-2 py-1 text-xs font-mono text-ink-2 hover:text-ink transition-colors cursor-pointer disabled:opacity-50"
              >
                {isTesting ? <Loader2 className="size-3 animate-spin text-accent" /> : <Play className="size-3 text-accent" />}
                <span>Test Fetch</span>
              </button>
            </div>
          </div>
        ) : selectedProvider === "scrapy" ? (
          <div className="rounded-control border border-cyan-500/30 bg-surface p-3 space-y-2 shadow-hairline">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-semibold text-ink">
                <Boxes className="size-3.5 text-cyan-400" />
                <span>Install Scrapy Inside Project</span>
              </div>
              <span className={`inline-flex items-center gap-1 rounded-chip border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                scrapyStatus.installed
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                  : "bg-orange/10 text-orange border-orange/30"
              }`}>
                {scrapyStatus.installed ? (
                  <>
                    <CheckCircle2 className="size-2.5 text-emerald-400" />
                    <span>Installed (v{scrapyStatus.version || "2.19.0"})</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="size-2.5 text-orange" />
                    <span>Not Installed</span>
                  </>
                )}
              </span>
            </div>

            <p className="text-ink-3 leading-relaxed text-[11px]">
              Scrapy installs with <code className="rounded bg-canvas px-1 py-0.5 font-mono text-[10.5px] text-ink">Twisted</code> async networking, <code className="rounded bg-canvas px-1 py-0.5 font-mono text-[10.5px] text-ink">parsel</code>, and <code className="rounded bg-canvas px-1 py-0.5 font-mono text-[10.5px] text-ink">w3lib</code> for large-scale data extraction pipelines.
            </p>

            <div className="flex items-center justify-between gap-2 rounded-control border border-line bg-canvas p-1.5 font-mono text-[10.5px] text-ink">
              <code className="text-cyan-300 truncate">pip install scrapy</code>
              <button
                type="button"
                onClick={() => handleCopyCommand("pip install scrapy", "scrapy")}
                className="flex items-center gap-1 rounded-chip border border-line bg-surface hover:bg-hover px-1.5 py-0.5 text-ink-2 hover:text-ink transition-colors cursor-pointer shrink-0"
              >
                {copiedCmd === "scrapy" ? <Check className="size-3 text-emerald-400" /> : <Copy className="size-3" />}
                <span>{copiedCmd === "scrapy" ? "Copied" : "Copy"}</span>
              </button>
            </div>

            <div className="pt-1 flex flex-wrap items-center gap-2 border-t border-line/60">
              <button
                type="button"
                disabled={isInstalling}
                onClick={handleInstallScrapy}
                className="inline-flex items-center gap-1.5 rounded-chip border border-cyan-500/40 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20 px-2.5 py-1 text-xs font-semibold shadow-hairline cursor-pointer transition-all disabled:opacity-60"
              >
                {isInstalling ? (
                  <>
                    <Loader2 className="size-3 animate-spin text-cyan-300" />
                    <span>Installing Scrapy…</span>
                  </>
                ) : (
                  <>
                    <Download className="size-3 text-cyan-300" />
                    <span>{scrapyStatus.installed ? "Reinstall / Update Scrapy" : "Install Scrapy inside project"}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={isTesting || !scrapyStatus.installed}
                onClick={() => handleTestEngine("scrapy")}
                className="inline-flex items-center gap-1 rounded-chip border border-line bg-field/80 hover:bg-hover px-2 py-1 text-xs font-mono text-ink-2 hover:text-ink transition-colors cursor-pointer disabled:opacity-50"
              >
                {isTesting ? <Loader2 className="size-3 animate-spin text-accent" /> : <Play className="size-3 text-accent" />}
                <span>Test Fetch</span>
              </button>
            </div>
          </div>
        ) : selectedProvider === "crawlee" ? (
          <div className="rounded-control border border-blue-500/30 bg-surface p-3 space-y-2 shadow-hairline">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-semibold text-ink">
                <Cpu className="size-3.5 text-blue-400" />
                <span>Install Crawlee Inside Project</span>
              </div>
              <span className={`inline-flex items-center gap-1 rounded-chip border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                crawleeStatus.installed
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                  : "bg-orange/10 text-orange border-orange/30"
              }`}>
                {crawleeStatus.installed ? (
                  <>
                    <CheckCircle2 className="size-2.5 text-emerald-400" />
                    <span>Installed (v{crawleeStatus.version || "3.18.2"})</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="size-2.5 text-orange" />
                    <span>Not Installed</span>
                  </>
                )}
              </span>
            </div>

            <p className="text-ink-3 leading-relaxed text-[11px]">
              Crawlee installs via Node.js (<code className="rounded bg-canvas px-1 py-0.5 font-mono text-[10.5px] text-ink">npm i crawlee</code>) and Python (<code className="rounded bg-canvas px-1 py-0.5 font-mono text-[10.5px] text-ink">pip install crawlee</code>) for native in-process high-throughput scraping.
            </p>

            <div className="flex items-center justify-between gap-2 rounded-control border border-line bg-canvas p-1.5 font-mono text-[10.5px] text-ink">
              <code className="text-blue-300 truncate">npm install crawlee</code>
              <button
                type="button"
                onClick={() => handleCopyCommand("npm install crawlee", "crawlee")}
                className="flex items-center gap-1 rounded-chip border border-line bg-surface hover:bg-hover px-1.5 py-0.5 text-ink-2 hover:text-ink transition-colors cursor-pointer shrink-0"
              >
                {copiedCmd === "crawlee" ? <Check className="size-3 text-emerald-400" /> : <Copy className="size-3" />}
                <span>{copiedCmd === "crawlee" ? "Copied" : "Copy"}</span>
              </button>
            </div>

            <div className="pt-1 flex flex-wrap items-center gap-2 border-t border-line/60">
              <button
                type="button"
                disabled={isInstalling}
                onClick={handleInstallCrawlee}
                className="inline-flex items-center gap-1.5 rounded-chip border border-blue-500/40 bg-blue-500/10 text-blue-300 hover:bg-blue-500/20 px-2.5 py-1 text-xs font-semibold shadow-hairline cursor-pointer transition-all disabled:opacity-60"
              >
                {isInstalling ? (
                  <>
                    <Loader2 className="size-3 animate-spin text-blue-300" />
                    <span>Installing Crawlee…</span>
                  </>
                ) : (
                  <>
                    <Download className="size-3 text-blue-300" />
                    <span>{crawleeStatus.installed ? "Reinstall / Update Crawlee" : "Install Crawlee inside project"}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={isTesting || !crawleeStatus.installed}
                onClick={() => handleTestEngine("crawlee")}
                className="inline-flex items-center gap-1 rounded-chip border border-line bg-field/80 hover:bg-hover px-2 py-1 text-xs font-mono text-ink-2 hover:text-ink transition-colors cursor-pointer disabled:opacity-50"
              >
                {isTesting ? <Loader2 className="size-3 animate-spin text-accent" /> : <Play className="size-3 text-accent" />}
                <span>Test Fetch</span>
              </button>
            </div>
          </div>
        ) : (
          /* Companion Card: Alternative / Complementary Engine Preview (Local vs Public) */
          <div className="rounded-control border border-line bg-surface p-3 space-y-2 shadow-hairline">
            <div className="flex items-center gap-1.5 font-semibold text-ink">
              <Database className="size-3.5 text-green" />
              <span>Local Network IP or Localhost</span>
            </div>
            <p className="text-ink-3 leading-relaxed text-[11px]">
              Intranet IP with port: <code className="rounded bg-canvas px-1.5 py-0.5 font-mono text-[10.5px] text-ink">http://192.168.1.50:3000</code> or localhost. Crawled directly in-browser with <strong>zero cloud leakage</strong>.
            </p>
            <div className="pt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
              <span className="text-ink-3">Quick fill:</span>
              <button
                type="button"
                onClick={() => {
                  onSelectProvider("local");
                  onQuickFillUrl("http://localhost:8080");
                }}
                className="inline-flex items-center gap-1 rounded-chip border border-line bg-field/60 hover:bg-hover px-1.5 py-0.5 text-ink-2 hover:text-ink transition-colors cursor-pointer"
              >
                <Database className="size-2.5 text-green" />
                <span>http://localhost:8080</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectProvider("local");
                  onQuickFillUrl("http://192.168.1.50:3000");
                }}
                className="inline-flex items-center gap-1 rounded-chip border border-line bg-field/60 hover:bg-hover px-1.5 py-0.5 text-ink-2 hover:text-ink transition-colors cursor-pointer"
              >
                <Database className="size-2.5 text-green" />
                <span>http://192.168.1.50:3000</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
