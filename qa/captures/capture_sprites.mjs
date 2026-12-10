const pwPath = 'file:///C:/Users/maggie.zhang/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
const { chromium } = await import(pwPath);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto('http://localhost:8791/', { waitUntil: 'load' });
await page.evaluate(() => { try { sessionStorage.setItem('moyu_intro_played','1'); } catch(e){} });
await page.reload({ waitUntil: 'load' });
await page.waitForTimeout(2500);
const skins = ['orange','grey','calico','black','cow','cyber'];
for (const sk of skins) {
  await page.evaluate((s) => { document.querySelector(`.skin[data-skin="${s}"]`).click(); }, sk);
  await page.waitForTimeout(2600); // 等换装特效消失
  await page.screenshot({ path: `qa/screenshots/skin-${sk}.png`, clip: { x: 380, y: 520, width: 680, height: 380 } });
}
for (const [id, name] of [['szS','s'],['szM','m'],['szL','l']]) {
  await page.evaluate((i) => { document.getElementById(i).click(); }, id);
  await page.waitForTimeout(2600);
  await page.screenshot({ path: `qa/screenshots/size-${name}.png`, clip: { x: 380, y: 480, width: 680, height: 420 } });
}
await browser.close();
console.log('done');

