const { chromium } = require('C:/Users/maggie.zhang/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const fs = require('fs');
const path = require('path');
const root = 'C:/Users/maggie.zhang/Desktop/code/fishcat';
const qa = path.join(root, 'qa');
const baseUrl = 'http://127.0.0.1:8080/';
const chromePath = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

function seededStorage() {
  const now = Date.now();
  const d = new Date();
  const key = [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
  return {
    hunger: 80, mood: 70, cx: 0.57, sz: 1.55, sk: 'orange', fq: 1, t: now,
    companion: {
      firstSeen: now - 26*86400000,
      lastSeen: now,
      totalActiveMs: 854*60000,
      today: key,
      todayActiveMs: 18*60000,
      interactions: 23,
      bond: 4,
      quietUntil: 0,
      onboardingDone: true
    }
  };
}

async function openPage(browser, options, tag) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  const errors = [];
  page.on('console', msg => { if (msg.type() === 'error') errors.push('console: ' + msg.text()); });
  page.on('pageerror', err => errors.push('pageerror: ' + err.message));
  page.on('requestfailed', req => errors.push('requestfailed: ' + req.url() + ' ' + (req.failure()?.errorText || '')));
  await page.addInitScript(data => localStorage.setItem('moyu_web_v1', JSON.stringify(data)), seededStorage());
  const response = await page.goto(baseUrl + '?qa=hud-' + encodeURIComponent(tag + '-' + Date.now()), { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(700);
  return { context, page, errors, status: response?.status() };
}

async function snapshot(page) {
  return page.evaluate(() => {
    const q = s => document.querySelector(s);
    const r = el => { const x = el.getBoundingClientRect(); return { x: Math.round(x.x), y: Math.round(x.y), width: Math.round(x.width), height: Math.round(x.height), right: Math.round(x.right), bottom: Math.round(x.bottom) }; };
    const hud = q('#hud'), body = q('.hud-body'), relation = q('#relationBook'), help = q('#hudHelp');
    return {
      viewport: { width: innerWidth, height: innerHeight },
      hudOpen: hud.open,
      hud: r(hud),
      summary: r(hud.querySelector('summary')),
      body: { ...r(body), clientHeight: body.clientHeight, scrollHeight: body.scrollHeight, overflowY: getComputedStyle(body).overflowY },
      relation: { ...r(relation), open: relation.open },
      help: { ...r(help), open: help.open },
      relationList: r(q('#relationList')),
      text: {
        title: q('#hudTitle').textContent,
        duration: q('#companionDuration').textContent,
        mode: q('#companionMode').textContent,
        bond: q('#hudBondName').textContent,
        next: q('#unlockLine').textContent,
        progress: q('#unlockProgress').textContent,
        quietLabel: q('#quietLabel').textContent,
        quietSub: q('#quietSub').textContent
      },
      horizontalOverflow: hud.scrollWidth > hud.clientWidth + 1,
      bodyHorizontalOverflow: body.scrollWidth > body.clientWidth + 1,
      clippedBottom: r(hud).bottom > innerHeight,
      errors: []
    };
  });
}

async function capture(browser, label, viewport, mobile) {
  const options = { viewport, screen: viewport, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile };
  const env = await openPage(browser, options, label);
  const { page } = env;
  await page.screenshot({ path: path.join(qa, `landing-hud-${label}-collapsed.png`) });
  const collapsed = await snapshot(page);
  await page.click('#hud > summary');
  await page.waitForTimeout(320);
  await page.screenshot({ path: path.join(qa, `landing-hud-${label}-expanded.png`) });
  const expanded = await snapshot(page);
  await page.locator('#hud').screenshot({ path: path.join(qa, `landing-hud-${label}-card.png`) });

  await page.locator('#relationBook > summary').click();
  await page.waitForTimeout(220);
  const relationOpen = await snapshot(page);
  await page.locator('#hud').screenshot({ path: path.join(qa, `landing-hud-${label}-relation-open.png`) });
  await page.locator('#relationBook > summary').click();
  await page.waitForTimeout(120);
  await page.locator('#hudHelp > summary').click();
  await page.waitForTimeout(220);
  const helpOpen = await snapshot(page);
  await page.locator('#hud').screenshot({ path: path.join(qa, `landing-hud-${label}-help-open.png`) });

  await page.locator('#quietBtn').click();
  await page.waitForTimeout(650);
  const quietOn = await snapshot(page);
  const quietPressed = await page.locator('#quietBtn').getAttribute('aria-pressed');
  await page.locator('#quietBtn').click();
  await page.waitForTimeout(650);
  const quietOff = await snapshot(page);

  await page.click('#hud > summary');
  await page.waitForTimeout(180);
  await page.click('#playBtn');
  await page.waitForTimeout(450);
  await page.evaluate(() => document.querySelector('.skin[data-skin="grey"]').click());
  await page.waitForTimeout(650);
  const skin = await page.evaluate(() => ({
    title: document.querySelector('#hudTitle').textContent,
    body: document.querySelector('#hudAvatar').style.getPropertyValue('--hud-cat-body'),
    stripe: document.querySelector('#hudAvatar').style.getPropertyValue('--hud-cat-stripe')
  }));

  const result = {
    status: env.status,
    collapsed,
    expanded,
    relationOpen,
    helpOpen,
    quiet: { onPressed: quietPressed, on: quietOn.text, off: quietOff.text },
    skin,
    errors: env.errors,
    screenshots: [
      `qa/screenshots/landing-hud-${label}-collapsed.png`,
      `qa/screenshots/landing-hud-${label}-expanded.png`,
      `qa/screenshots/landing-hud-${label}-card.png`,
      `qa/screenshots/landing-hud-${label}-relation-open.png`,
      `qa/screenshots/landing-hud-${label}-help-open.png`
    ]
  };
  await env.context.close();
  return result;
}

(async () => {
  const browser = await chromium.launch({ executablePath: chromePath, headless: true });
  const report = {
    testedAt: new Date().toISOString(),
    desktop: await capture(browser, 'desktop-1440x900', { width: 1440, height: 900 }, false),
    mobile390: await capture(browser, 'mobile-390x844', { width: 390, height: 844 }, true),
    mobile375: await capture(browser, 'mobile-375x812', { width: 375, height: 812 }, true)
  };
  const failures = [];
  for (const [name, result] of Object.entries(report)) {
    if (name === 'testedAt') continue;
    if (result.errors.length) failures.push(`${name}: runtime errors ${JSON.stringify(result.errors)}`);
    if (result.expanded.horizontalOverflow || result.expanded.bodyHorizontalOverflow) failures.push(`${name}: horizontal overflow`);
    if (result.expanded.clippedBottom) failures.push(`${name}: card extends below viewport`);
    if (result.relationOpen.horizontalOverflow || result.relationOpen.bodyHorizontalOverflow) failures.push(`${name}: relation open horizontal overflow`);
    if (result.helpOpen.horizontalOverflow || result.helpOpen.bodyHorizontalOverflow) failures.push(`${name}: help open horizontal overflow`);
    if (result.quiet.onPressed !== 'true' || result.quiet.off.quietLabel !== '安静陪伴 30 分钟') failures.push(`${name}: quiet toggle failed`);
    if (result.skin.title !== '小灰' || result.skin.body !== '#b9bcc9') failures.push(`${name}: skin sync failed ${JSON.stringify(result.skin)}`);
  }
  report.failures = failures;
  fs.writeFileSync(path.join(qa, 'p0-hud-audit-report.json'), JSON.stringify(report, null, 2), 'utf8');
  console.log(JSON.stringify({ failures, desktop: report.desktop, mobile390: report.mobile390, mobile375: report.mobile375 }, null, 2));
  await browser.close();
  if (failures.length) process.exit(1);
})().catch(err => { console.error(err); process.exit(1); });

