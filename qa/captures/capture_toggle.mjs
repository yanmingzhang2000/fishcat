const pwPath = 'file:///C:/Users/maggie.zhang/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
const { chromium } = await import(pwPath);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', e => console.log('PAGEERROR:', e.message));
await page.goto('http://localhost:8792/', { waitUntil: 'load' });
await page.waitForTimeout(1200);
// 用 QA hook 直接结束开场动画，不再依赖 ?nointro 参数
await page.evaluate(() => window.__skipIntro && window.__skipIntro());
await page.waitForTimeout(300);
const label0 = await page.evaluate(() => document.getElementById('backBtn').textContent);
await page.evaluate(() => __setCatHidden(true));
await page.waitForTimeout(300);
const label1 = await page.evaluate(() => document.getElementById('backBtn').textContent);
await page.screenshot({ path: 'qa/screenshots/toggle-hidden.png' });
await page.evaluate(() => document.getElementById('backBtn').click());
await page.waitForTimeout(400);
const label2 = await page.evaluate(() => document.getElementById('backBtn').textContent);
await page.screenshot({ path: 'qa/screenshots/toggle-back.png' });
await page.evaluate(() => document.getElementById('backBtn').click());
await page.waitForTimeout(300);
const label3 = await page.evaluate(() => document.getElementById('backBtn').textContent);
console.log(JSON.stringify({ initial: label0, afterHide: label1, afterBack: label2, afterHideAgain: label3 }));
await browser.close();


