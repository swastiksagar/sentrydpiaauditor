import { parseCrawlVendors, inferVendorCategory, formatVendorNameFromDomain } from "../src/lib/vendor-catalog.js";
import { parseTechnicalEvidence } from "../src/lib/dpia-precision-engine.js";

console.log("=== Testing Dynamic Vendor & Tracker Extraction ===");

// 1. Test uncataloged dynamic hosts
const testHosts = [
  "telemetry.mycustomhrm.io",
  "ads.unregisterednetwork.net",
  "customer-chat.supportservice.co.in",
  "api.authprovider.dev",
  "custom-cdn.internalassets.org"
];

// 2. Test dynamic application cookies
const testCookies = [
  { name: "orangehrm", domain: "localhost" },
  { name: "PHPSESSID", domain: "hrm.example.com" },
  { name: "csrftoken", domain: "crm.example.com" },
  { name: "app_user_tracker", domain: "crm.example.com" },
  { name: "theme_preference", domain: "crm.example.com" },
  { name: "_unknown_thirdparty_cookie", domain: "customtracker.io" }
];

const result = parseCrawlVendors({
  hosts: testHosts,
  cookies: testCookies,
  primaryDomain: "http://localhost:8080"
});

console.log(`Detected ${result.length} vendors/trackers:`);
for (const v of result) {
  console.log(`- ${v.name} [${v.category}] (US Transfer Risk: ${v.us_transfer_risk}, Cookies: ${v.cookies.length})`);
}

// 3. Test parseTechnicalEvidence extraction
const mockEvidence = `
## Cookies set on plain visits (Set-Cookie headers)
- orangehrm=999888777; path=/  [observed at http://localhost:8080/auth/login]
- PHPSESSID=session_abc123; path=/  [observed at http://localhost:8080/auth/login]

## All third-party hosts contacted
- cdn.jsdelivr.net  [observed at http://localhost:8080/web/index.php]
- telemetry.custom-analytics.co.in  [observed at http://localhost:8080/web/index.php]

## Third-party services recognised from loaded resources
- Google Analytics / Tag Manager — googletagmanager.com  [observed at http://localhost:8080/web/index.php]
`;

const ev = parseTechnicalEvidence(mockEvidence, "http://localhost:8080");
console.log("\n=== Extracted Technical Evidence ===");
console.log("Cookies:", ev.cookies.map(c => c.name));
console.log("Third Party Hosts:", ev.thirdPartyHosts.map(h => `${h.host} (${h.category})`));

const finalVendors = parseCrawlVendors({
  hosts: ev.thirdPartyHosts.map(h => h.host),
  cookies: ev.cookies.map(c => ({ name: c.name })),
  primaryDomain: "http://localhost:8080"
});

console.log(`\nFinal parsed vendors from technical evidence: ${finalVendors.length}`);
for (const v of finalVendors) {
  console.log(`- ${v.name} [${v.category}] (Cookies: ${v.cookies.map(c => c.name).join(", ")})`);
}
