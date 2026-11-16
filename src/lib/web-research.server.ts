import { stripHtml, pageTitle } from "@/lib/crawl-shared";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

async function timedFetch(url: string, timeoutMs: number, headers: Record<string, string> = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      redirect: "follow",
      signal: controller.signal,
      headers: { "User-Agent": UA, Accept: "text/html,*/*", ...headers },
    });
  } finally {
    clearTimeout(timer);
  }
}

function decodeDuckLink(href: string) {
  try {
    const url = new URL(href, "https://duckduckgo.com");
    const target = url.searchParams.get("uddg");
    const decoded = target ? decodeURIComponent(target) : url.toString();
    const final = new URL(decoded);
    if (!/^https?:$/.test(final.protocol)) return null;
    if (/duckduckgo\.com|google\.com\/search|bing\.com\/search/i.test(final.host + final.pathname))
      return null;
    return final.toString();
  } catch {
    return null;
  }
}

const SEARCH_HOSTS = /(duckduckgo|google|bing|brave|mojeek|yahoo|ecosia|startpage|yandex)\./i;

function directLink(href: string) {
  try {
    const final = new URL(href.replace(/&amp;/g, "&"));
    if (!/^https?:$/.test(final.protocol)) return null;
    if (SEARCH_HOSTS.test(final.host)) return null;
    if (/\.(png|jpe?g|gif|svg|webp|ico|css|js|woff2?|webmanifest)$/i.test(final.pathname))
      return null;
    final.hash = "";
    return final.toString();
  } catch {
    return null;
  }
}

/** Pages whose address suggests they actually discuss data protection matters. */
const RELEVANT_PATH =
  /(privacy|policy|policies|legal|terms|cookie|gdpr|dpa|data-protection|dataprotection|processing|subprocessor|sub-processor|retention|security|trust|compliance|consent|disclosure|rights|transfer)/i;

/** Obvious navigation / marketing pages that never carry evidence. */
const JUNK_PATH =
  /(\/(cabs|flights|hotels|bus-tickets|railways|holidays|offers|deals|careers|blog|news|login|signup)\/?$)/i;

function rank(url: string) {
  try {
    const parsed = new URL(url);
    let score = 0;
    if (RELEVANT_PATH.test(parsed.pathname)) score += 10;
    if (JUNK_PATH.test(parsed.pathname)) score -= 8;
    if (parsed.pathname === "/" || parsed.pathname === "") score -= 4;
    score -= Math.min(parsed.pathname.length / 120, 2);
    return score;
  } catch {
    return -10;
  }
}

/** Public web search used only to fill gaps the site's own pages did not answer. */
export async function searchWeb(query: string, limit = 6): Promise<string[]> {
  const endpoints = [
    `https://search.brave.com/search?q=${encodeURIComponent(query)}`,
    `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`,
    `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(query)}`,
    `https://search.marcia.workers.dev/?q=${encodeURIComponent(query)}`,
  ];
  const found = new Set<string>();
  for (const endpoint of endpoints) {
    try {
      const response = await timedFetch(endpoint, 12_000);
      if (!response.ok) continue;
      const html = await response.text();
      for (const match of html.matchAll(/href\s*=\s*["']([^"']+)["']/gi)) {
        const raw = match[1] ?? "";
        const link = raw.includes("uddg=")
          ? decodeDuckLink(raw)
          : raw.startsWith("http")
            ? directLink(raw)
            : null;
        if (link) found.add(link);
      }
      if (found.size) break;
    } catch {
      // try the next endpoint
    }
  }
  return [...found].sort((a, b) => rank(b) - rank(a)).slice(0, limit);
}

export type ResearchPage = { url: string; title: string; text: string };

export async function readExternal(url: string): Promise<ResearchPage | null> {
  try {
    const response = await timedFetch(url, 15_000);
    if (response.ok) {
      const type = response.headers.get("content-type") ?? "";
      if (/text\/html|text\/plain|application\/xhtml/i.test(type)) {
        const html = (await response.text()).slice(0, 500_000);
        const text = stripHtml(html);
        if (text.length >= 150)
          return { url, title: pageTitle(html) || url, text: text.slice(0, 25_000) };
      }
    }
  } catch {
    // fall through to the rendered read
  }
  // Plain reading failed or returned a JavaScript shell — try the hosted browser.
  try {
    const { renderedPageContent, thoroughScanAvailable } = await import("@/lib/firecrawl.server");
    if (!thoroughScanAvailable()) return null;
    const rendered = await renderedPageContent(url);
    const text = (rendered?.markdown ?? "").trim();
    if (text.length >= 150)
      return { url, title: rendered?.title || url, text: text.slice(0, 25_000) };
  } catch {
    // give up on this page
  }
  return null;
}

/**
 * Searches the open web for the listed topics about a target and returns the
 * readable text of the pages found, each labelled with its source address.
 * Used only as a clearly marked supplement when the crawl left gaps.
 */
export async function researchGaps(
  target: string,
  topics: string[],
  maxPages = 12,
): Promise<{ text: string; pages: ResearchPage[]; queries: string[]; candidates: number }> {
  const queries = [...new Set(topics.map((topic) => topic.trim()).filter(Boolean))]
    .slice(0, 8)
    .map((topic) => `${target} ${topic}`);

  const candidates = new Set<string>();
  const searches = await Promise.all(queries.map((query) => searchWeb(query, 6).catch(() => [])));
  for (const list of searches) for (const url of list) candidates.add(url);

  const ordered = [...candidates].sort((a, b) => rank(b) - rank(a)).slice(0, maxPages * 2);
  const pages: ResearchPage[] = [];
  for (let index = 0; index < ordered.length && pages.length < maxPages; index += 4) {
    const batch = await Promise.all(
      ordered.slice(index, index + 4).map((url) => readExternal(url)),
    );
    for (const page of batch) {
      if (page && pages.length < maxPages) pages.push(page);
    }
  }

  if (!pages.length) return { text: "", pages, queries, candidates: candidates.size };

  const text = [
    "",
    "===== PUBLIC WEB RESEARCH (sources found outside the crawl) =====",
    `Searched on ${new Date().toISOString()} for: ${queries.join(" | ")}`,
    "These pages were not part of the crawled set. Evidence taken from them must be classified as Partially Evidenced or Not Publicly Verifiable and must cite the exact address below.",
    ...pages.map((page) => `### EXTERNAL SOURCE: ${page.title}\nURL: ${page.url}\n${page.text}`),
  ].join("\n\n");

  return { text, pages, queries, candidates: candidates.size };
}
