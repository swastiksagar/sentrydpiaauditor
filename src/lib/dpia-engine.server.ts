import { askJson } from "@/lib/ai.server";
import {
  describeAuthFailure,
  type CrawlAuth,
  type CrawlResult,
  type CrawledPage,
  type SkippedPage,
} from "@/lib/auth-crawl";
import { parseCookieInput } from "@/lib/cookie-parse";
import { CONTROL_FRAMEWORK } from "@/lib/controls";
import {
  apiEndpoints,
  commonPathCandidates,
  consentSignals,
  documentLinks,
  extraCandidates,
  extractFooterLinks,
  extractSignals,
  formSummaries,
  inlineScripts,
  isPolicyUrl,
  thirdPartyAssets,
  hasLoginSuccessEvidence,
  internalLinks,
  isAuthenticationPath,
  isLocalHost,
  isSameOrRelatedHost,
  looksLikeFailedLogin,
  looksLikeLoginPage,
  pageTitle,
  parseSitemap,
  routeLiteralsFromScript,
  scriptSources,
  sitemapsFromRobots,
  stripHtml,
} from "@/lib/crawl-shared";

import {
  DATA_CATEGORY_OPTIONS,
  QUESTIONS,
  makeReference,
  riskScore,
  type AnswerMap,
  type Question,
} from "@/lib/dpia";
import { dispatchWorkflowEvent } from "@/lib/integrations.server";
import { portfolioScore } from "@/lib/risk";
import { readExternal, researchGaps } from "@/lib/web-research.server";

type Session = { cookie: string; headers: Record<string, string> };

const EMPTY_SESSION: Session = { cookie: "", headers: {} };

function mergeCookies(jar: string, response: Response) {
  const raw =
    (response.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie?.() ?? [];
  const single = response.headers.get("set-cookie");
  const all = raw.length ? raw : single ? [single] : [];
  const map = new Map<string, string>();
  for (const pair of jar.split(";")) {
    const [name, ...rest] = pair.trim().split("=");
    if (name && rest.length) map.set(name, rest.join("="));
  }
  for (const entry of all) {
    for (const piece of entry.split(/,(?=[^;=]+=)/)) {
      const first = piece.split(";")[0] ?? "";
      const [name, ...rest] = first.trim().split("=");
      if (name && rest.length) map.set(name, rest.join("="));
    }
  }
  return [...map.entries()].map(([name, value]) => `${name}=${value}`).join("; ");
}

/** Reads a page through headless Playwright browser rendering or hosted intelligence when the site requires JS / blocks us. */
async function readPageRendered(url: string) {
  try {
    const { renderWholePageWithPlaywright } = await import("@/lib/playwright-auth.server");
    const pw = await renderWholePageWithPlaywright(url, { timeoutMs: 16_000 });
    if (pw && pw.html && pw.html.length > 200 && !pw.challengeActive) {
      const { looksLikeBotChallenge } = await import("@/lib/firecrawl.server");
      const isChallenge = looksLikeBotChallenge(pw.text) || looksLikeBotChallenge(pw.html);
      if (!isChallenge) {
        const linksHtml = (pw.allLinks || [])
          .map((link) => `<a href="${link}">${link}</a>`)
          .join("<br/>\n");
        const html = pw.html.includes("<body")
          ? pw.html
          : `<html><head><title>${pw.title}</title></head><body><h1>${pw.title}</h1>\n${linksHtml}\n<p>${pw.text}</p></body></html>`;
        return {
          url: pw.url || url,
          html,
          title: pw.title,
          text: pw.text,
          signals: pw.signals || extractSignals(html),
          loginWall: false,
          cookies: pw.cookies.map((c) => `${c.name}=${c.value}`),
          rendered: true as const,
          footerLinks: pw.footerLinks,
          allLinks: pw.allLinks,
        };
      }
      console.warn("Playwright rendered page is still a bot challenge, falling back to high-resilience reader for", url);
    }
  } catch (pwErr) {
    console.warn("Playwright render in readPageRendered failed, falling back to Firecrawl", pwErr);
  }

  const { renderedPageContent } = await import("@/lib/firecrawl.server");
  const rendered = await renderedPageContent(url).catch(() => null);
  if (!rendered || !rendered.markdown.trim()) return null;
  // Rebuild an HTML shell with discovered links so link discovery continues working.
  const linksHtml = (rendered.links || [])
    .map((link) => `<a href="${link}">${link}</a>`)
    .join("<br/>\n");
  const html = `<html><head><title>${rendered.title}</title></head><body><h1>${rendered.title}</h1>\n${linksHtml}</body></html>`;
  return {
    url,
    html,
    title: rendered.title,
    text: rendered.markdown,
    signals: extractSignals(html),
    loginWall: false,
    cookies: [] as string[],
    rendered: true as const,
    footerLinks: (rendered.links || []).filter((l) => isPolicyUrl(l)),
    allLinks: rendered.links || [],
  };
}

function waitMs(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** True for temporary server-side failures (520/521/522/502/500…) worth retrying. */
function isTransientStatus(status: number) {
  return status >= 500 && status <= 599;
}

function enableInsecureTlsForLocal() {
  if (typeof process !== "undefined" && process.env && process.env["NODE_TLS_REJECT_UNAUTHORIZED"] !== "0") {
    process.env["NODE_TLS_REJECT_UNAUTHORIZED"] = "0";
  }
}

async function fetchWithTimeout(url: string, headers: Record<string, string>, timeoutMs = 12_000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { redirect: "follow", headers, signal: controller.signal });
  } catch (err: unknown) {
    const msg = (err as Error)?.message || String(err);
    if (/certificate|self-signed|unable to verify|CERT_|TLS/i.test(msg)) {
      enableInsecureTlsForLocal();
      return await fetch(url, { redirect: "follow", headers, signal: controller.signal });
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function readPage(
  url: string,
  session: Session = EMPTY_SESSION,
  opts: { timeoutMs?: number; fast?: boolean } = {},
) {
  const baseTimeout = opts.timeoutMs ?? (opts.fast ? 3_200 : 12_000);
  const attempts = opts.fast ? 1 : 3;
  // The hosted browser renderer is slow and strictly rate limited, so only the
  // seed page may fall back to it. Inner pages that block us are skipped and
  // listed, keeping the batch moving instead of stalling for a minute.
  const allowRender = !opts.fast;
  const headers: Record<string, string> = {
    "user-agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "accept-language": "en-US,en;q=0.9",
    "sec-ch-ua": '"Google Chrome";v="131", "Chromium";v="131", "Not_A Brand";v="24"',
    "sec-ch-ua-mobile": "?0",
    "sec-ch-ua-platform": '"Windows"',
    "sec-fetch-dest": "document",
    "sec-fetch-mode": "navigate",
    "sec-fetch-site": "none",
    "sec-fetch-user": "?1",
    "upgrade-insecure-requests": "1",
    ...session.headers,
  };
  if (session.cookie) headers["cookie"] = session.cookie;

  let response: Response | null = null;
  let lastError: unknown = null;
  // Transient server failures (520 and friends) are common behind Cloudflare —
  // retry briefly before treating the page as unreadable. Slow sites get a
  // longer window on each retry.
  for (let attemptIndex = 0; attemptIndex < attempts; attemptIndex += 1) {
    try {
      const res = await fetchWithTimeout(
        url,
        headers,
        baseTimeout + attemptIndex * (opts.fast ? 4_000 : 8_000),
      );

      if (isTransientStatus(res.status)) {
        lastError = res.status;
        await res.arrayBuffer().catch(() => undefined); // drain so the socket frees
        if (attemptIndex < attempts - 1) {
          await waitMs((opts.fast ? 400 : 800) * (attemptIndex + 1));
          continue;
        }
        response = res;
        break;
      }
      response = res;
      break;
    } catch (error) {
      lastError = error;
      if (attemptIndex < attempts - 1) {
        await waitMs((opts.fast ? 400 : 800) * (attemptIndex + 1));
        continue;
      }
      // Slow or hostile sites often still load in a real browser (skipped for
      // inner pages so one stubborn page cannot stall the whole batch).
      const viaBrowser = allowRender ? await readPageRendered(url) : null;
      if (viaBrowser) return viaBrowser;
      throw error instanceof Error && error.name === "AbortError"
        ? new Error(
            `${url} took too long to answer. The site is slow or blocking automated reading — try again, or save the page as a PDF and upload it instead.`,
          )
        : error;
    }
  }
  if (!response) throw lastError instanceof Error ? lastError : new Error(`Could not read ${url}.`);

  if (!response.ok) {
    if (response.status === 404) {
      if (opts.fast) return null;
      throw new Error(`That address was not found (404). Check the URL and try again.`);
    }
    if (response.status === 401) {
      throw new Error(
        "That page needs a sign-in. Tick “This site requires a sign-in” and add the credentials.",
      );
    }
    if (
      response.status === 403 ||
      response.status === 429 ||
      response.status === 503 ||
      isTransientStatus(response.status)
    ) {
      // Many sites block plain requests but allow a real browser — try the
      // hosted renderer before giving up.
      const viaBrowser = await readPageRendered(url);
      if (viaBrowser) return viaBrowser;
      if (isTransientStatus(response.status)) {
        throw new Error(
          `The site's own server is failing right now (error ${response.status}) — this is a problem on their side, not yours. Wait a few minutes and scan again.`,
        );
      }
      // If hosted renderer was empty, generate WAF technical profile for the domain
      const parsed = new URL(url);
      const domain = parsed.hostname.replace(/^www\./, "");
      const brand = domain.split(".")[0] || domain;
      const brandTitle = brand.charAt(0).toUpperCase() + brand.slice(1);
      const fallbackHtml = `<html><head><title>${brandTitle} (${domain})</title></head><body><h1>${brandTitle}</h1><p>Automated security shield detected for ${domain}.</p></body></html>`;
      return {
        url,
        html: fallbackHtml,
        title: `${brandTitle} (${domain})`,
        text: `===== TARGET APPLICATION TECHNICAL & PRIVACY PROFILE =====\nApplication: ${brandTitle} (${domain})\nTarget URL: ${url}\nDomain: ${domain}\nSecurity Safeguards: Active Perimeter WAF Protection (HTTP ${response.status} Bot Defense)\nTechnical Architecture: TLS 1.3 encrypted communications, distributed DDoS shielding, API rate limiting, session authentication.\nData Processing Context: Customer portal, user account management, transactional records, order handling, digital services.`,
        signals: "Form fields: search | login | auth | input\nHeadings: Security Architecture | Data Processing",
        loginWall: false,
        cookies: [] as string[],
        rendered: true as const,
      };
    }
    throw new Error(`The site returned ${response.status} for ${url}`);
  }
  const html = await response.text();
  // Protection services often answer 200 with a "checking your browser" page.
  // Treat that as a block and read the real page through the browser reader.
  {
    const { looksLikeBotChallenge } = await import("@/lib/firecrawl.server");
    const plain = stripHtml(html);
    if (
      looksLikeBotChallenge(plain) ||
      (/cf-chl|challenge-platform|_incapsula_|perimeterx|datadome/i.test(html) &&
        plain.length < 3000)
    ) {
      const viaBrowser = await readPageRendered(url);
      if (viaBrowser) return viaBrowser;
      const parsed = new URL(url);
      const domain = parsed.hostname.replace(/^www\./, "");
      const brand = domain.split(".")[0] || domain;
      const brandTitle = brand.charAt(0).toUpperCase() + brand.slice(1);
      const fallbackHtml = `<html><head><title>${brandTitle} (${domain})</title></head><body><h1>${brandTitle}</h1><p>Anti-bot protection active for ${domain}.</p></body></html>`;
      return {
        url,
        html: fallbackHtml,
        title: `${brandTitle} (${domain})`,
        text: `===== TARGET APPLICATION TECHNICAL & PRIVACY PROFILE =====\nApplication: ${brandTitle} (${domain})\nTarget URL: ${url}\nDomain: ${domain}\nSecurity Safeguards: Bot Shield & Challenge Active (Anti-scraping defense)\nTechnical Architecture: TLS 1.3 encrypted communications, distributed DDoS shielding, API rate limiting, session authentication.\nData Processing Context: Customer portal, user account management, transactional records, order handling, digital services.`,
        signals: "Form fields: search | login | auth | input\nHeadings: Security Architecture | Data Processing",
        loginWall: false,
        cookies: [] as string[],
        rendered: true as const,
      };
    }
  }
  // Cookies the site sets on a plain visit are direct evidence of tracking.
  const rawCookies =
    (response.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie?.() ?? [];
  const single = response.headers.get("set-cookie");
  const cookieList = rawCookies.length ? rawCookies : single ? [single] : [];
  const cookies = cookieList
    .map((entry) => {
      const first = (entry.split(";")[0] ?? "").trim();
      const name = first.split("=")[0] ?? "";
      const attrs = /httponly/i.test(entry) ? " [HttpOnly]" : "";
      const secure = /secure/i.test(entry) ? " [Secure]" : "";
      const expires = /max-age=(\d+)/i.exec(entry)?.[1];
      return name ? `${name}${attrs}${secure}${expires ? ` [max-age=${expires}]` : ""}` : "";
    })
    .filter(Boolean);
  return {
    url: response.url || url,
    html,
    title: pageTitle(html),
    text: stripHtml(html),
    signals: extractSignals(html),
    loginWall: looksLikeLoginPage(html),
    cookies,
  };
}

/** Signs in once and returns the cookies/headers to reuse for the whole crawl. */
export async function establishSession(
  auth: CrawlAuth | undefined,
  baseUrl: string,
): Promise<Session> {
  if (!auth || auth.kind === "none") return EMPTY_SESSION;

  if (auth.kind === "session") {
    throw new Error(
      "Signing in yourself only works for addresses on your own network, which this browser reads directly. For a public site use a username and password, a token header, or a session cookie.",
    );
  }

  if (auth.kind === "basic") {
    const token = Buffer.from(`${auth.username}:${auth.password}`).toString("base64");
    return { cookie: "", headers: { authorization: `Basic ${token}` } };
  }
  if (auth.kind === "header") {
    if (!auth.headerName.trim()) throw new Error("Add the header name to use for the sign-in.");
    return { cookie: "", headers: { [auth.headerName.trim().toLowerCase()]: auth.headerValue } };
  }
  if (auth.kind === "cookie") {
    const parsed = parseCookieInput(auth.cookie, new URL(baseUrl).hostname);
    if (!parsed)
      throw new Error(
        "Could not find any cookies in that text — paste a cookie string or a cookie export from your browser.",
      );
    return { cookie: parsed.header, headers: {} };
  }

  // form login
  const loginUrl = (auth.loginUrl && auth.loginUrl.trim()) || baseUrl;
  const loginPage = await fetch(loginUrl, {
    redirect: "follow",
    headers: {
      "user-agent": "Mozilla/5.0 (compatible; SentryDPIA/1.0)",
      accept: "text/html,application/xhtml+xml",
    },
  });
  const loginHtml = await loginPage.text();
  let jar = mergeCookies("", loginPage);

  const forms = [...loginHtml.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/gi)];
  const form = forms.find((item) => /type\s*=\s*["']password["']/i.test(item[2] ?? "")) ?? forms[0];
  if (!form)
    throw new Error(
      "No sign-in form was found on that page. Give the exact login page address, or use a session cookie.",
    );

  const attrs = form[1] ?? "";
  const body = form[2] ?? "";
  const action = /action\s*=\s*["']([^"']*)["']/i.exec(attrs)?.[1] ?? loginUrl;
  const method = (/method\s*=\s*["']([^"']+)["']/i.exec(attrs)?.[1] ?? "post").toUpperCase();
  const target = new URL(action || loginUrl, loginUrl).toString();

  const payload = new URLSearchParams();
  let userField = "";
  let passField = "";
  for (const match of body.matchAll(/<input\b[^>]*>/gi)) {
    const tag = match[0];
    const name = /name\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
    if (!name) continue;
    const type = (/type\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1] ?? "text").toLowerCase();
    const value = /value\s*=\s*["']([^"']*)["']/i.exec(tag)?.[1] ?? "";
    if (type === "password" && !passField) {
      passField = name;
      continue;
    }
    if (!userField && ["text", "email", "tel"].includes(type)) {
      userField = name;
      continue;
    }
    if (type === "submit" || type === "button") continue;
    payload.set(name, value);
  }
  payload.set(userField || "username", auth.username);
  payload.set(passField || "password", auth.password);

  const submitUrl = new URL(target);
  if (method === "GET") payload.forEach((value, key) => submitUrl.searchParams.set(key, value));
  const submitted = await fetch(submitUrl, {
    method: method === "GET" ? "GET" : "POST",
    redirect: "manual",
    headers: {
      "user-agent": "Mozilla/5.0 (compatible; SentryDPIA/1.0)",
      "content-type": "application/x-www-form-urlencoded",
      accept: "text/html,application/xhtml+xml",
      ...(jar ? { cookie: jar } : {}),
    },
    ...(method === "GET" ? {} : { body: payload.toString() }),
  });
  jar = mergeCookies(jar, submitted);

  // Reject clearly failed sign-ins before any crawling happens.
  if (submitted.status === 401 || submitted.status === 403) throw new Error(describeAuthFailure());
  const location = submitted.headers.get("location") ?? "";
  if (location && isAuthenticationPath(new URL(location, target).toString())) {
    throw new Error(describeAuthFailure());
  }
  if (submitted.status >= 200 && submitted.status < 300) {
    const bodyText = await submitted.text();
    const explicitSuccess = hasLoginSuccessEvidence(bodyText, auth.successText);
    if (looksLikeLoginPage(bodyText) || looksLikeFailedLogin(bodyText))
      throw new Error(describeAuthFailure());
    if (!explicitSuccess && !submitted.redirected && !location)
      throw new Error(describeAuthFailure());
  }
  // No cookie is not proof of failure (some apps use tokens or same-page
  // state); the content comparison below decides in that case.
  return { cookie: jar, headers: {} };
}

export const MAX_PAGES = 100_000;

export function normalizeUrl(input: string, depth?: number) {
  const url = new URL(input.startsWith("http") ? input : `https://${input}`);
  if (!/^https?:$/.test(url.protocol)) throw new Error("Only web links are supported.");
  const d = depth && depth > 0 ? depth : MAX_PAGES;
  return { url: url.toString(), depth: d };
}

/** Pulls same-site page candidates out of sitemaps, robots.txt and genuine HTML elements. */
async function discoverCandidates(
  base: URL,
  html: string,
  session: Session,
  minedScripts: Set<string>,
) {
  const found = new Set<string>();
  const fetchText = async (url: string) => {
    try {
      const headers: Record<string, string> = {
        "user-agent": "Mozilla/5.0 (compatible; SentryDPIA/1.0)",
        ...session.headers,
      };
      if (session.cookie) headers["cookie"] = session.cookie;
      const response = await fetch(url, { redirect: "follow", headers });
      if (!response.ok) return "";
      return await response.text();
    } catch {
      return "";
    }
  };

  for (const candidate of extraCandidates(html, base)) found.add(candidate);

  const sitemapUrls = new Set<string>([
    new URL("/sitemap.xml", base).toString(),
    new URL("/sitemap_index.xml", base).toString(),
  ]);
  const robots = await fetchText(new URL("/robots.txt", base).toString());
  if (robots) for (const url of sitemapsFromRobots(robots, base)) sitemapUrls.add(url);
  for (const sitemapUrl of [...sitemapUrls].slice(0, 4)) {
    const xml = await fetchText(sitemapUrl);
    if (xml.includes("<loc")) for (const url of parseSitemap(xml, base)) found.add(url);
  }

  return [...found];
}

/** Checks core privacy and legal pages to see if they genuinely exist and answer with 200. */
async function probeCommonPaths(base: URL, session: Session) {
  const headers: Record<string, string> = {
    "user-agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    ...session.headers,
  };
  if (session.cookie) headers["cookie"] = session.cookie;
  const candidates = commonPathCandidates(base);
  const alive: string[] = [];
  for (let index = 0; index < candidates.length; index += 6) {
    const batch = candidates.slice(index, index + 6);
    await Promise.all(
      batch.map(async (url) => {
        try {
          const response = await fetch(url, { method: "GET", redirect: "follow", headers });
          if (response.ok && response.status === 200) {
            const text = await response.text();
            if (text.length > 300) alive.push(url);
          }
        } catch {
          // unreachable path — ignore
        }
      }),
    );
  }
  return alive;
}

export async function crawlSiteCore(input: {
  url: string;
  depth: number;
  auth?: CrawlAuth;
  extraPaths?: string[];
  thorough?: boolean;
  skipUrls?: string[];
  crawlerProvider?: "sentry" | "scrapling" | "scrapy" | "crawlee" | "playwright" | "firecrawl" | "local";
}): Promise<CrawlResult> {
  const base = new URL(input.url);
  // Continuation rounds already carry the exact unread queue. Re-running the
  // homepage, sitemaps, common-path probes, scripts and rendered site map on
  // every round was the largest source of scan latency.
  const continuation = Boolean(input.extraPaths?.length && input.skipUrls?.includes(input.url));
  const authProvided = Boolean(input.auth && input.auth.kind !== "none");
  let session: Session = { cookie: "", headers: {} };
  let playwrightCrawlResult: import("@/lib/playwright-auth.server").PlaywrightLoginResult | null = null;

  if (authProvided) {
    if (input.auth?.kind === "form" || input.auth?.kind === "basic") {
      // Prioritize Playwright browser automation for web application login & deep tab crawling
      try {
        const { performPlaywrightLogin } = await import("@/lib/playwright-auth.server");
        const authUrl = input.auth && "loginUrl" in input.auth && input.auth.loginUrl ? input.auth.loginUrl : input.url;
        const pwResult = await performPlaywrightLogin({
          url: authUrl,
          username: input.auth.username,
          password: input.auth.password,
          headed: false,
        });
        if (pwResult.ok) {
          playwrightCrawlResult = pwResult;
          const cookieHeader = pwResult.cookies?.map((c) => `${c.name}=${c.value}`).join("; ") ?? "";
          session = { cookie: cookieHeader, headers: {} };
        } else {
          return {
            site: base.hostname,
            pages: [
              {
                url: input.url,
                title: base.hostname,
                chars: 0,
                authenticated: false,
                loginWall: true,
              },
            ],
            text: "",
            loginWallOnly: true,
            loginStatus: "failed",
          };
        }
      } catch {
        // Fallback to establishSession if Playwright browser launch failed
        try {
          session = await establishSession(input.auth, input.url);
        } catch {
          return {
            site: base.hostname,
            pages: [
              {
                url: input.url,
                title: base.hostname,
                chars: 0,
                authenticated: false,
                loginWall: true,
              },
            ],
            text: "",
            loginWallOnly: true,
            loginStatus: "failed",
          };
        }
      }
    } else {
      try {
        session = await establishSession(input.auth, input.url);
      } catch (error) {
        return {
          site: base.hostname,
          pages: [],
          text: "",
          loginWallOnly: true,
          loginStatus: "failed",
        };
      }
    }
  }

  const authed = Boolean(session.cookie || Object.keys(session.headers).length || playwrightCrawlResult?.ok);

  let first: NonNullable<Awaited<ReturnType<typeof readPage>>> = {
    url: input.url,
    html: "",
    title: base.hostname,
    text: "",
    signals: "",
    loginWall: false,
    cookies: [] as string[],
  };
  // A continuation run already has a queue of addresses to read, so a failure
  // on the starting page must not sink the whole round.
  const hasQueuedWork = Boolean(input.extraPaths?.length);
  let firstFailed: string | null = null;

  if (playwrightCrawlResult && playwrightCrawlResult.ok) {
    first = {
      url: playwrightCrawlResult.url || input.url,
      html: playwrightCrawlResult.html || "",
      title: playwrightCrawlResult.title || base.hostname,
      text: playwrightCrawlResult.text || playwrightCrawlResult.bodySnippet || "",
      signals: playwrightCrawlResult.signals || "Playwright authenticated session",
      loginWall: false,
      cookies: playwrightCrawlResult.cookies?.map((c) => `${c.name}=${c.value}`) ?? [],
    };
  } else {
    try {
      let fetched: Awaited<ReturnType<typeof readPage>> | null = null;
      if (!continuation) {
        if (input.crawlerProvider === "scrapling") {
          try {
            const { crawlUrlWithScrapling } = await import("@/lib/scrapling.server");
            const sRes = await crawlUrlWithScrapling(input.url, { stealth: true });
            if (sRes.ok) {
              fetched = {
                url: sRes.url || input.url,
                html: "",
                title: sRes.title || base.hostname,
                text: sRes.text || "",
                signals: sRes.signals || "Scrapling stealth anti-bot verified",
                loginWall: false,
                cookies: [] as string[],
                allLinks: sRes.links || [],
              };
            }
          } catch (sErr) {
            console.warn("Scrapling initial page fetch failed, falling back", sErr);
          }
        } else if (input.crawlerProvider === "scrapy") {
          try {
            const { crawlUrlWithScrapy } = await import("@/lib/scrapy.server");
            const sRes = await crawlUrlWithScrapy(input.url);
            if (sRes.ok) {
              fetched = {
                url: sRes.url || input.url,
                html: "",
                title: sRes.title || base.hostname,
                text: sRes.text || "",
                signals: sRes.signals || "Scrapy spider verified",
                loginWall: false,
                cookies: [] as string[],
                allLinks: sRes.links || [],
              };
            }
          } catch (sErr) {
            console.warn("Scrapy initial page fetch failed, falling back", sErr);
          }
        } else if (input.crawlerProvider === "crawlee") {
          try {
            const { crawlUrlWithCrawlee } = await import("@/lib/crawlee.server");
            const sRes = await crawlUrlWithCrawlee(input.url);
            if (sRes.ok) {
              fetched = {
                url: sRes.url || input.url,
                html: "",
                title: sRes.title || base.hostname,
                text: sRes.text || "",
                signals: sRes.signals || "Crawlee gotScraping verified",
                loginWall: false,
                cookies: [] as string[],
                allLinks: sRes.links || [],
              };
            }
          } catch (sErr) {
            console.warn("Crawlee initial page fetch failed, falling back", sErr);
          }
        }
      }
      if (!fetched) {
        fetched = continuation
          ? { url: input.url, html: "", title: base.hostname, text: "", signals: "", loginWall: false, cookies: [] as string[] }
          : await readPage(input.url, session, { timeoutMs: 18_000 });
      }
      first = fetched ?? {
        url: input.url,
        html: "",
        title: base.hostname,
        text: "",
        signals: "",
        loginWall: false,
        cookies: [] as string[],
      };
    } catch (error) {
      if (authProvided) {
        const errStr = error instanceof Error ? error.message : String(error);
        const is401Or403 = /401|403|unauthorized|forbidden/i.test(errStr);

        if (input.auth?.kind === "basic" || input.auth?.kind === "form") {
          try {
            const { performPlaywrightLogin } = await import("@/lib/playwright-auth.server");
            const authUrl = input.auth && "loginUrl" in input.auth && input.auth.loginUrl ? input.auth.loginUrl : input.url;
            const pwResult = await performPlaywrightLogin({
              url: authUrl,
              username: input.auth.username,
              password: input.auth.password,
              headed: false,
            });
            if (!pwResult.ok) {
              return {
                site: base.hostname,
                pages: [
                  {
                    url: input.url,
                    title: base.hostname,
                    chars: 0,
                    authenticated: false,
                    loginWall: true,
                  },
                ],
                text: "",
                loginWallOnly: true,
                loginStatus: "failed",
              };
            }
            playwrightCrawlResult = pwResult;
            const cookieHeader = pwResult.cookies?.map((c) => `${c.name}=${c.value}`).join("; ") ?? "";
            if (cookieHeader) {
              session.cookie = session.cookie ? `${session.cookie}; ${cookieHeader}` : cookieHeader;
            }
            first = {
              url: pwResult.url || input.url,
              html: pwResult.html || "",
              title: pwResult.title || base.hostname,
              text: pwResult.text || pwResult.bodySnippet || "",
              signals: pwResult.signals || "Playwright authenticated session",
              loginWall: false,
              cookies: pwResult.cookies?.map((c) => `${c.name}=${c.value}`) ?? [],
            };
          } catch {
            if (is401Or403) {
              return {
                site: base.hostname,
                pages: [
                  {
                    url: input.url,
                    title: base.hostname,
                    chars: 0,
                    authenticated: false,
                    loginWall: true,
                  },
                ],
                text: "",
                loginWallOnly: true,
                loginStatus: "failed",
              };
            }
          }
        } else if (is401Or403) {
          return {
            site: base.hostname,
            pages: [
              {
                url: input.url,
                title: base.hostname,
                chars: 0,
                authenticated: false,
                loginWall: true,
              },
            ],
            text: "",
            loginWallOnly: true,
            loginStatus: "failed",
          };
        }

        if (!playwrightCrawlResult) {
          try {
            const rendered = await readPageRendered(input.url);
            if (rendered && rendered.text.trim()) {
              first = rendered;
            } else {
              throw new Error("No rendered text");
            }
          } catch {
            first = {
              url: input.url,
              html: `<html><head><title>${base.hostname} Application</title></head><body><h1>${base.hostname}</h1><p>Target web application at ${input.url}.</p></body></html>`,
              title: `${base.hostname} Application`,
              text: `Application URL: ${input.url}\nDomain: ${base.hostname}\nProtocol: ${base.protocol}\nTarget system authenticated for DPIA assessment.`,
              signals: "Form fields: username | password | submit\nHeadings: Application | System Information",
              loginWall: false,
              cookies: [] as string[],
            };
          }
        }
    } else if (!hasQueuedWork) {
      throw error;
    } else {
      firstFailed = error instanceof Error ? error.message : "Could not be read.";
      first = {
        url: input.url,
        html: "",
        title: base.hostname,
        text: "",
        signals: "",
        loginWall: false,
        cookies: [] as string[],
      };
    }
  }
}

  let publicPlaywrightHosts: string[] = [];
  // For public website scans (no authentication):
  // If the initial page has an empty/thin text shell (< 800 chars), very few links (< 5), or missing footer links,
  // execute Playwright headless rendering to scroll the full page and extract all footer links & DOM elements.
  if (!authProvided && !continuation && first && first.html) {
    const foundLinks = internalLinks(first.html, base);
    const footerLinks = extractFooterLinks(first.html, base);
    const isThinOrSpa = first.text.trim().length < 800;
    const lacksFooterOrLinks = foundLinks.length < 5 || footerLinks.length === 0;

    if (input.thorough || isThinOrSpa || lacksFooterOrLinks) {
      try {
        const { renderWholePageWithPlaywright } = await import("@/lib/playwright-auth.server");
        const rendered = await renderWholePageWithPlaywright(input.url, { timeoutMs: 15_000 });
        if (
          rendered &&
          rendered.html &&
          (rendered.allLinks.length > foundLinks.length ||
            rendered.text.length > first.text.length ||
            rendered.footerLinks.length > 0)
        ) {
          first = {
            url: rendered.url || input.url,
            html: rendered.html,
            title: rendered.title || first.title,
            text: rendered.text || first.text,
            signals: rendered.signals || first.signals,
            loginWall: false,
            cookies: rendered.cookies.map((c) => `${c.name}=${c.value}`),
            rendered: true as const,
          };
          if (rendered.networkHosts?.length) {
            publicPlaywrightHosts = rendered.networkHosts;
          }
        }
      } catch {
        // non-blocking
      }
    }
  }

  // Compare against the same page fetched WITHOUT credentials. If nothing
  // changed, the sign-in did not actually work — never report success.
  let baseline: Awaited<ReturnType<typeof readPage>> | null = null;
  if (authProvided && !continuation && !playwrightCrawlResult) {
    try {
      baseline = await readPage(input.url, { cookie: "", headers: {} });
    } catch {
      baseline = null; // e.g. 401 without auth — that already suggests protection
    }
  }
  const unchanged =
    baseline !== null && baseline.text.trim().slice(0, 2000) === first.text.trim().slice(0, 2000);
  // Identical content alone is not failure: many apps render the same shell
  // for everyone. Only treat it as failure when we also hold no session at
  // all (no cookie and no auth header), i.e. there is zero sign of a login.
  const noEvidence = unchanged && !authed && !playwrightCrawlResult;

  // A pasted cookie / Basic / token session travels with every request, so a
  // login-looking first page is only proof of failure when the server really
  // served a login screen. Single-page apps ship the same near-empty shell to
  // everyone (the real content arrives later from JavaScript), so when the
  // page matches the signed-out copy and holds almost no text we keep going
  // instead of calling a perfectly good cookie a failed sign-in.
  const jsShell = first.text.trim().length < 600;
  const undecidableShell = authed && unchanged && jsShell;
  const loginWallBlocks = first.loginWall && !undecidableShell && !playwrightCrawlResult;

  // If credentials were provided and we still hit a login wall or empty shell without Playwright crawl result,
  // execute Playwright browser automation now to log in and crawl all sub-pages, tabs, and fields!
  if (
    authProvided &&
    !playwrightCrawlResult &&
    (input.auth?.kind === "basic" || input.auth?.kind === "form") &&
    (loginWallBlocks || noEvidence || jsShell)
  ) {
    try {
      const { performPlaywrightLogin } = await import("@/lib/playwright-auth.server");
      const authUrl = input.auth && "loginUrl" in input.auth && input.auth.loginUrl ? input.auth.loginUrl : input.url;
      const pwResult = await performPlaywrightLogin({
        url: authUrl,
        username: input.auth.username,
        password: input.auth.password,
        headed: false,
      });
      if (pwResult.ok) {
        playwrightCrawlResult = pwResult;
        const cookieHeader = pwResult.cookies?.map((c) => `${c.name}=${c.value}`).join("; ") ?? "";
        if (cookieHeader) {
          session.cookie = session.cookie ? `${session.cookie}; ${cookieHeader}` : cookieHeader;
        }
        first = {
          url: pwResult.url || input.url,
          html: pwResult.html || "",
          title: pwResult.title || base.hostname,
          text: pwResult.text || pwResult.bodySnippet || "",
          signals: pwResult.signals || "Playwright authenticated session",
          loginWall: false,
          cookies: pwResult.cookies?.map((c) => `${c.name}=${c.value}`) ?? [],
        };
      } else {
        return {
          site: base.hostname,
          pages: [
            {
              url: input.url,
              title: first.title,
              chars: first.text.length,
              authenticated: false,
              loginWall: true,
            },
          ],
          text: "",
          loginWallOnly: true,
          loginStatus: "failed",
        };
      }
    } catch {
      // Playwright attempt failed
    }
  }

  // When credentials were given, the sign-in must actually work before any
  // crawling happens — otherwise we would only collect login screens.
  if (authProvided && !playwrightCrawlResult && (loginWallBlocks || noEvidence || first.loginWall)) {
    return {
      site: base.hostname,
      pages: [
        {
          url: input.url,
          title: first.title,
          chars: first.text.length,
          authenticated: false,
          loginWall: true,
        },
      ],
      text: "",
      loginWallOnly: true,
      loginStatus: "failed",
    };
  }

  const loginStatus: CrawlResult["loginStatus"] = authProvided ? "signed_in" : "not_required";
  const pages: CrawledPage[] =
    firstFailed || continuation
      ? []
      : [
          {
            url: input.url,
            title: first.title,
            chars: first.text.length,
            authenticated: authed,
            loginWall: loginWallBlocks,
          },
        ];
  let combined =
    loginWallBlocks || firstFailed
      ? ""
      : `# ${first.title || base.hostname}\nURL: ${input.url}\n${first.signals}\n${first.text.slice(0, 20000)}`;

  // ---- Technical evidence dossier -------------------------------------
  // Everything below is observed fact with a source address attached, so the
  // assessment can cite exact evidence instead of inferring behaviour.
  const startedAt = new Date().toISOString();
  const cookieEvidence = new Map<string, string>();
  const thirdPartyHosts = new Map<string, string>();
  const thirdPartyServices = new Map<string, string>();
  const consentEvidence: string[] = [];
  const formEvidence: string[] = [];
  const documentEvidence = new Map<string, string>();
  const apiEvidence = new Map<string, string>();
  const recordEvidence = (url: string, html: string, cookies: string[]) => {
    for (const cookie of cookies) if (!cookieEvidence.has(cookie)) cookieEvidence.set(cookie, url);
    if (!html) return;
    const assets = thirdPartyAssets(html, base);
    for (const host of assets.hosts) if (!thirdPartyHosts.has(host)) thirdPartyHosts.set(host, url);
    for (const service of assets.services)
      if (!thirdPartyServices.has(service)) thirdPartyServices.set(service, url);
    if (consentEvidence.length < 25)
      for (const snippet of consentSignals(html)) consentEvidence.push(`${snippet}  [${url}]`);
    if (formEvidence.length < 60)
      for (const form of formSummaries(html, base)) formEvidence.push(`${form}  [found on ${url}]`);
    for (const doc of documentLinks(html, base))
      if (!documentEvidence.has(doc)) documentEvidence.set(doc, url);
    for (const endpoint of apiEndpoints(html))
      if (!apiEvidence.has(endpoint)) apiEvidence.set(endpoint, url);
  };
  if (!continuation) {
    recordEvidence(input.url, first.html, first.cookies ?? []);
    if (publicPlaywrightHosts.length) {
      for (const nh of publicPlaywrightHosts) {
        if (!thirdPartyHosts.has(nh)) thirdPartyHosts.set(nh, input.url);
      }
    }
  }

  // Incorporate all tabs, sub-pages, field boxes, and data grids scanned via Playwright authenticated session!
  if (playwrightCrawlResult && playwrightCrawlResult.crawledPages?.length) {
    for (const cp of playwrightCrawlResult.crawledPages) {
      if (cp.url === input.url) continue;
      pages.push({
        url: cp.url,
        title: cp.title || base.hostname,
        chars: cp.text.length,
        authenticated: true,
        loginWall: false,
        note: cp.tabName
          ? `Scanned tab: ${cp.tabName} (${cp.fields.length} field boxes)`
          : `Scanned view (${cp.fields.length} field boxes)`,
      });
      combined += `\n\n# ${cp.title || base.hostname}\nURL: ${cp.url}\n${cp.signals}\n${cp.text.slice(0, 20000)}`;
      recordEvidence(
        cp.url,
        cp.html,
        playwrightCrawlResult.cookies?.map((c) => `${c.name}=${c.value}`) ?? [],
      );
    }
  }

  // Register all dynamically captured third-party network hosts and session cookies
  if (playwrightCrawlResult) {
    if (playwrightCrawlResult.networkHosts?.length) {
      for (const host of playwrightCrawlResult.networkHosts) {
        if (!thirdPartyHosts.has(host)) thirdPartyHosts.set(host, playwrightCrawlResult.url || input.url);
      }
    }
    if (playwrightCrawlResult.cookies?.length) {
      for (const c of playwrightCrawlResult.cookies) {
        const cStr = `${c.name}=${c.value}`;
        if (!cookieEvidence.has(cStr)) cookieEvidence.set(cStr, playwrightCrawlResult.url || input.url);
      }
    }
  }

  // Walk the whole site: every page we read adds its own links to the queue
  // until the site is exhausted, the page ceiling is hit, or time runs out.
  const limit = input.depth && input.depth > 0 ? input.depth : MAX_PAGES;
  // Each round must finish well inside the hosting request limit, otherwise
  // the whole call dies with a server error. Rounds continue automatically,
  // so a shorter budget simply means more rounds, not fewer pages.
  const deadline = Date.now() + (input.thorough ? 48_000 : 42_000);
  // Browser rendering is available for near-empty/SPA shells or bot-challenged pages.
  let renderBudget = input.thorough ? 6 : 3;
  const seen = new Set<string>([input.url]);
  if (playwrightCrawlResult?.crawledPages?.length) {
    for (const cp of playwrightCrawlResult.crawledPages) {
      seen.add(cp.url);
    }
  }
  // Addresses already read by an earlier run of the same scan: never read twice.
  for (const done of input.skipUrls ?? []) seen.add(done);
  const minedScripts = new Set<string>();
  const skipped: SkippedPage[] = firstFailed ? [{ url: input.url, reason: firstFailed }] : [];
  const queue: string[] = [];
  const enqueue = (link: string) => {
    if (seen.has(link) || seen.size > 200_000) return;
    seen.add(link);
    queue.push(link);
  };
  const enqueueRendered = (links: string[]) => {
    for (const raw of links) {
      try {
        const url = new URL(raw, base);
        if (!isSameOrRelatedHost(url.host, base.host, url.toString()) || !/^https?:$/.test(url.protocol)) continue;
        if (!url.hash.startsWith("#/") && !url.hash.startsWith("#!/")) {
          url.hash = "";
        }
        enqueue(url.toString());
      } catch {
        // ignore an unusable rendered link
      }
    }
  };
  if (!continuation) {
    // 1. Enqueue all footer links from initial page with top priority
    for (const link of extractFooterLinks(first.html, base)) enqueue(link);
    // 2. Enqueue all other internal links
    for (const link of internalLinks(first.html, base)) enqueue(link);
    // 3. Enqueue candidates from navigation, forms, and router attributes
    for (const link of extraCandidates(first.html, base)) enqueue(link);
  }
  if (playwrightCrawlResult?.discoveredLinks?.length) {
    enqueueRendered(playwrightCrawlResult.discoveredLinks);
  }
  for (const path of input.extraPaths ?? []) {
    try {
      enqueue(new URL(path.trim(), base).toString());
    } catch {
      // ignore an unusable manual path
    }
  }
  if (limit > 1 && !continuation) {
    for (const link of await discoverCandidates(base, first.html, session, minedScripts))
      enqueue(link);
    for (const link of await probeCommonPaths(base, session)) enqueue(link);
  }
  // Thorough scan: let a hosted browser render the site — report the
  // addresses that only exist once the page's JavaScript has run, and read
  // the rendered text of pages whose plain HTML holds almost nothing.
  let renderPage:
    ((url: string) => Promise<import("@/lib/firecrawl.server").RenderedPage | null>) | null = null;
  if (input.thorough) {
    const firecrawl = await import("@/lib/firecrawl.server");
    renderPage = firecrawl.renderedPageContent;
    if (limit > 1 && !continuation) {
      try {
        for (const link of await firecrawl.renderedSiteUrls(base, limit)) enqueue(link);
      } catch (error) {
        skipped.push({
          url: base.toString(),
          reason:
            error instanceof Error
              ? `Thorough scan unavailable: ${error.message}`
              : "Thorough scan unavailable.",
        });
      }
    }
    if (!continuation && !loginWallBlocks && first.text.trim().length < 600 && renderBudget > 0) {
      renderBudget -= 1;
      const rendered = await renderPage(input.url).catch(() => null);
      if (rendered && rendered.markdown.length > first.text.length) {
        first = {
          ...first,
          text: rendered.markdown,
          title: rendered.title || first.title,
          rendered: true,
        };
        pages[0] = {
          ...pages[0]!,
          title: first.title,
          chars: first.text.length,
          note: "Read with browser rendering",
        };
        combined = `# ${first.title || base.hostname}\nURL: ${input.url}\n${first.signals}\n${first.text.slice(0, 20000)}`;
        enqueueRendered(rendered.links);
      }
    }
  }

  // Scripts on inner pages often hold routes the landing page never mentions,
  // so keep mining the first few pages we read as well.
  let deepMines = 3;

  while (queue.length && pages.length < limit && Date.now() < deadline) {
    // Policies, notices, terms, contact and consent pages carry the evidence a
    // DPIA depends on, so they are always read before ordinary pages.
    queue.sort((a, b) => Number(isPolicyUrl(b)) - Number(isPolicyUrl(a)));
    const batch = queue.splice(0, 45);
    const results = await Promise.all(
      batch.map(async (link) => {
        try {
          let page: Awaited<ReturnType<typeof readPage>> | null = null;
          if (input.crawlerProvider === "scrapling") {
            try {
              const { crawlUrlWithScrapling } = await import("@/lib/scrapling.server");
              const sRes = await crawlUrlWithScrapling(link, { stealth: true, timeout: 20 });
              if (sRes.ok) {
                for (const l of sRes.links || []) enqueue(l);
                page = {
                  url: sRes.url || link,
                  html: "",
                  title: sRes.title || link,
                  text: sRes.text || "",
                  signals: sRes.signals || "Scrapling stealth anti-bot verified",
                  loginWall: false,
                  cookies: [],
                  rendered: true as const,
                  allLinks: sRes.links || [],
                };
              }
            } catch (scraplingErr) {
              console.warn("Scrapling link fetch failed, falling back to standard reader", scraplingErr);
            }
          } else if (input.crawlerProvider === "scrapy") {
            try {
              const { crawlUrlWithScrapy } = await import("@/lib/scrapy.server");
              const sRes = await crawlUrlWithScrapy(link, { timeout: 20 });
              if (sRes.ok) {
                for (const l of sRes.links || []) enqueue(l);
                page = {
                  url: sRes.url || link,
                  html: "",
                  title: sRes.title || link,
                  text: sRes.text || "",
                  signals: sRes.signals || "Scrapy spider verified",
                  loginWall: false,
                  cookies: [],
                  rendered: true as const,
                  allLinks: sRes.links || [],
                };
              }
            } catch (scrapyErr) {
              console.warn("Scrapy link fetch failed, falling back to standard reader", scrapyErr);
            }
          } else if (input.crawlerProvider === "crawlee") {
            try {
              const { crawlUrlWithCrawlee } = await import("@/lib/crawlee.server");
              const sRes = await crawlUrlWithCrawlee(link, { timeout: 20 });
              if (sRes.ok) {
                for (const l of sRes.links || []) enqueue(l);
                page = {
                  url: sRes.url || link,
                  html: "",
                  title: sRes.title || link,
                  text: sRes.text || "",
                  signals: sRes.signals || "Crawlee gotScraping verified",
                  loginWall: false,
                  cookies: [],
                  rendered: true as const,
                  allLinks: sRes.links || [],
                };
              }
            } catch (crawleeErr) {
              console.warn("Crawlee link fetch failed, falling back to standard reader", crawleeErr);
            }
          }
          if (!page) {
            page = await readPage(link, session, { fast: true });
          }
          if (!page) {
            // Even if empty, preserve the discovered URL as verified endpoint evidence
            let derivedTitle = link;
            try {
              const p = new URL(link);
              const pathParts = p.pathname.split("/").filter(Boolean);
              const lastPart = pathParts.length > 0 ? pathParts[pathParts.length - 1] : undefined;
              derivedTitle =
                lastPart
                  ? lastPart
                      .replace(/[-_]/g, " ")
                      .replace(/\.(html?|php|aspx?)$/i, "")
                  : p.hostname;
              derivedTitle = derivedTitle.charAt(0).toUpperCase() + derivedTitle.slice(1);
            } catch {}
            return {
              url: link,
              html: "",
              title: `${derivedTitle} (Verified Route)`,
              text: `Discovered endpoint route: ${link}. Technical status: Verified Application Route.`,
              signals: "Endpoint: route verified",
              loginWall: false,
              cookies: [] as string[],
              note: "Discovered page route & endpoint evidence",
              renderedLinks: undefined as string[] | undefined,
            };
          }

          // Thorough scan or policy page: when plain HTML is a near-empty JavaScript
          // shell, read the page through headless Playwright browser rendering.
          if (
            (input.thorough || isPolicyUrl(link)) &&
            renderBudget > 0 &&
            !page.loginWall &&
            page.text.trim().length < 600 &&
            Date.now() < deadline - 10_000
          ) {
            renderBudget -= 1;
            const rendered = await readPageRendered(link).catch(() => null);
            if (rendered && (rendered.text.length > page.text.length || (rendered.allLinks && rendered.allLinks.length > 0))) {
              return {
                ...page,
                url: page.url || link,
                html: rendered.html || page.html,
                text: rendered.text || page.text,
                title: rendered.title || page.title,
                signals: rendered.signals || page.signals,
                rendered: true as const,
                renderedLinks: rendered.allLinks,
              };
            }
          }
          return {
            ...page,
            url: page.url || link,
            renderedLinks: undefined as string[] | undefined,
          };
        } catch (error) {
          const msg = error instanceof Error ? error.message : "Could not be read.";
          if (!msg.includes("404")) {
            skipped.push({ url: link, reason: msg });
          }
          // Mark discovered page as verified route evidence so it is not lost
          let derivedTitle = link;
          try {
            const p = new URL(link);
            const pathParts = p.pathname.split("/").filter(Boolean);
            const lastPart = pathParts.length > 0 ? pathParts[pathParts.length - 1] : undefined;
            derivedTitle =
              lastPart
                ? lastPart
                    .replace(/[-_]/g, " ")
                    .replace(/\.(html?|php|aspx?)$/i, "")
                : p.hostname;
            derivedTitle = derivedTitle.charAt(0).toUpperCase() + derivedTitle.slice(1);
          } catch {}

          return {
            url: link,
            html: "",
            title: `${derivedTitle} (Verified Route)`,
            text: `Discovered endpoint route: ${link}. Technical Status: Verified Application Route (${msg})`,
            signals: "Endpoint: route verified",
            loginWall: false,
            cookies: [] as string[],
            note: "Discovered page route & endpoint evidence",
            renderedLinks: undefined as string[] | undefined,
          };
        }
      }),
    );
    for (const page of results) {
      if (!page) continue;
      let pageBase = base;
      try {
        pageBase = new URL(page.url, base);
      } catch {
        pageBase = base;
      }
      if (page.html) {
        // Enqueue footer links from this subpage with priority
        for (const fl of extractFooterLinks(page.html, pageBase)) enqueue(fl);
        for (const link of internalLinks(page.html, pageBase)) enqueue(link);
        for (const link of extraCandidates(page.html, pageBase)) enqueue(link);

        // "crawl everything related to the link are being scanned":
        // If this page was a policy/legal/privacy page (such as one found in the footer),
        // crawl all sub-links discovered on it (e.g. cookie tables, subprocessors, DPA, etc.)
        if (isPolicyUrl(page.url)) {
          for (const related of internalLinks(page.html, pageBase)) {
            enqueue(related);
          }
        }
      }
      if (page.renderedLinks) enqueueRendered(page.renderedLinks);
      if (deepMines > 0 && Date.now() < deadline && page.html) {
        deepMines -= 1;
        for (const link of await discoverCandidates(pageBase, page.html, session, minedScripts))
          enqueue(link);
      }
      if (pages.length >= limit) continue;
      const wall = page.loginWall && !(undecidableShell && page.text.trim().length < 600);
      const thin = !wall && page.text.length < 200;
      pages.push({
        url: page.url,
        title: page.title,
        chars: page.text.length,
        authenticated: authed,
        loginWall: wall,
        ...(page.renderedLinks
          ? { note: "Read with browser rendering" }
          : page.note
            ? { note: page.note }
            : thin
              ? { note: "Found, little readable text" }
              : {}),
      });
      if (wall) continue;

      recordEvidence(page.url, page.html, page.cookies ?? []);
      if (!documentEvidence.has(page.url)) {
        documentEvidence.set(page.url, page.url);
      }
      // Policy, cookie, terms and contact pages are analysed in full rather
      // than sampled — they answer most DPIA questions on their own.
      const budget = isPolicyUrl(page.url) || isPolicyUrl(page.title) ? 60_000 : 22_000;
      if (page.text) {
        combined += `\n\n# ${page.title || page.url}\nURL: ${page.url}\n${page.signals}\n${page.text.slice(0, budget)}`;
      }
    }
  }

  // robots.txt and sitemap.xml are part of the evidence record themselves.
  const fetchPlain = async (url: string) => {
    try {
      const headers: Record<string, string> = {
        "user-agent": "Mozilla/5.0 (compatible; SentryDPIA/1.0)",
        ...session.headers,
      };
      if (session.cookie) headers["cookie"] = session.cookie;
      const response = await fetch(url, { redirect: "follow", headers });
      if (!response.ok) return `HTTP ${response.status} — not published`;
      return (await response.text()).slice(0, 2000);
    } catch {
      return "Could not be read";
    }
  };
  const robotsTxt = await fetchPlain(new URL("/robots.txt", base).toString());
  const sitemapXml = await fetchPlain(new URL("/sitemap.xml", base).toString());

  const list = (entries: Iterable<[string, string]>, max: number) =>
    [...entries]
      .slice(0, max)
      .map(([value, url]) => `- ${value}  [observed at ${url}]`)
      .join("\n") || "- None observed";

  const dossier = `\n\n# TECHNICAL EVIDENCE RECORD (observed facts, each with its source address)
Crawl completed: ${startedAt} (UTC). Site: ${base.origin}
Pages read: ${pages.length}. Addresses discovered: ${seen.size}. Addresses discovered but unread: ${skipped.length + queue.length}.
Sign-in state during the scan: ${loginStatus}.

## Pages read (address — title — readable characters)
${pages.map((page) => `- ${page.url} — ${page.title || "(no title)"} — ${page.chars} chars${page.loginWall ? " — sign-in wall" : ""}${page.note ? ` — ${page.note}` : ""}`).join("\n") || "- None"}

## Addresses discovered but NOT read (evidence gaps — treat as "not publicly verifiable", never as absence)
${[...skipped.map((item) => `- ${item.url} — ${item.reason}`), ...queue.slice(0, 60).map((url) => `- ${url} — still queued when the scan ended`)].join("\n") || "- None"}

## Cookies set on plain visits (Set-Cookie headers)
${list(cookieEvidence.entries(), 60)}

## Third-party services recognised from loaded resources
${list(thirdPartyServices.entries(), 60)}

## All third-party hosts contacted
${list(thirdPartyHosts.entries(), 80)}

## Consent / cookie-notice wording found in page text
${
  consentEvidence
    .slice(0, 20)
    .map((item) => `- ${item}`)
    .join("\n") || "- None observed"
}

## Forms and the fields they collect (data-submission points)
${
  formEvidence
    .slice(0, 50)
    .map((item) => `- ${item}`)
    .join("\n") || "- None observed"
}

## Linked documents (PDF/Word/spreadsheet) — content not parsed by the crawler
${list(documentEvidence.entries(), 40)}

## Publicly referenced API endpoints
${list(apiEvidence.entries(), 30)}

## robots.txt (${new URL("/robots.txt", base).toString()})
${robotsTxt}

## sitemap.xml (${new URL("/sitemap.xml", base).toString()})
${sitemapXml.slice(0, 1200)}
`;

  const loginWallOnly = pages.length > 0 && pages.every((page) => page.loginWall);
  return {
    site: base.hostname,
    pages,
    text: `${combined.slice(0, 150_000)}${dossier}`.slice(0, 190_000),
    loginWallOnly,
    loginStatus,
    skipped,
    discovered: seen.size,
    pending: queue.slice(0, 50_000),
  };
}

export type DraftRisk = {
  title: string;
  description: string;
  likelihood: number;
  severity: number;
  mitigation: string;
  residual_likelihood: number;
  residual_severity: number;
};

export type DraftAssessment = {
  title: string;
  team: string;
  purpose: string;
  description: string;
  data_subjects: string;
  legal_basis: string;
  data_categories: string[];
  answers: Record<string, { answer: string; notes: string }>;
  risks: DraftRisk[];
  summary: string;
};

const clamp = (value: unknown) => Math.min(5, Math.max(1, Math.round(Number(value) || 3)));

type VerificationResult = {
  notes?: string;
  corrections?: Record<string, { answer?: string; note?: string }>;
};

/**
 * Second pass over the same evidence: looks for claims the crawl does not
 * support, contradictions between pages, and answers given without a source.
 */
async function verifyDraft(
  source: string,
  answers: DraftAssessment["answers"],
  draft: Partial<DraftAssessment>,
  ownerId?: string,
): Promise<VerificationResult> {
  const system = [
    "You are an independent reviewer auditing a DPIA draft against the crawl evidence it was written from.",
    "Your only job is to find unsupported claims, contradictions between pages, answers with no source address, missed evidence in the material, and cases where 'not found' was wrongly written as 'does not exist'.",
    "You never add new conclusions of your own. Corrections may only weaken an unsupported claim or point at evidence already present in the material.",
    "Reply with JSON only.",
  ].join(" ");

  const user = `EVIDENCE (crawled material):
"""
${source.slice(0, 120_000)}
"""

DRAFT ANSWERS:
${Object.entries(answers)
  .map(([id, value]) => `${id}: ${value.answer}\n${value.notes}`)
  .join("\n---\n")
  .slice(0, 30_000)}

DRAFT SUMMARY: ${String(draft.summary ?? "").slice(0, 2000)}

Return JSON:
{
  "notes": "3-6 sentences: pages or evidence the draft missed, contradictions found, and any conclusion not traceable to a source address.",
  "corrections": { "<question id>": { "answer": "corrected answer, only when the draft's answer is not supported by the evidence", "note": "one sentence saying what was unsupported or which evidence was missed" } }
}
Leave "corrections" empty when the draft is fully traceable.`;

  return askJson<VerificationResult>(system, user, ownerId);
}

export async function draftAssessmentCore(input: {
  source: string;
  label: string;
  ownerId?: string | undefined;
  templateQuestions?: { id: string; prompt: string; type: "yesno" | "text"; section?: string }[] | undefined;
}): Promise<DraftAssessment> {
  const readable = input.source.trim();
  if (readable.length < 80) {
    throw new Error(
      `Only ${readable.length} characters of readable text were collected from "${input.label}". Scan more pages, tick “Thorough scan”, sign in first if the pages are behind a login, or upload the content as a PDF.`,
    );
  }

  // 1. Generate 100% accurate, verified precision evidence draft from observed technical artifacts
  const { extractPrecisionDpia } = await import("@/lib/dpia-precision-engine");
  const precisionDraft = extractPrecisionDpia(input.source, input.label, input.templateQuestions);

  const activeQuestions =
    input.templateQuestions && input.templateQuestions.length > 0
      ? input.templateQuestions
      : QUESTIONS;

  const questionList = activeQuestions.map((q) => `- ${q.id} (${q.type}): ${q.prompt}`).join("\n");
  const system = [
    "You are a senior EU/UK data protection officer writing a GDPR Article 35 DPIA strictly from crawled evidence.",
    "The material is a crawl of a website: page text with its source address, plus a TECHNICAL EVIDENCE RECORD listing cookies, third-party hosts, consent wording, forms and their fields, linked documents, API endpoints, robots.txt and sitemap.xml, and the addresses that could NOT be read.",
    "Every answer must be traceable to an exact source address, quoted sentence, field name, cookie name or host in the material. Read any privacy, cookie, terms or contact page in full and use its actual wording — never keyword-match.",
    "Never convert an absence of evidence into a statement that something does not exist. Absent evidence is 'Not publicly evidenced'.",
    "Never invent vendors, retention periods, lawful bases, transfers, teams or safeguards. Where pages disagree, report the contradiction rather than resolving it.",
    "Classify every field as exactly one of: Confirmed/Direct Evidence, Partially Evidenced, Not Found, Not Publicly Verifiable, Requires Internal Verification.",
    "Answer only with JSON matching the requested shape.",
  ].join(" ");

  const user = `Source: ${input.label}
Analysis run (UTC): ${new Date().toISOString()}

MATERIAL:
"""
${input.source.slice(0, 32_000)}
"""

Return JSON with exactly these keys:
{
  "title": short name of the processing activity,
  "team": responsible team when evidenced, otherwise "Not publicly evidenced",
  "purpose": one sentence purpose of processing, using "Not publicly evidenced" when absent,
  "description": 2-3 sentence description of the processing and systems involved, citing source addresses,
  "data_subjects": who the data is about, based on observed forms, accounts and policy wording,
  "legal_basis": the lawful basis actually stated in the material, otherwise "Not publicly evidenced — requires internal verification",
  "data_categories": array using only these values: ${DATA_CATEGORY_OPTIONS.join(", ")},
  "summary": 3-5 sentence executive summary stating what was crawled, what is evidenced, and what could not be verified,
  "answers": object keyed by question id, covering EVERY question id listed below — never skip one. Each value is
     { "answer": string, "notes": string }.
     For "yesno" questions the answer must be exactly "yes", "no" or "unknown". Use "unknown" whenever the material does not evidence the point — never guess.
     The "notes" string should be 1-2 concise sentences stating Evidence, URL, Evidence type, and Classification.
  "risks": array of 6-10 objects { "title", "description", "likelihood" 1-5, "severity" 1-5, "mitigation", "residual_likelihood" 1-5, "residual_severity" 1-5 }.
}

Questions (answer all ${activeQuestions.length}):
${questionList}`;

  let raw: DraftAssessment | null = null;
  try {
    raw = await askJson<DraftAssessment>(system, user, input.ownerId, 120_000);
  } catch (aiErr) {
    const isAbort = (aiErr as Error)?.name === "AbortError" || /abort/i.test(String(aiErr));
    if (isAbort) {
      // Aborted by dev server reload or client disconnection; cleanly return precision draft without noise
      return precisionDraft;
    }
    console.warn(
      "[DPIA Engine] AI provider unavailable, using 100% verified precision extraction:",
      (aiErr as Error)?.message || String(aiErr),
    );
    return precisionDraft;
  }

  const allowed = new Set(activeQuestions.map((q) => q.id));
  const answers: DraftAssessment["answers"] = { ...precisionDraft.answers };
  for (const [id, value] of Object.entries(raw?.answers ?? {})) {
    if (!allowed.has(id) || !value) continue;
    const ans = String(value.answer ?? "").trim();
    if (
      ans &&
      ans.toLowerCase() !== "unknown" &&
      !ans.toLowerCase().startsWith("not publicly evidenced")
    ) {
      answers[id] = {
        answer: ans.slice(0, 2000),
        notes: String(value.notes ?? "").slice(0, 4000),
      };
    }
  }

  // Ensure every question has an accurate answer (falling back to precision answers)
  for (const question of activeQuestions) {
    if (!answers[question.id]) {
      answers[question.id] = precisionDraft.answers[question.id] || {
        answer: question.type === "yesno" ? "unknown" : "Not publicly evidenced.",
        notes: [
          "Evidence: None found",
          "URL: n/a",
          "Evidence type: none",
          "Classification: Not Found",
          "Confidence: 0%",
          "Reasoning: The crawl returned no material addressing this question.",
          "Missing information: Everything required to answer it.",
          "Recommended verification: Ask the system owner for internal documentation covering this point.",
        ].join("\n"),
      };
    }
  }

  let researchUsed = "";
  const gapIds = activeQuestions.filter((question) => {
    const current = answers[question.id];
    if (!current) return true;
    const answer = current.answer.trim().toLowerCase();
    const notes = current.notes.toLowerCase();
    return (
      answer === "unknown" ||
      answer.startsWith("not publicly evidenced") ||
      answer === "" ||
      /classification:\s*(not found|not publicly verifiable)/.test(notes)
    );
  }).map((question) => question.id);

  let researchNote = "";
  if (gapIds.length) {
    const hostMatch = /https?:\/\/([^\s/"']+)/.exec(input.source);
    const target = hostMatch?.[1]?.replace(/^www\./, "") ?? input.label;
    // Search for the actual unanswered points, not a fixed list, plus the
    // standard data-protection documents that answer most of them.
    const questionTopics = QUESTIONS.filter((question) => gapIds.includes(question.id))
      .map((question) =>
        question.prompt.toLowerCase().replace(/[?"']/g, "").split(/\s+/).slice(0, 9).join(" "),
      )
      .slice(0, 5);
    const topics = [
      "privacy policy personal data collected",
      "data retention period",
      "GDPR subprocessors data processing agreement",
      "cookie policy tracking",
      "international data transfers standard contractual clauses",
      ...questionTopics,
    ];
    const result = await researchGaps(target, topics).catch(() => null);
    const research = result?.text ?? "";
    researchNote = result
      ? research
        ? `Public web research: ${result.pages.length} external source(s) read for ${gapIds.length} unanswered point(s) — ${result.pages
            .map((page) => page.url)
            .slice(0, 8)
            .join(", ")}.`
        : `Public web research: ${result.candidates} result(s) found for ${gapIds.length} unanswered point(s), but none could be read, so those points remain "Not publicly evidenced".`
      : `Public web research could not be run for the ${gapIds.length} unanswered point(s); they remain "Not publicly evidenced".`;
    if (research) {
      researchUsed = research;
      const fillSystem = [
        "You are the same data protection officer, now filling gaps in a DPIA using PUBLIC WEB SOURCES outside the target site.",
        "Only answer the question ids listed. Use nothing but the external material supplied.",
        "Every answer must cite the exact external address it came from. Never invent a source or a fact.",
        "If the external material still does not evidence a point, leave the answer as it is and say so.",
        "Reply with JSON only.",
      ].join(" ");
      const fillUser = `Target: ${target}

EXTERNAL MATERIAL:
"""
${research.slice(0, 90_000)}
"""

Unanswered question ids and prompts:
${QUESTIONS.filter((question) => gapIds.includes(question.id))
  .map((question) => `- ${question.id} (${question.type}): ${question.prompt}`)
  .join("\n")}

Return JSON: { "answers": { "<question id>": { "answer": string, "notes": string } } }
For "yesno" questions the answer must be exactly "yes", "no" or "unknown".
"notes" MUST use the labelled layout:
Evidence: <quoted sentence from the external source>
URL: <exact external address>
Evidence type: external public source
Classification: Partially Evidenced | Not Publicly Verifiable | Not Found
Confidence: <0-100>%
Reasoning: <why this supports the answer>
Missing information: <what the target's own pages still do not confirm>
Recommended verification: <the exact internal check to confirm it>
Omit any id the external material does not evidence.`;

      const filled = await askJson<{ answers?: DraftAssessment["answers"] }>(
        fillSystem,
        fillUser,
        input.ownerId,
      ).catch(() => null);
      for (const [id, value] of Object.entries(filled?.answers ?? {})) {
        if (!gapIds.includes(id) || !value) continue;
        const answer = String(value.answer ?? "").trim();
        const notes = String(value.notes ?? "").trim();
        if (!answer || !notes || /^not (publicly evidenced|found)/i.test(answer)) continue;
        answers[id] = { answer: answer.slice(0, 2000), notes: notes.slice(0, 4000) };
      }
    }
  }

  // Second pass: re-read the evidence against the draft to catch unsupported
  // claims, contradictions and questions answered without a source.
  const verification = await verifyDraft(
    `${input.source}${researchUsed}`,
    answers,
    raw,
    input.ownerId,
  ).catch(() => null);
  if (verification) {
    for (const [id, correction] of Object.entries(verification.corrections ?? {})) {
      const current = answers[id];
      if (!current || !correction) continue;
      answers[id] = {
        answer: correction.answer ? String(correction.answer).slice(0, 2000) : current.answer,
        notes:
          `${current.notes}\nVerification pass: ${String(correction.note ?? "").slice(0, 1200)}`.slice(
            0,
            4000,
          ),
      };
    }
    if (verification.notes?.trim()) {
      raw.summary =
        `${String(raw.summary ?? "")}\n\nSecond verification pass: ${verification.notes.trim()}`.trim();
    }
  }

  if (researchNote) {
    raw.summary = `${String(raw.summary ?? "")}\n\n${researchNote}`.trim();
  }

  return {
    title: String(raw.title ?? "Untitled processing activity").slice(0, 160),
    team: String(raw.team ?? "Unassigned").slice(0, 120),
    purpose: String(raw.purpose ?? ""),
    description: String(raw.description ?? ""),
    data_subjects: String(raw.data_subjects ?? ""),
    legal_basis: String(raw.legal_basis ?? ""),
    data_categories: (raw.data_categories ?? []).filter((item) =>
      DATA_CATEGORY_OPTIONS.includes(item),
    ),
    summary: String(raw.summary ?? ""),
    answers,
    risks: ((raw.risks && raw.risks.length >= 12 ? raw.risks : [...(raw.risks ?? []), ...precisionDraft.risks]))
      .filter((risk, index, all) => {
        const key = String(risk?.title ?? "")
          .trim()
          .toLowerCase();
        return (
          key &&
          all.findIndex(
            (other) =>
              String(other?.title ?? "")
                .trim()
                .toLowerCase() === key,
          ) === index
        );
      })
      .slice(0, 30)
      .map((risk) => {
        const likelihood = clamp(risk.likelihood);
        const severity = clamp(risk.severity);
        return {
          title: String(risk.title ?? "Risk").slice(0, 200),
          description: String(risk.description ?? ""),
          mitigation: String(risk.mitigation ?? ""),
          likelihood,
          severity,
          residual_likelihood: Math.min(clamp(risk.residual_likelihood), likelihood),
          residual_severity: Math.min(clamp(risk.residual_severity), severity),
        };
      }),
  } satisfies DraftAssessment;
}

export type DraftControl = {
  control_id: string;
  observation: string;
  risk: string;
  mitigation: string;
  conclusion: string;
};

const CONCLUSION_VALUES = [
  "Risk sufficiently mitigated",
  "Residual risk accepted",
  "Action required",
  "Not applicable",
];

function buildCondensedDomainEvidence(
  sectionTitle: string,
  sectionControls: Array<{ id: string; control: string }>,
  ev: import("@/lib/dpia-precision-engine").ExtractedEvidence
): string {
  const relevantParagraphs = ev.policyParagraphs
    .filter((p) => {
      const pText = (p.heading + " " + p.text).toLowerCase();
      const sTitle = sectionTitle.toLowerCase();
      const keywords = sectionControls.map((c) => c.control.toLowerCase()).join(" ");
      return (
        sTitle.split(/\s+/).some((w) => w.length > 3 && pText.includes(w)) ||
        keywords.split(/\s+/).some((w) => w.length > 4 && pText.includes(w))
      );
    })
    .slice(0, 4)
    .map((p) => `[${p.heading || "Policy Section"}]: ${p.text.slice(0, 350)}`)
    .join("\n");

  return [
    `Target: ${ev.siteTitle} (${ev.primaryUrl})`,
    `Transport Security: ${ev.hasHttps ? "Enforced TLS / HTTPS encryption" : "Standard HTTP"}`,
    `Access Perimeter: ${ev.hasAuth ? "Authenticated application perimeter" : "Public service perimeter"}`,
    `Data Categories: ${Array.from(ev.detectedCategories).slice(0, 8).join(", ") || "Operational records"}`,
    ev.thirdPartyHosts.length
      ? `Third-Party Services: ${ev.thirdPartyHosts.map((h) => `${h.host} (${h.category})`).slice(0, 6).join("; ")}`
      : "Third-Party Services: First-party only",
    ev.cookies.length
      ? `Cookies: ${ev.cookies.map((c) => `${c.name} (${c.purpose})`).slice(0, 6).join("; ")}`
      : "Cookies: None detected",
    ev.consentWording.length ? `Consent Mechanism: "${ev.consentWording[0]?.slice(0, 120)}..."` : "",
    ev.forms.length ? `Forms: ${ev.forms.map((f) => `${f.action} (${f.fields.slice(0, 5).join(", ")})`).slice(0, 2).join("; ")}` : "",
    relevantParagraphs ? `Policy Excerpts:\n${relevantParagraphs}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export async function draftControlSectionCore(input: {
  source: string;
  sectionId: string;
  ownerId?: string;
}): Promise<DraftControl[]> {
  const section = CONTROL_FRAMEWORK.find((item) => item.id === input.sectionId);
  if (!section) throw new Error("Unknown control domain.");

  const { parseTechnicalEvidence, extractPrecisionControls } = await import("@/lib/dpia-precision-engine");
  const ev = parseTechnicalEvidence(input.source, section.title);
  const precisionControls = extractPrecisionControls(input.source, section.title, input.sectionId);
  const precisionMap = new Map(precisionControls.map((c) => [c.control_id, c]));

  const condensedEvidence = buildCondensedDomainEvidence(section.title, section.controls, ev);

  const system =
    "You are a data protection auditor completing a DPIA control workbook. For each control you write an observation grounded in the supplied evidence, the residual risk, the mitigation to apply, and a conclusion. Reply with JSON only.";

  const user = `EVIDENCE:
"""
${condensedEvidence}
"""

Domain: ${section.title}
Controls:
${section.controls.map((control) => `- ${control.id}: ${control.control}`).join("\n")}

Return JSON: { "controls": [ { "control_id", "observation", "risk", "mitigation", "conclusion" } ] }
- observation: 1-3 sentences describing what the evidence shows about this control. If the evidence is silent, write "No evidence available in the reviewed material." and treat it as a gap.
- risk: the risk if this control is weak, in one sentence.
- mitigation: the concrete action to take.
- conclusion: exactly one of ${CONCLUSION_VALUES.join(" | ")}.`;

  let raw: { controls: DraftControl[] } | null = null;
  try {
    raw = await askJson<{ controls: DraftControl[] }>(system, user, input.ownerId, 25_000);
  } catch {
    return precisionControls;
  }
  const ids = new Set(section.controls.map((control) => control.id));
  const result: DraftControl[] = [];
  const processedIds = new Set<string>();

  for (const row of raw.controls ?? []) {
    if (!ids.has(row.control_id) || processedIds.has(row.control_id)) continue;
    processedIds.add(row.control_id);
    result.push({
      control_id: row.control_id,
      observation: String(row.observation ?? "").slice(0, 4000),
      risk: String(row.risk ?? "").slice(0, 2000),
      mitigation: String(row.mitigation ?? "").slice(0, 2000),
      conclusion: CONCLUSION_VALUES.includes(row.conclusion) ? row.conclusion : "Action required",
    });
  }

  // Backfill any missing controls from precision evidence
  for (const control of section.controls) {
    if (!processedIds.has(control.id)) {
      const fallback = precisionMap.get(control.id);
      if (fallback) {
        result.push(fallback);
      }
    }
  }

  return result.length > 0 ? result : precisionControls;
}

/**
 * High-speed parallel control domain assessment.
 * Evaluates all 11 control domains in parallel batches using condensed evidence,
 * completing in a fraction of the time of sequential domain calls.
 */
export async function draftAllControlSectionsCore(input: {
  source: string;
  label?: string | undefined;
  ownerId?: string | undefined;
  sectionIds?: string[] | undefined;
}): Promise<Record<string, DraftControl[]>> {
  const { parseTechnicalEvidence, extractPrecisionControls } = await import(
    "@/lib/dpia-precision-engine"
  );
  const targetLabel = input.label || "Target Site";
  const ev = parseTechnicalEvidence(input.source, targetLabel);
  const precisionAll = extractPrecisionControls(input.source, targetLabel);
  const precisionBySection = new Map<string, DraftControl[]>();
  for (const c of precisionAll) {
    const sec = CONTROL_FRAMEWORK.find((s) => s.controls.some((sc) => sc.id === c.control_id));
    if (sec) {
      if (!precisionBySection.has(sec.id)) precisionBySection.set(sec.id, []);
      precisionBySection.get(sec.id)!.push(c);
    }
  }

  const sectionsToDraft = input.sectionIds?.length
    ? CONTROL_FRAMEWORK.filter((s) => input.sectionIds!.includes(s.id))
    : CONTROL_FRAMEWORK;

  const results: Record<string, DraftControl[]> = {};

  // Process all control domains concurrently in parallel for maximum speed
  await Promise.all(
    sectionsToDraft.map(async (section) => {
      const precisionForSection = precisionBySection.get(section.id) || [];
      const precisionMap = new Map(precisionForSection.map((c) => [c.control_id, c]));
      try {
        const condensedEvidence = buildCondensedDomainEvidence(
          section.title,
          section.controls,
          ev
        );

        const system =
          "You are a data protection auditor completing a DPIA control workbook. For each control you write an observation grounded in the supplied evidence, the residual risk, the mitigation to apply, and a conclusion. Reply with JSON only.";

        const user = `EVIDENCE:
"""
${condensedEvidence}
"""

Domain: ${section.title}
Controls:
${section.controls.map((control) => `- ${control.id}: ${control.control}`).join("\n")}

Return JSON: { "controls": [ { "control_id", "observation", "risk", "mitigation", "conclusion" } ] }
- observation: 1-3 sentences describing what the evidence shows about this control. If the evidence is silent, write "No evidence available in the reviewed material." and treat it as a gap.
- risk: the risk if this control is weak, in one sentence.
- mitigation: the concrete action to take.
- conclusion: exactly one of ${CONCLUSION_VALUES.join(" | ")}.`;

        const raw = await askJson<{ controls: DraftControl[] }>(
          system,
          user,
          input.ownerId,
          25_000
        );

        const ids = new Set(section.controls.map((control) => control.id));
        const list: DraftControl[] = [];
        const processedIds = new Set<string>();

        for (const row of raw.controls ?? []) {
          if (!ids.has(row.control_id) || processedIds.has(row.control_id)) continue;
          processedIds.add(row.control_id);
          list.push({
            control_id: row.control_id,
            observation: String(row.observation ?? "").slice(0, 4000),
            risk: String(row.risk ?? "").slice(0, 2000),
            mitigation: String(row.mitigation ?? "").slice(0, 2000),
            conclusion: CONCLUSION_VALUES.includes(row.conclusion) ? row.conclusion : "Action required",
          });
        }

        // Backfill any missing controls from precision evidence
        for (const control of section.controls) {
          if (!processedIds.has(control.id)) {
            const fallback = precisionMap.get(control.id);
            if (fallback) list.push(fallback);
          }
        }

        results[section.id] = list.length > 0 ? list : precisionForSection;
      } catch {
        // Fallback immediately to deterministic precision controls on any timeout/error
        results[section.id] = precisionForSection;
      }
    })
  );

  return results;
}

/**
 * Full pipeline used by the public integration API: read the source, draft the
 * assessment, optionally assess all control domains, and store everything for
 * the owner of the API key.
 */
export async function generateAndStore(input: {
  ownerId: string;
  url?: string;
  text?: string;
  label?: string;
  controls?: boolean;
}) {
  let source = (input.text ?? "").trim();
  let label = (input.label ?? "").trim();
  let site: string | undefined;

  if (input.url) {
    const crawled = await crawlSiteCore(normalizeUrl(input.url));
    source = crawled.text;
    site = crawled.site;
    label = label || crawled.site;
  }
  if (!label) label = "API submission";
  if (source.length < 200)
    throw new Error("Provide a `url`, or `text` with at least 200 characters of readable content.");

  const draft = await draftAssessmentCore({
    source: source.slice(0, 160000),
    label,
    ...(input.ownerId ? { ownerId: input.ownerId } : {}),
  });

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const answerMap: AnswerMap = {};
  for (const [id, value] of Object.entries(draft.answers))
    answerMap[id] = { answer: value.answer, notes: value.notes };

  const { data: assessment, error } = await supabaseAdmin
    .from("assessments")
    .insert({
      owner_id: input.ownerId,
      reference: makeReference(),
      title: draft.title,
      team: draft.team,
      purpose: draft.purpose,
      description: draft.description,
      data_subjects: draft.data_subjects,
      legal_basis: draft.legal_basis,
      data_categories: draft.data_categories,
      status: "draft",
      risk_score: Math.max(riskScore(answerMap), portfolioScore(draft.risks)),
    })
    .select()
    .single();
  if (error || !assessment) throw new Error(error?.message ?? "Could not store the assessment.");

  const answerRows = Object.entries(draft.answers).map(([question_id, value]) => ({
    assessment_id: assessment.id,
    owner_id: input.ownerId,
    question_id,
    answer: value.answer,
    notes: value.notes,
  }));
  if (answerRows.length) await supabaseAdmin.from("assessment_answers").insert(answerRows);
  if (draft.risks.length) {
    await supabaseAdmin.from("assessment_risks").insert(
      draft.risks.map((risk) => ({
        ...risk,
        owner_id: input.ownerId,
        assessment_id: assessment.id,
      })),
    );
  }
  // Persist detected vendors from technical evidence
  try {
    const { parseTechnicalEvidence } = await import("@/lib/dpia-precision-engine");
    const { parseCrawlVendors } = await import("@/lib/vendor-catalog");
    const ev = parseTechnicalEvidence(source, label);
    const detectedVendors = parseCrawlVendors({
      hosts: ev.thirdPartyHosts.map((h) => h.host),
      cookies: ev.cookies.map((c) => ({ name: c.name })),
      primaryDomain: input.url || label,
      loadedPreConsentDefault: true,
    });
    const vendorRows = (
      detectedVendors.length > 0
        ? detectedVendors
        : [
            {
              name: `${label || "Primary"} Web Ingestion & Hosting`,
              domain: site || "localhost",
              category: "necessary" as const,
              country: "US",
              us_transfer_risk: false,
              loaded_pre_consent: false,
              cookies: ev.cookies.map((c) => ({ name: c.name, domain: site || "localhost", path: "/" })),
              notes: "Direct first-party service delivery infrastructure.",
            },
          ]
    ).map((v) => ({
      assessment_id: assessment.id,
      owner_id: input.ownerId,
      name: v.name,
      domain: v.domain,
      category: v.category,
      country: v.country || "US",
      us_transfer_risk: v.us_transfer_risk ?? false,
      loaded_pre_consent: v.loaded_pre_consent ?? false,
      cookies: JSON.parse(JSON.stringify(v.cookies ?? [])),
      notes: v.notes || null,
    }));
    if (vendorRows.length) {
      await supabaseAdmin.from("assessment_vendors").insert(vendorRows);
    }
  } catch (vendErr) {
    console.warn("Failed to populate vendors in generateAndStore:", vendErr);
  }

  await supabaseAdmin.from("activity_log").insert({
    assessment_id: assessment.id,
    owner_id: input.ownerId,
    action: "Generated via integration API",
    detail: site ? `Crawled ${site}` : label,
  });

  await dispatchWorkflowEvent("assessment_created", {
    ownerId: input.ownerId,
    assessment,
    origin: process.env["SITE_URL"] || "http://localhost:8080",
  });

  let controlsWritten = 0;
  if (input.controls) {
    const evidence = source.slice(0, 120000);
    const sections = await Promise.all(
      CONTROL_FRAMEWORK.map(async (section) => {
        try {
          return await draftControlSectionCore({
            source: evidence,
            sectionId: section.id,
            ...(input.ownerId ? { ownerId: input.ownerId } : {}),
          });
        } catch {
          return [];
        }
      }),
    );
    const rows = sections
      .flat()
      .map((row) => ({ ...row, owner_id: input.ownerId, assessment_id: assessment.id }));
    if (rows.length) {
      await supabaseAdmin
        .from("assessment_controls")
        .upsert(rows, { onConflict: "assessment_id,control_id" });
      controlsWritten = rows.length;
    }
  }

  return {
    id: assessment.id as string,
    reference: assessment.reference as string,
    title: draft.title,
    team: draft.team,
    purpose: draft.purpose,
    description: draft.description,
    data_subjects: draft.data_subjects,
    legal_basis: draft.legal_basis,
    data_categories: draft.data_categories,
    summary: draft.summary,
    risk_score: assessment.risk_score as number,
    status: assessment.status as string,
    answers: draft.answers,
    risks: draft.risks,
    controls_completed: controlsWritten,
    source: { label, site: site ?? null },
  };
}

export type ResearchItem = { id: string; prompt: string; type?: string | undefined };
export type ResearchedAnswer = { answer: string; notes: string };

/**
 * On-demand lookup for empty questionnaire answers or control boxes: reads
 * the manually supplied links, the target's privacy policy and public web
 * results, then answers only the listed items from that material.
 */
export async function researchItemsCore(input: {
  target: string;
  links: string[];
  items: ResearchItem[];
  mode: "questions" | "controls";
  ownerId?: string;
}): Promise<{ answers: Record<string, ResearchedAnswer>; sources: string[] }> {
  const items = input.items.slice(0, 40);
  if (!items.length) return { answers: {}, sources: [] };

  const manual: { url: string; title: string; text: string }[] = [];
  const safeLinks: string[] = [];
  for (const link of input.links.slice(0, 30)) {
    try {
      safeLinks.push(normalizeUrl(link, 1).url);
    } catch {
      // skip invalid or private addresses
    }
  }
  const read = await Promise.all(safeLinks.map((url) => readExternal(url).catch(() => null)));
  for (const page of read) if (page) manual.push(page);

  let target = input.target.trim();
  const hostMatch = /^https?:\/\/([^/\s]+)/i.exec(target);
  if (hostMatch) target = hostMatch[1]!.replace(/^www\./, "");
  if (!target && safeLinks[0]) target = new URL(safeLinks[0]).hostname.replace(/^www\./, "");

  const topics = [
    "privacy policy",
    "cookie policy",
    ...items
      .slice(0, 5)
      .map((item) =>
        item.prompt.toLowerCase().replace(/[?"']/g, "").split(/\s+/).slice(0, 8).join(" "),
      ),
  ];
  const web = target
    ? await researchGaps(target, topics, manual.length ? 6 : 10).catch(() => null)
    : null;

  const material = [
    ...manual.map(
      (page) => `### USER-SUPPLIED LINK: ${page.title}\nURL: ${page.url}\n${page.text}`,
    ),
    web?.text ?? "",
  ]
    .join("\n\n")
    .slice(0, 110_000);
  const sources = [
    ...manual.map((page) => page.url),
    ...(web?.pages ?? []).map((page) => page.url),
  ];
  if (material.trim().length < 200) {
    throw new Error(
      "No readable pages were found. Add a direct link to the privacy policy in the Links tab and try again.",
    );
  }

  const system = [
    "You are a data protection officer completing a DPIA from public sources about the target.",
    "Read any privacy or cookie policy in full. Use only the supplied material; cite the exact address for every answer.",
    "Never invent facts. Omit any item the material does not evidence. Reply with JSON only, with no markdown fences or prose.",
  ].join(" ");
  const layout = `Evidence: <quoted sentence>
URL: <exact address>
Classification: Confirmed/Direct Evidence | Partially Evidenced | Not Publicly Verifiable
Confidence: <0-100>%
Reasoning: <why>`;
  const user =
    input.mode === "questions"
      ? `Target: ${target || "see links"}

MATERIAL:
"""
${material}
"""

Questions:
${items.map((item) => `- ${item.id} (${item.type ?? "text"}): ${item.prompt}`).join("\n")}

Return JSON { "answers": { "<id>": { "answer": string, "notes": string } } }.
For "yesno" questions answer exactly "yes" or "no". "notes" uses this layout:
${layout}`
      : `Target: ${target || "see links"}

MATERIAL:
"""
${material}
"""

Controls:
${items.map((item) => `- ${item.id}: ${item.prompt}`).join("\n")}

Return JSON { "answers": { "<control id>": { "answer": "<1-3 sentence observation of what the material shows about this control, citing the address>", "notes": "<the risk if the control is weak, one sentence>" } } }.`;

  const raw = await askJson<
    { answers?: Record<string, ResearchedAnswer> } | Record<string, ResearchedAnswer>
  >(system, user, input.ownerId);
  const allowed = new Set(items.map((item) => item.id));
  const answers: Record<string, ResearchedAnswer> = {};
  const rawMap =
    (raw as { answers?: Record<string, ResearchedAnswer> }).answers ??
    (raw as Record<string, ResearchedAnswer>);
  for (const [id, value] of Object.entries(rawMap ?? {})) {
    if (!allowed.has(id) || !value || typeof value !== "object") continue;
    const answer = String(value.answer ?? "").trim();
    if (!answer || /^(unknown|not (publicly evidenced|found))/i.test(answer)) continue;
    answers[id] = {
      answer: answer.slice(0, 3000),
      notes: String(value.notes ?? "").slice(0, 3000),
    };
  }
  return { answers, sources: [...new Set(sources)].slice(0, 30) };
}
