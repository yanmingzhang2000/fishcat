const fs = require('fs');
async function main() {
  const targets = await (await fetch('http://127.0.0.1:9222/json/list')).json();
  const target = targets.find(t => t.type === 'page' && t.url.includes('tauri.localhost'));
  if (!target) throw new Error('FishCat target not found');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let nextId = 0;
  const pending = new Map();
  const events = [];
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
    } else if (msg.method) {
      events.push(msg);
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text || 'evaluation failed');
    return result.result.value;
  };
  await send('Runtime.enable');
  await send('Page.enable');
  await new Promise(r => setTimeout(r, 500));
  const state = await evaluate(`(() => ({
    title: document.title,
    href: location.href,
    viewport: [innerWidth, innerHeight],
    canvas: [cv.width, cv.height],
    dpr: devicePixelRatio,
    cat: {x: cat.x, y: cat.y, pose: cat.pose, dir: cat.dir},
    wand: {active: wandPlay.active, startAt: wandPlay.startAt, endAt: wandPlay.endAt},
    menu: {display: catMenu.style.display, visibility: catMenu.style.visibility},
    clickThroughEnabled,
    uiPinned,
    onboarding: onboardingEl ? onboardingEl.style.display : null,
    stats: {hunger: stats.hunger, mood: stats.mood},
    tauri: !!window.__TAURI__,
    actionLabels: CAT_MENU_PAGES.map(p => p.map(x => x.label)),
    errors: window.__qaErrors || []
  }))()`);
  console.log(JSON.stringify(state, null, 2));
  ws.close();
}
main().catch(err => { console.error(err); process.exit(1); });
