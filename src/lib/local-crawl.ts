import type { CrawlAuth, CrawlResult, CrawledPage, SkippedPage } from "@/lib/auth-crawl";
import {
  commonPathCandidates,
  extraCandidates,
  extractFooterLinks,
  extractSignals,
  hasLoginSuccessEvidence,
  inlineScripts,
  internalLinks,
  isPolicyUrl,
  looksLikeFailedLogin,
  looksLikeLoginPage,
  pageTitle,
  parseSitemap,
  routeLiteralsFromScript,
  scriptSources,
  sitemapsFromRobots,
  stripHtml,
} from "@/lib/crawl-shared";

export { isLocalHost } from "@/lib/crawl-shared";

export class LocalScanBlockedError extends Error {
  constructor(url: string) {
    super(
      `Your browser would not let this page read ${url}. That usually means the local app is on http:// while this page is on https://, or it does not allow cross-origin reads.`,
    );
    this.name = "LocalScanBlockedError";
  }
}

export function normalizeLocalUrl(input: string) {
  const trimmed = input.trim();
  const url = new URL(trimmed.startsWith("http") ? trimmed : `http://${trimmed}`);
  if (!/^https?:$/.test(url.protocol))
    throw new Error("Only http and https addresses can be read.");
  return url;
}

function authHeaders(auth?: CrawlAuth): Record<string, string> {
  if (!auth || auth.kind === "none") return {};
  if (auth.kind === "basic")
    return { authorization: `Basic ${btoa(`${auth.username}:${auth.password}`)}` };
  if (auth.kind === "header") {
    if (!auth.headerName.trim()) throw new Error("Add the header name to use for the sign-in.");
    return { [auth.headerName.trim()]: auth.headerValue };
  }
  return {};
}

async function readLocalPage(url: string, auth?: CrawlAuth) {
  let response: Response | null = null;
  const headers = authHeaders(auth);
  const useCookies = Boolean(
    auth && (auth.kind === "form" || auth.kind === "session" || auth.kind === "cookie"),
  );
  for (let attemptIndex = 0; attemptIndex < 3; attemptIndex += 1) {
    try {
      const res = await fetch(url, {
        mode: "cors",
        credentials: useCookies ? "include" : "omit",
        redirect: "follow",
        ...(Object.keys(headers).length ? { headers } : {}),
      });
      // Transient server failures (520 and friends) deserve a quick retry.
      if (res.status >= 500 && res.status <= 599 && attemptIndex < 2) {
        await new Promise((resolve) => setTimeout(resolve, 700 * (attemptIndex + 1)));
        continue;
      }
      response = res;
      break;
    } catch (error) {
      // If browser CORS or CSP blocked this direct fetch, fall back to server-assisted proxy fetch
      try {
        const { proxyFetch } = await import("@/lib/generate.functions");
        const proxied = await proxyFetch({ data: { url, headers } });
        if (proxied.ok && proxied.html) {
          return {
            url: proxied.url || url,
            html: proxied.html,
            title: pageTitle(proxied.html),
            text: stripHtml(proxied.html),
            signals: extractSignals(proxied.html),
            loginWall: looksLikeLoginPage(proxied.html),
          };
        }
      } catch {
        // proxy fetch failed, continue to retry or throw
      }
      if (attemptIndex < 2) {
        await new Promise((resolve) => setTimeout(resolve, 700 * (attemptIndex + 1)));
        continue;
      }
      throw error instanceof TypeError ? new LocalScanBlockedError(url) : error;
    }
  }
  if (!response) throw new LocalScanBlockedError(url);
  if (!response.ok) {
    if (response.status === 404) return null;
    if (response.status >= 500) {
      throw new Error(
        `The site's own server is failing right now (error ${response.status}) — this is a problem on their side, not yours. Wait a few minutes and scan again.`,
      );
    }
    throw new Error(`${url} answered with ${response.status}.`);
  }
  const html = await response.text();
  return {
    url: response.url || url,
    html,
    title: pageTitle(html),
    text: stripHtml(html),
    signals: extractSignals(html),
    loginWall: looksLikeLoginPage(html),
  };
}

/** Posts the sign-in form so the browser stores the session cookie for the crawl. */
async function signInLocally(auth: CrawlAuth, baseUrl: string) {
  if (auth.kind !== "form") return;
  const loginUrl = (auth.loginUrl && auth.loginUrl.trim()) || baseUrl;
  let html: string;
  try {
    const page = await fetch(loginUrl, {
      mode: "cors",
      credentials: "include",
      redirect: "follow",
    });
    html = await page.text();
  } catch {
    try {
      const { proxyFetch } = await import("@/lib/generate.functions");
      const proxied = await proxyFetch({ data: { url: loginUrl } });
      if (proxied.ok && proxied.html) {
        html = proxied.html;
      } else {
        throw new LocalScanBlockedError(loginUrl);
      }
    } catch {
      throw new LocalScanBlockedError(loginUrl);
    }
  }

  const forms = [...html.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/gi)];
  const form = forms.find((item) => /type\s*=\s*["']password["']/i.test(item[2] ?? "")) ?? forms[0];
  if (!form)
    throw new Error(
      "No sign-in form was found on that page. Give the exact login page address, or use a token header.",
    );

  const attrs = form[1] ?? "";
  const body = form[2] ?? "";
  const action = /action\s*=\s*["']([^"']*)["']/i.exec(attrs)?.[1] ?? loginUrl;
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

  try {
    const method = (/method\s*=\s*["']([^"']+)["']/i.exec(attrs)?.[1] ?? "post").toUpperCase();
    const requestUrl = new URL(target);
    if (method === "GET") {
      payload.forEach((value, key) => requestUrl.searchParams.set(key, value));
    }
    const response = await fetch(requestUrl, {
      method: method === "GET" ? "GET" : "POST",
      mode: "cors",
      credentials: "include",
      redirect: "follow",
      ...(method === "GET"
        ? {}
        : {
          headers: { "content-type": "application/x-www-form-urlencoded" },
          body: payload.toString(),
        }),
    });
    if (response.status === 401 || response.status === 403)
      throw new Error("The site rejected those sign-in details.");
    // Browsers cannot expose or carry Set-Cookie across sites over plain
    // http, so the page the login form returns is often the ONLY proof the
    // sign-in worked — parse and return it as the first crawled page.
    const landingHtml = await response.text();
    const landing = {
      url: response.url || target,
      html: landingHtml,
      title: pageTitle(landingHtml),
      text: stripHtml(landingHtml),
      signals: extractSignals(landingHtml),
      loginWall: looksLikeLoginPage(landingHtml),
    };
    const explicitSuccess = hasLoginSuccessEvidence(landingHtml, auth.successText);
    const unchangedLogin = stripHtml(landingHtml).slice(0, 4000) === stripHtml(html).slice(0, 4000);
    if (
      looksLikeFailedLogin(landingHtml) ||
      landing.loginWall ||
      (unchangedLogin && !explicitSuccess)
    ) {
      throw new Error("The site rejected those sign-in details.");
    }
    return landing;
  } catch (error) {
    if (error instanceof TypeError) throw new LocalScanBlockedError(target);
    throw error;
  }
}

/**
 * Reads a locally hosted site directly from the user's browser, so private
 * network addresses are reachable. Returns the same shape as the server crawl.
 */
export const MAX_LOCAL_PAGES = 100_000;

/** Finds page candidates hidden in sitemaps, robots.txt and the app's own scripts. */
async function discoverLocalCandidates(
  base: URL,
  html: string,
  auth: CrawlAuth | undefined,
  minedScripts: Set<string>,
) {
  const found = new Set<string>();
  const useCookies = Boolean(
    auth && (auth.kind === "form" || auth.kind === "session" || auth.kind === "cookie"),
  );
  const fetchText = async (url: string) => {
    try {
      const response = await fetch(url, {
        mode: "cors",
        credentials: useCookies ? "include" : "omit",
        redirect: "follow",
      });
      if (!response.ok) return "";
      return await response.text();
    } catch {
      try {
        const { proxyFetch } = await import("@/lib/generate.functions");
        const proxied = await proxyFetch({ data: { url } });
        if (proxied.ok && proxied.html) return proxied.html;
      } catch {}
      return "";
    }
  };

  for (const candidate of extraCandidates(html, base)) found.add(candidate);
  for (const code of inlineScripts(html)) {
    for (const url of routeLiteralsFromScript(code, base)) found.add(url);
  }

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

  for (const script of scriptSources(html, base)) {
    if (minedScripts.has(script)) continue;
    minedScripts.add(script);
    const code = await fetchText(script);
    if (!code) continue;
    for (const url of routeLiteralsFromScript(code.slice(0, 1_500_000), base)) found.add(url);
  }
  return [...found];
}

/** Tries well-known page names that nothing on the site links to. */
async function probeLocalCommonPaths(base: URL, auth?: CrawlAuth) {
  const useCookies = Boolean(
    auth && (auth.kind === "form" || auth.kind === "session" || auth.kind === "cookie"),
  );
  const headers = authHeaders(auth);
  const candidates = commonPathCandidates(base);
  const alive: string[] = [];
  for (let index = 0; index < candidates.length; index += 6) {
    await Promise.all(
      candidates.slice(index, index + 6).map(async (url) => {
        try {
          const response = await fetch(url, {
            method: "GET",
            mode: "cors",
            credentials: useCookies ? "include" : "omit",
            redirect: "follow",
            ...(Object.keys(headers).length ? { headers } : {}),
          });
          if (response.ok && response.status === 200) {
            const text = await response.text();
            if (text.length > 300) alive.push(url);
          }
        } catch {
          // unreachable or blocked — ignore
        }
      }),
    );
  }
  return alive;
}

export async function crawlLocal(input: {
  url: string;
  depth: number;
  auth?: CrawlAuth;
  extraPaths?: string[];
  skipUrls?: string[];
}): Promise<CrawlResult> {
  const base = normalizeLocalUrl(input.url);
  const depth = input.depth && input.depth > 0 ? input.depth : MAX_LOCAL_PAGES;

  const authProvided = Boolean(input.auth && input.auth.kind !== "none");

  // Read the page once WITHOUT credentials as a baseline for comparison.
  let baseline: Awaited<ReturnType<typeof readLocalPage>> | null = null;
  if (authProvided) {
    try {
      baseline = await readLocalPage(base.toString(), undefined);
    } catch {
      baseline = null;
    }
  }

  let first: Awaited<ReturnType<typeof readLocalPage>>;
  try {
    if (input.auth && input.auth.kind === "form") {
      // Use the login form's own response as the first page: the browser
      // cannot carry the session cookie across sites over plain http, so a
      // re-read would just show the login screen again.
      const landing = await signInLocally(input.auth, base.toString());
      if (!landing) throw new Error("The sign-in form did not return a page.");
      first = landing;
    } else {
      first = await readLocalPage(base.toString(), input.auth);
    }
  } catch (error) {
    if (authProvided && !(error instanceof LocalScanBlockedError)) {
      return { site: base.host, pages: [], text: "", loginWallOnly: true, loginStatus: "failed" };
    }
    throw error;
  }

  if (!first) {
    if (authProvided) {
      return { site: base.host, pages: [], text: "", loginWallOnly: true, loginStatus: "failed" };
    }
    throw new Error(`Could not load ${base.toString()} (page not found or inaccessible).`);
  }

  // If the page looks identical with and without the credentials, the
  // sign-in did not actually work — never report success.
  const unchanged =
    authProvided &&
    baseline !== null &&
    baseline.text.trim().slice(0, 2000) === first.text.trim().slice(0, 2000);
  // Basic/token sign-ins always travel with the request, so identical content
  // is not proof of failure — only a form login needs that extra evidence.
  const noEvidence =
    unchanged &&
    input.auth?.kind === "form" &&
    !hasLoginSuccessEvidence(first.html, input.auth.successText);

  // When credentials were given, the sign-in must actually work before any
  // crawling happens — otherwise we would only collect login screens.
  if (authProvided && (first.loginWall || noEvidence)) {
    return {
      site: base.host,
      pages: [
        {
          url: base.toString(),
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
  const pages: CrawledPage[] = [
    {
      url: base.toString(),
      title: first.title,
      chars: first.text.length,
      authenticated: authProvided,
      loginWall: first.loginWall,
    },
  ];
  let combined = first.loginWall
    ? ""
    : `# ${first.title || base.host}\nURL: ${base.toString()}\n${first.signals}\n${first.text.slice(0, 20000)}`;

  // Keep following internal links until the site is exhausted or we reach
  // the page ceiling / time budget.
  const limit = depth;
  const deadline = Date.now() + 180_000;
  const seen = new Set<string>([base.toString()]);
  // Addresses read by an earlier run of the same scan are never read twice.
  for (const done of input.skipUrls ?? []) seen.add(done);
  const minedScripts = new Set<string>();
  const skipped: SkippedPage[] = [];
  const queue: string[] = [];
  const enqueue = (link: string) => {
    if (seen.has(link) || seen.size > 200_000) return;
    seen.add(link);
    queue.push(link);
  };
  // 1. Footer links from landing page with priority
  for (const link of extractFooterLinks(first.html, base)) enqueue(link);
  // 2. All internal links from landing page
  for (const link of internalLinks(first.html, base)) enqueue(link);
  for (const path of input.extraPaths ?? []) {
    try {
      enqueue(new URL(path.trim(), base).toString());
    } catch {
      // ignore an unusable manual path
    }
  }
  if (limit > 1) {
    for (const link of await discoverLocalCandidates(base, first.html, input.auth, minedScripts))
      enqueue(link);
    for (const link of await probeLocalCommonPaths(base, input.auth)) enqueue(link);
  }

  let deepMines = 3;

  while (queue.length && pages.length < limit && Date.now() < deadline) {
    // Prioritize policy and footer endpoints
    queue.sort((a, b) => Number(isPolicyUrl(b)) - Number(isPolicyUrl(a)));
    // Read several pages at once so a large site fits inside the budget.
    const batch = queue.splice(0, 18);
    const results = await Promise.all(
      batch.map(async (link) => {
        try {
          const page = await readLocalPage(link, input.auth);
          if (!page) return null;
          return { link, page };
        } catch (error) {
          const msg = error instanceof Error ? error.message : "Could not be read.";
          if (!msg.includes("404")) {
            skipped.push({ url: link, reason: msg });
          }
          return null;
        }
      }),
    );
    for (const entry of results) {
      if (!entry || !entry.page) continue;
      const { link, page } = entry;
      let pageBase = base;
      try {
        pageBase = new URL(page.url, base);
      } catch {
        pageBase = base;
      }
      for (const next of extractFooterLinks(page.html, pageBase)) enqueue(next);
      for (const next of internalLinks(page.html, pageBase)) enqueue(next);
      for (const next of extraCandidates(page.html, pageBase)) enqueue(next);
      if (isPolicyUrl(page.url)) {
        for (const related of internalLinks(page.html, pageBase)) enqueue(related);
      }
      if (deepMines > 0 && Date.now() < deadline) {
        deepMines -= 1;
        for (const next of await discoverLocalCandidates(
          pageBase,
          page.html,
          input.auth,
          minedScripts,
        ))
          enqueue(next);
      }
      if (authProvided && input.auth?.kind !== "basic" && (page.loginWall || looksLikeFailedLogin(page.html))) {
        skipped.push({ url: link, reason: "Showed a sign-in screen" });
        continue;
      }
      if (pages.length >= limit) continue;
      const thin = !page.loginWall && page.text.length < 200;
      pages.push({
        url: link,
        title: page.title,
        chars: page.text.length,
        authenticated: authProvided,
        loginWall: page.loginWall,
        ...(thin ? { note: "Found, little readable text" } : {}),
      });
      if (page.loginWall) continue;
      combined += `\n\n# ${page.title || link}\nURL: ${link}\n${page.signals}\n${page.text.slice(0, 12000)}`;
    }
  }

  const loginWallOnly = pages.length > 0 && pages.every((page) => page.loginWall);
  return {
    site: base.host,
    pages,
    text: combined.slice(0, 160000),
    loginWallOnly,
    loginStatus,
    skipped,
    discovered: seen.size,
    pending: queue.slice(0, 50_000),
  };
}
