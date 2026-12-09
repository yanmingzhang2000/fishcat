const fs = require('fs');
const path = require('path');

async function main() {
  const targets = await (await fetch('http://127.0.0.1:9222/json/list')).json();
  const target = targets.find(t => t.type === 'page' && t.url.includes('tauri.localhost'));
  if (!target) throw new Error('FishCat target not found');

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let nextId = 0;
  const pending = new Map();
  const runtimeErrors = [];
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
      return;
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      runtimeErrors.push({ type: 'exception', text: msg.params.exceptionDetails?.text || '', description: msg.params.exceptionDetails?.exception?.description || '' });
    }
    if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(msg.params.type)) {
      runtimeErrors.push({ type: `console.${msg.params.type}`, args: msg.params.args?.map(a => a.value ?? a.description ?? '') || [] });
    }
    if (msg.method === 'Log.entryAdded' && ['error', 'warning'].includes(msg.params.entry.level)) {
      runtimeErrors.push({ type: `log.${msg.params.entry.level}`, text: msg.params.entry.text || '', source: msg.params.entry.source || '' });
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text || 'evaluation failed');
    return result.result.value;
  };
  const sleep = ms => new Promise(r => setTimeout(r, Math.max(0, ms)));
  const mouse = async (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, ...extra });
  const click = async (x, y, button = 'left') => {
    await mouse('mouseMoved', x, y, { button: 'none', buttons: 0 });
    await sleep(35);
    await mouse('mousePressed', x, y, { button, buttons: button === 'right' ? 2 : 1, clickCount: 1 });
    await sleep(30);
    await mouse('mouseReleased', x, y, { button, buttons: 0, clickCount: 1 });
  };
  const captureCrop = async (filename, homeX, homeY) => {
    const x = Math.max(0, Math.min(3414 - 840, homeX - 420));
    const y = Math.max(0, Math.min(1067 - 500, homeY - 340));
    const shot = await send('Page.captureScreenshot', {
      format: 'png', fromSurface: true, captureBeyondViewport: false,
      clip: { x, y, width: 840, height: 500, scale: 1 }
    });
    fs.writeFileSync(path.join(__dirname, filename), Buffer.from(shot.data, 'base64'));
    return { x, y, width: 840, height: 500 };
  };
  const waitUntil = async (perfTarget) => {
    while (true) {
      const now = await evaluate('performance.now()');
      if (now >= perfTarget) return now;
      await sleep(Math.min(120, Math.max(5, perfTarget - now)));
    }
  };
  const state = () => evaluate(`(() => ({
    now: performance.now(),
    cat: { x: cat.x, y: cat.y, pose: cat.pose, dir: cat.dir, happy: cat.happy },
    wand: { active: wandPlay.active, startAt: wandPlay.startAt, endAt: wandPlay.endAt, duration: wandPlay.endAt - wandPlay.startAt, homeX: wandPlay.homeX, homeY: wandPlay.homeY, side: wandPlay.side },
    menu: { display: catMenu.style.display, visibility: catMenu.style.visibility },
    clickThroughEnabled,
    uiPinned,
    stats: { hunger: stats.hunger, mood: stats.mood },
    bubble: cat.bubble,
    errors: window.__qaErrors || []
  }))()`);

  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.enable');
  await evaluate(`(() => {
    window.__qaErrors = window.__qaErrors || [];
    if (!window.__qaErrorHooks) {
      addEventListener('error', e => window.__qaErrors.push({ type: 'error', message: e.message, source: e.filename, line: e.lineno }));
      addEventListener('unhandledrejection', e => window.__qaErrors.push({ type: 'unhandledrejection', message: String(e.reason && (e.reason.stack || e.reason.message || e.reason)) }));
      window.__qaErrorHooks = true;
    }
  })()`);

  const before = await state();
  if (before.wand.active) throw new Error('Wand play is already active');
  if (before.menu.display === 'block') await evaluate('closeCatMenu()');

  // Find a fresh, broad head hit point immediately before opening the menu.
  const point = await evaluate(`(() => { const p = catZoneAnchor('head'); return { ...p, zone: catPetZone(p.x, p.y), catX: cat.x, catY: cat.y }; })()`);
  if (point.zone !== 'head' && point.zone !== 'chin') throw new Error('No current head hit point: ' + JSON.stringify(point));
  await click(point.x, point.y, 'right');
  await sleep(220);
  const opened = await state();
  if (opened.menu.display !== 'block') throw new Error('Menu did not open at fresh point: ' + JSON.stringify({ point, opened }));

  const wandCenter = await evaluate(`(() => { const b = catMenu.querySelector('[data-action="wand"]'); if (!b) throw new Error('wand menu item missing'); const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, label: b.textContent.trim() }; })()`);
  await click(wandCenter.x, wandCenter.y, 'left');
  await sleep(90);
  const started = await state();
  if (!started.wand.active) throw new Error('Wand did not start: ' + JSON.stringify(started));
  if (started.wand.duration !== 15000) throw new Error('Unexpected wand duration: ' + started.wand.duration);
  if (started.cat.pose !== 'wand') throw new Error('Unexpected wand pose: ' + started.cat.pose);
  if (started.menu.display === 'block') throw new Error('Menu remained open after wand action');

  const homeX = started.wand.homeX;
  const homeY = started.wand.homeY;
  const startAt = started.wand.startAt;
  const checkpoints = [0.25, 3.5, 5.5, 6.7, 10.7, 13.0, 15.4];
  const snapshots = [];
  for (let i = 0; i < checkpoints.length; i++) {
    const target = startAt + checkpoints[i] * 1000;
    const beforeShotNow = await waitUntil(target);
    const beforeShot = await state();
    const crop = await captureCrop(`wand-${String(i + 1).padStart(2, '0')}-${checkpoints[i].toFixed(2)}s.png`, homeX, homeY);
    const afterShot = await state();
    snapshots.push({
      checkpointSeconds: checkpoints[i],
      beforeShotElapsedMs: Math.round(beforeShotNow - startAt),
      beforeShot: {
        pose: beforeShot.cat.pose,
        wandActive: beforeShot.wand.active,
        wandEndInMs: beforeShot.wand.active ? Math.round(beforeShot.wand.endAt - beforeShot.now) : 0,
        x: beforeShot.cat.x, y: beforeShot.cat.y, dir: beforeShot.cat.dir,
        mood: beforeShot.stats.mood, bubble: beforeShot.bubble
      },
      crop,
      afterShotElapsedMs: Math.round(afterShot.now - startAt),
      afterShot: { pose: afterShot.cat.pose, wandActive: afterShot.wand.active, x: afterShot.cat.x, y: afterShot.cat.y, dir: afterShot.cat.dir }
    });
  }

  // Give one animation frame after the last capture to ensure terminal state settled.
  await sleep(250);
  const finished = await state();
  const pageErrors = await evaluate('window.__qaErrors || []');
  const moodGain = finished.stats.mood - before.stats.mood;
  const checks = {
    startedOnTime: started.wand.duration === 15000,
    menuClosed: started.menu.display !== 'block',
    poseDuringPlay: snapshots.filter(s => s.checkpointSeconds < 15).every(s => s.beforeShot.wandActive && s.beforeShot.pose === 'wand'),
    finishedAfter15s: !finished.wand.active && finished.wand.endAt === 0,
    returnedToSit: finished.cat.pose === 'sit',
    moodGainApprox5_2: Math.abs(moodGain - 5.2) < 0.03,
    moodWithinBounds: finished.stats.mood >= 0 && finished.stats.mood <= 100,
    noRuntimeErrors: runtimeErrors.length === 0 && pageErrors.length === 0,
    sevenFramesCaptured: snapshots.length === 7
  };
  const result = { point, wandCenter, before, opened, started, snapshots, finished, moodGain, checks, runtimeErrors, pageErrors };
  fs.writeFileSync(path.join(__dirname, 'wand-result.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
  if (Object.values(checks).some(v => !v)) process.exitCode = 2;
  ws.close();
}
main().catch(err => { console.error(err.stack || err); process.exit(1); });
