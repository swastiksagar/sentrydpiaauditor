import { createRequire } from 'node:module';

const req = createRequire(import.meta.url);
const { chromium } = req('playwright');

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: [
      '--disable-blink-features=AutomationControlled',
      '--disable-web-security',
      '--allow-running-insecure-content',
    ],
  });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    viewport: { width: 1280, height: 800 },
  });
  const page = await context.newPage();

  console.log('Navigating to OrangeHRM...');
  const res = await page.goto('https://opensource-demo.orangehrmlive.com/web/index.php/auth/login', {
    waitUntil: 'networkidle',
    timeout: 30000,
  });
  console.log('Final URL:', page.url());
  console.log('Page Title:', await page.title());

  const inputs = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('input')).map(el => ({
      name: el.name,
      type: el.type,
      placeholder: el.placeholder,
      className: el.className,
      outerHTML: el.outerHTML,
    }));
  });
  console.log('Inputs found:\n', JSON.stringify(inputs, null, 2));

  const text = await page.evaluate(() => document.body.innerText.slice(0, 400));
  console.log('Body text:\n', text);

  await browser.close();
}

main().catch(console.error);
