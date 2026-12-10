const { chromium } = require('C:/Users/maggie.zhang/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs = require('fs');
const path = require('path');
const root = 'C:/Users/maggie.zhang/Desktop/code/fishcat';
const out = path.join(root, 'qa');
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await context.addInitScript(() => localStorage.clear());
  const page = await context.newPage();
  const errors = [];
  page.on('console', msg => { if (msg.type() === 'error') errors.push('console: ' + msg.text()); });
  page.on('pageerror', err => errors.push('pageerror: ' + err.message));
  page.on('requestfailed', req => errors.push('requestfailed: ' + req.url()));
  await page.goto('http://127.0.0.1:8080/?qa=hand-white-' + Date.now(), { waitUntil: 'networkidle' });
  await page.click('#playBtn');
  await page.waitForTimeout(1300);
  let hit = null;
  for (let y = 610; y <= 790 && !hit; y += 20) {
    for (let x = 650; x <= 790; x += 20) {
      await page.mouse.move(x, y);
      await page.waitForTimeout(18);
      const cursor = await page.evaluate(() => document.querySelector('canvas').style.cursor);
      if (cursor === 'none') { hit = { x, y }; break; }
    }
  }
  if (!hit) throw new Error('could not locate hand hit zone');
  await page.mouse.move(hit.x, hit.y);
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.join(out, 'landing-p0-hand-white.png') });
  const hand = await page.evaluate(() => {
    const resources = performance.getEntriesByType('resource')
      .filter(entry => entry.name.includes('pixel-hand-open'))
      .map(entry => ({ name: entry.name, transferSize: entry.transferSize, duration: entry.duration }));
    const cursorWhenOverCat = document.querySelector('canvas').style.cursor;
    return { resources, cursorWhenOverCat };
  });
  await page.mouse.click(hit.x, hit.y, { button: 'right' });
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(out, 'landing-p0-core-menu.png') });
  const menu = await page.evaluate(() => ({
    display: getComputedStyle(document.querySelector('#catmenu')).display,
    labels: [...document.querySelectorAll('#catmenu [data-action]')].map(el => el.textContent.trim()),
    actions: [...document.querySelectorAll('#catmenu .cm-grid [data-action]')].map(el => el.textContent.trim()),
    columns: getComputedStyle(document.querySelector('#catmenu .cm-grid')).gridTemplateColumns,
    hasWand: document.querySelector('#catmenu').textContent.includes('逗猫棒'),
    hasMore: document.querySelector('#catmenu').textContent.includes('再玩会儿')
  }));
  if (hand.resources.length < 2 || hand.cursorWhenOverCat !== 'none') throw new Error('hand asset failed: ' + JSON.stringify(hand));
  if (menu.actions.length !== 4 || menu.hasWand || menu.hasMore) throw new Error('landing menu validation failed: ' + JSON.stringify(menu));
  if (errors.length) throw new Error('runtime errors: ' + JSON.stringify(errors));
  const report = { hit, hand, menu, errors, screenshots: ['qa/screenshots/landing-p0-hand-white.png', 'qa/screenshots/landing-p0-core-menu.png'] };
  fs.writeFileSync(path.join(out, 'landing-p0-hand-menu-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
})().catch(err => { console.error(err); process.exit(1); });

