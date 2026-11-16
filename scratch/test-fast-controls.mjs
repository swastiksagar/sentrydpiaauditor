import { draftAllControlSectionsCore } from "../src/lib/dpia-engine.server.ts";
import { CONTROL_FRAMEWORK } from "../src/lib/controls.ts";

async function testFastControls() {
  const sampleCrawl = `
=== PAGE: https://example.com/ ===
HTTP STATUS: 200
FINAL URL: https://example.com/
TITLE: Example Domain Secure Portal

Page Content:
Welcome to Example Portal.
Privacy Policy: We encrypt all personal data in transit using TLS 1.3 and at rest with AES-256.
Users can exercise GDPR access and deletion rights by emailing privacy@example.com.
We retain user account data for 30 days after deletion. Data is backed up daily to AWS eu-west-1.
Single sign-on via SAML 2.0 with mandatory Multi-Factor Authentication (MFA). Role-based access control (RBAC) enforced.
Cookies: session_id (Secure, HttpOnly, SameSite=Strict), _ga (Google Analytics).
Third party processors: AWS (hosting), Stripe (payments), Datadog (monitoring).
=== END PAGE ===
`;

  console.log("Starting parallel domain control assessment...");
  const t0 = Date.now();
  const results = await draftAllControlSectionsCore({
    source: sampleCrawl,
    label: "https://example.com",
  });
  const elapsed = Date.now() - t0;

  console.log(`Finished in ${elapsed}ms!`);

  let totalControls = 0;
  for (const section of CONTROL_FRAMEWORK) {
    const drafted = results[section.id] || [];
    totalControls += drafted.length;
    console.log(`- Domain: [${section.id}] ${section.title} -> ${drafted.length} controls assessed`);
  }

  console.log(`\nTotal controls assessed: ${totalControls}`);
  if (totalControls >= 93) {
    console.log("SUCCESS: All framework domains and controls assessed with high speed!");
  } else {
    console.error(`WARNING: Expected at least 93 controls, got ${totalControls}`);
  }
}

testFastControls().catch(console.error);
