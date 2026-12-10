const pwPath = 'file:///C:/Users/maggie.zhang/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
const { chromium } = await import(pwPath);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto('http://localhost:8792/', { waitUntil: 'load' });
await page.waitForTimeout(1200);
await page.evaluate(() => { __startWandPlay(performance.now()); });
for (const t of [1600, 3300, 4200, 5700, 7900]) {
  await page.waitForTimeout(Math.max(0, t - (t === 1600 ? 1200 : [1600,3300,4200,5700,7900][[1600,3300,4200,5700,7900].indexOf(t)-1])));
  await page.screenshot({ path: `qa/screenshots/wand-frame-${t}.png` });
}
await browser.close();
console.log('done');


