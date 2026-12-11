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
      runtimeErrors.push({ type: `log.${msg.params.entry.level}`, text: msg.params.entry.text || '' });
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
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const mouse = async (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, ...extra });
  const click = async (x, y, button = 'left') => {
    await mouse('mouseMoved', x, y, { button: 'none', buttons: 0 });
    await sleep(60);
    await mouse('mousePressed', x, y, { button, buttons: button === 'right' ? 2 : 1, clickCount: 1 });
    await sleep(40);
    await mouse('mouseReleased', x, y, { button, buttons: 0, clickCount: 1 });
  };
  const capture = async (filename) => {
    const shot = await send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
    fs.writeFileSync(path.join(__dirname, filename), Buffer.from(shot.data, 'base64'));
  };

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

  const initial = await evaluate(`(() => {
    const a = catZoneAnchor('head');
    return {
      anchor: a,
      zone: catPetZone(a.x, a.y),
      petMapping: PET_FEEDBACK_BY_ZONE,
      menuActions: CAT_MENU_ACTIONS.map(x => ({ id: x.id, label: x.label })),
      viewport: [innerWidth, innerHeight],
      cat: { x: cat.x, y: cat.y, pose: cat.pose },
      menuDisplay: catMenu.style.display,
      clickThroughEnabled,
      overCatNow
    };
  })()`);
  if (!initial.zone) throw new Error('No head hit point found');
  const expectedPetMapping = { head: 'head', chin: 'chin', back: 'brush', belly: 'belly', paw: 'paw' };
  if (JSON.stringify(initial.petMapping) !== JSON.stringify(expectedPetMapping)) {
    throw new Error('Pet zone mapping validation failed: ' + JSON.stringify(initial.petMapping));
  }

  await mouse('mouseMoved', initial.anchor.x, initial.anchor.y, { button: 'none', buttons: 0 });
  await sleep(180);
  const onCat = await evaluate(`({ clickThroughEnabled, overCatNow, cursor: cv.style.cursor, zone: catPetZone(lastMouse.x, lastMouse.y) })`);

  await click(initial.anchor.x, initial.anchor.y, 'right');
  await sleep(300);
  const menu = await evaluate(`(() => {
    const r = catMenu.getBoundingClientRect();
    const items = [...catMenu.querySelectorAll('button')].map(b => ({
      action: b.dataset.action || null,
      page: b.dataset.page || null,
      text: b.textContent.trim()
    }));
    return {
      display: catMenu.style.display,
      visibility: catMenu.style.visibility,
      title: catMenu.querySelector('.cm-head b')?.textContent || '',
      count: catMenu.querySelector('.cm-count')?.textContent || '',
      rect: { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height },
      insideViewport: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
      actions: items,
      actionIds: items.filter(x => x.action && x.action !== 'hide').map(x => x.action),
      hasPager: !!catMenu.querySelector('[data-page]'),
      petZone: catMenuPetZone,
      clickThroughEnabled,
      uiPinned,
      overCatNow
    };
  })()`);
  await capture('menu.png');
  const expectedActions = ['pet', 'feed', 'wand', 'dance', 'sleep'];
  if (menu.display !== 'block' || menu.visibility !== 'visible' || !menu.insideViewport ||
      JSON.stringify(menu.actionIds) !== JSON.stringify(expectedActions) ||
      menu.hasPager || menu.petZone !== initial.zone || menu.count !== '5 个动作') {
    throw new Error('Single-page menu validation failed: ' + JSON.stringify(menu));
  }

  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 });
  await sleep(180);
  const closed = await evaluate(`({ display: catMenu.style.display, visibility: catMenu.style.visibility, uiPinned, clickThroughEnabled, overCatNow })`);

  const blank = await evaluate(`(() => {
    const candidates = [[20, 20], [innerWidth - 20, 20], [20, innerHeight - 20], [innerWidth - 20, innerHeight - 20], [innerWidth / 2, 20]];
    const p = candidates.find(([x,y]) => !catPetZone(x,y));
    return { x: p[0], y: p[1], zone: catPetZone(p[0], p[1]) };
  })()`);
  await mouse('mouseMoved', blank.x, blank.y, { button: 'none', buttons: 0 });
  await sleep(220);
  const blankState = await evaluate(`({ clickThroughEnabled, overCatNow, cursor: cv.style.cursor, zone: catPetZone(lastMouse.x, lastMouse.y) })`);

  const pageErrors = await evaluate(`window.__qaErrors || []`);
  const result = { initial, onCat, menu, closed, blank, blankState, runtimeErrors, pageErrors };
  fs.writeFileSync(path.join(__dirname, 'menu-result.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
  ws.close();
}
main().catch(err => { console.error(err.stack || err); process.exit(1); });
