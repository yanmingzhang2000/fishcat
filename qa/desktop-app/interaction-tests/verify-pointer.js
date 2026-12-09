const fs = require('fs');
const path = require('path');
async function main() {
  const targets = await (await fetch('http://127.0.0.1:9222/json/list')).json();
  const target = targets.find(t => t.type === 'page' && t.url.includes('tauri.localhost'));
  if (!target) throw new Error('FishCat target not found');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0;
  const pending = new Map();
  const events = [];
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id); pending.delete(msg.id);
      msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result);
    } else if (msg.method === 'Runtime.exceptionThrown' || (msg.method === 'Runtime.consoleAPICalled' && ['error','warning'].includes(msg.params.type)) || (msg.method === 'Log.entryAdded' && ['error','warning'].includes(msg.params.entry.level))) {
      events.push(msg);
    }
  };
  const send = (method, params={}) => new Promise((resolve,reject) => { const n=++id; pending.set(n,{resolve,reject}); ws.send(JSON.stringify({id:n,method,params})); });
  const evalv = async expression => { const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true}); if(r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text); return r.result.value; };
  const sleep = ms => new Promise(r=>setTimeout(r,ms));
  const move = (x,y) => send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y,button:'none',buttons:0});
  const rightClick = async (x,y) => {
    await move(x,y); await sleep(25);
    await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'right',buttons:2,clickCount:1}); await sleep(25);
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'right',buttons:0,clickCount:1});
  };
  await send('Runtime.enable'); await send('Log.enable');
  await evalv('window.__qaErrors = window.__qaErrors || []');

  // Move onto the cat. Retry with a fresh anchor in case idle wandering shifts it.
  let catHover = null;
  for (let attempt=0; attempt<4; attempt++) {
    const p = await evalv(`(() => { const p=catZoneAnchor('head'); return {...p, zone:catPetZone(p.x,p.y), cat:{x:cat.x,y:cat.y,pose:cat.pose}}; })()`);
    await move(p.x,p.y); await sleep(35);
    const s = await evalv(`({clickThroughEnabled,overCatNow,cursor:cv.style.cursor,lastMouse:{...lastMouse},zone:catPetZone(lastMouse.x,lastMouse.y),cat:{x:cat.x,y:cat.y,pose:cat.pose}})`);
    catHover = {attempt:attempt+1,point:p,state:s};
    if (!s.clickThroughEnabled && s.overCatNow) break;
  }

  // Right-click blank space: the app menu must remain closed.
  const blank = await evalv(`(() => { const p=[[20,20],[innerWidth-20,20],[20,innerHeight-20],[innerWidth-20,innerHeight-20]].find(([x,y])=>!catPetZone(x,y)); return {x:p[0],y:p[1],zone:catPetZone(p[0],p[1])}; })()`);
  await move(blank.x,blank.y); await sleep(50);
  const beforeBlankMenu = await evalv(`({display:catMenu.style.display,clickThroughEnabled,overCatNow})`);
  await rightClick(blank.x,blank.y); await sleep(120);
  const afterBlankRightClick = await evalv(`({display:catMenu.style.display,visibility:catMenu.style.visibility,uiPinned,clickThroughEnabled,overCatNow})`);

  // Exercise edge clamping directly to validate menu geometry at all four corners.
  const edgeResults = await evalv(`(() => {
    const tests = [
      {name:'top-left', x:0, y:0},
      {name:'top-right', x:innerWidth-1, y:0},
      {name:'bottom-left', x:0, y:innerHeight-1},
      {name:'bottom-right', x:innerWidth-1, y:innerHeight-1}
    ];
    return tests.map(t => {
      openCatMenu(t.x,t.y);
      const r = catMenu.getBoundingClientRect();
      const out = {name:t.name,left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height,inside:r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,clickThroughEnabled,uiPinned};
      closeCatMenu();
      return out;
    });
  })()`);

  // Leave app in the expected inert state.
  await move(blank.x,blank.y); await sleep(80);
  const final = await evalv(`({cat:{x:cat.x,y:cat.y,pose:cat.pose},wand:{active:wandPlay.active,endAt:wandPlay.endAt},menu:{display:catMenu.style.display},clickThroughEnabled,uiPinned,overCatNow,stats:{hunger:stats.hunger,mood:stats.mood},errors:window.__qaErrors||[]})`);
  const checks = {
    catHoverDisablesClickThrough: !!catHover && catHover.state.clickThroughEnabled === false && catHover.state.overCatNow === true,
    blankEnablesClickThrough: beforeBlankMenu.clickThroughEnabled === true && beforeBlankMenu.overCatNow === false,
    blankRightClickDoesNotOpenMenu: afterBlankRightClick.display !== 'block',
    edgeMenusStayInViewport: edgeResults.every(x => x.inside),
    finalInertState: final.wand.active === false && final.menu.display !== 'block' && final.clickThroughEnabled === true && final.uiPinned === false,
    noRuntimeErrors: events.length === 0 && (final.errors || []).length === 0
  };
  const result = {catHover,blank,beforeBlankMenu,afterBlankRightClick,edgeResults,final,checks,runtimeErrorEvents:events};
  fs.writeFileSync(path.join(__dirname,'pointer-result.json'),JSON.stringify(result,null,2));
  console.log(JSON.stringify(result,null,2));
  ws.close();
  if (Object.values(checks).some(v => !v)) process.exitCode = 2;
}
main().catch(e=>{console.error(e.stack||e);process.exit(1)});
