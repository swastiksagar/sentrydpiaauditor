import { createRequire } from "node:module";
import type { Browser, BrowserContext, Page, Response as PlaywrightResponse } from "playwright";
import { isAuthenticationPath, looksLikeFailedLogin, hasLoginSuccessEvidence } from "@/lib/crawl-shared";

export interface PlaywrightScannedPage {
  url: string;
  title: string;
  chars: number;
  html: string;
  text: string;
  signals: string;
  tabName?: string | undefined;
  fields: Array<{
    name: string;
    type: string;
    label?: string | undefined;
    placeholder?: string | undefined;
    required?: boolean | undefined;
    tag: string;
  }>;
  links: string[];
}

export interface PlaywrightLoginResult {
  ok: boolean;
  status: number;
  message: string;
  url?: string | undefined;
  title?: string | undefined;
  html?: string | undefined;
  text?: string | undefined;
  signals?: string | undefined;
  bodySnippet?: string | undefined;
  cookies?: Array<{ name: string; value: string; domain?: string | undefined; path?: string | undefined }> | undefined;
  failureReason?: string | undefined;
  crawledPages?: PlaywrightScannedPage[] | undefined;
  discoveredLinks?: string[] | undefined;
  totalFieldsScanned?: number | undefined;
  networkHosts?: string[] | undefined;
}

function getPlaywrightChromium() {
  try {
    const req = createRequire(import.meta.url);
    const pw = req("playwright");
    return pw?.chromium ?? null;
  } catch (e1) {
    try {
      const nodeRequire =
        typeof require !== "undefined"
          ? require
          : typeof module !== "undefined" && module.require
            ? module.require
            : null;
      if (nodeRequire) {
        const pw = nodeRequire("playwright");
        return pw?.chromium ?? null;
      }
    } catch {
      // ignore
    }
    return null;
  }
}

/**
 * Launches Chromium or Edge via Playwright, supporting both headless and headed modes.
 */
async function launchBrowser(headless = true): Promise<Browser | null> {
  const chromium = getPlaywrightChromium();
  if (!chromium) return null;

  const browserArgs = [
    "--disable-blink-features=AutomationControlled",
    "--disable-web-security", // Disables Same-Origin Policy (CORS)
    "--disable-features=IsolateOrigins,site-per-process", // Disables site isolation restrictions
    "--allow-running-insecure-content", // Allows mixed HTTP/HTTPS content
    "--ignore-certificate-errors", // Ignores SSL/TLS errors on local/self-signed certs
    "--allow-insecure-localhost", // Allows insecure localhost connections
    "--disable-site-isolation-trials",
  ];

  if (headless) {
    // In headless mode: try bundled Chromium first (fastest and isolated)
    try {
      return await chromium.launch({
        headless: true,
        args: browserArgs,
      });
    } catch {
      try {
        return await chromium.launch({
          channel: "msedge",
          headless: true,
          args: browserArgs,
        });
      } catch {
        try {
          return await chromium.launch({
            channel: "chrome",
            headless: true,
            args: browserArgs,
          });
        } catch {
          return null;
        }
      }
    }
  } else {
    // In headed mode: try Microsoft Edge first (native Windows GUI), fallback to Chromium
    try {
      return await chromium.launch({
        channel: "msedge",
        headless: false,
        args: browserArgs,
      });
    } catch {
      try {
        return await chromium.launch({
          headless: false,
          args: browserArgs,
        });
      } catch {
        try {
          return await chromium.launch({
            channel: "chrome",
            headless: false,
            args: browserArgs,
          });
        } catch {
          return null;
        }
      }
    }
  }
}

/**
 * Creates a stealth browser context configured to bypass bot/human detection (Cloudflare, Akamai, Datadome).
 * Masks navigator.webdriver, mocks plugins/languages, and sets authentic browser headers.
 */
async function createStealthContext(
  browser: Browser,
  options?: {
    httpCredentials?: { username: string; password: string } | undefined;
    viewport?: { width: number; height: number } | undefined;
  }
): Promise<BrowserContext> {
  const context = await browser.newContext({
    ...(options?.httpCredentials ? { httpCredentials: options.httpCredentials } : {}),
    bypassCSP: true,
    viewport: options?.viewport ?? { width: 1440, height: 900 },
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    ignoreHTTPSErrors: true,
    locale: "en-US",
    timezoneId: "America/New_York",
    extraHTTPHeaders: {
      "accept-language": "en-US,en;q=0.9",
      "sec-ch-ua": '"Google Chrome";v="131", "Chromium";v="131", "Not_A Brand";v="24"',
      "sec-ch-ua-mobile": "?0",
      "sec-ch-ua-platform": '"Windows"',
    },
  });

  // Inject stealth evasion script into every document before scripts execute
  await context.addInitScript(() => {
    // 1. Mask navigator.webdriver
    Object.defineProperty(navigator, "webdriver", {
      get: () => undefined,
    });

    // 2. Mock chrome runtime object
    const anyWin = window as unknown as { chrome?: Record<string, unknown> };
    if (!anyWin.chrome) {
      anyWin.chrome = {
        runtime: {},
        loadTimes: () => {},
        csi: () => {},
        app: {},
      };
    }

    // 3. Mock plugins & mimeTypes
    Object.defineProperty(navigator, "plugins", {
      get: () => [
        { name: "Chrome PDF Plugin", filename: "internal-pdf-viewer" },
        { name: "Chrome PDF Viewer", filename: "mhjfbmdgcfjbbpaeojofohoefgiehjai" },
        { name: "Native Client", filename: "internal-nacl-plugin" },
      ],
    });

    Object.defineProperty(navigator, "languages", {
      get: () => ["en-US", "en"],
    });

    // 4. Mock permissions query
    const originalQuery = window.navigator.permissions?.query;
    if (originalQuery) {
      window.navigator.permissions.query = (parameters: unknown) => {
        const p = parameters as { name?: string };
        return p?.name === "notifications"
          ? Promise.resolve({ state: Notification.permission } as unknown as PermissionStatus)
          : originalQuery(parameters as PermissionDescriptor);
      };
    }
  });

  return context;
}

/**
 * Detects if a page is on a Cloudflare / bot / human challenge screen.
 * If detected, waits for silent Turnstile verification or interacts with the challenge checkbox.
 */
async function handleBotChallengeIfPresent(page: Page, maxWaitMs = 6_000): Promise<boolean> {
  const isChallengeActive = async () => {
    const title = (await page.title().catch(() => "")) || "";
    const textSnippet = await page
      .evaluate(() => (document.body?.innerText || "").slice(0, 3000).toLowerCase())
      .catch(() => "");
    const url = page.url() || "";
    return (
      /just a moment|checking your browser|verify you are human|are you a robot|attention required|ddos protection|challenge-platform|cf-turnstile|pardon our interruption|unusual traffic|security check/i.test(
        `${title} ${textSnippet} ${url}`
      )
    );
  };

  let challenged = await isChallengeActive();
  if (!challenged) return false;

  const start = Date.now();
  while (challenged && Date.now() - start < maxWaitMs) {
    await page.waitForTimeout(1000);

    // Attempt to locate and click Cloudflare Turnstile or challenge checkbox
    try {
      const frames = page.frames();
      for (const frame of frames) {
        const fUrl = frame.url();
        if (fUrl.includes("cloudflare") || fUrl.includes("turnstile") || fUrl.includes("challenge")) {
          const checkbox = await frame.$(
            'input[type="checkbox"], .ctp-checkbox-label, #challenge-stage, .mark'
          );
          if (checkbox) {
            await checkbox.click({ timeout: 1500 }).catch(() => {});
            break;
          }
        }
      }

      // Also try top-level challenge elements
      const mainBox = await page.$(
        '#challenge-stage input[type="checkbox"], .cf-turnstile input[type="checkbox"], #cf-stage input[type="checkbox"]'
      );
      if (mainBox) {
        await mainBox.click({ timeout: 1500 }).catch(() => {});
      }
    } catch {}

    challenged = await isChallengeActive();
    if (!challenged) break;
  }

  return !challenged;
}

/**
 * Extracts every field box, label, heading, table column, and sub-link from the current page.
 */
async function extractPageFieldBoxesAndText(page: Page, fallbackUrl: string): Promise<PlaywrightScannedPage> {
  const currentUrl = page.url() || fallbackUrl;
  const title = (await page.title().catch(() => "")) || "Application View";

  const data = await page.evaluate(() => {
    const fieldList: Array<{
      name: string;
      type: string;
      label?: string | undefined;
      placeholder?: string | undefined;
      required?: boolean | undefined;
      tag: string;
    }> = [];

    // Capture every field box: input, textarea, select, role="textbox", role="combobox", role="searchbox", role="spinbutton", role="listbox", contenteditable
    const elements = document.querySelectorAll(
      'input, textarea, select, [role="textbox"], [role="combobox"], [role="searchbox"], [role="spinbutton"], [role="listbox"], [contenteditable="true"]'
    );

    elements.forEach((el) => {
      const tag = el.tagName.toLowerCase();
      const type = (
        el.getAttribute("type") ||
        (tag === "textarea" ? "textarea" : tag === "select" ? "select" : "text")
      ).toLowerCase();
      if (["hidden", "submit", "button"].includes(type)) return;

      const name =
        el.getAttribute("name") ||
        el.getAttribute("id") ||
        el.getAttribute("data-field") ||
        el.getAttribute("data-name") ||
        "";
      const placeholder = el.getAttribute("placeholder") || "";
      const ariaLabel = el.getAttribute("aria-label") || "";
      const required = el.hasAttribute("required") || el.getAttribute("aria-required") === "true";

      let labelText = ariaLabel;
      if (!labelText && el.id) {
        try {
          const lbl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
          if (lbl) labelText = lbl.textContent?.trim() || "";
        } catch {}
      }
      if (!labelText) {
        const parentLabel = el.closest("label");
        if (parentLabel) labelText = parentLabel.textContent?.trim() || "";
      }
      if (!labelText) {
        const prev = el.previousElementSibling;
        if (
          prev &&
          (prev.tagName === "LABEL" ||
            prev.tagName === "SPAN" ||
            prev.classList.contains("label") ||
            prev.classList.contains("form-label") ||
            prev.classList.contains("control-label") ||
            prev.classList.contains("oxd-label"))
        ) {
          labelText = prev.textContent?.trim() || "";
        }
      }
      if (!labelText) {
        const group = el.closest(".form-group, .oxd-input-group, .field, .form-item, .ant-form-item, .MuiFormControl-root");
        if (group) {
          const groupLbl = group.querySelector("label, .oxd-label, .ant-form-item-label, .MuiFormLabel-root");
          if (groupLbl) labelText = groupLbl.textContent?.trim() || "";
        }
      }
      if (!labelText && placeholder) {
        labelText = placeholder;
      }
      if (!labelText) {
        labelText = el.getAttribute("title") || el.getAttribute("data-label") || "";
      }

      fieldList.push({
        name: name || labelText || type,
        type,
        label: labelText || placeholder || undefined,
        placeholder: placeholder || undefined,
        required,
        tag,
      });
    });

    // Table column headers (critical for HRM employee tables, payroll grids, CRM lead lists)
    const tableHeaders: string[] = [];
    document
      .querySelectorAll("th, [role='columnheader'], .table-header, .grid-header, .th, .oxd-table-header-cell, .ag-header-cell-text, .MuiDataGrid-columnHeaderTitle, .ant-table-cell")
      .forEach((th) => {
        const txt = th.textContent?.replace(/\s+/g, " ").trim();
        if (txt && txt.length < 80 && !tableHeaders.includes(txt)) {
          tableHeaders.push(txt);
        }
      });

    // Section headings, tabs, and card titles
    const headings: string[] = [];
    document
      .querySelectorAll("h1, h2, h3, h4, .card-title, .panel-title, .tab-title, [role='tab'], .nav-link")
      .forEach((h) => {
        const txt = h.textContent?.replace(/\s+/g, " ").trim();
        if (txt && txt.length < 100 && !headings.includes(txt)) {
          headings.push(txt);
        }
      });

    // Tab navigation items and links
    const links: string[] = [];
    const linkElements = document.querySelectorAll(
      'a[href], [role="tab"], button[data-tab], [data-route], [data-url], [data-href], [routerlink], [to], nav a, aside a, .sidebar a, .nav-tabs a, .menu a, .tab a, .oxd-main-menu a, .oxd-topbar-body-nav-tab a, .oxd-topbar-body-nav-tab-link'
    );

    linkElements.forEach((el) => {
      const href =
        el.getAttribute("href") ||
        el.getAttribute("data-url") ||
        el.getAttribute("data-href") ||
        el.getAttribute("data-route") ||
        el.getAttribute("to") ||
        el.getAttribute("routerlink");
      if (
        href &&
        !href.startsWith("javascript:") &&
        !href.startsWith("mailto:") &&
        !href.startsWith("tel:")
      ) {
        links.push(href);
      }
    });

    // Clean page text
    const text = document.body ? document.body.innerText || "" : "";
    const html = document.documentElement ? document.documentElement.outerHTML || "" : "";

    return {
      text,
      html,
      fieldList,
      tableHeaders,
      headings,
      links,
    };
  }).catch(() => ({
    text: "",
    html: "",
    fieldList: [],
    tableHeaders: [],
    headings: [],
    links: [],
  }));

  const signalParts: string[] = [];
  if (data.headings.length) {
    signalParts.push(`Headings: ${data.headings.slice(0, 30).join(" | ")}`);
  }
  if (data.fieldList.length) {
    const formattedFields = data.fieldList.map(
      (f) => `${f.name}${f.required ? "*" : ""} (${f.type}${f.label && f.label !== f.name ? ` - ${f.label}` : ""})`
    );
    signalParts.push(`Form fields: ${formattedFields.slice(0, 50).join(" | ")}`);
  }
  const labelNames = data.fieldList.map((f) => f.label).filter(Boolean);
  if (labelNames.length) {
    signalParts.push(`Field labels: ${[...new Set(labelNames)].slice(0, 40).join(" | ")}`);
  }
  if (data.tableHeaders.length) {
    signalParts.push(`Table columns: ${data.tableHeaders.slice(0, 40).join(" | ")}`);
  }

  return {
    url: currentUrl,
    title,
    chars: data.text.length,
    html: data.html,
    text: data.text,
    signals: signalParts.join("\n"),
    fields: data.fieldList,
    links: data.links,
  };
}

/**
 * Crawls through the tabs, sub-navigation views, and distinct internal URLs of the authenticated application.
 */
async function crawlAuthenticatedSession(
  page: Page,
  landingData: PlaywrightScannedPage,
  baseUrl: string,
  maxPages = 25,
): Promise<{
  scannedPages: PlaywrightScannedPage[];
  allLinks: string[];
}> {
  const scannedPages: PlaywrightScannedPage[] = [landingData];
  const visited = new Set<string>();

  const normalizeTarget = (raw: string, base: string): string | null => {
    try {
      const u = new URL(raw, base);
      const b = new URL(base);
      if (u.origin !== b.origin) return null;
      // Retain hash route if it starts with #/ or #!/
      if (!u.hash.startsWith("#/") && !u.hash.startsWith("#!/")) {
        u.hash = "";
      }
      return u.toString();
    } catch {
      return null;
    }
  };

  const normLanding = normalizeTarget(landingData.url, baseUrl) || landingData.url;
  visited.add(normLanding);

  const queue: string[] = [];
  const enqueue = (raw: string) => {
    const target = normalizeTarget(raw, page.url() || baseUrl);
    if (!target) return;
    if (visited.has(target)) return;
    if (/(logout|signout|sign-out|log-out|delete|destroy)/i.test(target)) return;
    visited.add(target);
    queue.push(target);
  };

  // Add all links discovered on landing page
  for (const l of landingData.links) {
    enqueue(l);
  }

  // Priority scoring for HRM and CRM tabs
  const hrmCrmRegex =
    /employee|staff|user|directory|attendance|timesheet|leave|payroll|salary|payslip|compensation|candidate|recruitment|performance|appraisal|lead|contact|customer|account|deal|pipeline|opportunity|sale|quote|invoice|support|ticket|setting|profile|document/i;

  queue.sort((a, b) => Number(hrmCrmRegex.test(b)) - Number(hrmCrmRegex.test(a)));

  // 1. Inspect in-page interactive tab buttons on landing page
  try {
    const tabSelectors = [
      '[role="tab"]',
      '.oxd-topbar-body-nav-tab',
      '.ant-tabs-tab',
      '.MuiTab-root',
      '.nav-tabs button',
      '.nav-tabs a',
      'button[data-tab]',
      '.tab-btn',
      '.tab-button',
      'nav button',
      '.menu-item',
      '.sidebar a',
      '.oxd-main-menu a',
    ];
    for (const sel of tabSelectors) {
      const tabs = await page.$$(sel).catch(() => []);
      for (const tab of tabs.slice(0, 10)) {
        if (scannedPages.length >= maxPages) break;
        try {
          const isVisible = await tab.isVisible().catch(() => false);
          if (!isVisible) continue;
          const tabText = (await tab.textContent().catch(() => ""))?.trim();
          if (!tabText || tabText.length > 50) continue;

          await tab.click({ timeout: 2000 }).catch(() => {});
          await page.waitForTimeout(600);

          const tabData = await extractPageFieldBoxesAndText(page, page.url());
          if (tabData.chars > 50 || tabData.fields.length > 0) {
            tabData.tabName = tabText;
            if (tabText && !tabData.title.includes(tabText)) {
              tabData.title = `${tabData.title} — [Tab: ${tabText}]`;
            }
            scannedPages.push(tabData);
            for (const l of tabData.links) enqueue(l);
          }
        } catch {
          // tab interaction error ignored
        }
      }
    }
  } catch {
    // ignore
  }

  // 2. Navigate to distinct URLs / hash routes
  const deadline = Date.now() + 25_000;
  while (queue.length > 0 && scannedPages.length < maxPages && Date.now() < deadline) {
    queue.sort((a, b) => Number(hrmCrmRegex.test(b)) - Number(hrmCrmRegex.test(a)));
    const nextUrl = queue.shift();
    if (!nextUrl) break;

    try {
      await page.goto(nextUrl, {
        waitUntil: "domcontentloaded",
        timeout: 7000,
      }).catch(() => {});

      await page.waitForTimeout(700);

      const pageData = await extractPageFieldBoxesAndText(page, nextUrl);
      if (pageData.chars > 50 || pageData.fields.length > 0 || pageData.html.length > 200) {
        scannedPages.push(pageData);
        for (const l of pageData.links) enqueue(l);

        // Scan any inner sub-tabs on this sub-page (e.g. employee salary tab, tax tab, emergency contact tab)
        try {
          const innerTabs = await page
            .$$('[role="tab"], .oxd-topbar-body-nav-tab, .ant-tabs-tab, .MuiTab-root, .nav-tabs a, button[data-tab]')
            .catch(() => []);
          for (const tab of innerTabs.slice(0, 8)) {
            if (scannedPages.length >= maxPages || Date.now() >= deadline) break;
            const isVisible = await tab.isVisible().catch(() => false);
            if (!isVisible) continue;
            const tabText = (await tab.textContent().catch(() => ""))?.trim();
            if (!tabText || tabText.length > 50) continue;
            const tabUrl = `${nextUrl}#tab=${encodeURIComponent(tabText)}`;
            if (visited.has(tabUrl)) continue;
            visited.add(tabUrl);

            await tab.click({ timeout: 1500 }).catch(() => {});
            await page.waitForTimeout(500);

            const innerTabData = await extractPageFieldBoxesAndText(page, tabUrl);
            if (innerTabData.chars > 50 || innerTabData.fields.length > 0) {
              innerTabData.tabName = tabText;
              innerTabData.title = `${innerTabData.title || pageData.title} — [Tab: ${tabText}]`;
              scannedPages.push(innerTabData);
              for (const l of innerTabData.links) enqueue(l);
            }
          }
        } catch {
          // inner tab check error ignored
        }
      }
    } catch {
      // navigation error ignored
    }
  }

  return {
    scannedPages,
    allLinks: Array.from(visited),
  };
}

/**
 * Automates login using Playwright:
 * 1. Configures HTTP Basic Auth credentials on browser context.
 * 2. Navigates to target website.
 * 3. If form inputs (username/password) are found on page, automatically fills them and submits.
 * 4. Checks response status and page content to accurately detect failed vs successful login.
 * 5. Scans all application tabs, sub-pages, field boxes, and data grids inside login.
 */
export async function performPlaywrightLogin({
  url,
  username,
  password,
  headed = false,
  keepOpenSeconds = 0,
}: {
  url: string;
  username: string;
  password: string;
  headed?: boolean;
  keepOpenSeconds?: number;
}): Promise<PlaywrightLoginResult> {
  const rawUrl = (url ?? "").trim();
  if (!rawUrl) {
    return { ok: false, status: 400, message: "Target URL is required" };
  }

  const isLocal = /^(localhost|127\.0\.0\.1|192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.)/i.test(
    rawUrl.replace(/^https?:\/\//i, ""),
  );
  let targetUrl = rawUrl;
  if (!/^https?:\/\//i.test(targetUrl)) {
    targetUrl = isLocal ? `http://${rawUrl}` : `https://${rawUrl}`;
  }

  let browser: Browser | null = null;
  try {
    browser = await launchBrowser(!headed);
    if (!browser) {
      return {
        ok: false,
        status: 500,
        message: "Wrong credential or failed login",
        failureReason: "Headless browser automation engine could not be launched to verify login credentials.",
      };
    }
    const context: BrowserContext = await createStealthContext(browser, {
      httpCredentials: username ? { username, password } : undefined,
      viewport: { width: 1280, height: 800 },
    });

    const page: Page = await context.newPage();

    // Dynamically collect all external hosts, trackers, beacons, and APIs requested by the web app
    const networkHosts = new Set<string>();
    const baseTargetHost = (() => {
      try {
        return new URL(targetUrl).hostname.toLowerCase().replace(/^www\./, "");
      } catch {
        return "";
      }
    })();

    page.on("request", (req) => {
      try {
        const u = new URL(req.url());
        const h = u.hostname.toLowerCase();
        if (
          h &&
          h !== "localhost" &&
          h !== "127.0.0.1" &&
          baseTargetHost &&
          h !== baseTargetHost &&
          h !== `www.${baseTargetHost}` &&
          !h.endsWith(`.${baseTargetHost}`)
        ) {
          networkHosts.add(h);
        }
      } catch {
        // ignore malformed URLs
      }
    });

    let initialResponse: PlaywrightResponse | null = null;
    let navError: string | null = null;

    try {
      initialResponse = await page.goto(targetUrl, {
        waitUntil: "domcontentloaded",
        timeout: 15000,
      });
      // Auto-detect and handle anti-bot / Turnstile challenges
      await handleBotChallengeIfPresent(page, 6000);
    } catch (err: unknown) {
      navError = (err as Error)?.message || String(err);
      // Check if the navigation error is an HTTP failure (like 401/403)
      if (
        navError.includes("ERR_HTTP_RESPONSE_CODE_FAILURE") ||
        navError.includes("401") ||
        navError.includes("403")
      ) {
        return {
          ok: false,
          status: 401,
          message: "Wrong credential or failed login",
          failureReason: "HTTP 401/403 Unauthorized: Rejected basic auth credentials",
        };
      }
    }

    const currentStatus = initialResponse?.status() ?? 0;
    if (currentStatus === 401 || currentStatus === 403) {
      return {
        ok: false,
        status: currentStatus,
        message: "Wrong credential or failed login",
        failureReason: `Target server returned HTTP ${currentStatus}`,
      };
    }

    // Comprehensive password selectors
    const passSelectors = [
      'input[type="password"]',
      'input[name*="pass" i]',
      'input[name="pwd"]',
      'input[name="passwd"]',
      'input[id*="pass" i]',
      'input[id="pwd"]',
      'input[id="passwd"]',
      'input[placeholder*="pass" i]',
      'input[autocomplete*="password" i]',
      'input[aria-label*="password" i]',
      'input[data-testid*="password" i]',
      'input[data-qa*="password" i]',
      '#password',
    ];

    // Helper to find password input across main page AND all embedded iframes
    const findPasswordInput = async () => {
      for (const sel of passSelectors) {
        const el = await page.$(sel);
        if (el && (await el.isVisible().catch(() => false))) {
          return el;
        }
      }
      for (const frame of page.frames()) {
        if (frame === page.mainFrame()) continue;
        for (const sel of passSelectors) {
          const el = await frame.$(sel).catch(() => null);
          if (el && (await el.isVisible().catch(() => false))) {
            return el;
          }
        }
      }
      return null;
    };

    let passEl = null;
    const startFormWait = Date.now();
    while (Date.now() - startFormWait < 12000) {
      passEl = await findPasswordInput();
      if (passEl) break;
      await page.waitForTimeout(300);
    }

    // If password field not found, check if this is a Multi-Step Login (e.g. Email first, then Password on next step)
    if (!passEl && (username || password)) {
      const step1UserEl = await page.$(
        'input[autocomplete="username"], input[type="email"], input[name*="user" i], input[name*="login" i], input[name*="email" i], input[id*="user" i], #username, #email'
      );
      if (step1UserEl && (await step1UserEl.isVisible().catch(() => false)) && username) {
        await step1UserEl.scrollIntoViewIfNeeded().catch(() => {});
        await step1UserEl.fill(username, { timeout: 2500 }).catch(() => {});
        await step1UserEl.evaluate((node: HTMLInputElement, val: string) => {
          node.value = val;
          node.dispatchEvent(new Event("input", { bubbles: true }));
          node.dispatchEvent(new Event("change", { bubbles: true }));
        }, username).catch(() => {});

        const nextBtn = await page.$(
          'button:has-text("Next"), button:has-text("Continue"), input[value*="Next" i], input[value*="Continue" i], button[type="submit"]'
        );
        if (nextBtn && (await nextBtn.isVisible().catch(() => false))) {
          await nextBtn.click({ timeout: 2500 }).catch(() => step1UserEl.press("Enter"));
        } else {
          await step1UserEl.press("Enter").catch(() => {});
        }

        const multiWait = Date.now();
        while (Date.now() - multiWait < 4000) {
          passEl = await findPasswordInput();
          if (passEl) break;
          await page.waitForTimeout(300);
        }
      }
    }

    // If password field still not found, try clicking a "Sign in" or "Log in" button/link on the page
    if (!passEl && (username || password)) {
      const loginTrigger = await page.$(
        'a[href*="login" i], a[href*="signin" i], button:has-text("Sign in"), button:has-text("Log in"), button:has-text("Login"), a:has-text("Sign in"), a:has-text("Log in"), a[href*="auth" i]'
      );
      if (loginTrigger && (await loginTrigger.isVisible().catch(() => false))) {
        await Promise.race([
          page.waitForLoadState("domcontentloaded", { timeout: 4000 }).catch(() => {}),
          loginTrigger.click().catch(() => {}),
        ]);
        const triggerWait = Date.now();
        while (Date.now() - triggerWait < 3000) {
          passEl = await findPasswordInput();
          if (passEl) break;
          await page.waitForTimeout(300);
        }
      }
    }

    // If still not found and current URL is root / home, try probing standard login subpaths
    if (!passEl && (username || password)) {
      try {
        const uObj = new URL(page.url());
        if (uObj.pathname === "/" || uObj.pathname === "") {
          const commonLoginPaths = ["/login", "/signin", "/auth/login", "/admin/login", "/app/login"];
          for (const p of commonLoginPaths) {
            const probePathUrl = new URL(p, uObj.origin).href;
            const res = await page.goto(probePathUrl, { waitUntil: "domcontentloaded", timeout: 5000 }).catch(() => null);
            if (res && res.status() >= 200 && res.status() < 400) {
              passEl = await findPasswordInput();
              if (passEl) break;
            }
          }
        }
      } catch {}
    }

    // If credentials were provided but NO password input could be found anywhere on page
    if (!passEl && (username || password)) {
      const { looksLikeFailedLogin, looksLikeLoginPage } = await import("@/lib/crawl-shared");
      const pageText = await page.content().catch(() => "");
      const isFailed = looksLikeFailedLogin(pageText);
      const isLogin = looksLikeLoginPage(pageText);

      // Verify if the endpoint genuinely requires HTTP Basic Auth by probing unauthenticated
      let requiresBasicAuth = false;
      try {
        const probeRes = await fetch(targetUrl, {
          headers: { "user-agent": "Mozilla/5.0" },
          redirect: "follow",
        });
        if (probeRes.status === 401 || probeRes.status === 403 || probeRes.headers.get("www-authenticate")) {
          requiresBasicAuth = true;
        }
      } catch {}

      // If server returned 200 OK with credentials, AND unauthenticated probe proved auth is required:
      if (requiresBasicAuth && currentStatus >= 200 && currentStatus < 400 && !isFailed && !isLogin) {
        // Genuine HTTP Basic Auth passed via context httpCredentials!
      } else {
        return {
          ok: false,
          status: 401,
          message: "Wrong credential or failed login",
          failureReason:
            "Target website login form or password field not found. If your sign-in page is separate from the home page, enter the full login address (e.g. https://yourproduct.com/login).",
          url: page.url(),
          title: await page.title().catch(() => ""),
        };
      }
    }

    // Look for user/email input, prioritizing inputs inside passEl's form
    const userSelectors = [
      'form input[autocomplete="username"]',
      'form input[name*="user" i]',
      'form input[name*="login" i]',
      'form input[name*="email" i]',
      'form input[id*="user" i]',
      'form input[type="email"]',
      'form input[placeholder*="user" i]',
      'form input[placeholder*="email" i]',
      'form input[type="text"]',
      'input[autocomplete="username"]',
      'input[name*="user" i]',
      'input[name*="login" i]',
      'input[name*="email" i]',
      'input[id*="user" i]',
      'input[type="email"]',
      '#username',
      '#email',
      '#id',
      'input[type="text"]',
    ];

    let userEl = null;
    if (passEl) {
      try {
        const handle = await passEl.evaluateHandle((el) => el.closest("form") || el.parentElement?.parentElement);
        const formEl = handle.asElement();
        if (formEl) {
          const candidateInputs = await formEl.$$(
            'input:not([type="hidden"]):not([type="password"]):not([type="submit"]):not([type="button"]):not([type="checkbox"]):not([type="radio"]):not([type="image"])'
          );
          // 1st pass: prioritize inputs explicitly named or autocomplete for user/email/login
          for (const cand of candidateInputs) {
            const isVis = await cand.isVisible().catch(() => false);
            if (!isVis) continue;
            const attr = await cand.evaluate((el: HTMLInputElement) =>
              `${el.name} ${el.id} ${el.placeholder} ${el.autocomplete} ${el.type}`.toLowerCase()
            ).catch(() => "");
            if (/user|login|email|username|\bid\b/i.test(attr)) {
              userEl = cand;
              break;
            }
          }
          // 2nd pass: take first visible text/email candidate input if no named match
          if (!userEl) {
            for (const cand of candidateInputs) {
              const isVis = await cand.isVisible().catch(() => false);
              if (isVis) {
                userEl = cand;
                break;
              }
            }
          }
        }
      } catch {}
    }

    if (!userEl) {
      for (const sel of userSelectors) {
        const cand = await page.$(sel);
        if (cand && (await cand.isVisible().catch(() => false))) {
          userEl = cand;
          break;
        }
      }
    }

    const initialUrl = page.url();

    // If login form inputs exist on the page, fill them and submit!
    if (passEl && (username || password)) {
      if (userEl && username) {
        await userEl.scrollIntoViewIfNeeded().catch(() => {});
        await userEl.click({ timeout: 2500 }).catch(() => {});
        await userEl.fill(username, { timeout: 2500 }).catch(async () => {
          await userEl?.type(username, { delay: 15, timeout: 2500 }).catch(() => {});
        });
        // Dispatch synthetic events so React, Vue, Angular, and native state all synchronize
        await userEl.evaluate((node: HTMLInputElement, val: string) => {
          node.value = val;
          node.dispatchEvent(new Event("input", { bubbles: true }));
          node.dispatchEvent(new Event("change", { bubbles: true }));
        }, username).catch(() => {});
      }
      if (password) {
        await passEl.scrollIntoViewIfNeeded().catch(() => {});
        await passEl.click({ timeout: 2500 }).catch(() => {});
        await passEl.fill(password, { timeout: 2500 }).catch(async () => {
          await passEl?.type(password, { delay: 15, timeout: 2500 }).catch(() => {});
        });
        await passEl.evaluate((node: HTMLInputElement, val: string) => {
          node.value = val;
          node.dispatchEvent(new Event("input", { bubbles: true }));
          node.dispatchEvent(new Event("change", { bubbles: true }));
        }, password).catch(() => {});
      }

      const submitSelectors = [
        'form button[type="submit"]',
        'form input[type="submit"]',
        'button[type="submit"]',
        'input[type="submit"]',
        'button:has-text("Sign in")',
        'button:has-text("Log in")',
        'button:has-text("Login")',
        'button:has-text("Submit")',
        '.oxd-button',
        'form button',
      ];

      let submitBtn = null;
      if (passEl) {
        try {
          const handle = await passEl.evaluateHandle((el) => el.closest("form") || el.parentElement?.parentElement);
          const formEl = handle.asElement();
          if (formEl) {
            for (const sel of submitSelectors) {
              const btn = await formEl.$(sel);
              if (btn && (await btn.isVisible().catch(() => false))) {
                submitBtn = btn;
                break;
              }
            }
          }
        } catch {}
      }

      if (!submitBtn) {
        for (const sel of submitSelectors) {
          const btn = await page.$(sel);
          if (btn && (await btn.isVisible().catch(() => false))) {
            submitBtn = btn;
            break;
          }
        }
      }

      // Execute single submission: either click submit button or press Enter on password field (never both)
      if (submitBtn) {
        await submitBtn.scrollIntoViewIfNeeded().catch(() => {});
        await Promise.race([
          Promise.all([
            page.waitForNavigation({ timeout: 5000, waitUntil: "domcontentloaded" }).catch(() => {}),
            submitBtn.click({ timeout: 4000 }).catch(async () => {
              await passEl?.press("Enter").catch(() => {});
            }),
          ]),
          new Promise((r) => setTimeout(r, 3000)),
        ]);
      } else {
        await Promise.race([
          Promise.all([
            page.waitForNavigation({ timeout: 5000, waitUntil: "domcontentloaded" }).catch(() => {}),
            passEl.press("Enter").catch(() => {}),
          ]),
          new Promise((r) => setTimeout(r, 3000)),
        ]);
      }

      // Poll for up to 8 seconds for client-side routing, DOM updates, or explicit error banners
      const waitStart = Date.now();
      while (Date.now() - waitStart < 8000) {
        await page.waitForTimeout(400);

        const curUrl = page.url();
        const { isAuthenticationPath } = await import("@/lib/crawl-shared");
        const urlChanged = curUrl !== initialUrl && !isAuthenticationPath(curUrl);

        // Check if explicit credential error banner appeared AND is actively visible
        const visibleError = await page
          .evaluate(() => {
            const selectors = [
              '[role="alert"]',
              '.alert-danger',
              '.alert-error',
              '.oxd-alert',
              '.login-error',
              '.ant-alert-error',
              '.notification-error',
              '.error-summary',
              '.toast-error',
              '.error-message',
              '.invalid-feedback',
            ];
            for (const s of selectors) {
              const els = Array.from(document.querySelectorAll(s));
              for (const el of els) {
                const style = window.getComputedStyle(el);
                const rect = el.getBoundingClientRect();
                if (
                  style &&
                  style.display !== "none" &&
                  style.visibility !== "hidden" &&
                  style.opacity !== "0" &&
                  rect.height > 0
                ) {
                  const txt = el.textContent?.trim().toLowerCase() || "";
                  if (
                    /(?:invalid|incorrect|wrong|bad)\s+(?:credentials?|password|username|email|user|login)|credentials?\s+(?:do\s+not\s+match|are\s+invalid)|(?:password|credentials?)\s+(?:is|are)\s+(?:incorrect|invalid|wrong)|authentication\s+failed|access\s+denied|login\s+failed|wrong\s+password/i.test(
                      txt
                    )
                  ) {
                    return txt;
                  }
                }
              }
            }
            return null;
          })
          .catch(() => null);

        if (visibleError) {
          return {
            ok: false,
            status: 401,
            message: "Wrong credential or failed login",
            failureReason: visibleError.slice(0, 150),
            url: page.url(),
            title: await page.title().catch(() => ""),
          };
        }

        // Check if password field is still visible
        const passStillVisible = await page
          .evaluate(() => {
            const p = document.querySelector('input[type="password"]');
            if (!p) return false;
            const rect = p.getBoundingClientRect();
            const style = window.getComputedStyle(p);
            return style.display !== "none" && style.visibility !== "hidden" && rect.height > 0;
          })
          .catch(() => false);

        const sessionActive = await page
          .evaluate(() => {
            try {
              const keys = [...Object.keys(localStorage), ...Object.keys(sessionStorage)];
              const hasToken = keys.some((k) => /token|auth|session|user|jwt|key|sb-/i.test(k));
              const text = document.body?.innerText || "";
              const hasLogout = /(?:\b(?:log\s*out|logout|sign\s*out|signout|my\s+account|switch\s+account|switch\s+tenant)\b|\blogged\s+in\s+as\b)/i.test(
                text
              );
              return hasToken || hasLogout;
            } catch {
              return false;
            }
          })
          .catch(() => false);

        if ((urlChanged || !passStillVisible || sessionActive) && !visibleError) {
          break;
        }
      }
    }

    // After form submission or navigation, evaluate whether login truly succeeded
    const finalUrl = page.url();
    const finalTitle = await page.title().catch(() => "");

    // 1. Check for visible authentication failure banner in live DOM (ignoring hidden templates)
    const activeVisibleError = await page
      .evaluate(() => {
        const selectors = [
          '[role="alert"]',
          '.alert-danger',
          '.alert-error',
          '.oxd-alert',
          '.login-error',
          '.ant-alert-error',
          '.notification-error',
          '.error-summary',
          '.toast-error',
          '.error-message',
          '.invalid-feedback',
        ];
        for (const s of selectors) {
          const els = Array.from(document.querySelectorAll(s));
          for (const el of els) {
            const style = window.getComputedStyle(el);
            const rect = el.getBoundingClientRect();
            if (
              style &&
              style.display !== "none" &&
              style.visibility !== "hidden" &&
              style.opacity !== "0" &&
              rect.height > 0
            ) {
              const txt = el.textContent?.trim().toLowerCase() || "";
              if (
                /(?:invalid|incorrect|wrong|bad)\s+(?:credentials?|password|username|email|user|login)|credentials?\s+(?:do\s+not\s+match|are\s+invalid)|(?:password|credentials?)\s+(?:is|are)\s+(?:incorrect|invalid|wrong)|authentication\s+failed|access\s+denied|login\s+failed|wrong\s+password/i.test(
                  txt
                )
              ) {
                return txt;
              }
            }
          }
        }
        return null;
      })
      .catch(() => null);

    if (activeVisibleError) {
      return {
        ok: false,
        status: 401,
        message: "Wrong credential or failed login",
        failureReason: activeVisibleError.slice(0, 150),
        url: finalUrl,
        title: finalTitle,
      };
    }

    // 2. Error query parameter in URL (e.g. ?error=invalid_credentials)
    if (/[?&](error|failed|err|invalid)=/i.test(finalUrl)) {
      return {
        ok: false,
        status: 401,
        message: "Wrong credential or failed login",
        failureReason: "Redirected with authentication error parameter",
        url: finalUrl,
        title: finalTitle,
      };
    }

    // 3. Check if password field of the login form is still actively visible
    const passElAfter = await page.$('input[type="password"]');
    const isPassVisibleAfter = passElAfter ? await passElAfter.isVisible().catch(() => false) : false;
    const userElAfter = await page.$(
      'input[autocomplete="username"], input[name*="user" i], input[name*="login" i], #username, #email'
    );
    const isUserVisibleAfter = userElAfter ? await userElAfter.isVisible().catch(() => false) : false;

    const { isAuthenticationPath } = await import("@/lib/crawl-shared");
    const urlChanged = finalUrl !== initialUrl && !isAuthenticationPath(finalUrl);

    const hasSessionEvidence = await page
      .evaluate(() => {
        try {
          const keys = [...Object.keys(localStorage), ...Object.keys(sessionStorage)];
          const hasToken = keys.some((k) => /token|auth|session|user|jwt|key|sb-/i.test(k));
          const text = document.body ? document.body.innerText || "" : "";
          const hasLogout = /(?:\b(?:log\s*out|logout|sign\s*out|signout|my\s+account|switch\s+account|switch\s+tenant)\b|\blogged\s+in\s+as\b)/i.test(text);
          return hasToken || hasLogout;
        } catch {
          return false;
        }
      })
      .catch(() => false);

    const cookies = await context.cookies().catch(() => []);

    // If password input is STILL actively visible on screen, AND there is no session token or logout button,
    // AND either the URL hasn't changed or it still matches an authentication path:
    // That means credentials were rejected or the login failed, regardless of guest/session cookies!
    const stillOnLoginPage = isAuthenticationPath(finalUrl) || !urlChanged;
    if (isPassVisibleAfter && !hasSessionEvidence && stillOnLoginPage) {
      return {
        ok: false,
        status: 401,
        message: "Wrong credential or failed login",
        failureReason: "Target website rejected credentials and remained on the login screen",
        url: finalUrl,
        title: finalTitle,
      };
    }

    // Even if password input is somehow no longer matched, if we are still on the auth path with NO logout or session token:
    if (!hasSessionEvidence && stillOnLoginPage && !urlChanged) {
      return {
        ok: false,
        status: 401,
        message: "Wrong credential or failed login",
        failureReason: "Target website rejected credentials and remained on the login screen",
        url: finalUrl,
        title: finalTitle,
      };
    }

    // Allow client-side dashboard/SPA elements to mount after successful login
    await page
      .waitForSelector('.oxd-main-menu, nav, main, [role="main"], aside, .sidebar, .dashboard', { timeout: 5000 })
      .catch(() => {});
    await page.waitForTimeout(1500);

    // Deep scan all application tabs, sub-pages, field boxes, and data grids
    const landingData = await extractPageFieldBoxesAndText(page, finalUrl);
    const { scannedPages, allLinks } = await crawlAuthenticatedSession(page, landingData, targetUrl, 30);
    const totalFieldsScanned = scannedPages.reduce((sum, p) => sum + p.fields.length, 0);

    // Format cookies
    const safeCookies = cookies.map((c) => ({
      name: c.name,
      value: c.value,
      domain: c.domain,
      path: c.path,
    }));

    if (headed && keepOpenSeconds > 0) {
      await page.waitForTimeout(keepOpenSeconds * 1000);
    }

    return {
      ok: true,
      status: 200,
      message: `Successful login — scanned ${scannedPages.length} tabs/sub-pages and ${totalFieldsScanned} field boxes`,
      url: finalUrl,
      title: landingData.title || finalTitle,
      html: landingData.html,
      text: landingData.text,
      signals: landingData.signals,
      bodySnippet: landingData.text.slice(0, 1500),
      cookies: safeCookies,
      crawledPages: scannedPages,
      discoveredLinks: allLinks,
      totalFieldsScanned,
      networkHosts: Array.from(networkHosts),
    };
  } catch (err: unknown) {
    const errorMsg = (err as Error)?.message || String(err);
    return {
      ok: false,
      status: 401,
      message: "Wrong credential or failed login",
      failureReason: errorMsg,
    };
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
  }
}

export interface PlaywrightRenderWholePageResult {
  ok: boolean;
  url: string;
  title: string;
  html: string;
  text: string;
  signals: string;
  allLinks: string[];
  footerLinks: string[];
  cookies: Array<{ name: string; value: string; domain?: string; path?: string }>;
  networkHosts: string[];
  challengeActive?: boolean | undefined;
}

/**
 * Renders a full web page using a real headless browser (Edge/Chromium).
 * Scrolls the whole page to trigger lazy-loaded sections and client-rendered footers,
 * and extracts all links, footer links, forms, cookies, and text.
 */
export async function renderWholePageWithPlaywright(
  targetUrl: string,
  options?: { timeoutMs?: number }
): Promise<PlaywrightRenderWholePageResult | null> {
  let browser: Browser | null = null;
  const timeoutMs = options?.timeoutMs ?? 15_000;
  try {
    browser = await launchBrowser(true);
    if (!browser) return null;

    const context = await createStealthContext(browser);

    const networkHosts = new Set<string>();
    const page = await context.newPage();
    page.on("request", (req) => {
      try {
        const u = new URL(req.url());
        networkHosts.add(u.hostname);
      } catch {}
    });

    await page.goto(targetUrl, {
      waitUntil: "domcontentloaded",
      timeout: timeoutMs,
    }).catch(() => {});

    // Automatically detect and handle bot / human challenge screens (Cloudflare Turnstile, etc.)
    await handleBotChallengeIfPresent(page, 6000);

    // Scroll through the page to trigger lazy loading, hydration, and bottom footers
    await page.evaluate(async () => {
      const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
      const getDocHeight = () => Math.max(
        document.body ? document.body.scrollHeight : 0,
        document.documentElement ? document.documentElement.scrollHeight : 0,
        window.innerHeight
      );
      const h = getDocHeight();
      window.scrollTo(0, Math.floor(h * 0.4));
      await delay(150);
      window.scrollTo(0, Math.floor(h * 0.8));
      await delay(150);
      window.scrollTo(0, h);
      await delay(250);
    }).catch(() => {});

    await page.waitForTimeout(600);

    const finalUrl = page.url() || targetUrl;
    const finalTitle = (await page.title().catch(() => "")) || "Application View";

    // Extract DOM information with special attention to footers
    const extracted = await page.evaluate(() => {
      const footerSelectors = [
        'footer',
        '[role="contentinfo"]',
        '#footer',
        '.footer',
        '.site-footer',
        '.page-footer',
        '.main-footer',
        '.app-footer',
        '.bottom-nav',
        '.bottom-bar',
        '.footer-links',
        '.legal-links',
        '.colophon',
        'nav[aria-label*="footer" i]',
        'div[class*="footer" i]',
        'section[class*="footer" i]',
      ];

      const footerLinks = new Set<string>();
      for (const sel of footerSelectors) {
        const containers = document.querySelectorAll(sel);
        containers.forEach((container) => {
          container.querySelectorAll('a[href], [data-href], [data-url], [data-route], [routerlink], [to], area[href]').forEach((el) => {
            const href =
              el.getAttribute('href') ||
              el.getAttribute('data-href') ||
              el.getAttribute('data-url') ||
              el.getAttribute('data-route') ||
              el.getAttribute('routerlink') ||
              el.getAttribute('to');
            if (href && !href.startsWith('javascript:') && !href.startsWith('mailto:') && !href.startsWith('tel:') && href !== '#') {
              footerLinks.add(href.trim());
            }
          });
        });
      }

      const allLinks = new Set<string>();
      document.querySelectorAll('a[href], [data-href], [data-url], [data-route], [routerlink], [to], area[href]').forEach((el) => {
        const href =
          el.getAttribute('href') ||
          el.getAttribute('data-href') ||
          el.getAttribute('data-url') ||
          el.getAttribute('data-route') ||
          el.getAttribute('routerlink') ||
          el.getAttribute('to');
        if (href && !href.startsWith('javascript:') && !href.startsWith('mailto:') && !href.startsWith('tel:') && href !== '#') {
          allLinks.add(href.trim());
        }
      });

      // Capture all interactive input fields across the whole page
      const fields: string[] = [];
      document.querySelectorAll('input, select, textarea, [role="textbox"], [role="combobox"]').forEach((el) => {
        const tag = el.tagName.toLowerCase();
        const type = (el.getAttribute('type') || tag).toLowerCase();
        if (['hidden', 'submit', 'button'].includes(type)) return;
        const name = el.getAttribute('name') || el.getAttribute('id') || el.getAttribute('placeholder') || el.getAttribute('aria-label') || '';
        if (name) fields.push(`${name} (${type})`);
      });

      // Headings
      const headings: string[] = [];
      document.querySelectorAll('h1, h2, h3, h4').forEach((h) => {
        const txt = h.textContent?.replace(/\s+/g, ' ').trim();
        if (txt && txt.length < 100 && !headings.includes(txt)) headings.push(txt);
      });

      const text = document.body ? document.body.innerText || '' : '';
      const html = document.documentElement ? document.documentElement.outerHTML || '' : '';

      return {
        html,
        text,
        allLinks: Array.from(allLinks),
        footerLinks: Array.from(footerLinks),
        fields,
        headings,
      };
    }).catch(() => null);

    if (!extracted) return null;

    const cookies = await context.cookies().catch(() => []);
    const safeCookies = cookies.map((c) => ({
      name: c.name,
      value: c.value,
      domain: c.domain,
      path: c.path,
    }));

    const signalParts: string[] = [];
    if (extracted.headings.length) {
      signalParts.push(`Headings: ${extracted.headings.slice(0, 30).join(" | ")}`);
    }
    if (extracted.fields.length) {
      signalParts.push(`Form fields: ${extracted.fields.slice(0, 50).join(" | ")}`);
    }

    const isStillChallenge = /just a moment|checking your browser|verify you are human|are you a robot|attention required|ddos protection|challenge-platform|cf-turnstile|pardon our interruption/i.test(
      `${finalTitle} ${(extracted.text || "").slice(0, 3000)} ${finalUrl}`
    );

    return {
      ok: true,
      url: finalUrl,
      title: finalTitle,
      html: extracted.html,
      text: extracted.text,
      signals: signalParts.join("\n"),
      allLinks: extracted.allLinks,
      footerLinks: extracted.footerLinks,
      cookies: safeCookies,
      networkHosts: Array.from(networkHosts),
      challengeActive: isStillChallenge,
    };
  } catch (err) {
    console.warn("renderWholePageWithPlaywright failed for", targetUrl, (err as Error)?.message);
    return null;
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
  }
}

