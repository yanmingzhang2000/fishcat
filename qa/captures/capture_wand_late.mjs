const pwPath = 'file:///C:/Users/maggie.zhang/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
const { chromium } = await import(pwPath);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto('http://localhost:8792/', { waitUntil: 'load' });
await page.waitForTimeout(1200);
await page.evaluate(() => { __startWandPlay(performance.now()); });
let prev = 1200;
for (const t of [9000, 10000, 11000, 12000, 13000, 14000, 15000]) {
  await page.waitForTimeout(t - prev); prev = t;
  await page.screenshot({ path: `qa/screenshots/wand-late-${t}.png` });
}
await browser.close();
console.log('done');

