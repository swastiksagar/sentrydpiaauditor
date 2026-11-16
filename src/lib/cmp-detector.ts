/**
 * Standard CMP (Consent Management Platform) Signatures,
 * Container Selectors, and Reject/Withdrawal Action Buttons
 * for ePrivacy, GDPR Art. 7, and India DPDPA 2023 Sec. 6 Verification.
 */

export interface CmpDefinition {
  name: string;
  /** Primary CSS selector or DOM container ID */
  detectionSelector: string;
  /** Selector for the reject / decline-all action */
  rejectButtonSelector: string;
  /** Regex pattern to match in raw HTML markup */
  htmlPattern: RegExp;
  /** Regex pattern to test if the reject button is present in HTML */
  rejectPattern: RegExp;
  /** Provider domains for script asset discovery */
  domains?: string[];
}

export const KNOWN_CMPS: CmpDefinition[] = [
  {
    name: "Cookiebot",
    detectionSelector: "#CybotCookiebotDialog",
    rejectButtonSelector: "#CybotCookiebotDialogBodyLevelButtonLevelOptinDeclineAll",
    htmlPattern: /id\s*=\s*["']CybotCookiebotDialog["']|consent\.cookiebot\.com|cookiebot\.com/i,
    rejectPattern: /id\s*=\s*["']CybotCookiebotDialogBodyLevelButtonLevelOptinDeclineAll["']|decline\s*all|reject\s*all/i,
    domains: ["cookiebot.com", "consent.cookiebot.com"],
  },
  {
    name: "OneTrust",
    detectionSelector: "#onetrust-banner-sdk",
    rejectButtonSelector: "#onetrust-reject-all-handler",
    htmlPattern: /id\s*=\s*["']onetrust-banner-sdk["']|cdn\.cookielaw\.org|optanon/i,
    rejectPattern: /id\s*=\s*["']onetrust-reject-all-handler["']|onetrust-reject/i,
    domains: ["onetrust.com", "cookielaw.org"],
  },
  {
    name: "Quantcast",
    detectionSelector: "#qc-cmp2-container",
    rejectButtonSelector: 'button[mode="secondary"]',
    htmlPattern: /id\s*=\s*["']qc-cmp2-container["']|quantcast\.com|qc-cmp/i,
    rejectPattern: /<button[^>]*mode\s*=\s*["']secondary["'][^>]*>|qc-cmp2-buttons/i,
    domains: ["quantcast.com", "quantcount.com"],
  },
  {
    name: "Didomi",
    detectionSelector: "#didomi-notice",
    rejectButtonSelector: "#didomi-notice-disagree-button",
    htmlPattern: /id\s*=\s*["']didomi-notice["']|didomi\.io/i,
    rejectPattern: /id\s*=\s*["']didomi-notice-disagree-button["']|didomi-components-button/i,
    domains: ["didomi.io"],
  },
  {
    name: "Osano",
    detectionSelector: ".osano-cm-window",
    rejectButtonSelector: ".osano-cm-deny",
    htmlPattern: /class\s*=\s*["'][^"']*\bosano-cm-window\b|cmp\.osano\.com/i,
    rejectPattern: /class\s*=\s*["'][^"']*\bosano-cm-deny\b/i,
    domains: ["osano.com"],
  },
  {
    name: "Complianz",
    detectionSelector: ".cmplz-cookiebanner",
    rejectButtonSelector: ".cmplz-deny",
    htmlPattern: /class\s*=\s*["'][^"']*\bcmplz-cookiebanner\b|cmplz-/i,
    rejectPattern: /class\s*=\s*["'][^"']*\bcmplz-deny\b/i,
  },
  {
    name: "CookieYes",
    detectionSelector: ".cky-consent-container",
    rejectButtonSelector: ".cky-btn-reject",
    htmlPattern: /class\s*=\s*["'][^"']*\bcky-consent-container\b|cdn-cookieyes\.com/i,
    rejectPattern: /class\s*=\s*["'][^"']*\bcky-btn-reject\b/i,
    domains: ["cookieyes.com"],
  },
  {
    name: "Iubenda",
    detectionSelector: ".iubenda-cs-container",
    rejectButtonSelector: ".iubenda-cs-reject-btn",
    htmlPattern: /class\s*=\s*["'][^"']*\biubenda-cs-container\b|cdn\.iubenda\.com/i,
    rejectPattern: /class\s*=\s*["'][^"']*\biubenda-cs-reject-btn\b/i,
    domains: ["iubenda.com"],
  },
  {
    name: "Borlabs Cookie",
    detectionSelector: "#BorlabsCookieBox",
    rejectButtonSelector: "[data-cookie-refuse]",
    htmlPattern: /id\s*=\s*["']BorlabsCookieBox["']|borlabs-cookie/i,
    rejectPattern: /data-cookie-refuse/i,
  },
  {
    name: "TrustArc",
    detectionSelector: "#truste-consent-banner",
    rejectButtonSelector: ".truste-consent-required",
    htmlPattern: /id\s*=\s*["']truste-consent-banner["']|consent\.trustarc\.com/i,
    rejectPattern: /class\s*=\s*["'][^"']*\btruste-consent-required\b|truste-button2/i,
    domains: ["trustarc.com"],
  },
  {
    name: "CookieFirst",
    detectionSelector: "#cookiefirst-root",
    rejectButtonSelector: '[data-cookiefirst-action="reject"]',
    htmlPattern: /id\s*=\s*["']cookiefirst-root["']|consent\.cookiefirst\.com/i,
    rejectPattern: /data-cookiefirst-action\s*=\s*["']reject["']/i,
    domains: ["cookiefirst.com"],
  },
];

export interface DetectedCmpResult {
  cmp: CmpDefinition;
  hasBanner: boolean;
  hasRejectButton: boolean;
  detectionSelector: string;
  rejectButtonSelector: string;
}

/**
 * Detects known Consent Management Platforms and their Reject button mechanisms
 * from HTML markup or raw page text.
 */
export function detectCMPs(htmlOrText: string): DetectedCmpResult[] {
  if (!htmlOrText) return [];
  const results: DetectedCmpResult[] = [];

  for (const cmp of KNOWN_CMPS) {
    const hasBanner = cmp.htmlPattern.test(htmlOrText);
    if (hasBanner) {
      const hasRejectButton = cmp.rejectPattern.test(htmlOrText);
      results.push({
        cmp,
        hasBanner: true,
        hasRejectButton,
        detectionSelector: cmp.detectionSelector,
        rejectButtonSelector: cmp.rejectButtonSelector,
      });
    }
  }

  return results;
}
