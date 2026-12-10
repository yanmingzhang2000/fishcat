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
await new Promise(r => server.listen(8801, r));
const { chromium } = await import('file:///C:/Users/maggie.zhang/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', e => console.log('PAGEERROR:', e.message));
await page.goto('http://127.0.0.1:8801/', { waitUntil: 'load' });
await page.waitForTimeout(1200);

const results = await page.evaluate(() => {
  const out = { failures: [] };
  const ok = (name, cond, got) => { if (!cond) out.failures.push({ name, got }); return cond; };

  // --- 1. moodTier 分档 ---
  stats.mood = 80; ok('tierSweet', moodTier() === 'sweet', moodTier());
  stats.mood = 50; ok('tierNeutral', moodTier() === 'neutral', moodTier());
  stats.mood = 20; ok('tierCold', moodTier() === 'cold', moodTier());

  // --- 2. 心情好：撒娇为主，无 mean ---
  stats.mood = 85; companion.bond = 0;
  let c = { sweet: 0, neutral: 0, cold: 0, mean: 0 };
  for (let i = 0; i < 4000; i++) c[weightedLine(T.poke).tier]++;
  ok('sweetDist.sweet~0.6', Math.abs(c.sweet / 4000 - 0.6) < 0.05, c.sweet / 4000);
  ok('sweetDist.cold~0.1', Math.abs(c.cold / 4000 - 0.1) < 0.04, c.cold / 4000);
  ok('sweetDist.noMean', c.mean === 0, c.mean);

  // --- 3. 心情差 + 亲密度低：mean 出现约 20% ---
  stats.mood = 15; companion.bond = 0;
  c = { sweet: 0, neutral: 0, cold: 0, mean: 0 };
  for (let i = 0; i < 4000; i++) c[weightedLine(T.poke).tier]++;
  ok('coldDist.mean~0.2', Math.abs(c.mean / 4000 - 0.2) < 0.05, c.mean / 4000);
  ok('coldDist.sweet~0.1', Math.abs(c.sweet / 4000 - 0.1) < 0.04, c.sweet / 4000);

  // --- 4. 亲密度 Lv5+：负面(冷+mean)权重减半 ---
  companion.bond = 150; // BOND_LEVELS[5] => Lv5
  c = { sweet: 0, neutral: 0, cold: 0, mean: 0 };
  for (let i = 0; i < 4000; i++) c[weightedLine(T.poke).tier]++;
  const neg = (c.cold + c.mean) / 4000; // 0.6*0.5/总0.7 ≈ 0.4286
  ok('bondSoften.neg~0.43', Math.abs(neg - 0.4286) < 0.05, neg);
  companion.bond = 0;

  // --- 5. 所有池子都有合法台词 ---
  const poolsOk = [T.poke, T.eatDone, ACTION_LINES.head, ACTION_LINES.chin, ACTION_LINES.brush, ACTION_LINES.paw]
    .every(p => ['sweet', 'neutral', 'cold'].every(t => Array.isArray(p[t]) && p[t].length > 0 && p[t].every(l => typeof l === 'string')));
  ok('poolsComplete', poolsOk, poolsOk);

  // --- 6. poke() mean 分支：心情极差时背对 + 不加好感 ---
  stats.mood = 5; companion.bond = 0;
  const bBefore = companion.bond;
  const realRandom = Math.random;
  Math.random = () => 0.99; // 冷档内必中 mean（0.4~0.6 区间）
  poke();
  Math.random = realRandom;
  ok('pokeMeanNoBond', companion.bond === bBefore, companion.bond - bBefore);
  ok('pokeMeanTurned', turnedUntil > 0, turnedUntil);
  turnedUntil = 0;

  // --- 7. 惊喜事件：条件满足 + 随机命中 → 触发且一天一次 ---
  stats.mood = 80; companion.bond = 30; companion.today = '2026-12-10';
  companion.surpriseDate = '';
  Math.random = () => 0.01; // 命中 8%
  finishMeal(performance.now());
  Math.random = realRandom;
  ok('surpriseTriggered', companion.surpriseDate === '2026-12-10', companion.surpriseDate);

  // --- 8. 同一天不重复触发 ---
  stats.hunger = 50;
  Math.random = () => 0.01;
  finishMeal(performance.now());
  Math.random = realRandom;
  ok('surpriseOncePerDay', String(cat.bubble || '').indexOf('袜子') === -1, companion.bubble);

  // --- 9. 条件不满足（心情低）不触发 ---
  companion.surpriseDate = '';
  stats.mood = 30;
  Math.random = () => 0.01;
  finishMeal(performance.now());
  Math.random = realRandom;
  ok('surpriseNeedsMood', companion.surpriseDate === '', companion.surpriseDate);

  return out;
});

console.log(JSON.stringify(results, null, 2));
await browser.close();
server.close();
process.exit(results.failures.length ? 1 : 0);

