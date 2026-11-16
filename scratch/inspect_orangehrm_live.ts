import { chromium } from "playwright";

async function inspect() {
  const browser = await chromium.launch({
    headless: true,
    args: [
      "--disable-blink-features=AutomationControlled",
      "--disable-web-security",
      "--disable-features=IsolateOrigins,site-per-process",
      "--no-sandbox",
    ],
  });

  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  });

  const page = await context.newPage();
  console.log("Navigating to OrangeHRM...");
  const t0 = Date.now();
  const resp = await page.goto("https://opensource-demo.orangehrmlive.com/web/index.php/auth/login", {
    waitUntil: "domcontentloaded",
    timeout: 30000,
  });
  console.log(`Navigation status: ${resp?.status()}, took ${Date.now() - t0}ms`);
  console.log(`Current page URL: ${page.url()}`);
  console.log(`Title: ${await page.title()}`);

  for (let i = 1; i <= 10; i++) {
    await page.waitForTimeout(1000);
    const passCount = await page.$$eval('input[type="password"]', (els) => els.length).catch(() => 0);
    const anyInput = await page.$$eval('input', (els) => els.map(e => ({ name: e.name, type: e.type, placeholder: e.placeholder, visible: e.offsetParent !== null }))).catch(() => []);
    const bodyLen = await page.evaluate(() => document.body ? document.body.innerHTML.length : 0);
    console.log(`Second ${i}: passCount=${passCount}, bodyLen=${bodyLen}, inputs:`, anyInput);
    if (passCount > 0) break;
  }

  await browser.close();
}

inspect().catch(console.error);
