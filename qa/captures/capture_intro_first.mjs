const pwPath = 'file:///C:/Users/maggie.zhang/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
const { chromium } = await import(pwPath);
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
page.on('pageerror', e => console.log('PAGEERROR:', e.message));
await page.goto('http://localhost:8792/', { waitUntil: 'commit' });
// 抓开场最初 1.2 秒，每 200ms 一帧
for (let i = 0; i < 7; i++) {
  await page.waitForTimeout(200);
  await page.screenshot({ path: `qa/screenshots/intro-first-${i}.png` });
}
const introT = await page.evaluate(() => window.__introT);
const played = await page.evaluate(() => sessionStorage.getItem('moyu_intro_played'));
console.log(JSON.stringify({ introT, played }));
await browser.close();

