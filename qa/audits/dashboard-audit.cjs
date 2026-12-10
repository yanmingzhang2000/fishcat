const { chromium } = require('C:/Users/maggie.zhang/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = 'C:/Users/maggie.zhang/Desktop/code/fishcat';
const qaDir = path.join(root, 'qa');
const baseUrl = 'http://127.0.0.1:8080/dashboard/';
const chromePath = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const reportPath = path.join(qaDir, 'dashboard-audit-report.json');
const liveApiPattern = /\/api\/v0\/stats\/hits(?:\?|$)/;

function dashboardConfig(apiToken = '') {
  return `window.FISHCAT_DASHBOARD_CONFIG = ${JSON.stringify({
    siteUrl: 'https://fishcat-moyumiao.goatcounter.com',
    apiToken,
    refreshMs: 60000,
  })};`;
}

function liveHits() {
  const rows = [
    ['/', 1240, false, '摸鱼喵 FishCat', 101],
    ['fishcat-event-trial_start-src-xiaohongshu', 380, true, '', 102],
    ['fishcat-event-trial_complete_30s-30-src-xiaohongshu', 240, true, '', 103],
    ['fishcat-event-download_click-hero-file-src-xiaohongshu', 165, true, '', 104],
    ['fishcat-event-download_complete-hero-file-src-xiaohongshu', 142, true, '', 105],
    ['fishcat-event-download_failed-hero-file-src-xiaohongshu', 7, true, '', 106],
    ['fishcat-event-copy_download_link-hero-success-src-xiaohongshu', 12, true, '', 107],
    ['fishcat-event-page_error-script-runtime-src-xiaohongshu', 2, true, '', 108],
  ];
  return {
    hits: rows.map(([hitPath, count, event, title, path_id]) => ({ path: hitPath, count, event, title, path_id })),
    more: false,
  };
}
function rangeData({ pageviews, trialStart, trialComplete, downloadClick, downloadComplete, downloadFailed, label, sourceCount, pageTitle }) {
  return {
    label,
    pageviews,
    total: pageviews + trialStart + trialComplete + downloadClick + downloadComplete + downloadFailed,
    events: {
      trial_start: trialStart,
      trial_complete_30s: trialComplete,
      download_click: downloadClick,
      download_complete: downloadComplete,
      download_failed: downloadFailed,
      copy_download_link: 12,
      page_error: 2,
    },
    funnel: {
      pageviews,
      trial_start: trialStart,
      trial_complete_30s: trialComplete,
      download_click: downloadClick,
      download_complete: downloadComplete,
    },
    event_breakdown: [
      { event: 'trial_start', label: '开始试玩', count: trialStart },
      { event: 'trial_complete_30s', label: '完成 30 秒试玩', count: trialComplete },
      { event: 'download_click', label: '点击下载', count: downloadClick },
      { event: 'download_complete', label: '完整取回文件', count: downloadComplete },
      { event: 'download_failed', label: '下载失败', count: downloadFailed },
      { event: 'copy_download_link', label: '复制下载链接', count: 12 },
      { event: 'page_error', label: '页面错误', count: 2 },
    ],
    sources: [
      { source: 'xiaohongshu', count: sourceCount },
      { source: 'direct', count: Math.max(1, sourceCount - 18) },
      { source: 'wechat', count: 2 },
    ],
    top_pages: [
      { path: '/fishcat/', title: pageTitle, count: pageviews },
      { path: '/fishcat/?utm_source=xiaohongshu', title: '摸鱼喵 FishCat', count: Math.max(1, Math.floor(pageviews / 3)) },
    ],
  };
}

function readyData() {
  return {
    schema_version: 1,
    status: 'ready',
    source: 'GoatCounter',
    site_url: 'https://fishcat-moyumiao.goatcounter.com',
    timezone: 'Asia/Shanghai',
    generated_at: new Date().toISOString(),
    ranges: {
      today: rangeData({ pageviews: 1240, trialStart: 380, trialComplete: 240, downloadClick: 165, downloadComplete: 142, downloadFailed: 7, label: '今日', sourceCount: 54, pageTitle: '摸鱼喵 FishCat｜30 秒电子宠物' }),
      '7d': rangeData({ pageviews: 3860, trialStart: 980, trialComplete: 710, downloadClick: 460, downloadComplete: 398, downloadFailed: 19, label: '最近 7 天', sourceCount: 141, pageTitle: '摸鱼喵 FishCat' }),
      '30d': rangeData({ pageviews: 12840, trialStart: 3280, trialComplete: 2410, downloadClick: 1580, downloadComplete: 1398, downloadFailed: 51, label: '最近 30 天', sourceCount: 463, pageTitle: '摸鱼喵 FishCat' }),
    },
  };
}

function zeroData() {
  const zero = rangeData({ pageviews: 0, trialStart: 0, trialComplete: 0, downloadClick: 0, downloadComplete: 0, downloadFailed: 0, label: '今日', sourceCount: 0, pageTitle: '摸鱼喵 FishCat' });
  zero.events.copy_download_link = 0;
  zero.events.page_error = 0;
  zero.event_breakdown.forEach((row) => { row.count = 0; });
  zero.sources = [];
  zero.top_pages = [];
  return {
    schema_version: 1,
    status: 'ready',
    source: 'GoatCounter',
    site_url: 'https://fishcat-moyumiao.goatcounter.com',
    timezone: 'Asia/Shanghai',
    generated_at: new Date().toISOString(),
    ranges: { today: zero, '7d': zero, '30d': zero },
  };
}

function xssData() {
  const data = readyData();
  data.ranges.today.sources = [
    { source: '<img src=x onerror="window.__xss=1">', count: 2 },
  ];
  data.ranges.today.top_pages = [
    { path: '/<svg onload="window.__xss=3">', title: '<script>window.__xss=2</script>摸鱼喵 FishCat', count: 10 },
  ];
  return data;
}

async function createContext(browser, viewport, data, { live = false } = {}) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  await context.route(/\/dashboard\/dashboard-config\.js(?:\?|$)/, (route) => route.fulfill({
    status: 200,
    contentType: 'application/javascript; charset=utf-8',
    body: dashboardConfig(live ? 'test-read-only-token' : ''),
  }));
  if (data) {
    await context.route('**/dashboard/analytics-data.json', (route) => route.fulfill({
      status: 200,
      contentType: 'application/json; charset=utf-8',
      body: JSON.stringify(data),
    }));
  }
  if (live) {
    await context.route(liveApiPattern, (route) => {
      const headers = {
        'access-control-allow-origin': '*',
        'access-control-allow-headers': 'authorization, accept',
        'access-control-allow-methods': 'GET, OPTIONS',
      };
      if (route.request().method() === 'OPTIONS') {
        return route.fulfill({ status: 204, headers });
      }
      return route.fulfill({
        status: 200,
        headers,
        contentType: 'application/json; charset=utf-8',
        body: JSON.stringify(liveHits()),
      });
    });
  }
  return context;
}

function monitor(page, errors) {
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('requestfailed', (request) => {
    const failure = request.failure()?.errorText || '';
    if (!failure.includes('ERR_ABORTED')) errors.push(`requestfailed: ${request.url()} ${failure}`);
  });
}

async function text(page, id) {
  return page.locator(`#${id}`).textContent();
}

async function overflow(page) {
  return page.evaluate(() => ({
    viewportWidth: document.documentElement.clientWidth,
    documentWidth: document.documentElement.scrollWidth,
    bodyWidth: document.body.scrollWidth,
  }));
}

(async () => {
  fs.mkdirSync(qaDir, { recursive: true });
  const browser = await chromium.launch({ headless: true, executablePath: chromePath });
  const report = {};

  try {
    const waitingErrors = [];
    const waitingContext = await createContext(browser, { width: 1440, height: 900 });
    const waitingPage = await waitingContext.newPage();
    monitor(waitingPage, waitingErrors);
    await waitingPage.goto(baseUrl, { waitUntil: 'networkidle' });
    await waitingPage.waitForFunction(() => document.querySelector('#syncStatus')?.textContent.includes('等待首次同步'));
    assert.equal(await text(waitingPage, 'kpiPageviews'), '—');
    assert.equal(await text(waitingPage, 'noticeTitle'), '统计数据尚未连接');
    assert.equal(await waitingPage.locator('#dataNotice').isVisible(), true);
    await waitingPage.screenshot({ path: path.join(qaDir, 'dashboard-waiting-desktop-1440x900.png'), fullPage: true });
    report.waiting = {
      syncStatus: await text(waitingPage, 'syncStatus'),
      noticeTitle: await text(waitingPage, 'noticeTitle'),
      overflow: await overflow(waitingPage),
      errors: waitingErrors,
    };
    assert.deepEqual(waitingErrors, []);
    await waitingContext.close();

    const readyErrors = [];
    const readyContext = await createContext(browser, { width: 1440, height: 900 }, readyData());
    const readyPage = await readyContext.newPage();
    monitor(readyPage, readyErrors);
    await readyPage.goto(baseUrl, { waitUntil: 'networkidle' });
    await readyPage.waitForFunction(() => document.querySelector('#syncStatus')?.textContent.includes('数据已同步'));

    assert.equal(await text(readyPage, 'kpiPageviews'), '1,240');
    assert.equal(await text(readyPage, 'kpiTrialStart'), '380');
    assert.equal(await text(readyPage, 'kpiTrialComplete'), '240');
    assert.equal(await text(readyPage, 'kpiDownloadClick'), '165');
    assert.equal(await text(readyPage, 'kpiDownloadComplete'), '142');
    assert.equal(await text(readyPage, 'kpiDownloadFailed'), '7');
    assert.equal(await text(readyPage, 'trialRate'), '30.6%');
    assert.equal(await text(readyPage, 'trialCompleteRate'), '63.2%');
    assert.equal(await text(readyPage, 'downloadClickRate'), '13.3%');
    assert.equal(await text(readyPage, 'downloadCompleteRate'), '86.1%');
    assert.equal(await text(readyPage, 'healthPageErrors'), '2');
    assert.equal(await text(readyPage, 'healthCopyLinks'), '12');
    assert.equal(await readyPage.locator('#sourceRows tr').count(), 3);
    assert.equal(await readyPage.locator('#eventRows tr').count(), 7);
    assert.equal(await readyPage.locator('#pageRows tr').count(), 2);

    const assertionCount = Number(await readyPage.locator('#barTrialStart').evaluate((el) => parseFloat(el.style.width)));
    assert.ok(assertionCount > 0 && assertionCount < 100);

    await readyPage.locator('[data-range="7d"]').click();
    await readyPage.waitForFunction(() => document.querySelector('#rangeBadge')?.textContent === '最近 7 天');
    assert.equal(await text(readyPage, 'kpiPageviews'), '3,860');
    assert.equal(await text(readyPage, 'kpiDownloadComplete'), '398');
    assert.equal(await readyPage.locator('[data-range="7d"]').getAttribute('aria-selected'), 'true');

    await readyPage.locator('[data-range="today"]').click();
    const desktopOverflow = await overflow(readyPage);
    assert.ok(desktopOverflow.documentWidth <= desktopOverflow.viewportWidth + 1);
    await readyPage.screenshot({ path: path.join(qaDir, 'dashboard-desktop-1440x900.png'), fullPage: true });
    report.readyDesktop = {
      syncStatus: await text(readyPage, 'syncStatus'),
      trialRate: await text(readyPage, 'trialRate'),
      trialCompleteRate: await text(readyPage, 'trialCompleteRate'),
      downloadClickRate: await text(readyPage, 'downloadClickRate'),
      downloadCompleteRate: await text(readyPage, 'downloadCompleteRate'),
      rows: {
        sources: await readyPage.locator('#sourceRows tr').count(),
        events: await readyPage.locator('#eventRows tr').count(),
        pages: await readyPage.locator('#pageRows tr').count(),
      },
      overflow: desktopOverflow,
      errors: readyErrors,
    };
    assert.deepEqual(readyErrors, []);
    await readyContext.close();

    const liveErrors = [];
    const liveContext = await createContext(browser, { width: 1440, height: 900 }, undefined, { live: true });
    const livePage = await liveContext.newPage();
    monitor(livePage, liveErrors);
    await livePage.goto(baseUrl, { waitUntil: 'networkidle' });
    await livePage.waitForFunction(() => document.querySelector('#syncStatus')?.textContent.includes('实时同步'));
    assert.equal(await text(livePage, 'kpiPageviews'), '1,240');
    assert.equal(await text(livePage, 'kpiTrialStart'), '380');
    assert.equal(await text(livePage, 'kpiDownloadClick'), '165');
    assert.equal(await text(livePage, 'kpiDownloadComplete'), '142');
    assert.equal(await livePage.locator('#dataNotice').isVisible(), false);
    report.live = {
      syncStatus: await text(livePage, 'syncStatus'),
      syncTime: await text(livePage, 'syncTime'),
      pageviews: await text(livePage, 'kpiPageviews'),
      errors: liveErrors,
    };
    assert.deepEqual(liveErrors, []);
    await liveContext.close();
    const mobileErrors = [];
    const mobileContext = await createContext(browser, { width: 390, height: 844 }, readyData());
    const mobilePage = await mobileContext.newPage();
    monitor(mobilePage, mobileErrors);
    await mobilePage.goto(baseUrl, { waitUntil: 'networkidle' });
    await mobilePage.waitForFunction(() => document.querySelector('#syncStatus')?.textContent.includes('数据已同步'));
    const mobileOverflow = await overflow(mobilePage);
    assert.ok(mobileOverflow.documentWidth <= mobileOverflow.viewportWidth + 1);
    assert.equal(await mobilePage.locator('.metric-card').count(), 6);
    await mobilePage.screenshot({ path: path.join(qaDir, 'dashboard-mobile-390x844.png'), fullPage: true });
    report.readyMobile = {
      overflow: mobileOverflow,
      errors: mobileErrors,
    };
    assert.deepEqual(mobileErrors, []);
    await mobileContext.close();

    const zeroErrors = [];
    const zeroContext = await createContext(browser, { width: 1440, height: 900 }, zeroData());
    const zeroPage = await zeroContext.newPage();
    monitor(zeroPage, zeroErrors);
    await zeroPage.goto(baseUrl, { waitUntil: 'networkidle' });
    await zeroPage.waitForFunction(() => document.querySelector('#syncStatus')?.textContent.includes('数据已同步'));
    assert.equal(await text(zeroPage, 'kpiPageviews'), '0');
    assert.equal(await text(zeroPage, 'kpiDownloadClick'), '0');
    assert.equal(await text(zeroPage, 'trialRate'), '—');
    assert.equal(await text(zeroPage, 'downloadCompleteRate'), '—');
    assert.equal(await zeroPage.locator('#sourceEmpty').isVisible(), true);
    assert.equal(await zeroPage.locator('#pageEmpty').isVisible(), true);
    report.zeroState = {
      pageviews: await text(zeroPage, 'kpiPageviews'),
      trialRate: await text(zeroPage, 'trialRate'),
      errors: zeroErrors,
    };
    assert.deepEqual(zeroErrors, []);
    await zeroContext.close();

    const xssErrors = [];
    const xssContext = await createContext(browser, { width: 1440, height: 900 }, xssData());
    const xssPage = await xssContext.newPage();
    monitor(xssPage, xssErrors);
    await xssPage.goto(baseUrl, { waitUntil: 'networkidle' });
    await xssPage.waitForFunction(() => document.querySelector('#syncStatus')?.textContent.includes('数据已同步'));
    assert.equal(await xssPage.evaluate(() => window.__xss || 0), 0);
    assert.equal(await xssPage.locator('#pageRows script, #pageRows svg, #pageRows img, #sourceRows img').count(), 0);
    assert.match(await text(xssPage, 'pageRows'), /<script>window\.__xss=2<\/script>摸鱼喵 FishCat/);
    assert.match(await text(xssPage, 'sourceRows'), /<img src=x onerror="window\.__xss=1">/);
    report.xssSafe = { errors: xssErrors };
    assert.deepEqual(xssErrors, []);
    await xssContext.close();

    report.ok = true;
    report.generatedAt = new Date().toISOString();
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n', 'utf8');
    console.log(JSON.stringify(report, null, 2));
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error.stack || error);
  process.exitCode = 1;
});