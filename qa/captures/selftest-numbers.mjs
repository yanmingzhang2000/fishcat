import http from 'http';
import fs from 'fs';
const ROOT = 'C:/Users/maggie.zhang/Desktop/code/fishcat/desktop/src';
const server = http.createServer((req, res) => {
  const p = (req.url === '/' ? '/index.html' : req.url.split('?')[0]).replace(/^\//, '');
  fs.readFile(ROOT + '/' + p, (err, data) => {
    if (err) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': p.endsWith('.js') ? 'text/javascript' : 'text/html' }); res.end(data);
  });
});
await new Promise(r => server.listen(8800, r));
const { chromium } = await import('file:///C:/Users/maggie.zhang/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', e => console.log('PAGEERROR:', e.message));
await page.goto('http://127.0.0.1:8800/', { waitUntil: 'load' });
await page.waitForTimeout(1200);

const results = await page.evaluate(() => {
  const out = { failures: [] };
  const ok = (name, cond, got) => { if (!cond) out.failures.push({ name, got }); return cond; };

  // --- 1. 撸猫边际递减（每 tick 间模拟时间推进跳过防抖） ---
  petting = true; petMoves = 0;
  const before = companion.bond;
  for (let i = 0; i < 30; i++) {
    trackPetMove({ clientX: cat.x + (i % 2 ? 3 : -3), clientY: cat.y - 66 });
    petFx.lastGainAt = performance.now() - 500;
  }
  const gain = companion.bond - before; // 首tick校准 + 20*0.018 + 9*0.0036 = 0.3924
  ok('petGain=0.3924', Math.abs(gain - 0.3924) < 0.001, gain);
  petting = false;

  // --- 2. 防抖：同一毫秒连发只计一次 ---
  petting = true; petMoves = 0;
  const before2 = companion.bond;
  for (let i = 0; i < 30; i++) trackPetMove({ clientX: cat.x + (i % 2 ? 3 : -3), clientY: cat.y - 66 });
  const burst = companion.bond - before2;
  ok('burstGated=0.018', Math.abs(burst - 0.018) < 0.001, burst);
  petting = false;

  // --- 3. 每日时刻 ---
  companion.momentDate = '2000-01-01';
  const first = dailyMoment('Wand') === 0.5;
  const repeat = dailyMoment('Wand') === 0;
  ok('dailyFirstBonus', first, false);
  ok('dailyRepeatNoDouble', repeat, false);

  // --- 4. 喂食 +40 且首次有每日加成 ---
  stats.hunger = 50;
  const b0 = companion.bond;
  finishMeal(performance.now());
  ok('feedHunger+40', stats.hunger === 90, stats.hunger);
  ok('feedBond(0.3+0.5)', Math.abs(companion.bond - b0 - 0.8) < 0.0001, companion.bond - b0);

  // --- 5. 等级曲线与上限 ---
  const lv = [9, 10, 31, 449].map(v => { companion.bond = v; return bondLevel(); });
  ok('curveMapping', lv[0] === 0 && lv[1] === 1 && lv[2] === 2, lv);
  addBond(10);
  ok('cap450', companion.bond === 450, companion.bond);

  return { pass: out.failures.length === 0, failures: out.failures };
});
console.log(JSON.stringify(results, null, 2));
await browser.close();

