import { chromium } from "playwright";

async function testBothLogins() {
  const browser = await chromium.launch({
    headless: true,
    args: [
      "--disable-blink-features=AutomationControlled",
      "--disable-web-security",
      "--disable-features=IsolateOrigins,site-per-process",
      "--no-sandbox",
    ],
  });

  async function testLogin(user: string, pass: string) {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      locale: "en-US",
      extraHTTPHeaders: {
        "accept-language": "en-US,en;q=0.9",
      },
    });

    const page = await context.newPage();
    console.log(`\nTesting with credentials: ${user} / ${pass}`);
    await page.goto("https://opensource-demo.orangehrmlive.com/web/index.php/auth/login", {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });

    console.log("Waiting for password input...");
    const passInput = await page.waitForSelector('input[type="password"]', { timeout: 15000 });
    console.log("Password input found!");

    const userInput = await page.waitForSelector('input[name="username"]', { timeout: 5000 });
    console.log("Username input found!");

    await userInput.fill(user);
    await passInput.fill(pass);

    const submitBtn = await page.waitForSelector('button[type="submit"]', { timeout: 5000 });
    console.log("Clicking submit button...");
    await submitBtn.click();

    console.log("Waiting 5 seconds post-submit...");
    await page.waitForTimeout(5000);

    const finalUrl = page.url();
    console.log("Final URL:", finalUrl);

    // Check for error alert
    const alertEl = await page.$('.oxd-alert, .oxd-alert-content-text, [role="alert"]');
    let alertText = "";
    if (alertEl) {
      const isVis = await alertEl.isVisible().catch(() => false);
      if (isVis) {
        alertText = (await alertEl.innerText().catch(() => "")) || "";
      }
    }
    console.log("Visible alert:", alertText || "(none)");

    // Check for dashboard indicator
    const dashboardEl = await page.$('.oxd-topbar-header-breadcrumb, .oxd-userdropdown');
    console.log("Dashboard element present?", !!dashboardEl);

    await context.close();
  }

  await testLogin("Admin", "wrong_password_999");
  await testLogin("Admin", "admin123");

  await browser.close();
}

testBothLogins().catch(console.error);
