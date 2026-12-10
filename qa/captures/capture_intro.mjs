const pwPath = 'file:///C:/Users/maggie.zhang/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
const { chromium } = await import(pwPath);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto('http://localhost:8792/', { waitUntil: 'load' });
// 等开场动画开始，然后在打字阶段抓几帧
for (const t of [1200, 2500, 3800, 6000]) {
  await page.waitForFunction((target) => window.__introT !== undefined && window.__introT >= target, t, { timeout: 15000 });
  await page.screenshot({ path: `qa/screenshots/intro-frame-${t}.png` });
}
await browser.close();
console.log('done');


