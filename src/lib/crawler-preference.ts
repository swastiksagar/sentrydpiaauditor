import { useState, useEffect } from "react";
import type { CrawlerProviderType } from "@/components/CrawlerProviderTabs";

export const CRAWLER_STORAGE_KEY = "sentry_crawler_provider";
export const CRAWLER_CHANGE_EVENT = "sentry:crawler-changed";

export interface CrawlerMeta {
  id: CrawlerProviderType;
  label: string;
  tag: string;
  badge: string;
  badgeBg: string;
  color: string;
  shortDesc: string;
  fullDesc: string;
  highlights: string[];
  command?: string;
  packageType?: "python" | "node" | "builtin" | "cloud" | "browser";
}

export const CRAWLER_ENGINES_METADATA: CrawlerMeta[] = [
  {
    id: "sentry",
    label: "Sentry Native",
    tag: "Built-in",
    badge: "Built-in · 45x Concurrency",
    badgeBg: "bg-accent-tint/40 text-accent border-accent/30",
    color: "text-accent",
    shortDesc: "High-speed multi-threaded Node.js crawler with automatic 45-concurrent pipeline and DPIA policy mining.",
    fullDesc:
      "Native zero-setup crawler built directly into Sentry DPIA. Automatically discovers sitemaps, client-side router links, and prioritizes privacy policies and terms with 45 concurrent requests.",
    highlights: ["Zero setup", "45x Concurrency", "Automated sitemap mining", "DPIA ranking"],
    packageType: "builtin",
  },
  {
    id: "scrapling",
    label: "Scrapling",
    tag: "Stealth",
    badge: "Python Package",
    badgeBg: "bg-purple-500/10 text-purple-400 border-purple-500/30",
    color: "text-purple-400",
    shortDesc: "Undetected stealth Python crawler with adaptive self-healing selectors and Cloudflare Turnstile bypass.",
    fullDesc:
      "Anti-detection web scraping framework designed to evade bot protection (Cloudflare Turnstile, DataDome). Features adaptive resilient selectors and TLS fingerprint impersonation.",
    highlights: ["Turnstile bypass", "Self-healing selectors", "curl_cffi TLS stealth", "Python in-project"],
    command: 'pip install "scrapling[fetchers]"',
    packageType: "python",
  },
  {
    id: "scrapy",
    label: "Scrapy",
    tag: "Industrial",
    badge: "Python Package",
    badgeBg: "bg-cyan-500/10 text-cyan-400 border-cyan-500/30",
    color: "text-cyan-400",
    shortDesc: "Industry-standard open-source scraping spider framework with Twisted async pipelines and XPath/CSS parsing.",
    fullDesc:
      "Large-scale asynchronous scraping framework backed by Twisted. Excels at extracting thousands of structured pages rapidly using XPath and CSS selector engines.",
    highlights: ["XPath & CSS extraction", "Twisted async engine", "Robust data pipelines", "Python in-project"],
    command: "pip install scrapy",
    packageType: "python",
  },
  {
    id: "crawlee",
    label: "Crawlee",
    tag: "Apify",
    badge: "Node & Python",
    badgeBg: "bg-blue-500/10 text-blue-400 border-blue-500/30",
    color: "text-blue-400",
    shortDesc: "Production-grade Apify scraping framework with got-scraping TLS browser fingerprint emulation.",
    fullDesc:
      "Full-featured web scraping and browser automation library by Apify. Ships with got-scraping TLS browser fingerprint emulation, proxy management, and automatic request queue management.",
    highlights: ["TLS browser fingerprints", "got-scraping engine", "Proxy session pools", "Node.js in-project"],
    command: "npm install crawlee",
    packageType: "node",
  },
  {
    id: "playwright",
    label: "Playwright Headless",
    tag: "Headless",
    badge: "Headless Chromium",
    badgeBg: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
    color: "text-emerald-400",
    shortDesc: "Full browser automation with interactive form authentication, cookie preservation, and client-side JS DOM execution.",
    fullDesc:
      "Headless Chromium engine capable of navigating complex Single Page Applications (React, Vue, Angular), submitting login credentials, and capturing authenticated application state.",
    highlights: ["Full client JS execution", "Form sign-in automation", "Cookie harvesting", "SPA DOM execution"],
    packageType: "browser",
  },
  {
    id: "firecrawl",
    label: "Firecrawl Cloud",
    tag: "Cloud",
    badge: "Cloud API",
    badgeBg: "bg-amber-500/10 text-amber-400 border-amber-500/30",
    color: "text-amber-400",
    shortDesc: "Managed cloud scraping service offering deep site mapping (/map) and clean markdown document synthesis.",
    fullDesc:
      "Cloud-based crawler API that converts web pages directly into LLM-ready clean markdown. Useful for complex enterprise sites with heavy anti-scraping protections.",
    highlights: ["Site-wide /map", "Clean markdown output", "Cloud proxies", "Zero local overhead"],
    packageType: "cloud",
  },
  {
    id: "local",
    label: "In-Browser Local",
    tag: "Local",
    badge: "Zero Cloud Leakage",
    badgeBg: "bg-green/10 text-green border-green/30",
    color: "text-green",
    shortDesc: "Zero-cloud-leakage scanner that runs directly in your local browser to inspect localhost and intranet IP addresses.",
    fullDesc:
      "Audits internal servers (e.g. 192.168.1.50:3000) and localhost development environments directly from your browser sandbox without transmitting internal network data to any cloud service.",
    highlights: ["Zero outbound transmission", "Intranet LAN access", "Local dev support", "Browser sandbox"],
    packageType: "browser",
  },
];

export function getSavedCrawlerPreference(): CrawlerProviderType {
  if (typeof window === "undefined") return "sentry";
  try {
    const val = localStorage.getItem(CRAWLER_STORAGE_KEY);
    if (
      val === "sentry" ||
      val === "scrapling" ||
      val === "scrapy" ||
      val === "crawlee" ||
      val === "playwright" ||
      val === "firecrawl" ||
      val === "local"
    ) {
      return val;
    }
  } catch {}
  return "sentry";
}

export function saveCrawlerPreference(provider: CrawlerProviderType): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(CRAWLER_STORAGE_KEY, provider);
    window.dispatchEvent(new CustomEvent(CRAWLER_CHANGE_EVENT, { detail: provider }));
  } catch {}
}

export function useCrawlerPreference(): [
  CrawlerProviderType,
  (provider: CrawlerProviderType) => void,
] {
  const [current, setCurrent] = useState<CrawlerProviderType>(getSavedCrawlerPreference);

  useEffect(() => {
    setCurrent(getSavedCrawlerPreference());

    const handler = (event: Event) => {
      const custom = event as CustomEvent<CrawlerProviderType>;
      if (custom.detail) {
        setCurrent(custom.detail);
      } else {
        setCurrent(getSavedCrawlerPreference());
      }
    };

    window.addEventListener(CRAWLER_CHANGE_EVENT, handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener(CRAWLER_CHANGE_EVENT, handler);
      window.removeEventListener("storage", handler);
    };
  }, []);

  const update = (provider: CrawlerProviderType) => {
    setCurrent(provider);
    saveCrawlerPreference(provider);
  };

  return [current, update];
}
