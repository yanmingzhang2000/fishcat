const pwPath = 'file:///C:/Users/maggie.zhang/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
const { chromium } = await import(pwPath);
const browser = await chromium.launch();

// 1) 大屏 2560x1440：开场放大 + 结尾缩回
const ctx1 = await browser.newContext({ viewport: { width: 2560, height: 1440 } });
const p1 = await ctx1.newPage();
p1.on('pageerror', e => console.log('PAGEERROR:', e.message));
await p1.goto('http://localhost:8792/', { waitUntil: 'load' });
await p1.waitForFunction(() => window.__introT >= 5000, null, { timeout: 15000 });
await p1.screenshot({ path: 'qa/screenshots/intro-big-5000.png' });
await p1.waitForFunction(() => window.__introT >= 8150, null, { timeout: 15000 });
await p1.screenshot({ path: 'qa/screenshots/intro-big-8150.png' });
await p1.waitForTimeout(900);
await p1.screenshot({ path: 'qa/screenshots/intro-big-after.png' });
await ctx1.close();

// 2) 首次访问 + 慢网络（500ms 延迟）：确认手部图片加载完成前开场不启动、不出现草稿手
const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const p2 = await ctx2.newPage();
p2.on('pageerror', e => console.log('PAGEERROR:', e.message));
const cdp = await ctx2.newCDPSession(p2);
await cdp.send('Network.enable');
await cdp.send('Network.setBlockedURLs', { urls: [] });
await cdp.send('Network.emulateNetworkConditions', {
  offline: false, latency: 500, downloadThroughput: 200 * 1024, uploadThroughput: 200 * 1024
});
await p2.goto('http://localhost:8792/', { waitUntil: 'load' });
// 图片还没加载完时 introT 应该还是 undefined（开场未启动）
const earlyT = await p2.evaluate(() => window.__introT);
await p2.screenshot({ path: 'qa/screenshots/intro-slow-early.png' });
await p2.waitForFunction(() => window.__introT !== undefined, null, { timeout: 15000 });
const startT = await p2.evaluate(() => window.__introT);
const handReady = await p2.evaluate(() => document.querySelector('img') === null);
// 等手出现（t>=650）抓一帧确认是像素手不是草稿手
await p2.waitForFunction(() => window.__introT >= 900, null, { timeout: 15000 });
await p2.screenshot({ path: 'qa/screenshots/intro-slow-hands.png' });
console.log(JSON.stringify({ earlyT, startT }));
await ctx2.close();
await browser.close();

