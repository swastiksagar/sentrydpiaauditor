import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { CrawlAuth } from "@/lib/auth-crawl";

export type { DraftAssessment, DraftRisk, DraftControl } from "@/lib/dpia-engine.server";

export const crawlSite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (input: {
      url: string;
      depth?: number;
      auth?: CrawlAuth;
      extraPaths?: string[];
      thorough?: boolean;
      skipUrls?: string[];
      crawlerProvider?: "sentry" | "scrapling" | "scrapy" | "crawlee" | "playwright" | "firecrawl" | "local";
    }) => input,
  )
  .handler(async ({ data }) => {
    const engine = await import("@/lib/dpia-engine.server");
    const normalized = engine.normalizeUrl(data.url, data.depth);
    return engine.crawlSiteCore({
      ...normalized,
      ...(data.auth ? { auth: data.auth } : {}),
      ...(data.extraPaths?.length ? { extraPaths: data.extraPaths.slice(0, 50_000) } : {}),
      ...(data.thorough ? { thorough: true } : {}),
      ...(data.skipUrls?.length ? { skipUrls: data.skipUrls.slice(0, 50_000) } : {}),
      ...(data.crawlerProvider ? { crawlerProvider: data.crawlerProvider } : {}),
    });
  });

export const getScraplingStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { checkScraplingInstalled } = await import("@/lib/scrapling.server");
    return checkScraplingInstalled();
  });

export const installScraplingPackage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { installScrapling } = await import("@/lib/scrapling.server");
    return installScrapling();
  });

export const testScraplingUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { url: string }) => input)
  .handler(async ({ data }) => {
    const { crawlUrlWithScrapling } = await import("@/lib/scrapling.server");
    return crawlUrlWithScrapling(data.url, { stealth: true });
  });

export const getScrapyStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { checkScrapyInstalled } = await import("@/lib/scrapy.server");
    return checkScrapyInstalled();
  });

export const installScrapyPackage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { installScrapy } = await import("@/lib/scrapy.server");
    return installScrapy();
  });

export const testScrapyUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { url: string }) => input)
  .handler(async ({ data }) => {
    const { crawlUrlWithScrapy } = await import("@/lib/scrapy.server");
    return crawlUrlWithScrapy(data.url);
  });

export const getCrawleeStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { checkCrawleeInstalled } = await import("@/lib/crawlee.server");
    return checkCrawleeInstalled();
  });

export const installCrawleePackage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { installCrawlee } = await import("@/lib/crawlee.server");
    return installCrawlee();
  });

export const testCrawleeUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { url: string }) => input)
  .handler(async ({ data }) => {
    const { crawlUrlWithCrawlee } = await import("@/lib/crawlee.server");
    return crawlUrlWithCrawlee(data.url);
  });

export const draftAssessment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (input: {
      source: string;
      label: string;
      templateQuestions?: { id: string; prompt: string; type: "yesno" | "text"; section?: string }[] | undefined;
    }) => ({
      source: String(input.source ?? "").slice(0, 190000),
      label: String(input.label ?? "Uploaded source").slice(0, 300),
      templateQuestions: input.templateQuestions,
    }),
  )
  .handler(async ({ data, context }) => {
    const { draftAssessmentCore } = await import("@/lib/dpia-engine.server");
    return draftAssessmentCore({ ...data, ownerId: context.userId });
  });

export const draftControlSection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { source: string; sectionId: string }) => ({
    source: String(input.source ?? "").slice(0, 120000),
    sectionId: String(input.sectionId ?? ""),
  }))
  .handler(async ({ data, context }) => {
    const { draftControlSectionCore } = await import("@/lib/dpia-engine.server");
    return draftControlSectionCore({ ...data, ownerId: context.userId });
  });

export const draftAllControlSections = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { source: string; label?: string; sectionIds?: string[] }) => ({
    source: String(input.source ?? "").slice(0, 190000),
    label: input.label ? String(input.label).slice(0, 300) : undefined,
    sectionIds: Array.isArray(input.sectionIds) ? input.sectionIds.map((s) => String(s).slice(0, 50)) : undefined,
  }))
  .handler(async ({ data, context }) => {
    const { draftAllControlSectionsCore } = await import("@/lib/dpia-engine.server");
    return draftAllControlSectionsCore({
      source: data.source,
      label: data.label,
      sectionIds: data.sectionIds,
      ownerId: context.userId,
    });
  });


export const researchItems = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (input: {
      target: string;
      links: string[];
      items: { id: string; prompt: string; type?: string }[];
      mode: "questions" | "controls";
    }) => ({
      target: String(input.target ?? "").slice(0, 300),
      links: (Array.isArray(input.links) ? input.links : [])
        .map((link) => String(link).slice(0, 1000))
        .slice(0, 10),
      items: (Array.isArray(input.items) ? input.items : []).slice(0, 40).map((item) => ({
        id: String(item.id).slice(0, 40),
        prompt: String(item.prompt).slice(0, 500),
        type: item.type ? String(item.type).slice(0, 20) : undefined,
      })),
      mode: input.mode === "controls" ? ("controls" as const) : ("questions" as const),
    }),
  )
  .handler(async ({ data, context }) => {
    const { researchItemsCore } = await import("@/lib/dpia-engine.server");
    return researchItemsCore({ ...data, ownerId: context.userId });
  });

export const verifyBasicAuth = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { url: string; username: string; password: string }) => ({
    url: String(input.url ?? "").trim(),
    username: String(input.username ?? "").trim(),
    password: String(input.password ?? ""),
  }))
  .handler(async ({ data }) => {
    const { url, username, password } = data;
    const rawUrl = (url ?? "").trim();
    if (!rawUrl) throw new Error("Target website URL is required");
    const isLocal = /^(localhost|127\.0\.0\.1|192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.)/i.test(
      rawUrl.replace(/^https?:\/\//i, ""),
    );
    let targetUrl = rawUrl;
    if (!/^https?:\/\//i.test(targetUrl)) {
      targetUrl = isLocal ? `http://${rawUrl}` : `https://${rawUrl}`;
    }

    const token = Buffer.from(`${username ?? ""}:${password ?? ""}`).toString("base64");

    async function attemptFetch(attemptUrl: string) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      try {
        const res = await fetch(attemptUrl, {
          method: "GET",
          headers: {
            authorization: `Basic ${token}`,
            "user-agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            accept: "text/html,application/xhtml+xml,application/json,*/*",
          },
          redirect: "follow",
          signal: controller.signal,
        });
        clearTimeout(timeout);
        return res;
      } catch (e) {
        clearTimeout(timeout);
        throw e;
      }
    }

    try {
      let res: Response;
      try {
        res = await attemptFetch(targetUrl);
      } catch (initialErr) {
        // If https failed and URL was auto-prefixed with https, fallback to http
        if (targetUrl.startsWith("https://") && !rawUrl.startsWith("https://")) {
          const httpUrl = targetUrl.replace(/^https:\/\//i, "http://");
          res = await attemptFetch(httpUrl);
        } else {
          throw initialErr;
        }
      }

      if (res.status === 401 || res.status === 403) {
        return {
          ok: false,
          status: res.status,
          message: "Wrong credential or failed login",
        };
      }

      const body = await res.text().catch(() => "");
      const { looksLikeFailedLogin, looksLikeLoginPage } = await import("@/lib/crawl-shared");
      if (looksLikeFailedLogin(body) || looksLikeLoginPage(body)) {
        return {
          ok: false,
          status: 401,
          message: "Wrong credential or failed login",
        };
      }

      if (res.ok || (res.status >= 200 && res.status < 400)) {
        return {
          ok: true,
          status: res.status,
          message: "Successful login",
        };
      }

      return {
        ok: false,
        status: res.status,
        message: "Wrong credential or failed login",
      };
    } catch (err) {
      console.warn("[verifyBasicAuth error]", (err as Error)?.message);
      return {
        ok: false,
        status: 0,
        message: "Wrong credential or failed login",
      };
    }
  });

export const playwrightLogin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(
    (input: {
      url: string;
      username: string;
      password: string;
      headed?: boolean;
      keepOpenSeconds?: number;
    }) => ({
      url: String(input.url ?? "").trim(),
      username: String(input.username ?? "").trim(),
      password: String(input.password ?? ""),
      headed: Boolean(input.headed),
      keepOpenSeconds: Number(input.keepOpenSeconds ?? 0),
    }),
  )
  .handler(async ({ data }) => {
    const { performPlaywrightLogin } = await import("@/lib/playwright-auth.server");
    return performPlaywrightLogin(data);
  });

export const proxyFetch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: { url: string; headers?: Record<string, string> }) => ({
    url: String(input.url ?? "").trim(),
    headers: input.headers ?? {},
  }))
  .handler(async ({ data }) => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 14_000);
      const res = await fetch(data.url, {
        headers: {
          "user-agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
          accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
          ...data.headers,
        },
        redirect: "follow",
        signal: controller.signal,
      }).finally(() => clearTimeout(timer));

      const html = await res.text().catch(() => "");
      return {
        ok: res.ok,
        status: res.status,
        url: res.url || data.url,
        html,
      };
    } catch (err: unknown) {
      return {
        ok: false,
        status: 500,
        url: data.url,
        html: "",
        error: (err as Error)?.message || String(err),
      };
    }
  });

