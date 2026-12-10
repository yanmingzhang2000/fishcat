const pwPath = 'file:///C:/Users/maggie.zhang/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
const { chromium } = await import(pwPath);
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
page.on('pageerror', e => console.log('PAGEERROR:', e.message));

// 第一次进入（无缓存、无后缀）
await page.goto('http://localhost:8792/', { waitUntil: 'load' });
await page.waitForTimeout(1500);
const firstT = await page.evaluate(() => window.__introT);

// 同一会话内刷新——之前会被 sessionStorage 拦掉，现在必须重播
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(1500);
const secondT = await page.evaluate(() => window.__introT);

// 第三次：确认再刷新还是播
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(1500);
const thirdT = await page.evaluate(() => window.__introT);

console.log(JSON.stringify({ first: firstT, second: secondT, third: thirdT }));
await browser.close();

