import { chromium } from "playwright";

async function testHeaders() {
  const browser = await chromium.launch({ headless: true });

  console.log("=== TEST 1: With extraHTTPHeaders ===");
  const ctx1 = await browser.newContext({
    extraHTTPHeaders: {
      "sec-fetch-dest": "document",
      "sec-fetch-mode": "navigate",
    },
  });
  const page1 = await ctx1.newPage();
  const failedRequests1: string[] = [];
  page1.on("requestfailed", (req) => failedRequests1.push(`${req.url()} (${req.failure()?.errorText})`));
  page1.on("response", (res) => {
    if (res.status() >= 400) failedRequests1.push(`${res.url()} [${res.status()}]`);
  });
  await page1.goto("https://opensource-demo.orangehrmlive.com/web/index.php/auth/login", { waitUntil: "domcontentloaded" });
  await page1.waitForTimeout(4000);
  const inputs1 = await page1.$$eval("input", (els) => els.length);
  console.log("Test 1 inputs count:", inputs1, "failed requests:", failedRequests1.length, failedRequests1.slice(0, 3));
  await ctx1.close();

  console.log("\n=== TEST 2: With httpCredentials ===");
  const ctx2 = await browser.newContext({
    httpCredentials: { username: "Admin", password: "wrong_password_999" },
  });
  const page2 = await ctx2.newPage();
  const failedRequests2: string[] = [];
  page2.on("requestfailed", (req) => failedRequests2.push(`${req.url()} (${req.failure()?.errorText})`));
  page2.on("response", (res) => {
    if (res.status() >= 400) failedRequests2.push(`${res.url()} [${res.status()}]`);
  });
  await page2.goto("https://opensource-demo.orangehrmlive.com/web/index.php/auth/login", { waitUntil: "domcontentloaded" });
  await page2.waitForTimeout(4000);
  const inputs2 = await page2.$$eval("input", (els) => els.length);
  console.log("Test 2 inputs count:", inputs2, "failed requests:", failedRequests2.length, failedRequests2.slice(0, 3));
  await ctx2.close();

  console.log("\n=== TEST 3: Clean context ===");
  const ctx3 = await browser.newContext();
  const page3 = await ctx3.newPage();
  await page3.goto("https://opensource-demo.orangehrmlive.com/web/index.php/auth/login", { waitUntil: "domcontentloaded" });
  await page3.waitForTimeout(4000);
  const inputs3 = await page3.$$eval("input", (els) => els.length);
  console.log("Test 3 inputs count:", inputs3);
  await ctx3.close();

  await browser.close();
}

testHeaders().catch(console.error);
