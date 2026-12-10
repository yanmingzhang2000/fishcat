const { chromium } = require('C:/Users/maggie.zhang/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs = require('fs');
const path = require('path');

const root = 'C:/Users/maggie.zhang/Desktop/code/fishcat';
const qa = path.join(root, 'qa');
const website = path.join(root, 'website');
const baseUrl = 'http://127.0.0.1:8080/';

const chromePath = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

function qaUrl(tag) {
  return baseUrl + '?qa=' + encodeURIComponent(tag + '-' + Date.now());
}

async function stubAnalyticsProvider(context) {
  await context.route('https://gc.zgo.at/count.js', route => route.fulfill({
    status: 200,
    contentType: 'application/javascript',
    body: 'window.goatcounter=window.goatcounter||{};window.goatcounter.count=function(){};'
  }));
  await context.route('https://fishcat-moyumiao.goatcounter.com/**', route => route.fulfill({ status: 204, body: '' }));
}

async function openPage(browser, options, tag) {
  const context = await browser.newContext(options);
  await stubAnalyticsProvider(context);
  await context.addInitScript(() => localStorage.clear());
  const page = await context.newPage();
  const errors = [];
  page.on('console', msg => { if (msg.type() === 'error') errors.push('console: ' + msg.text()); });
  page.on('pageerror', err => errors.push('pageerror: ' + err.message));
  page.on('requestfailed', req => errors.push('requestfailed: ' + req.url() + ' ' + (req.failure()?.errorText || '')));
  const response = await page.goto(qaUrl(tag), { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(1200);
  return { context, page, errors, status: response?.status() };
}

async function layoutSnapshot(page) {
  return page.evaluate(() => {
    const q = s => document.querySelector(s);
    const rect = s => {
      const el = typeof s === 'string' ? q(s) : s;
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { width: Math.round(r.width), height: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom) };
    };
    const h1 = q('h1');
    return {
      h1Text: h1?.textContent.trim(),
      h1Lines: [...h1.querySelectorAll('.hero-line')].map(el => ({ text: el.textContent, rect: rect(el) })),
      h1Rect: rect(h1),
      h1Font: getComputedStyle(h1).fontSize,
      h1LineHeight: getComputedStyle(h1).lineHeight,
      ledeFont: getComputedStyle(q('.hero-lede')).fontSize,
      trustFont: getComputedStyle(q('.trust-line')).fontSize,
      trustHeight: Math.round(q('.trust-line').getBoundingClientRect().height),
      actions: [...document.querySelectorAll('.hero-actions > *')].map(el => ({ id: el.id, text: el.innerText.trim(), rect: rect(el) })),
      hudOpen: q('#hud')?.open,
      hudRect: rect('#hud > summary'),
      barDisplay: getComputedStyle(q('#bar')).display,
      playUiDisplay: getComputedStyle(q('#playUi')).display,
      onboardingDisplay: getComputedStyle(q('#onboarding')).display,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      bodyClass: document.body.className
    };
  });
}

(async () => {
  const browser = await chromium.launch({ executablePath: chromePath, headless: true });
  const report = { testedAt: new Date().toISOString(), checks: {}, screenshots: [] };

  // Desktop: marketing and trial states.
  const desktop = await openPage(browser, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, 'desktop-1440');
  await desktop.page.screenshot({ path: path.join(qa, 'landing-p0-desktop-1440x900.png') });
  report.checks.desktop = await layoutSnapshot(desktop.page);
  report.checks.desktop.status = desktop.status;
  await desktop.page.click('#playBtn');
  await desktop.page.waitForTimeout(1200);
  await desktop.page.screenshot({ path: path.join(qa, 'landing-p0-desktop-trial.png') });
  report.checks.desktop.trial = await desktop.page.evaluate(() => ({
    playing: document.body.classList.contains('is-playing'),
    heroOpacity: getComputedStyle(document.querySelector('#hero')).opacity,
    trialDisplay: getComputedStyle(document.querySelector('#playUi')).display,
    barDisplay: getComputedStyle(document.querySelector('#bar')).display,
    trialText: document.querySelector('#trialCount')?.textContent,
    bubbleText: document.querySelector('#playUi')?.innerText.trim(),
    toastVisible: document.querySelector('#toast')?.classList.contains('show')
  }));
  await desktop.page.click('#backIntro');
  await desktop.page.waitForTimeout(350);
  await desktop.page.click('#safetyBtn');
  await desktop.page.waitForTimeout(250);
  await desktop.page.screenshot({ path: path.join(qa, 'landing-p0-download-info.png') });
  report.checks.desktop.dialog = await desktop.page.evaluate(() => {
    const d = document.querySelector('#downloadInfo');
    return { open: d.open, scrollHeight: d.scrollHeight, clientHeight: d.clientHeight, overflowY: getComputedStyle(d).overflowY };
  });
  report.checks.desktop.errors = desktop.errors;
  report.screenshots.push('qa/screenshots/landing-p0-desktop-1440x900.png', 'qa/screenshots/landing-p0-desktop-trial.png', 'qa/screenshots/landing-p0-download-info.png');
  await desktop.context.close();

  // Primary mobile pass: copy-only download, compact trial controls and demo working.
  const mobile = await openPage(browser, {
    viewport: { width: 390, height: 844 },
    screen: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1,
    permissions: ['clipboard-read', 'clipboard-write']
  }, 'mobile-390');
  await mobile.page.screenshot({ path: path.join(qa, 'landing-p0-mobile-390x844.png') });
  report.checks.mobile = await layoutSnapshot(mobile.page);
  report.checks.mobile.status = mobile.status;
  let downloads = 0;
  mobile.page.on('download', () => downloads++);
  await mobile.page.click('#downloadBtn');
  await mobile.page.waitForTimeout(650);
  report.checks.mobile.copyDownload = {
    downloads,
    toast: await mobile.page.locator('#toast').textContent(),
    toastVisible: await mobile.page.locator('#toast').evaluate(el => el.classList.contains('show'))
  };
  await mobile.page.click('#playBtn');
  await mobile.page.waitForTimeout(1150);
  await mobile.page.screenshot({ path: path.join(qa, 'landing-p0-mobile-trial.png') });
  report.checks.mobile.trial = await mobile.page.evaluate(() => {
    const q = s => document.querySelector(s);
    const rect = s => { const r = q(s).getBoundingClientRect(); return { width: Math.round(r.width), height: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right) }; };
    return {
      playing: document.body.classList.contains('is-playing'),
      buttonText: q('#backIntro').innerText.replace(/\s+/g, ' ').trim(),
      downloadText: q('#playUi a').innerText.replace(/\s+/g, ' ').trim(),
      barDisplay: getComputedStyle(q('#bar')).display,
      trialRect: rect('#playUi'),
      hudRect: rect('#hud > summary'),
      toastVisible: q('#toast').classList.contains('show')
    };
  });
  await mobile.page.click('#backIntro');
  await mobile.page.waitForTimeout(400);
  await mobile.page.click('#safetyBtn');
  await mobile.page.waitForTimeout(250);
  await mobile.page.screenshot({ path: path.join(qa, 'landing-p0-mobile-download-info.png') });
  report.checks.mobile.dialog = await mobile.page.evaluate(() => {
    const d = document.querySelector('#downloadInfo');
    return { open: d.open, clientHeight: d.clientHeight, scrollHeight: d.scrollHeight, scrollTop: d.scrollTop, overflowY: getComputedStyle(d).overflowY, canScroll: d.scrollHeight > d.clientHeight };
  });
  await mobile.page.evaluate(() => { const d = document.querySelector('#downloadInfo'); d.scrollTop = d.scrollHeight; });
  await mobile.page.waitForTimeout(180);
  await mobile.page.screenshot({ path: path.join(qa, 'landing-p0-mobile-download-info-bottom.png') });
  report.checks.mobile.dialogAfterScroll = await mobile.page.evaluate(() => {
    const d = document.querySelector('#downloadInfo');
    return { scrollTop: d.scrollTop, atBottom: Math.abs(d.scrollHeight - d.clientHeight - d.scrollTop) <= 2 };
  });
  report.checks.mobile.errors = mobile.errors;
  report.screenshots.push('qa/screenshots/landing-p0-mobile-390x844.png', 'qa/screenshots/landing-p0-mobile-trial.png', 'qa/screenshots/landing-p0-mobile-download-info.png', 'qa/screenshots/landing-p0-mobile-download-info-bottom.png');
  await mobile.context.close();

  // Additional responsive checks.
  const narrow = await openPage(browser, {
    viewport: { width: 375, height: 812 }, screen: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1
  }, 'mobile-375');
  await narrow.page.screenshot({ path: path.join(qa, 'landing-p0-mobile-375x812.png') });
  report.checks.mobile375 = await layoutSnapshot(narrow.page);
  report.checks.mobile375.errors = narrow.errors;
  report.screenshots.push('qa/screenshots/landing-p0-mobile-375x812.png');
  await narrow.context.close();

  const tablet = await openPage(browser, { viewport: { width: 768, height: 1024 }, deviceScaleFactor: 1 }, 'tablet-768');
  await tablet.page.screenshot({ path: path.join(qa, 'landing-p0-tablet-768x1024.png') });
  report.checks.tablet768 = await layoutSnapshot(tablet.page);
  report.checks.tablet768.errors = tablet.errors;
  report.screenshots.push('qa/screenshots/landing-p0-tablet-768x1024.png');
  await tablet.context.close();

  // Social sharing artwork, rendered from the real landing page at the required 1200x630 canvas.
  const ogContext = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await stubAnalyticsProvider(ogContext);
  await ogContext.addInitScript(() => localStorage.clear());
  const og = await ogContext.newPage();
  const ogErrors = [];
  og.on('console', msg => { if (msg.type() === 'error') ogErrors.push('console: ' + msg.text()); });
  og.on('pageerror', err => ogErrors.push('pageerror: ' + err.message));
  await og.goto(qaUrl('og-image'), { waitUntil: 'networkidle' });
  await og.addStyleTag({ content: '#hud,#bar,#playUi{display:none!important}' });
  await og.waitForTimeout(350);
  await og.screenshot({ path: path.join(website, 'og-image.png') });
  const ogSize = await og.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  report.checks.ogImage = { ...ogSize, path: 'website/og-image.png', errors: ogErrors };
  report.screenshots.push('website/og-image.png');
  await ogContext.close();

  fs.writeFileSync(path.join(qa, 'p0-audit-report.json'), JSON.stringify(report, null, 2), 'utf8');
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
})().catch(err => { console.error(err); process.exit(1); });

