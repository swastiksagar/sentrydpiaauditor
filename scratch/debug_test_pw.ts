import { createRequire } from "node:module";

async function run() {
  const req = createRequire(import.meta.url);
  const pw = req("playwright");
  const chromium = pw.chromium;

  const browserArgs = [
    "--disable-blink-features=AutomationControlled",
    "--disable-web-security",
    "--disable-features=IsolateOrigins,site-per-process",
    "--allow-running-insecure-content",
    "--ignore-certificate-errors",
    "--allow-insecure-localhost",
    "--disable-site-isolation-trials",
  ];

  const browser = await chromium.launch({
    headless: true,
    args: browserArgs,
  });

  const context = await browser.newContext({
    httpCredentials: { username: "Admin", password: "wrong_password_999" },
    bypassCSP: true,
    viewport: { width: 1280, height: 800 },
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
      "sec-fetch-dest": "document",
      "sec-fetch-mode": "navigate",
      "sec-fetch-site": "none",
      "sec-fetch-user": "?1",
      "upgrade-insecure-requests": "1",
    },
  });

  const page = await context.newPage();
  const targetUrl = "https://opensource-demo.orangehrmlive.com/web/index.php/auth/login";

  console.log("Navigating to targetUrl...");
  const t0 = Date.now();
  const initialResponse = await page.goto(targetUrl, {
    waitUntil: "domcontentloaded",
    timeout: 15000,
  });
  console.log("Page navigated, status:", initialResponse?.status(), "in", Date.now() - t0, "ms");
  console.log("Page URL:", page.url());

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

  const findPasswordInput = async () => {
    for (const sel of passSelectors) {
      const el = await page.$(sel);
      if (el) {
        const vis = await el.isVisible().catch(() => false);
        console.log(`Found selector ${sel}, isVisible=${vis}`);
        if (vis) return el;
      }
    }
    return null;
  };

  let passEl = null;
  const startFormWait = Date.now();
  while (Date.now() - startFormWait < 6000) {
    passEl = await findPasswordInput();
    if (passEl) break;
    await page.waitForTimeout(300);
  }

  console.log("passEl found?", !!passEl);
  if (!passEl) {
    console.log("Content snippet:", (await page.content()).slice(0, 500));
  }

  await browser.close();
}

run().catch(console.error);
