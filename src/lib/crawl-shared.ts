import { detectCMPs } from "./cmp-detector";

export const PRIORITY = [
  "privacy",
  "policy",
  "terms",
  "cookie",
  "security",
  "data",
  "gdpr",
  "legal",
  "about",
  "trust",
  "dpa",
  // HRM & CRM priority keywords
  "employee",
  "staff",
  "payroll",
  "salary",
  "leave",
  "attendance",
  "timesheet",
  "lead",
  "contact",
  "customer",
  "deal",
  "pipeline",
  "profile",
  "account",
  "dashboard",
  "portal",
  "admin",
];

export function stripHtml(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&rsquo;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

export function pageTitle(html: string) {
  return stripHtml(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "");
}

export function getRootDomain(host: string): string {
  const clean = host.toLowerCase().replace(/:\d+$/, "");
  if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(clean) || clean === "localhost") return clean;
  const parts = clean.split(".");
  if (parts.length <= 2) return clean;
  const twoPartTlds = [
    "co.uk", "org.uk", "gov.uk", "ac.uk",
    "com.au", "net.au", "org.au", "edu.au",
    "co.in", "net.in", "org.in", "gen.in",
    "co.nz", "net.nz", "org.nz",
    "co.jp", "ne.jp", "or.jp",
    "com.br", "net.br", "org.br",
    "com.mx", "org.mx",
    "com.sg", "org.sg",
    "co.za", "org.za"
  ];
  const lastTwo = parts.slice(-2).join(".");
  if (twoPartTlds.includes(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join(".");
  }
  return parts.slice(-2).join(".");
}

export const KNOWN_POLICY_HOSTS = [
  "termly.io",
  "iubenda.com",
  "freeprivacypolicy.com",
  "privacypolicies.com",
  "termsfeed.com",
  "trustarc.com",
  "onetrust.com",
  "privacypolicyonline.com",
  "websitepolicies.com",
  "getterms.io",
  "notion.site",
  "notion.so",
];

export function isKnownPolicyHost(host: string): boolean {
  const h = host.toLowerCase().replace(/^www\./, "");
  return KNOWN_POLICY_HOSTS.some((p) => h === p || h.endsWith(`.${p}`));
}

export function isSameOrRelatedHost(targetHost: string, baseHost: string, targetUrl?: string): boolean {
  const t = targetHost.toLowerCase().replace(/:\d+$/, "");
  const b = baseHost.toLowerCase().replace(/:\d+$/, "");
  if (t === b) return true;
  if (t === `www.${b}` || b === `www.${t}`) return true;

  const rootT = getRootDomain(t);
  const rootB = getRootDomain(b);
  if (rootT && rootB && rootT === rootB) {
    return true;
  }

  // Allow known external policy hosts when the URL is a privacy or legal notice
  if (targetUrl && isPolicyUrl(targetUrl) && isKnownPolicyHost(t)) {
    return true;
  }

  return false;
}

function isSameHost(targetHost: string, baseHost: string): boolean {
  return isSameOrRelatedHost(targetHost, baseHost);
}

const STATIC_ASSET_REGEX =
  /\.(png|jpe?g|gif|svg|webp|ico|css|js|mjs|map|json|woff2?|woff|ttf|eot|mp4|webm|mp3|wav|zip|tar|gz|xml|rss|atom)$/i;

/** Extracts markup from footer and bottom containers to ensure footer links are prioritized */
export function extractFooterHtml(html: string): string {
  const footerSnippets: string[] = [];

  // 1. Semantic <footer> tags
  for (const match of html.matchAll(/<footer\b[^>]*>([\s\S]*?)<\/footer>/gi)) {
    footerSnippets.push(match[1] ?? "");
  }

  // 2. Elements with role="contentinfo" or role="footer"
  for (const match of html.matchAll(/<[a-z0-9]+\b[^>]*?\brole\s*=\s*["'](?:contentinfo|footer)["'][^>]*>([\s\S]*?)<\/[a-z0-9]+>/gi)) {
    footerSnippets.push(match[1] ?? "");
  }

  // 3. Elements with footer/bottom-related id or class
  for (const match of html.matchAll(
    /<(?:div|section|nav)\b[^>]*?\b(?:id|class)\s*=\s*["'][^"']*\b(?:footer|site-footer|page-footer|main-footer|app-footer|bottom-nav|bottom-bar|footer-links|legal-links|colophon|sub-footer|copyright)\b[^"']*["'][^>]*>([\s\S]*?)<\/(?:div|section|nav)>/gi
  )) {
    footerSnippets.push(match[1] ?? "");
  }

  // 4. Fallback: bottom 20% of the document if no footer container matched
  if (footerSnippets.length === 0 && html.length > 2500) {
    footerSnippets.push(html.slice(Math.floor(html.length * 0.75)));
  }

  return footerSnippets.join("\n");
}

/** Explicitly extracts all links from footer sections */
export function extractFooterLinks(html: string, base: URL): string[] {
  const footerHtml = extractFooterHtml(html);
  if (!footerHtml.trim()) return [];
  return internalLinks(footerHtml, base, { isFooterSection: true });
}

export function internalLinks(html: string, base: URL, options?: { isFooterSection?: boolean }) {
  const found = new Map<string, number>();

  // Extract explicit footer HTML to boost links located in the footer
  const footerHtml = options?.isFooterSection ? "" : extractFooterHtml(html);

  // Match href="...", href='...', and href=... with tolerance for whitespace and surrounding tags
  const matches = html.matchAll(
    /<(?:a|link|area|button|nav|div|span)\b[^>]*?\b(?:href|data-href|data-url|data-route|routerlink|to)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
  );

  for (const match of matches) {
    const raw = match[1] ?? match[2] ?? match[3];
    if (!raw) continue;
    const decoded = raw.replace(/&amp;/g, "&").trim();
    if (!decoded || /^(javascript|mailto|tel|data|sms):/i.test(decoded)) continue;
    if (decoded === "#" || decoded === "#top" || decoded === "#content" || decoded === "void(0)") continue;

    let target: URL;
    try {
      target = new URL(decoded, base);
    } catch {
      continue;
    }

    if (!isSameOrRelatedHost(target.host, base.host, target.toString())) continue;
    if (!/^https?:$/.test(target.protocol)) continue;

    // Disallow static media/code assets, but keep PDFs if they appear to be policies/agreements (e.g. privacy.pdf, dpa.pdf)
    if (STATIC_ASSET_REGEX.test(target.pathname)) continue;
    if (/\.pdf$/i.test(target.pathname) && !isPolicyUrl(target.pathname) && !isPolicyUrl(target.toString())) {
      continue;
    }

    // Retain SPA hash routes like #/employees, #/payroll, #/leave, #/crm/leads
    if (!target.hash.startsWith("#/") && !target.hash.startsWith("#!/")) {
      target.hash = "";
    }
    const url = target.toString();
    if (url === base.toString()) continue;

    const lower = url.toLowerCase();
    let score = PRIORITY.reduce(
      (total, word, index) => (lower.includes(word) ? total + (PRIORITY.length - index) : total),
      0,
    );

    // Policy and legal URLs get huge priority
    if (isPolicyUrl(url)) score += 3000;

    // Subdomains dedicated to legal/trust/compliance/help get high priority
    if (/^(privacy|legal|trust|compliance|security|dpa|terms|help|docs|support)\./i.test(target.host)) {
      score += 2500;
    }

    // Links present in footer containers receive a dominant priority bonus
    if (options?.isFooterSection || (footerHtml && (footerHtml.includes(decoded) || footerHtml.includes(target.pathname)))) {
      score += 5000;
    }

    if (!found.has(url) || (found.get(url) ?? 0) < score) {
      found.set(url, score);
    }
  }

  // Also extract routes from Next.js, Nuxt, Remix, and JSON-LD script blocks
  for (const scriptMatch of html.matchAll(/<script\b[^>]*?(?:id\s*=\s*["']__NEXT_DATA__["']|type\s*=\s*["']application\/(?:ld\+)?json["'])[^>]*>([\s\S]*?)<\/script>/gi)) {
    const jsonStr = scriptMatch[1] ?? "";
    for (const pathMatch of jsonStr.matchAll(/"(\/(?:privacy|terms|legal|cookie|security|about|contact|help|compliance|dpa|trust|support|policies)[^"\s]*)"/gi)) {
      try {
        if (pathMatch[1]) {
          const u = new URL(pathMatch[1], base);
          if (isSameOrRelatedHost(u.host, base.host, u.toString())) {
            const urlStr = u.toString();
            if (!found.has(urlStr)) found.set(urlStr, 4000);
          }
        }
      } catch {}
    }
  }

  return [...found.entries()].sort((a, b) => b[1] - a[1]).map(([url]) => url);
}

/** Same-host and related page candidates hiding outside <a href>: forms, router links, and explicit tab attributes. */
export function extraCandidates(html: string, base: URL) {
  const out = new Set<string>();
  const add = (raw: string) => {
    let target: URL;
    try {
      target = new URL(raw.replace(/&amp;/g, "&").trim(), base);
    } catch {
      return;
    }
    if (!isSameOrRelatedHost(target.host, base.host, target.toString())) return;
    if (!/^https?:$/.test(target.protocol)) return;
    if (STATIC_ASSET_REGEX.test(target.pathname)) return;
    if (/(logout|signout|sign-out|log-out|delete|destroy)/i.test(target.pathname)) return;
    if (!target.hash.startsWith("#/") && !target.hash.startsWith("#!/")) {
      target.hash = "";
    }
    if (target.toString() === base.toString()) return;
    out.add(target.toString());
  };

  // Check genuine navigation attributes including router, tab, and footer indicators
  for (const match of html.matchAll(
    /<(?:form|button|div|span|li|tr|a|nav|footer|section)\b[^>]*?\b(?:action|data-href|data-url|data-to|data-path|data-route|data-tab|data-link|routerlink|ng-reflect-router-link|to)\s*=\s*["']([^"'\s>]+)["']/gi,
  )) {
    add(match[1] ?? "");
  }

  // Also check onclick handlers with window.location or location.href
  for (const match of html.matchAll(
    /(?:window\.)?location(?:\.href)?\s*=\s*["']([^"'\s>]+)["']/gi,
  )) {
    add(match[1] ?? "");
  }

  return [...out];
}

/** Inline <script> bodies (retained for signature compatibility). */
export function inlineScripts(_html: string): string[] {
  return [];
}

/**
 * Standard legal, privacy, and HRM/CRM application paths.
 */
export const COMMON_PATHS = [
  // Legal & Privacy routes (typically in footers)
  "/privacy",
  "/privacy-policy",
  "/privacy-notice",
  "/privacy-center",
  "/privacy-statement",
  "/terms",
  "/terms-of-service",
  "/terms-and-conditions",
  "/terms-of-use",
  "/user-agreement",
  "/cookies",
  "/cookie-policy",
  "/cookie-preferences",
  "/cookie-notice",
  "/security",
  "/security-policy",
  "/trust",
  "/trust-center",
  "/legal",
  "/legal/privacy",
  "/legal/terms",
  "/legal-notice",
  "/compliance",
  "/gdpr",
  "/ccpa",
  "/dpa",
  "/data-processing-agreement",
  "/subprocessors",
  "/sub-processors",
  "/vendors",
  "/imprint",
  "/impressum",
  "/about",
  "/about-us",
  "/contact",
  "/contact-us",
  "/dpo",
  "/opt-out",
  "/do-not-sell",

  // India DPDP (Digital Personal Data Protection Act 2023) statutory routes
  "/grievance",
  "/grievance-officer",
  "/grievance-redressal",
  "/nodal-officer",
  "/dpdp",
  "/dpdpa",
  "/dpdp-notice",
  "/consent-manager",
  "/data-principal-rights",
  "/withdraw-consent",
  "/user-rights",

  // Core authenticated portals & dashboards
  "/dashboard",
  "/app",
  "/portal",
  "/home",
  "/admin",

  // HRM application tabs & sub-pages
  "/employees",
  "/employee",
  "/staff",
  "/directory",
  "/org-chart",
  "/leave",
  "/leaves",
  "/time-off",
  "/pto",
  "/attendance",
  "/timesheet",
  "/timesheets",
  "/payroll",
  "/salary",
  "/payslip",
  "/compensation",
  "/benefits",
  "/claims",
  "/recruitment",
  "/candidates",
  "/jobs",
  "/applicants",
  "/onboarding",
  "/performance",
  "/reviews",
  "/appraisals",
  "/profile",
  "/my-profile",
  "/account",
  "/documents",

  // CRM application tabs & sub-pages
  "/leads",
  "/lead",
  "/contacts",
  "/contact",
  "/customers",
  "/clients",
  "/accounts",
  "/deals",
  "/deal",
  "/pipeline",
  "/opportunities",
  "/sales",
  "/orders",
  "/quotes",
  "/invoices",
  "/support",
  "/tickets",
  "/cases",
  "/reports",
  "/analytics",
  "/settings",
];

/** Absolute URLs for the common page names above. */
export function commonPathCandidates(base: URL) {
  const out: string[] = [];
  for (const path of COMMON_PATHS) {
    try {
      const url = new URL(path, base);
      url.hash = "";
      if (url.toString() !== base.toString()) out.push(url.toString());
    } catch {
      // ignore
    }
  }
  return out;
}

/** Route literals from scripts (disabled to prevent generating fake 404 URLs from JS variables). */
export function routeLiteralsFromScript(_code: string, _base: URL): string[] {
  return [];
}

/** Same-host script sources so their route literals can be mined. */
export function scriptSources(html: string, base: URL) {
  const out = new Set<string>();
  for (const match of html.matchAll(/<script[^>]+src\s*=\s*["']([^"']+)["']/gi)) {
    try {
      const url = new URL(match[1] ?? "", base);
      if (url.host === base.host) out.add(url.toString());
    } catch {
      // ignore
    }
  }
  return [...out].slice(0, 12);
}

/** URLs listed in a sitemap.xml (or sitemap index) body. */
export function parseSitemap(xml: string, base: URL) {
  const out = new Set<string>();
  for (const match of xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)) {
    try {
      const url = new URL(match[1] ?? "", base);
      if (url.host !== base.host) continue;
      url.hash = "";
      out.add(url.toString());
    } catch {
      // ignore
    }
  }
  return [...out];
}

/** Sitemap links advertised in robots.txt. */
export function sitemapsFromRobots(text: string, base: URL) {
  const out = new Set<string>();
  for (const match of text.matchAll(/^\s*sitemap:\s*(\S+)/gim)) {
    try {
      const url = new URL(match[1] ?? "", base);
      if (url.host === base.host) out.add(url.toString());
    } catch {
      // ignore
    }
  }
  return [...out];
}

/** True when the fetched page is really a sign-in screen rather than content. */
export function looksLikeLoginPage(html: string) {
  const hasPasswordField = /<input[^>]+type\s*=\s*["']password["']/i.test(html);
  const text = stripHtml(html);
  const short = text.length < 2500;
  const wording = /(sign in|log in|login|sign-in|authenticate|username|password)/i.test(
    text.slice(0, 1200),
  );
  if (hasPasswordField && (short || wording)) return true;
  const title = pageTitle(html).toLowerCase();
  if (/(sign in|log in|login|authentication required|unauthorized)/.test(title) && short)
    return true;
  return false;
}

/** Strong failure signals returned by common local and hosted login forms. */
export function looksLikeFailedLogin(html: string): boolean {
  if (!html || typeof html !== "string") return false;

  // 1. If HTML markup is present, prioritize dedicated error banner containers
  const alertMatches = html.match(
    /<(?:div|span|p|li|label|section)[^>]+(?:class|id|role)=["'][^"']*(?:alert|error|feedback|danger|fail|invalid)[^"']*["'][^>]*>([\s\S]*?)<\/(?:div|span|p|li|label|section)>/gi,
  );

  if (alertMatches) {
    for (const match of alertMatches) {
      // Exclude hidden elements, inactive template containers, and screen-reader placeholders
      if (
        /style\s*=\s*["'][^"']*\b(?:display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0)/i.test(match) ||
        /\b(?:hidden|d-none|invisible|hide|sr-only|u-hidden)\b/i.test(match) ||
        /aria-hidden\s*=\s*["']true["']/i.test(match)
      ) {
        continue;
      }
      const clean = stripHtml(match).trim().toLowerCase();
      if (
        /invalid\s+(credentials|password|username|email|user)/i.test(clean) ||
        /incorrect\s+(password|username|credentials|email|user)/i.test(clean) ||
        /wrong\s+(password|username|credentials|email|user)/i.test(clean) ||
        /bad\s+credentials/i.test(clean) ||
        /credentials\s+(do\s+not\s+match|are\s+invalid)/i.test(clean) ||
        /(password|username)\s+(is\s+)?(incorrect|invalid|wrong)/i.test(clean) ||
        /authentication\s+failed/i.test(clean) ||
        /(unable|failed)\s+to\s+(authenticate|sign\s*in|log\s*in)/i.test(clean)
      ) {
        return true;
      }
    }
  }

  // 2. Exact failure phrases on plain text (avoiding benign disclaimers and counters like "failed logins: 0")
  const text = stripHtml(html).slice(0, 4000).replace(/\s+/g, " ").trim().toLowerCase();

  // Explicit false negative guards for benign security text
  if (
    /(failed\s+(?:logins?|attempts?)\s*:\s*0|no\s+failed\s+logins?|0\s+failed\s+logins?)/i.test(text) &&
    !/(invalid|incorrect|wrong)\s+(password|credentials|username)/i.test(text)
  ) {
    return false;
  }

  const failurePatterns = [
    /(?:invalid|incorrect|wrong)\s+(?:credentials?|password|username|email|user(?:\s+id)?)/i,
    /(?:password|credentials?|username|email)\s+(?:is\s+|are\s+)?(?:incorrect|invalid|wrong)/i,
    /(?:password|credentials?)\s+(?:and\s+user(?:name)?\s+)?do\s+not\s+match/i,
    /(?:the\s+)?(?:password|credentials?|user(?:name)?)\s+(?:you\s+entered\s+is\s+)?incorrect/i,
    /bad\s+credentials/i,
    /authentication\s+failed(?:\s*[:\.]|\s+due\s+to|\s+invalid|\s+incorrect)?/i,
    /(?:could\s+not|unable\s+to)\s+(?:authenticate|sign\s*in|log\s*in)\s*(?:with\s+those\s+credentials)?/i,
    /(?:login|sign-?in)\s+failed\s*[:\.]\s*(?:invalid|incorrect|wrong|access denied)/i,
    /(?:account\s+(?:is\s+)?locked|too\s+many\s+failed\s+login\s+attempts)/i,
  ];

  return failurePatterns.some((p) => p.test(text));
}

/** Positive evidence that a response belongs to an authenticated session. */
export function hasLoginSuccessEvidence(html: string, expectedText?: string) {
  const text = stripHtml(html);
  if (expectedText?.trim()) return text.toLowerCase().includes(expectedText.trim().toLowerCase());
  // Exclude benign logged-out notices
  if (/(you have been logged out|logged out successfully|successfully signed out)/i.test(text.slice(0, 5000))) {
    return false;
  }
  return /(?:\b(?:log\s*out|logout|sign\s*out|signout|end\s*session)\b|\bwelcome,\s*[\w\s]{2,20}\b|\bswitch\s+(?:account|tenant|organization)\b)/i.test(
    text.slice(0, 15000),
  );
}

export function isAuthenticationPath(input: string) {
  try {
    const p = new URL(input).pathname.toLowerCase();
    return /(?:^|\/|\b)(?:login|signin|sign-in|log-in|auth|authenticate|wp-login)(?:\.[a-z0-9]+|\/|$)/i.test(p);
  } catch {
    return /(login|signin|sign-in|log-in|auth|authenticate)/i.test(input);
  }
}

/**
 * Pulls out the structural signals that describe what personal data an app
 * handles: form field names and labels, table headers and page headings.
 */
export function extractSignals(html: string) {
  const fields = new Set<string>();
  for (const match of html.matchAll(/<(?:input|select|textarea)\b[^>]*>/gi)) {
    const tag = match[0];
    if (/type\s*=\s*["'](hidden|submit|button|csrf)["']/i.test(tag)) continue;
    const type = (/type\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1] ?? "text").toLowerCase();
    const name = /(?:name|id|data-field|data-name|placeholder|aria-label)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
    if (name && name.length < 60) {
      fields.add(`${name.trim()} (${type})`);
    }
  }

  // Also extract custom textbox elements like [role="textbox"], [role="combobox"], [contenteditable]
  for (const match of html.matchAll(/<(?:div|span|section)\b[^>]*?\brole\s*=\s*["'](?:textbox|combobox|searchbox)["'][^>]*>/gi)) {
    const tag = match[0];
    const name = /(?:aria-label|name|id|data-field|placeholder)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
    if (name && name.length < 60) {
      fields.add(`${name.trim()} (custom input)`);
    }
  }

  const labels = new Set<string>();
  for (const match of html.matchAll(/<label[^>]*>([\s\S]*?)<\/label>/gi)) {
    const value = stripHtml(match[1] ?? "");
    if (value && value.length < 80) labels.add(value);
  }
  const headers = new Set<string>();
  for (const match of html.matchAll(/<(?:th|\w+\b[^>]*\brole\s*=\s*["']columnheader["'])[^>]*>([\s\S]*?)<\/(?:th|\w+)>/gi)) {
    const value = stripHtml(match[1] ?? "");
    if (value && value.length < 80) headers.add(value);
  }
  const headings = new Set<string>();
  for (const match of html.matchAll(/<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/gi)) {
    const value = stripHtml(match[1] ?? "");
    if (value && value.length < 120) headings.add(value);
  }

  const parts: string[] = [];
  if (headings.size) parts.push(`Headings: ${[...headings].slice(0, 40).join(" | ")}`);
  if (fields.size) parts.push(`Form fields: ${[...fields].slice(0, 60).join(" | ")}`);
  if (labels.size) parts.push(`Field labels: ${[...labels].slice(0, 60).join(" | ")}`);
  if (headers.size) parts.push(`Table columns: ${[...headers].slice(0, 60).join(" | ")}`);
  return parts.join("\n");
}

/* ------------------------------------------------------------------ *
 * Technical evidence extraction (cookies, trackers, forms, documents)  *
 * ------------------------------------------------------------------ */

/** Pages that must always be read in full: policies, notices, legal terms. */
export function isPolicyUrl(url: string) {
  return /(privacy|cookie|cookies|terms|tos|terms-of-service|terms-and-conditions|user-agreement|legal|gdpr|ccpa|cpra|dpdpa|dpa|data-processing|data-protection|policy|policies|notice|privacy-notice|imprint|impressum|security|security-policy|trust|trust-center|compliance|contact|dpo|about|consent|opt-out|do-not-sell|disclaimer|refund|cancellation|acceptable-use|aup|sub-?processor|subprocessors|vendors|third-part|data-retention|retention|rights|privacy-rights|consumer-health|california-notice|accessibility|governance)/i.test(
    url,
  );
}

/** Known third-party services, matched on the host of any asset the page loads. */
const TRACKER_SIGNATURES: Array<[RegExp, string]> = [
  [
    /google-analytics\.com|googletagmanager\.com|analytics\.google\.com/i,
    "Google Analytics / Tag Manager (analytics)",
  ],
  [
    /doubleclick\.net|googlesyndication\.com|googleadservices\.com/i,
    "Google advertising (ad targeting)",
  ],
  [/facebook\.(net|com)|connect\.facebook/i, "Meta/Facebook pixel (advertising)"],
  [/hotjar\.com/i, "Hotjar (session recording)"],
  [/clarity\.ms/i, "Microsoft Clarity (session recording)"],
  [/segment\.(com|io)/i, "Segment (customer data platform)"],
  [/mixpanel\.com/i, "Mixpanel (product analytics)"],
  [/amplitude\.com/i, "Amplitude (product analytics)"],
  [/intercom\.(io|com)/i, "Intercom (support messaging)"],
  [/zendesk\.com/i, "Zendesk (support)"],
  [/hubspot\.(com|net)/i, "HubSpot (marketing/CRM)"],
  [/stripe\.com/i, "Stripe (payments)"],
  [/paypal\.com/i, "PayPal (payments)"],
  [/razorpay\.com/i, "Razorpay (payments)"],
  [/sentry(-cdn)?\.io|sentry\.com/i, "Sentry (error monitoring)"],
  [/cloudflare(insights)?\.com/i, "Cloudflare (CDN / analytics)"],
  [/linkedin\.com|licdn\.com/i, "LinkedIn (advertising)"],
  [/twitter\.com|x\.com|t\.co/i, "X/Twitter (advertising)"],
  [/tiktok\.com/i, "TikTok (advertising)"],
  [
    /onetrust\.com|cookielaw\.org|cookiebot\.com|termly\.io|usercentrics/i,
    "Consent management platform",
  ],
  [/recaptcha|gstatic\.com\/recaptcha/i, "Google reCAPTCHA (bot protection)"],
  [/youtube(-nocookie)?\.com|vimeo\.com/i, "Embedded video player"],
  [/fonts\.(googleapis|gstatic)\.com/i, "Google Fonts (hosted fonts)"],
  [/firebase|firebaseio\.com|googleapis\.com/i, "Google Cloud / Firebase service"],
  [/amazonaws\.com/i, "Amazon Web Services"],
];

/** Hosts other than the site's own that the page loads resources from. */
export function thirdPartyAssets(html: string, base: URL) {
  const hosts = new Map<string, Set<string>>();
  
  const addHost = (rawUrl: string) => {
    try {
      const normalized = rawUrl.startsWith("//") ? `https:${rawUrl}` : rawUrl;
      const url = new URL(normalized, base);
      if (url.host === base.host || url.host === `www.${base.host}` || base.host === `www.${url.host}`) return;
      if (!hosts.has(url.host)) hosts.set(url.host, new Set());
      hosts.get(url.host)!.add(url.pathname.slice(0, 60));
    } catch {
      // ignore
    }
  };

  // 1. Attributes loading external assets
  for (const match of html.matchAll(
    /(?:src|href|data-src|action)\s*=\s*["']((?:https?:)?\/\/[^"'\s>]+)["']/gi,
  )) {
    addHost(match[1] ?? "");
  }

  // 2. Inline script URLs or beacon endpoints
  for (const match of html.matchAll(
    /["'](https?:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,24}(?::\d+)?\/[^"'\s]*)["']/gi,
  )) {
    addHost(match[1] ?? "");
  }

  const services = new Set<string>();
  for (const host of hosts.keys()) {
    let matched = false;
    for (const [pattern, label] of TRACKER_SIGNATURES) {
      if (pattern.test(host)) {
        services.add(`${label} — ${host}`);
        matched = true;
        break;
      }
    }
    if (!matched) {
      const lower = host.toLowerCase();
      let cat = "Third-Party Service";
      if (/track|metric|telemetry|analytic|beacon|pixel|stat|event/i.test(lower)) cat = "External Tracker / Analytics";
      else if (/ad|banner|sponsor|marketing|click|promo|pop/i.test(lower)) cat = "Advertising & Marketing";
      else if (/chat|support|desk|help|ticket|messenger/i.test(lower)) cat = "Customer Support & Chat";
      else if (/auth|login|sso|oauth|identity|cognito|okta|clerk/i.test(lower)) cat = "Authentication & Identity Provider";
      else if (/pay|checkout|billing|card|wallet|stripe|paypal/i.test(lower)) cat = "Payment Processing";
      else if (/cdn|static|asset|media|image|cloud|storage|s3|azure|jsdelivr|unpkg/i.test(lower)) cat = "Content Delivery & Assets";
      services.add(`${cat} — ${host}`);
    }
  }
  return { hosts: [...hosts.keys()].sort(), services: [...services].sort() };
}

/** Cookie/consent banner wording visible in the page. */
export function consentSignals(html: string) {
  const out = new Set<string>();
  const text = stripHtml(html);
  for (const match of text.matchAll(
    /[^.]{0,120}\b(cookie[s]? (?:policy|banner|notice|settings|preferences|consent)|we use cookies|accept all cookies|manage (?:cookies|preferences)|consent (?:manager|preferences)|do not sell|opt[- ]out)\b[^.]{0,120}/gi,
  )) {
    const snippet = (match[0] ?? "").trim();
    if (snippet) out.add(snippet.slice(0, 240));
  }
  
  // Inspect known Consent Management Platforms (CMPs) and reject buttons
  const detectedCmps = detectCMPs(html);
  if (detectedCmps.length > 0) {
    for (const d of detectedCmps) {
      if (d.hasRejectButton) {
        out.add(`CMP Detected: ${d.cmp.name} (${d.detectionSelector}) with verified Reject Button (${d.rejectButtonSelector})`);
      } else {
        out.add(`CMP Detected: ${d.cmp.name} (${d.detectionSelector}) — Reject action selector: ${d.rejectButtonSelector}`);
      }
    }
  } else if (/id\s*=\s*["'][^"']*(onetrust|cookiebot|cc-banner|cookie-consent|usercentrics|cky-|cmplz-|osano|didomi|borlabs)/i.test(html)) {
    out.add("Consent management widget present in page markup.");
  }
  return [...out].slice(0, 8);
}

/** Linked documents (PDF, Word, spreadsheets) that may carry policy detail. */
export function documentLinks(html: string, base: URL) {
  const out = new Set<string>();
  for (const match of html.matchAll(
    /href\s*=\s*["']([^"'\s>]+\.(?:pdf|docx?|xlsx?|csv|pptx?))["']/gi,
  )) {
    try {
      out.add(new URL(match[1] ?? "", base).toString());
    } catch {
      // ignore
    }
  }
  return [...out].slice(0, 40);
}

/** Publicly referenced API endpoints found in markup and inline scripts. */
export function apiEndpoints(html: string) {
  const out = new Set<string>();
  for (const match of html.matchAll(
    /["'`](\/(?:api|graphql|v\d|rest|rpc|_next\/data)\/[a-z0-9\-_/.]{1,60})["'`]/gi,
  ))
    out.add(match[1] ?? "");
  for (const match of html.matchAll(
    /["'`](https?:\/\/[^"'`\s]*\/(?:api|graphql)\/[^"'`\s]{1,60})["'`]/gi,
  ))
    out.add(match[1] ?? "");
  return [...out].slice(0, 30);
}

/** Every form on the page, with its target and the fields it asks for. */
export function formSummaries(html: string, base: URL) {
  const out: string[] = [];
  for (const match of html.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/gi)) {
    const attrs = match[1] ?? "";
    const body = match[2] ?? "";
    const action = /action\s*=\s*["']([^"']*)["']/i.exec(attrs)?.[1] ?? "(same page)";
    const method = (/method\s*=\s*["']([^"']+)["']/i.exec(attrs)?.[1] ?? "get").toUpperCase();
    const fields = new Set<string>();
    for (const input of body.matchAll(/<(?:input|select|textarea)\b[^>]*>/gi)) {
      const tag = input[0];
      const type = (/type\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1] ?? "text").toLowerCase();
      if (["hidden", "submit", "button"].includes(type)) continue;
      const name = /(?:name|id|data-field|data-name|placeholder|aria-label)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
      const required = /\brequired\b/i.test(tag) ? "*" : "";
      if (name) fields.add(`${name}${required} (${type})`);
    }
    let target = action;
    try {
      target = new URL(action, base).toString();
    } catch {
      // keep raw
    }
    if (fields.size) out.push(`${method} → ${target} :: ${[...fields].slice(0, 30).join(", ")}`);
  }

  // If no formal <form> tags were found (common in modern React/Angular/Vue CRM & HRM apps),
  // extract standalone interactive fields so they are never missed!
  if (out.length === 0) {
    const standaloneFields = new Set<string>();
    for (const input of html.matchAll(/<(?:input|select|textarea)\b[^>]*>/gi)) {
      const tag = input[0];
      const type = (/type\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1] ?? "text").toLowerCase();
      if (["hidden", "submit", "button"].includes(type)) continue;
      const name = /(?:name|id|data-field|data-name|placeholder|aria-label)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
      const required = /\brequired\b/i.test(tag) ? "*" : "";
      if (name) standaloneFields.add(`${name}${required} (${type})`);
    }
    if (standaloneFields.size > 0) {
      out.push(`POST → ${base.toString()} (Application View) :: ${[...standaloneFields].slice(0, 35).join(", ")}`);
    }
  }

  return out.slice(0, 20);
}

/** True when the host can only be reached from the user's own machine/network. */
export function isLocalHost(input: string) {
  let url: URL;
  try {
    url = new URL(input.startsWith("http") ? input : `http://${input}`);
  } catch {
    return false;
  }
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host === "0.0.0.0" || host === "[::1]" || host === "::1") return true;
  if (
    host.endsWith(".local") ||
    host.endsWith(".localhost") ||
    host.endsWith(".internal") ||
    host.endsWith(".home")
  )
    return true;
  const parts = host.split(".").map((part) => Number(part));
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255))
    return false;
  const [a, b] = parts as [number, number, number, number];
  if (a === 10 || a === 127) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 169 && b === 254) return true;
  return false;
}
