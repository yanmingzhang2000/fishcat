const { chromium } = require('C:/Users/maggie.zhang/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');

const root = 'C:/Users/maggie.zhang/Desktop/code/fishcat';
const qa = path.join(root, 'qa');
const baseUrl = 'http://127.0.0.1:8080/';
const chromePath = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const fakeExe = Buffer.alloc(4096, 0x46);
const siteHtml = fs.readFileSync(path.join(root, 'website/index.html'), 'utf8');
const externalCollectorConfigured =
  siteHtml.includes('name="fishcat-analytics-provider" content="goatcounter"') &&
  siteHtml.includes('name="fishcat-goatcounter-url" content="https://');

function url(tag) {
  return baseUrl + '?qa=' + encodeURIComponent(tag + '-' + Date.now()) + '&utm_source=xiaohongshu&utm_medium=social&utm_campaign=p0_analytics';
}

async function stubAnalyticsProvider(context) {
  await context.route('https://gc.zgo.at/count.js', route => route.fulfill({
    status: 200,
    contentType: 'application/javascript',
    body: 'window.goatcounter=window.goatcounter||{};window.goatcounter.count=function(){};'
  }));
  await context.route('https://fishcat-moyumiao.goatcounter.com/**', route => route.fulfill({ status: 204, body: '' }));
}

async function events(page) {
  return page.evaluate(() => (window.dataLayer || []).filter(item => item && typeof item.event === 'string'));
}

async function waitForEvent(page, name, count = 1) {
  await page.waitForFunction(({ name, count }) => {
    return (window.dataLayer || []).filter(item => item && item.event === name).length >= count;
  }, { name, count }, { timeout: 8000 });
}

async function openPage(browser, options, tag, routeMode = 'success') {
  const context = await browser.newContext({ acceptDownloads: true, ...options });
  await stubAnalyticsProvider(context);
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  const requestFailures = [];
  page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
  page.on('pageerror', err => pageErrors.push(err.message));
  page.on('requestfailed', req => requestFailures.push(req.url() + ' ' + (req.failure()?.errorText || '')));
  await page.route('**/FishCat-portable.exe?*', async route => {
    const isFetch = route.request().resourceType() === 'fetch';
    if (routeMode === 'fail-fetch' && isFetch) {
      await route.fulfill({ status: 503, contentType: 'text/plain', body: 'QA forced download failure' });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/octet-stream',
      headers: { 'content-disposition': 'attachment; filename="FishCat-QA.exe"' },
      body: fakeExe
    });
  });
  const response = await page.goto(url(tag), { waitUntil: 'networkidle', timeout: 30000 });
  await waitForEvent(page, 'page_view');
  return { context, page, consoleErrors, pageErrors, requestFailures, status: response?.status() };
}

function assertBase(event) {
  for (const key of ['schema_version', 'build', 'app_version', 'file_version', 'page_path', 'device_class', 'environment', 'entry_source']) {
    assert.ok(Object.prototype.hasOwnProperty.call(event, key), event.event + ' missing ' + key);
  }
}

(async () => {
  const browser = await chromium.launch({ executablePath: chromePath, headless: true });
  const report = { testedAt: new Date().toISOString(), checks: {} };

  const desktop = await openPage(browser, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, 'analytics-desktop');
  assert.equal(desktop.status, 200);
  let list = await events(desktop.page);
  const pageView = list.filter(item => item.event === 'page_view');
  assert.equal(pageView.length, 1, 'page_view should fire exactly once');
  assert.equal(pageView[0].entry_source, 'xiaohongshu');
  assert.equal(pageView[0].utm_medium, 'social');
  assert.equal(pageView[0].device_class, 'desktop');
  assert.equal(pageView[0].app_version, '0.2.0');

  await desktop.page.evaluate(() => {
    const nativeSetInterval = window.setInterval.bind(window);
    window.setInterval = function (fn, delay, ...args) {
      return nativeSetInterval(fn, delay === 1000 ? 10 : delay, ...args);
    };
  });
  await desktop.page.click('#playBtn');
  await waitForEvent(desktop.page, 'trial_start');
  await waitForEvent(desktop.page, 'trial_complete_30s');
  list = await events(desktop.page);
  const trialComplete = list.filter(item => item.event === 'trial_complete_30s');
  assert.equal(trialComplete.length, 1, 'trial completion should be recorded once per started trial');
  assert.equal(trialComplete[0].duration_seconds, 30);
  await desktop.page.click('#backIntro');

  async function clickAndWaitForDownload(selector, position) {
    const before = (await events(desktop.page)).filter(item => item.event === 'download_complete').length;
    const downloadPromise = desktop.page.waitForEvent('download', { timeout: 8000 });
    await desktop.page.click(selector);
    const download = await downloadPromise;
    await desktop.page.waitForFunction(({ before }) => {
      return (window.dataLayer || []).filter(item => item && item.event === 'download_complete').length > before;
    }, { before }, { timeout: 8000 });
    list = await events(desktop.page);
    const click = [...list].reverse().find(item => item.event === 'download_click' && item.cta_position === position);
    const complete = [...list].reverse().find(item => item.event === 'download_complete' && item.cta_position === position);
    assert.ok(click, 'missing download_click for ' + position);
    assert.equal(click.download_mode, 'file');
    assert.ok(complete, 'missing download_complete for ' + position);
    assert.equal(complete.download_mode, 'file');
    assert.equal(complete.file_bytes, fakeExe.length);
    return { click, complete, suggestedFilename: download.suggestedFilename() };
  }

  const heroDownload = await clickAndWaitForDownload('#downloadBtn', 'hero');
  await desktop.page.click('#playBtn');
  const trialDownload = await clickAndWaitForDownload('#playUi .js-download', 'trial');
  await desktop.page.click('#backIntro');
  await desktop.page.click('#safetyBtn');
  const dialogDownload = await clickAndWaitForDownload('#downloadInfo .js-download', 'dialog');

  await desktop.page.evaluate(() => {
    window.FishCatAnalytics.track('download_click', { cta_position: 'schema_test', typed_text: 'DO_NOT_COLLECT', key_value: 'DO_NOT_COLLECT' });
    setTimeout(() => { throw new Error('P0_QA_CONTROLLED_ERROR'); }, 0);
  });
  await waitForEvent(desktop.page, 'page_error');
  list = await events(desktop.page);
  const privacyProbe = [...list].reverse().find(item => item.event === 'download_click' && item.cta_position === 'schema_test');
  assert.ok(privacyProbe, 'allowlisted property was not retained');
  assert.ok(!Object.prototype.hasOwnProperty.call(privacyProbe, 'typed_text'), 'typed_text must be dropped');
  assert.ok(!Object.prototype.hasOwnProperty.call(privacyProbe, 'key_value'), 'key_value must be dropped');
  const pageError = [...list].reverse().find(item => item.event === 'page_error');
  assert.ok(pageError, 'page_error should be recorded');
  assert.equal(pageError.error_type, 'uncaught');
  assert.ok(!Object.prototype.hasOwnProperty.call(pageError, 'message'), 'error message must not be collected');
  for (const item of list) assertBase(item);
  assert.deepEqual(desktop.consoleErrors, []);
  assert.deepEqual(desktop.requestFailures, []);
  assert.ok(desktop.pageErrors.every(message => message.includes('P0_QA_CONTROLLED_ERROR')), desktop.pageErrors.join('\n'));

  report.checks.desktop = {
    pageView: pageView[0],
    heroDownload,
    trialDownload,
    dialogDownload,
    privacyProbe,
    pageError,
    errors: { console: desktop.consoleErrors, page: desktop.pageErrors, requests: desktop.requestFailures }
  };
  await desktop.context.close();

  const failed = await openPage(browser, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, 'analytics-download-failure', 'fail-fetch');
  const fallbackDownloadPromise = failed.page.waitForEvent('download', { timeout: 8000 });
  await failed.page.click('#downloadBtn');
  await waitForEvent(failed.page, 'download_failed');
  const fallbackDownload = await fallbackDownloadPromise;
  list = await events(failed.page);
  const failure = [...list].reverse().find(item => item.event === 'download_failed');
  assert.equal(failure.cta_position, 'hero');
  assert.equal(failure.download_mode, 'file');
  assert.equal(failure.error_code, 'http_503');
  assert.equal(failure.fallback_started, true);
  assert.equal(list.filter(item => item.event === 'download_complete').length, 0, 'failed prefetch must not claim completion');
  report.checks.downloadFailure = { event: failure, suggestedFilename: fallbackDownload.suggestedFilename(), errors: failed.requestFailures };
  await failed.context.close();

  const mobileContext = await browser.newContext({
    acceptDownloads: true,
    viewport: { width: 390, height: 844 },
    screen: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1
  });
  await stubAnalyticsProvider(mobileContext);
  await mobileContext.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(baseUrl).origin });
  await mobileContext.addInitScript(() => {
    try {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: text => { window.__fishcatCopiedUrl = text; return Promise.resolve(); } }
      });
    } catch (error) {}
  });
  const mobile = await mobileContext.newPage();
  const mobileErrors = [];
  let mobileDownloadEvents = 0;
  mobile.on('console', msg => { if (msg.type() === 'error') mobileErrors.push(msg.text()); });
  mobile.on('pageerror', err => mobileErrors.push(err.message));
  mobile.on('download', () => mobileDownloadEvents++);
  await mobile.goto(url('analytics-mobile'), { waitUntil: 'networkidle', timeout: 30000 });
  await waitForEvent(mobile, 'page_view');
  await mobile.click('#downloadBtn');
  await waitForEvent(mobile, 'download_click');
  await waitForEvent(mobile, 'copy_download_link');
  await mobile.waitForTimeout(120);
  list = await events(mobile);
  const mobileView = list.find(item => item.event === 'page_view');
  const mobileClick = list.find(item => item.event === 'download_click');
  const mobileCopy = list.find(item => item.event === 'copy_download_link');
  assert.equal(mobileView.device_class, 'mobile');
  assert.equal(mobileClick.cta_position, 'hero');
  assert.equal(mobileClick.download_mode, 'copy');
  assert.equal(mobileCopy.cta_position, 'hero');
  assert.equal(mobileCopy.copy_result, 'success');
  assert.equal(mobileDownloadEvents, 0, 'mobile copy must not trigger an EXE download');
  const copiedUrl = await mobile.evaluate(() => window.__fishcatCopiedUrl);
  const copied = new URL(copiedUrl);
  assert.equal(copied.searchParams.get('utm_source'), 'xiaohongshu');
  assert.equal(copied.searchParams.get('utm_medium'), 'social');
  assert.equal(copied.searchParams.get('utm_content'), 'mobile_copy');
  assert.deepEqual(mobileErrors, []);
  report.checks.mobile = { pageView: mobileView, click: mobileClick, copy: mobileCopy, copiedUrl, downloadEvents: mobileDownloadEvents, errors: mobileErrors };
  await mobileContext.close();

  const providerContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const provider = await providerContext.newPage();
  await provider.route('**/*', async route => {
    const requestUrl = new URL(route.request().url());
    if (requestUrl.pathname === '/qa-goatcounter-mock.js') {
      await route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: 'window.__goatEvents=[];window.goatcounter=window.goatcounter||{};window.goatcounter.count=function(opts){window.__goatEvents.push(opts);};'
      });
      return;
    }
    if (requestUrl.pathname === '/' && route.request().resourceType() === 'document') {
      const response = await route.fetch();
      let html = await response.text();
      html = html.replace(/<meta name="fishcat-analytics-provider" content="[^"]*">/, '<meta name="fishcat-analytics-provider" content="goatcounter">');
      html = html.replace(/<meta name="fishcat-goatcounter-url" content="[^"]*">/, '<meta name="fishcat-goatcounter-url" content="http://127.0.0.1:8080/qa-goatcounter-count">');
      html = html.replace(/<meta name="fishcat-goatcounter-script" content="[^"]*">/, '<meta name="fishcat-goatcounter-script" content="./qa-goatcounter-mock.js">');
      await route.fulfill({ response, body: html });
      return;
    }
    await route.continue();
  });
  await provider.goto(url('analytics-provider-adapter'), { waitUntil: 'networkidle', timeout: 30000 });
  await provider.waitForFunction(() => window.FishCatAnalytics && window.FishCatAnalytics.getConfig().providerReady, null, { timeout: 5000 });
  await provider.click('#playBtn');
  await provider.waitForFunction(() => window.__goatEvents && window.__goatEvents.length >= 1, null, { timeout: 5000 });
  await provider.evaluate(() => {
    window.FishCatAnalytics.track('download_click', { cta_position: 'hero', download_mode: 'file' });
  });
  await provider.waitForFunction(() => window.__goatEvents && window.__goatEvents.length >= 2, null, { timeout: 5000 });
  const goatEvents = await provider.evaluate(() => window.__goatEvents);
  assert.equal(goatEvents[0].path, 'fishcat-event-trial_start-src-xiaohongshu-med-social-cmp-p0_analytics');
  assert.equal(goatEvents[1].path, 'fishcat-event-download_click-hero-file-src-xiaohongshu-med-social-cmp-p0_analytics');
  assert.equal(goatEvents[0].event, true);
  assert.ok(goatEvents.every(item => !item.path.startsWith('/')), 'GoatCounter event paths must not start with /');
  assert.ok(!goatEvents.some(item => item.path.indexOf('page_view') !== -1), 'GoatCounter page_view must not be double counted');
  report.checks.goatcounterAdapter = { result: 'pass', events: goatEvents };
  await providerContext.close();

  report.summary = {
    result: 'pass',
    eventNames: [...new Set((await Promise.resolve([
      'page_view', 'trial_start', 'trial_complete_30s', 'download_click',
      'download_complete', 'download_failed', 'copy_download_link', 'page_error'
    ])))],
    externalCollectorConfigured, providerAdapterVerified: true
  };
  fs.writeFileSync(path.join(qa, 'p0-analytics-audit-report.json'), JSON.stringify(report, null, 2), 'utf8');
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
})().catch(async error => {
  console.error(error && error.stack ? error.stack : error);
  process.exit(1);
});