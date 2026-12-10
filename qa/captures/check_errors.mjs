const pwPath = 'file:///C:/Users/maggie.zhang/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
const { chromium } = await import(pwPath);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', e => console.log('PAGEERROR:', e.message));
page.on('console', m => { if (m.type() === 'error') console.log('CONSOLE:', m.text()); });
await page.goto('http://localhost:8792/', { waitUntil: 'load' });
await page.waitForTimeout(1500);
const hasFn = await page.evaluate(() => typeof setCatHidden);
const hasHidden = await page.evaluate(() => typeof hidden);
console.log('setCatHidden:', hasFn, '| hidden:', hasHidden);
await browser.close();

