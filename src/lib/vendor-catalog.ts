export type VendorCategory = "necessary" | "analytics" | "marketing" | "unclassified";

export interface CatalogVendor {
  name: string;
  domains: string[];
  category: VendorCategory;
  country: string;
  us_transfer_risk: boolean;
  description: string;
}

export const VENDOR_CATALOG: CatalogVendor[] = [
  {
    name: "Google Analytics / Tag Manager",
    domains: [
      "google-analytics.com",
      "analytics.google.com",
      "googletagmanager.com",
      "googletagservices.com",
    ],
    category: "analytics",
    country: "US",
    us_transfer_risk: true,
    description: "Web traffic analytics and event tagging system.",
  },
  {
    name: "Google Fonts",
    domains: ["fonts.googleapis.com", "fonts.gstatic.com"],
    category: "necessary",
    country: "US",
    us_transfer_risk: true,
    description: "Web font delivery network operated by Google LLC.",
  },
  {
    name: "Google Ads / DoubleClick",
    domains: [
      "googleadservices.com",
      "googlesyndication.com",
      "doubleclick.net",
      "adservice.google.com",
    ],
    category: "marketing",
    country: "US",
    us_transfer_risk: true,
    description: "Conversion tracking, remarketing, and ad personalization.",
  },
  {
    name: "Google reCAPTCHA",
    domains: ["recaptcha.net", "google.com/recaptcha"],
    category: "necessary",
    country: "US",
    us_transfer_risk: true,
    description: "Bot detection and abuse prevention service.",
  },
  {
    name: "Meta / Facebook Pixel",
    domains: ["facebook.net", "connect.facebook.net", "facebook.com", "atdmt.com"],
    category: "marketing",
    country: "US",
    us_transfer_risk: true,
    description: "Social media tracking pixel for ad attribution and audience targeting.",
  },
  {
    name: "Instagram Embeds",
    domains: ["instagram.com", "cdninstagram.com"],
    category: "marketing",
    country: "US",
    us_transfer_risk: true,
    description: "Social media widget and media embed.",
  },
  {
    name: "Hotjar",
    domains: ["hotjar.com", "static.hotjar.com", "script.hotjar.com"],
    category: "analytics",
    country: "MT",
    us_transfer_risk: false,
    description: "User heatmaps and session behavior recording.",
  },
  {
    name: "Stripe",
    domains: ["stripe.com", "js.stripe.com", "m.stripe.network", "b.stripecdn.com"],
    category: "necessary",
    country: "US",
    us_transfer_risk: true,
    description: "Payment gateway and fraud detection infrastructure.",
  },
  {
    name: "PayPal",
    domains: ["paypal.com", "paypalobjects.com"],
    category: "necessary",
    country: "US",
    us_transfer_risk: true,
    description: "Online payment processing and checkout buttons.",
  },
  {
    name: "Cloudflare",
    domains: ["cloudflare.com", "cdnjs.cloudflare.com", "cloudflareinsights.com"],
    category: "necessary",
    country: "US",
    us_transfer_risk: true,
    description: "Content delivery network, security proxy, and edge performance analytics.",
  },
  {
    name: "Datadog",
    domains: ["datadoghq.com", "datadoghq-browser-agent.com", "datadog-browser-sdk.com"],
    category: "analytics",
    country: "US",
    us_transfer_risk: true,
    description: "Infrastructure monitoring, APM, and real user monitoring (RUM).",
  },
  {
    name: "Sentry",
    domains: ["sentry.io", "browser.sentry-cdn.com"],
    category: "analytics",
    country: "US",
    us_transfer_risk: true,
    description: "Application performance monitoring and crash error logging.",
  },
  {
    name: "HubSpot",
    domains: ["hubspot.com", "hs-scripts.com", "hs-analytics.net", "hsforms.com"],
    category: "marketing",
    country: "US",
    us_transfer_risk: true,
    description: "Inbound CRM, lead capture forms, and behavioral marketing automation.",
  },
  {
    name: "TikTok Pixel",
    domains: ["tiktok.com", "analytics.tiktok.com"],
    category: "marketing",
    country: "CN",
    us_transfer_risk: false,
    description: "Advertising conversion tracking and cross-site user identification.",
  },
  {
    name: "LinkedIn Insight Tag",
    domains: ["linkedin.com", "snap.licdn.com", "ads.linkedin.com"],
    category: "marketing",
    country: "US",
    us_transfer_risk: true,
    description: "B2B conversion tracking, website demographics, and retargeting.",
  },
  {
    name: "X (Twitter) Ads",
    domains: ["twitter.com", "ads-twitter.com", "static.ads-twitter.com", "x.com"],
    category: "marketing",
    country: "US",
    us_transfer_risk: true,
    description: "Ad attribution pixel and timeline embedded widgets.",
  },
  {
    name: "Segment (Twilio)",
    domains: ["segment.com", "segment.io", "cdn.segment.com"],
    category: "analytics",
    country: "US",
    us_transfer_risk: true,
    description: "Customer data platform (CDP) routing user events to downstream tools.",
  },
  {
    name: "Mixpanel",
    domains: ["mixpanel.com", "cdn.mxpnl.com"],
    category: "analytics",
    country: "US",
    us_transfer_risk: true,
    description: "Product analytics tracking user flows and cohort retention.",
  },
  {
    name: "Amplitude",
    domains: ["amplitude.com", "cdn.amplitude.com"],
    category: "analytics",
    country: "US",
    us_transfer_risk: true,
    description: "Digital product intelligence and event stream analytics.",
  },
  {
    name: "Intercom",
    domains: ["intercom.io", "widget.intercom.io", "js.intercomcdn.com"],
    category: "necessary",
    country: "US",
    us_transfer_risk: true,
    description: "Live customer chat widget and automated support messaging.",
  },
  {
    name: "Crisp",
    domains: ["crisp.chat", "client.crisp.chat"],
    category: "necessary",
    country: "FR",
    us_transfer_risk: false,
    description: "Customer messaging and live support platform based in France.",
  },
  {
    name: "Zendesk",
    domains: ["zendesk.com", "zdassets.com"],
    category: "necessary",
    country: "US",
    us_transfer_risk: true,
    description: "Helpdesk support tickets and customer engagement portal.",
  },
  {
    name: "Drift",
    domains: ["drift.com", "js.driftt.com"],
    category: "marketing",
    country: "US",
    us_transfer_risk: true,
    description: "Conversational marketing bot and B2B sales acceleration widget.",
  },
  {
    name: "Criteo",
    domains: ["criteo.com", "static.criteo.net"],
    category: "marketing",
    country: "FR",
    us_transfer_risk: false,
    description: "Dynamic retargeting and programmatic digital advertising.",
  },
  {
    name: "Pinterest Tag",
    domains: ["pinterest.com", "ct.pinterest.com"],
    category: "marketing",
    country: "US",
    us_transfer_risk: true,
    description: "Conversion tracking and promoted pins targeting.",
  },
  {
    name: "Snapchat Pixel",
    domains: ["snapchat.com", "sc-static.net"],
    category: "marketing",
    country: "US",
    us_transfer_risk: true,
    description: "Snapchat ad attribution and audience segmentation.",
  },
  {
    name: "Reddit Pixel",
    domains: ["reddit.com", "alb.reddit.com"],
    category: "marketing",
    country: "US",
    us_transfer_risk: true,
    description: "Reddit ad tracking pixel and community embed widget.",
  },
  {
    name: "Microsoft Clarity",
    domains: ["clarity.ms", "c.clarity.ms"],
    category: "analytics",
    country: "US",
    us_transfer_risk: true,
    description: "Free user behavior analysis, heatmaps, and session replays.",
  },
  {
    name: "Microsoft Advertising / Bing Ads",
    domains: ["bing.com", "bat.bing.com"],
    category: "marketing",
    country: "US",
    us_transfer_risk: true,
    description: "Universal event tracking (UET) for Microsoft search ads.",
  },
  {
    name: "New Relic",
    domains: ["newrelic.com", "nr-data.net"],
    category: "analytics",
    country: "US",
    us_transfer_risk: true,
    description: "Full-stack observability and frontend telemetry.",
  },
  {
    name: "LogRocket",
    domains: ["logrocket.com", "logrocket.io"],
    category: "analytics",
    country: "US",
    us_transfer_risk: true,
    description: "Frontend session replay, network logging, and state inspection.",
  },
  {
    name: "FullStory",
    domains: ["fullstory.com", "edge.fullstory.com"],
    category: "analytics",
    country: "US",
    us_transfer_risk: true,
    description: "Digital experience intelligence and high-fidelity user replay.",
  },
  {
    name: "Heap",
    domains: ["heap.io", "heapanalytics.com"],
    category: "analytics",
    country: "US",
    us_transfer_risk: true,
    description: "Autocapture product analytics capturing all clicks and submissions.",
  },
  {
    name: "PostHog",
    domains: ["posthog.com", "i.posthog.com", "us.i.posthog.com", "eu.i.posthog.com"],
    category: "analytics",
    country: "US",
    us_transfer_risk: true,
    description: "Product OS with analytics, feature flags, and session recordings.",
  },
  {
    name: "Plausible Analytics",
    domains: ["plausible.io"],
    category: "analytics",
    country: "EE",
    us_transfer_risk: false,
    description: "Privacy-focused web analytics without cookies, hosted in the EU.",
  },
  {
    name: "Matomo",
    domains: ["matomo.cloud", "matomo.org"],
    category: "analytics",
    country: "FR",
    us_transfer_risk: false,
    description: "Open-source, privacy-friendly analytics alternative to GA.",
  },
  {
    name: "OneTrust / CookiePro",
    domains: ["onetrust.com", "cdn.cookielaw.org", "cookiepro.com"],
    category: "necessary",
    country: "US",
    us_transfer_risk: true,
    description: "Consent management platform (CMP) and preference center.",
  },
  {
    name: "Cookiebot (Usercentrics)",
    domains: ["cookiebot.com", "consent.cookiebot.com"],
    category: "necessary",
    country: "DK",
    us_transfer_risk: false,
    description: "Automated cookie scanner and ePrivacy banner solution.",
  },
  {
    name: "Didomi",
    domains: ["didomi.io"],
    category: "necessary",
    country: "FR",
    us_transfer_risk: false,
    description: "EU-headquartered consent management and privacy preference engine.",
  },
  {
    name: "Usercentrics",
    domains: ["usercentrics.eu"],
    category: "necessary",
    country: "DE",
    us_transfer_risk: false,
    description: "Consent management platform based in Germany.",
  },
  {
    name: "Klaviyo",
    domains: ["klaviyo.com", "static.klaviyo.com"],
    category: "marketing",
    country: "US",
    us_transfer_risk: true,
    description: "E-commerce marketing automation and SMS campaign tracking.",
  },
  {
    name: "Mailchimp (Intuit)",
    domains: ["mailchimp.com", "chimpstatic.com"],
    category: "marketing",
    country: "US",
    us_transfer_risk: true,
    description: "Email marketing newsletter signup forms and campaign pixels.",
  },
  {
    name: "ActiveCampaign",
    domains: ["activecampaign.com"],
    category: "marketing",
    country: "US",
    us_transfer_risk: true,
    description: "Customer experience automation and behavioral email triggers.",
  },
  {
    name: "Salesforce / Pardot",
    domains: ["salesforce.com", "pardot.com"],
    category: "marketing",
    country: "US",
    us_transfer_risk: true,
    description: "Enterprise CRM and marketing automation tracking scripts.",
  },
  {
    name: "Marketo (Adobe)",
    domains: ["marketo.com", "marketo.net"],
    category: "marketing",
    country: "US",
    us_transfer_risk: true,
    description: "Lead management and B2B digital marketing telemetry.",
  },
  {
    name: "VWO (Visual Website Optimizer)",
    domains: ["vwo.com", "visualwebsiteoptimizer.com"],
    category: "analytics",
    country: "US",
    us_transfer_risk: true,
    description: "A/B testing, multivariate testing, and visitor behavior analysis.",
  },
  {
    name: "Optimizely",
    domains: ["optimizely.com", "cdn.optimizely.com"],
    category: "analytics",
    country: "US",
    us_transfer_risk: true,
    description: "Digital experience optimization and feature experimentation.",
  },
  {
    name: "Unpkg CDN",
    domains: ["unpkg.com"],
    category: "necessary",
    country: "US",
    us_transfer_risk: true,
    description: "Fast, global content delivery network for npm packages.",
  },
  {
    name: "jsDelivr CDN",
    domains: ["jsdelivr.net"],
    category: "necessary",
    country: "PL",
    us_transfer_risk: false,
    description: "European-operated free public open-source CDN.",
  },
  {
    name: "Vimeo Player",
    domains: ["vimeo.com", "player.vimeo.com"],
    category: "marketing",
    country: "US",
    us_transfer_risk: true,
    description: "Video player embed and viewer engagement metrics.",
  },
  {
    name: "YouTube Embed",
    domains: ["youtube.com", "youtube-nocookie.com", "ytimg.com"],
    category: "marketing",
    country: "US",
    us_transfer_risk: true,
    description: "Google video embed player storing advertising cookies.",
  },
  {
    name: "hCaptcha (Intuition Machines)",
    domains: ["hcaptcha.com", "assets.hcaptcha.com"],
    category: "necessary",
    country: "US",
    us_transfer_risk: true,
    description: "Privacy-focused bot and fraud detection mechanism.",
  },
  {
    name: "Gravatar (Automattic)",
    domains: ["gravatar.com"],
    category: "necessary",
    country: "US",
    us_transfer_risk: true,
    description: "Globally recognized avatar service linking profile pictures to hashed emails.",
  },
  {
    name: "Bugsnag (SmartBear)",
    domains: ["bugsnag.com"],
    category: "analytics",
    country: "US",
    us_transfer_risk: true,
    description: "Application stability monitoring and error reporting.",
  },
  {
    name: "Algolia",
    domains: ["algolia.net", "algolianet.com"],
    category: "necessary",
    country: "US",
    us_transfer_risk: true,
    description: "Hosted search API and search recommendation analytics.",
  },
];

export interface DetectedVendor {
  name: string;
  domain: string;
  category: VendorCategory;
  country: string;
  us_transfer_risk: boolean;
  loaded_pre_consent: boolean;
  cookies: Array<{ name: string; domain?: string | undefined; path?: string | undefined }>;
  notes: string;
}

export function matchVendorByDomain(hostOrUrl: string): CatalogVendor | null {
  const clean =
    hostOrUrl
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .split("/")[0]
      ?.split(":")[0]
      ?.replace(/^www\./, "") ?? "";
  if (!clean) return null;

  for (const vendor of VENDOR_CATALOG) {
    for (const d of vendor.domains) {
      const cleanD = d.toLowerCase().replace(/^www\./, "");
      // Exact match or clean host is a subdomain of the catalog domain (e.g. api.stripe.com is a subdomain of stripe.com)
      if (clean === cleanD || clean.endsWith(`.${cleanD}`)) {
        return vendor;
      }
    }
  }
  return null;
}

export function inferVendorCategory(domain: string, name: string): VendorCategory {
  const text = `${domain} ${name}`.toLowerCase();
  if (
    /analytics|stats?|metric|telemetry|pixel|measure|counter|beacon|track|mixpanel|amplitude|segment|heap|posthog|plausible|matomo|clarity|woopra|kissmetrics|hotjar|mouseflow|crazyegg/i.test(
      text,
    )
  ) {
    return "analytics";
  }
  if (
    /ad|ads|doubleclick|syndication|marketing|affiliate|campaign|click|promo|taboola|criteo|outbrain|adnxs|bingads|applovin|inmobi|unityads/i.test(
      text,
    )
  ) {
    return "marketing";
  }
  if (
    /support|chat|desk|crisp|intercom|zendesk|help|freshdesk|drift|messenger|tidio|tawk|livechat|hubspot/i.test(
      text,
    )
  ) {
    return "necessary";
  }
  if (
    /auth|login|sso|oauth|okta|clerk|auth0|cognito|firebase|identity|pingidentity|keycloak/i.test(
      text,
    )
  ) {
    return "necessary";
  }
  if (
    /pay|stripe|paypal|checkout|billing|braintree|chargebee|adyen|razorpay|square|paddle|recurly/i.test(
      text,
    )
  ) {
    return "necessary";
  }
  if (
    /cdn|font|static|assets|cloudflare|fastly|akamai|unpkg|jsdelivr|cdnjs|github|s3|amazonaws|blob\.core\.windows/i.test(
      text,
    )
  ) {
    return "necessary";
  }
  if (/tag|gtm|tealium|ensighten/i.test(text)) {
    return "analytics";
  }
  if (
    /cookie|consent|onetrust|cookiepro|usercentrics|cookiebot|didomi|termly|trustarc/i.test(
      text,
    )
  ) {
    return "necessary";
  }
  if (
    /sentry|datadog|newrelic|bugsnag|rollbar|logrocket|grafana|dynatrace|appdynamics/i.test(
      text,
    )
  ) {
    return "analytics";
  }
  return "unclassified";
}

export function formatVendorNameFromDomain(domain: string): string {
  const clean = domain.replace(/^www\./, "").split(":")[0] ?? "";
  const parts = clean.split(".");
  if (parts.length >= 2) {
    const main = parts[parts.length - 2];
    if (main && main.length > 2) {
      return main.charAt(0).toUpperCase() + main.slice(1);
    }
  }
  return clean;
}

/**
 * Extracts and aggregates third-party vendors from crawl hosts, cookies, and scripts dynamically.
 */
export function parseCrawlVendors(options: {
  hosts?: string[] | undefined;
  cookies?:
    Array<{ name: string; domain?: string | undefined; path?: string | undefined }> | undefined;
  primaryDomain?: string | undefined;
  loadedPreConsentDefault?: boolean | undefined;
}): DetectedVendor[] {
  const { hosts = [], cookies = [], primaryDomain = "", loadedPreConsentDefault = true } = options;
  const vendorMap = new Map<string, DetectedVendor>();

  const primaryClean =
    primaryDomain
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .split("/")[0] ?? "";

  // 1. Process hosts dynamically
  for (const host of hosts) {
    const cleanHost = host.toLowerCase().trim();
    if (
      !cleanHost ||
      cleanHost === primaryClean ||
      (primaryClean && cleanHost.endsWith(`.${primaryClean}`))
    ) {
      continue;
    }

    const matched = matchVendorByDomain(cleanHost);
    if (matched) {
      if (!vendorMap.has(matched.name)) {
        vendorMap.set(matched.name, {
          name: matched.name,
          domain: cleanHost,
          category: matched.category,
          country: matched.country,
          us_transfer_risk: matched.us_transfer_risk,
          loaded_pre_consent: loadedPreConsentDefault,
          cookies: [],
          notes: matched.description,
        });
      }
    } else {
      // Dynamic uncataloged third-party host / tracker
      const domainKey = cleanHost.replace(/^www\./, "");
      const formattedName = formatVendorNameFromDomain(cleanHost);
      const dynamicCategory = inferVendorCategory(cleanHost, formattedName);
      if (!vendorMap.has(formattedName)) {
        vendorMap.set(formattedName, {
          name: formattedName,
          domain: cleanHost,
          category: dynamicCategory,
          country: "US", // Conservative default for international transfers
          us_transfer_risk: true,
          loaded_pre_consent: loadedPreConsentDefault,
          cookies: [],
          notes: `Third-party service discovered dynamically during scan (${dynamicCategory.replace(/_/g, " ")}).`,
        });
      }
    }
  }

  // 2. Associate cookies dynamically — ensure 100% of discovered cookies and trackers are preserved
  for (const cookie of cookies) {
    const cDomain = (cookie.domain || "").toLowerCase().replace(/^\./, "");
    let matchedVendorName: string | null = null;

    if (cDomain) {
      const match = matchVendorByDomain(cDomain);
      if (match) matchedVendorName = match.name;
    }

    // Try common cookie tracker patterns
    if (!matchedVendorName) {
      const cLow = cookie.name.toLowerCase();
      if (
        cLow.startsWith("_ga") ||
        cLow.startsWith("_gid") ||
        cLow.startsWith("_gat") ||
        cLow.startsWith("__utm")
      ) {
        matchedVendorName = "Google Analytics / Tag Manager";
      } else if (
        cLow.startsWith("_fbp") ||
        cLow.startsWith("_fbc") ||
        cLow === "fr" ||
        cLow === "datr"
      ) {
        matchedVendorName = "Meta / Facebook Pixel";
      } else if (cLow.startsWith("_clck") || cLow.startsWith("_clsk") || cLow === "muid") {
        matchedVendorName = "Microsoft Clarity & Advertising";
      } else if (cLow.startsWith("_hj")) {
        matchedVendorName = "Hotjar";
      } else if (cLow.startsWith("__cf") || cLow.startsWith("cf_")) {
        matchedVendorName = "Cloudflare";
      } else if (cLow.startsWith("hubspot") || cLow.startsWith("__hs")) {
        matchedVendorName = "HubSpot";
      } else if (cLow.startsWith("mp_") || cLow.includes("mixpanel")) {
        matchedVendorName = "Mixpanel";
      } else if (cLow.startsWith("amplitude") || cLow.startsWith("amp_")) {
        matchedVendorName = "Amplitude Analytics";
      } else if (cLow.startsWith("ajs_") || cLow.includes("segment")) {
        matchedVendorName = "Segment (Twilio)";
      } else if (cLow.startsWith("_dd_") || cLow.includes("datadog")) {
        matchedVendorName = "Datadog RUM";
      } else if (cLow.startsWith("_ym_") || cLow.includes("yandex")) {
        matchedVendorName = "Yandex Metrica";
      } else if (cLow.startsWith("_pk_") || cLow.includes("matomo")) {
        matchedVendorName = "Matomo Analytics";
      } else if (cLow.startsWith("intercom")) {
        matchedVendorName = "Intercom";
      } else if (cLow.startsWith("optanon") || cLow.startsWith("eupconsent")) {
        matchedVendorName = "OneTrust / CookiePro";
      } else if (cLow.startsWith("cookieconsent")) {
        matchedVendorName = "Cookiebot (Usercentrics)";
      } else if (cLow.startsWith("__stripe") || cLow === "m" || cLow === "sid") {
        matchedVendorName = "Stripe";
      } else if (cLow.startsWith("awsalb")) {
        matchedVendorName = "Amazon Web Services (AWS)";
      }
    }

    if (matchedVendorName) {
      let existing = vendorMap.get(matchedVendorName);
      if (!existing) {
        const cat = VENDOR_CATALOG.find((v) => v.name === matchedVendorName);
        if (cat) {
          existing = {
            name: cat.name,
            domain: cDomain || cat.domains[0] || "unknown",
            category: cat.category,
            country: cat.country,
            us_transfer_risk: cat.us_transfer_risk,
            loaded_pre_consent: loadedPreConsentDefault,
            cookies: [],
            notes: cat.description,
          };
        } else {
          existing = {
            name: matchedVendorName,
            domain: cDomain || "tracker",
            category: inferVendorCategory(cDomain, matchedVendorName),
            country: "US",
            us_transfer_risk: true,
            loaded_pre_consent: loadedPreConsentDefault,
            cookies: [],
            notes: "Dynamic tracker discovered from client state.",
          };
        }
        vendorMap.set(matchedVendorName, existing);
      }
      if (existing) {
        if (!existing.cookies.some((c) => c.name === cookie.name)) {
          existing.cookies.push(cookie);
        }
      }
    } else {
      // Dynamic first-party or application-level tracker / state cookie
      const cLow = cookie.name.toLowerCase();
      let groupName = "First-Party Application State";
      let groupCategory: VendorCategory = "necessary";
      let isRisk = false;

      if (/sess|token|auth|jwt|login|user|account|cred|orangehrm|phpsessid|jsessionid/i.test(cLow)) {
        groupName = "Application Session & Authentication";
        groupCategory = "necessary";
      } else if (/csrf|xsrf|nonce|sec|protect/i.test(cLow)) {
        groupName = "Security & CSRF Protection";
        groupCategory = "necessary";
      } else if (/track|stat|metric|visit|hit|event|view|beacon/i.test(cLow)) {
        groupName = "Application Telemetry & Analytics";
        groupCategory = "analytics";
      } else if (/pref|theme|lang|locale|display|mode/i.test(cLow)) {
        groupName = "User Preferences & Interface State";
        groupCategory = "necessary";
      } else if (cDomain && cDomain !== primaryClean && !cDomain.endsWith(`.${primaryClean}`)) {
        groupName = formatVendorNameFromDomain(cDomain);
        groupCategory = inferVendorCategory(cDomain, groupName);
        isRisk = true;
      }

      let existing = vendorMap.get(groupName);
      if (!existing) {
        existing = {
          name: groupName,
          domain: cDomain || primaryClean || "first-party",
          category: groupCategory,
          country: isRisk ? "US" : "Local / First-Party",
          us_transfer_risk: isRisk,
          loaded_pre_consent: false,
          cookies: [],
          notes: isRisk
            ? "Third-party tracking cookie identified during scan."
            : "First-party application cookie required for session state, security, or preferences.",
        };
        vendorMap.set(groupName, existing);
      }
      if (!existing.cookies.some((c) => c.name === cookie.name)) {
        existing.cookies.push(cookie);
      }
    }
  }

  return Array.from(vendorMap.values());
}

export function getCanonicalVendorKey(name: string = "", domain: string = ""): string {
  const normName = (name || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const normDomain =
    ((domain || "")
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .split("/")[0] ?? "")
      .split(":")[0] ?? "";

  if (
    normName.includes("googleanalytics") ||
    normDomain.includes("google-analytics") ||
    normDomain.includes("googletagmanager")
  ) {
    return "vendor:google-analytics";
  }
  if (normName.includes("cloudflare") || normDomain.includes("cloudflare")) {
    return "vendor:cloudflare";
  }
  if (normName.includes("stripe") || normDomain.includes("stripe")) {
    return "vendor:stripe";
  }
  if (normName.includes("openai") || normDomain.includes("openai")) {
    return "vendor:openai";
  }
  if (
    normName.includes("facebook") ||
    normName.includes("meta") ||
    normDomain.includes("facebook")
  ) {
    return "vendor:meta";
  }
  if (normName.includes("hotjar") || normDomain.includes("hotjar")) {
    return "vendor:hotjar";
  }

  // Root domain fallback
  const parts = normDomain.split(".");
  const root = parts.length > 2 ? parts.slice(-2).join(".") : normDomain;
  return `vendor:${root || normName || "unknown"}`;
}
