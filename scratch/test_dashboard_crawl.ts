import { chromium } from "playwright";

async function testDashboard() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    locale: "en-US",
  });
  const page = await context.newPage();
  await page.goto("https://opensource-demo.orangehrmlive.com/web/index.php/auth/login", {
    waitUntil: "domcontentloaded",
  });

  await page.waitForSelector('input[name="username"]');
  await page.fill('input[name="username"]', "Admin");
  await page.fill('input[type="password"]', "admin123");
  await page.click('button[type="submit"]');

  console.log("Submitted form, waiting for dashboard URL...");
  await page.waitForURL("**/dashboard/**", { timeout: 10000 });
  console.log("Navigated to dashboard:", page.url());

  // Wait 1.5 seconds for dashboard widgets & menu
  await page.waitForSelector('.oxd-main-menu, .oxd-sidepanel', { timeout: 5000 });
  console.log("Dashboard menu mounted!");

  const menuLinks = await page.$$eval('.oxd-main-menu a', (els) =>
    els.map((e) => ({ text: e.textContent?.trim(), href: (e as HTMLAnchorElement).href }))
  );
  console.log(`Discovered ${menuLinks.length} sidebar menu tabs:`, menuLinks.slice(0, 5));

  await browser.close();
}

testDashboard().catch(console.error);
