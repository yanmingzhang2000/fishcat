import fs from 'node:fs';
const path = 'src/main.js';
let s = fs.readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
function rep(a, b, label) {
  if (!s.includes(a)) throw new Error('Missing replacement anchor: ' + label);
  s = s.replace(a, b);
}

rep(
`let petting = false, petTick = 0, petMoves = 0, moving = false, dragStart = null;`,
`let petting = false, petMoves = 0, moving = false, dragStart = null;
let petStartedAt = 0, petLastPoint = null;
const petFx = {
  active: false, demo: false, zone: '', previousZone: '',
  startAt: 0, contactAt: 0, lastMoveAt: 0, releaseAt: 0, releaseZone: '',
  pointerX: 0, pointerY: 0, strokeDir: 0, strokeEnergy: 0, purr: 0,
  lastGainAt: 0, lastParticleAt: 0, demoUntil: 0, spoke: false,
};`,
  'pet state'
);

rep(
`function overCat(px, py) {
  const bw = 80 * sizeScale, bh = 115 * sizeScale;
  return px > cat.x - bw && px < cat.x + bw && py > cat.y - bh && py < cat.y + 10;
}`,
`// 把屏幕坐标反算到猫的本地坐标，命中区域会跟着朝向、大小和探头姿势走。
function catLocalPoint(px, py) {
  const sc = Math.max(0.1, S * sizeScale);
  const peekOff = cat.pose === 'peek' ? 12 : 0;
  return {
    x: ((px - cat.x) / sc) * cat.dir + 7,
    y: (py - cat.y) / sc + 1 - peekOff,
  };
}

function catPetZone(px, py) {
  const p = catLocalPoint(px, py);
  if (p.x >= 0 && p.x <= 10 && p.y >= -18.5 && p.y <= -6.1) {
    if (p.y >= -11.2 && p.x >= 1.2) return 'chin';
    return 'head';
  }
  if (p.x >= -7.4 && p.x <= 7.2 && p.y >= -10.4 && p.y <= 2.1) {
    if (p.y >= -2.8 && p.x >= -5 && p.x <= 6.3) return 'paw';
    if (p.y >= -5.2 && p.y <= -0.8) return 'belly';
    return 'back';
  }
  return '';
}

function overCat(px, py) {
  return !!catPetZone(px, py);
}

function catLocalToScreen(lx, ly) {
  const sc = S * sizeScale;
  const peekOff = cat.pose === 'peek' ? 12 : 0;
  return {
    x: cat.x + cat.dir * (lx - 7) * sc,
    y: cat.y + (ly - 1 + peekOff) * sc,
  };
}

function catZoneAnchor(zone) {
  const points = {
    head: [5, -13.5], chin: [6.6, -8.5], back: [-1.4, -5.4],
    belly: [-1, -3], paw: [2.4, -1.2],
  };
  const p = points[zone] || points.back;
  return catLocalToScreen(p[0], p[1]);
}

function setPetCursor() {
  const cursor = (petting || moving) ? 'grabbing' : (overCatNow ? 'grab' : 'default');
  if (cv.style.cursor !== cursor) cv.style.cursor = cursor;
}`,
  'zone hit testing'
);

rep(
`function refreshPointerState(px, py) {
  const onCat = !!(petting || moving || overCat(px, py));
  overCatNow = onCat;
  setClickThrough(!(uiPinned || onCat));
}`,
`function refreshPointerState(px, py) {
  const onCat = !!(petting || moving || overCat(px, py));
  overCatNow = onCat;
  setClickThrough(!(uiPinned || onCat));
  setPetCursor();
}`,
  'pointer refresh'
);

rep(
`const ACTION_LINES = {
  head: ['摸摸头…舒服', '呼噜呼噜', '再摸一下嘛'],
  chin: ['下巴也要挠', '这里最舒服', '咕噜咕噜…'],
  brush: ['毛顺了喵', '今天也很蓬松', '呼噜…好舒服'],
  paw: ['爪爪不给捏！', '轻轻按一下', '喵！'],`,
`const ACTION_LINES = {
  head: ['头顶最舒服…呼噜', '眼睛都睁不开了', '再摸一会儿嘛'],
  chin: ['下巴这里…咕噜咕噜', '抬起来给你挠', '嗯…就这里'],
  brush: ['顺着毛摸摸', '今天也很蓬松', '背上一整条都酥了'],
  paw: ['爪爪轻轻按一下', '肉垫只给你碰', '喵…痒痒的'],`,
  'action lines'
);

rep(
`function playCatAction(kind) {
  const now = performance.now();`,
`function releasePetFx(now) {
  if (!petFx.active) return;
  petFx.active = false;
  petFx.demo = false;
  petFx.releaseAt = now;
  petFx.releaseZone = petFx.zone;
  petFx.lastMoveAt = now;
}

function startManualPet(zone, sourceKind) {
  const now = performance.now();
  if (cat.pose === 'sleep') {
    manualSleep = false;
    setPose('sit');
  }
  const anchor = catZoneAnchor(zone);
  petFx.active = true;
  petFx.demo = true;
  petFx.zone = zone;
  petFx.previousZone = '';
  petFx.startAt = now;
  petFx.contactAt = now + 260;
  petFx.lastMoveAt = now;
  petFx.releaseAt = 0;
  petFx.releaseZone = '';
  petFx.pointerX = anchor.x;
  petFx.pointerY = anchor.y;
  petFx.strokeDir = Math.random() < 0.5 ? -1 : 1;
  petFx.strokeEnergy = 0.7;
  petFx.purr = 0.72;
  petFx.demoUntil = now + (zone === 'back' ? 2600 : 2200);
  petFx.spoke = true;
  cat.reactKind = sourceKind || zone;
  cat.reactStart = now;
  cat.reactEnd = now + 2300;
}

function startPointerPet(zone, px, py) {
  const now = performance.now();
  if (cat.pose === 'sleep') {
    manualSleep = false;
    setPose('sit');
  }
  petFx.active = true;
  petFx.demo = false;
  petFx.zone = zone;
  petFx.previousZone = '';
  petFx.startAt = now;
  petFx.contactAt = now;
  petFx.lastMoveAt = now;
  petFx.releaseAt = 0;
  petFx.releaseZone = '';
  petFx.pointerX = px;
  petFx.pointerY = py;
  petFx.strokeDir = 0;
  petFx.strokeEnergy = 0.12;
  petFx.purr = 0.08;
  petFx.lastGainAt = now;
  petFx.lastParticleAt = now;
  petFx.spoke = false;
  cat.reactKind = zone;
  cat.reactStart = now;
  cat.reactEnd = now + 1800;
  const pulse = catZoneAnchor(zone);
  spawnParticle(pulse.x, pulse.y - 10, '✦');
}

function trackPetMove(e) {
  const now = performance.now();
  const zone = catPetZone(e.clientX, e.clientY);
  if (!zone) return;
  const last = petLastPoint || { x: e.clientX, y: e.clientY };
  const dx = e.clientX - last.x, dy = e.clientY - last.y;
  const dist = Math.hypot(dx, dy);
  petFx.pointerX = e.clientX;
  petFx.pointerY = e.clientY;
  petLastPoint = { x: e.clientX, y: e.clientY };
  if (dist < 1.2) return;

  petFx.strokeDir = Math.sign(Math.abs(dx) >= Math.abs(dy) ? dx : dy) || 0;
  petFx.strokeEnergy = Math.min(1, petFx.strokeEnergy * 0.76 + Math.min(dist, 24) / 36);
  petFx.purr = Math.min(1, petFx.purr + Math.min(dist, 28) / 150);
  petFx.lastMoveAt = now;

  if (zone !== petFx.zone) {
    petFx.previousZone = petFx.zone;
    petFx.zone = zone;
    cat.reactKind = zone;
    cat.reactStart = now;
    cat.reactEnd = now + 1500;
    const p = catZoneAnchor(zone);
    spawnParticle(p.x + (Math.random() * 18 - 9), p.y - 6, '✦');
  }

  if (stats.hunger >= 12 && now - petFx.lastGainAt > 240) {
    petFx.lastGainAt = now;
    petMoves++;
    stats.mood = Math.min(100, stats.mood + 0.9);
    addBond(0.018);
    cat.happy = 900;
    if (petMoves >= 2 && onboardingStep === 1) advanceOnboarding();
  } else if (stats.hunger < 12 && now - petFx.lastGainAt > 1000) {
    petFx.lastGainAt = now;
    say('（饿得没力气呼噜了）', 1400);
  }

  if (now - petFx.lastParticleAt > (petFx.purr > 0.65 ? 330 : 620)) {
    petFx.lastParticleAt = now;
    const p = catZoneAnchor(zone);
    const txt = bondLevel() >= 1
      ? (Math.random() < 0.72 ? '♥' : '✨')
      : (Math.random() < 0.45 ? '✨' : '·');
    spawnParticle(p.x + (Math.random() * 34 - 17), p.y - 8, txt);
  }

  if (!petFx.spoke && petFx.purr > 0.58) {
    petFx.spoke = true;
    if (curMode !== 'quiet') {
      const lines = {
        head: ['呼噜…', '头顶酥酥的', '再摸一下嘛'],
        chin: ['嗯…下巴', '咕噜咕噜…', '就是这里'],
        back: ['顺着毛…舒服', '呼噜呼噜', '背也交给你了'],
        paw: ['肉垫…只给你碰', '轻一点喵', '痒痒的'],
        belly: ['肚皮只给最熟的摸', '呼噜…有点害羞', '别停…'],
      };
      say(pick(lines[zone] || lines.head), 1300);
    }
  }
}

function playCatAction(kind) {
  const now = performance.now();`,
  'pet state helpers'
);

rep(
`  if (kind === 'head' || kind === 'chin' || kind === 'brush' || kind === 'paw') {
    cat.reactKind = kind;
    cat.reactStart = now;
    cat.reactEnd = now + (kind === 'brush' ? 1200 : 900);
    noteFunInteraction(3, 0.28);
    spawnParticle(cat.x - 24, cat.y - 118, '♥');
    spawnParticle(cat.x + 20, cat.y - 134, kind === 'brush' ? '✨' : '♥');
    if (kind === 'paw') cat.dodgeT = 260;
    say(pick(ACTION_LINES[kind]), 1500);
    return;
  }`,
`  if (kind === 'head' || kind === 'chin' || kind === 'brush' || kind === 'paw') {
    const zone = kind === 'brush' ? 'back' : kind;
    startManualPet(zone, kind);
    noteFunInteraction(3.2, 0.3);
    const p = catZoneAnchor(zone);
    spawnParticle(p.x - 10, p.y - 8, '♥');
    spawnParticle(p.x + 16, p.y - 20, kind === 'brush' ? '✨' : '♥');
    say(pick(ACTION_LINES[kind]), 1500);
    return;
  }`,
  'manual pet action'
);

const pointerStart = `cv.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  if (!overCat(e.clientX, e.clientY)) return;
  if (pendingPokeTimer) {
    clearTimeout(pendingPokeTimer);
    pendingPokeTimer = 0;
  }
  petting = true; moving = false;
  petTick = performance.now(); petMoves = 0;
  dragStart = { x: e.clientX, y: e.clientY, catX: cat.x, catY: cat.y };
  cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('pointermove', (e) => {
  if (!petting || !dragStart) return;
  const dist = Math.hypot(e.clientX - dragStart.x, e.clientY - dragStart.y);
  if (!moving && dist > 24) moving = true;
  if (moving) {
    cat.x = clampX(dragStart.catX + (e.clientX - dragStart.x));
    cat.y = clampDragY(dragStart.catY + (e.clientY - dragStart.y));
    return;
  }
  if (!overCat(e.clientX, e.clientY)) return;
  const now = performance.now();
  if (now - petTick > 160) {
    petTick = now; petMoves++;
    if (stats.hunger < 12) { say('（饿得没心情被摸）'); return; }
    stats.mood = Math.min(100, stats.mood + 1.5);
    addBond(0.025);
    cat.happy = 800;
    spawnParticle(cat.x + (Math.random() * 50 - 25), cat.y - 105, bondLevel() >= 1 ? (Math.random() < 0.75 ? '♥' : '✨') : (Math.random() < 0.5 ? '✨' : '·'));
    if (petMoves > 14) { petting = false; dragStart = null; dodge('摸！够！啦！'); }
  }
});
addEventListener('pointerup', (e) => {
  if (!petting) return;
  petting = false;
  if (moving) {
    moving = false; dragStart = null; addBond(0.08); saveNow();
    if (onboardingStep === 1) advanceOnboarding();
    return;
  }
  if (petMoves === 0 && overCat(e.clientX, e.clientY)) {
    if (pendingPokeTimer) clearTimeout(pendingPokeTimer);
    pendingPokeTimer = setTimeout(() => {
      pendingPokeTimer = 0;
      if (catCard && catCard.style.display === 'block') return;
      if (catMenu && catMenu.style.display === 'block') return;
      poke();
    }, 220);
  }
  else if (petMoves > 0) companion.interactions++;
  petMoves = 0; dragStart = null;
});`;

const pointerNew = `cv.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  const zone = catPetZone(e.clientX, e.clientY);
  if (!zone) return;
  if (pendingPokeTimer) {
    clearTimeout(pendingPokeTimer);
    pendingPokeTimer = 0;
  }
  lastMouse = { x: e.clientX, y: e.clientY };
  petting = true;
  moving = false;
  petMoves = 0;
  petStartedAt = performance.now();
  petLastPoint = { x: e.clientX, y: e.clientY };
  dragStart = { x: e.clientX, y: e.clientY, catX: cat.x, catY: cat.y };
  startPointerPet(zone, e.clientX, e.clientY);
  cv.setPointerCapture(e.pointerId);
  refreshPointerState(e.clientX, e.clientY);
});

cv.addEventListener('pointermove', (e) => {
  lastMouse = { x: e.clientX, y: e.clientY };
  if (!petting || !dragStart) {
    refreshPointerState(e.clientX, e.clientY);
    return;
  }
  const dist = Math.hypot(e.clientX - dragStart.x, e.clientY - dragStart.y);
  const outside = !catPetZone(e.clientX, e.clientY);
  if (!moving && (dist > 44 || (outside && dist > 18))) {
    moving = true;
    releasePetFx(performance.now());
  }
  if (moving) {
    cat.x = clampX(dragStart.catX + (e.clientX - dragStart.x));
    cat.y = clampDragY(dragStart.catY + (e.clientY - dragStart.y));
    refreshPointerState(e.clientX, e.clientY);
    return;
  }
  trackPetMove(e);
  refreshPointerState(e.clientX, e.clientY);
});

function finishPointerPet(e, cancelled) {
  if (!petting) return;
  const now = performance.now();
  const wasMoving = moving;
  const movedCat = petMoves;
  petting = false;
  moving = false;
  dragStart = null;
  petLastPoint = null;

  if (wasMoving) {
    addBond(0.08);
    saveNow();
    if (onboardingStep === 1) advanceOnboarding();
  } else if (movedCat > 0 && !cancelled) {
    releasePetFx(now);
    companion.interactions++;
    addBond(0.045 + Math.min(0.08, movedCat * 0.006));
    cat.happy = Math.max(cat.happy, 1000);
    saveNow();
    if (onboardingStep === 1) advanceOnboarding();
  } else if (!cancelled && e && overCat(e.clientX, e.clientY)) {
    if (pendingPokeTimer) clearTimeout(pendingPokeTimer);
    pendingPokeTimer = setTimeout(() => {
      pendingPokeTimer = 0;
      if (catCard && catCard.style.display === 'block') return;
      if (catMenu && catMenu.style.display === 'block') return;
      poke();
    }, 220);
  }

  petMoves = 0;
  refreshPointerState(e ? e.clientX : lastMouse.x, e ? e.clientY : lastMouse.y);
}

addEventListener('pointerup', (e) => finishPointerPet(e, false));
addEventListener('pointercancel', (e) => finishPointerPet(e, true));
addEventListener('blur', () => finishPointerPet(null, true));`;

rep(pointerStart, pointerNew, 'pointer interaction');

rep(
`  petting = false;
  moving = false;
  dragStart = null;
  openCatCard();`,
`  petting = false;
  moving = false;
  dragStart = null;
  petLastPoint = null;
  petFx.active = false;
  petFx.demo = false;
  petFx.releaseAt = 0;
  petFx.releaseZone = '';
  refreshPointerState(e.clientX, e.clientY);
  openCatCard();`,
  'double click reset'
);

rep(
`function drawEars(hy, lower) {
  const dy = lower ? 1.5 : 0;
  r(1, hy - 2.5 + dy, 2.5, 3, C.body);
  r(6.5, hy - 2.5 + dy, 2.5, 3, C.body);
  if (!lower) {
    r(1.5, hy - 2, 1, 1.5, C.pink);
    r(7, hy - 2, 1, 1.5, C.pink);
  }
}`,
`function drawEars(hy, lower, relax, perk) {
  const dy = lower ? 1.5 : 0;
  const fold = Math.max(0, Math.min(1, relax || 0));
  const lift = Math.max(-0.2, Math.min(0.8, perk || 0));
  const leftX = 1 + fold * 0.55;
  const rightX = 6.5 - fold * 0.55;
  const earH = 3 - fold * 0.85;
  r(leftX, hy - 2.5 + dy - lift + fold * 0.55, 2.5, earH, C.body);
  r(rightX, hy - 2.5 + dy - lift + fold * 0.55, 2.5, earH, C.body);
  if (!lower) {
    r(leftX + 0.5, hy - 2 + dy - lift + fold * 0.6, 1, Math.max(0.7, 1.5 - fold * 0.55), C.pink);
    r(rightX + 0.5, hy - 2 + dy - lift + fold * 0.6, 1, Math.max(0.7, 1.5 - fold * 0.55), C.pink);
  }
}

function drawPetEyes(hy, mode, gazeX, gazeY) {
  const gx = Math.max(-0.35, Math.min(0.35, gazeX || 0));
  const gy = Math.max(-0.2, Math.min(0.25, gazeY || 0));
  if (mode === 'closed' || mode === 'content' || mode === 'blink') {
    r(2.5, hy + 2.55, 2.15, 0.72, C.eye);
    r(6.05, hy + 2.55, 2.15, 0.72, C.eye);
    if (mode === 'content') {
      r(2.3, hy + 2.35, 0.45, 0.5, C.eye);
      r(7.85, hy + 2.35, 0.45, 0.5, C.eye);
    }
  } else if (mode === 'squint') {
    r(2.65, hy + 2.1, 1.8, 1.2, C.eye);
    r(6.1, hy + 2.1, 1.8, 1.2, C.eye);
    r(3.3, hy + 2.15, 1.1, 0.45, C.white);
    r(6.75, hy + 2.15, 1.1, 0.45, C.white);
  } else if (mode === 'wide') {
    r(2.7, hy + 1.1, 1.95, 2.7, C.eye);
    r(6.15, hy + 1.1, 1.95, 2.7, C.eye);
    r(3.2, hy + 1.45, 0.75, 0.9, C.white);
    r(6.65, hy + 1.45, 0.75, 0.9, C.white);
  } else if (mode === 'look') {
    r(3 + gx, hy + 1.5 + gy, 1.6, 2.4, C.eye);
    r(6.2 + gx, hy + 1.5 + gy, 1.6, 2.4, C.eye);
    r(3.5 + gx, hy + 1.8 + gy, 0.6, 0.8, C.white);
    r(6.7 + gx, hy + 1.8 + gy, 0.6, 0.8, C.white);
  } else {
    r(3, hy + 1.5, 1.6, 2.4, C.eye);
    r(6.2, hy + 1.5, 1.6, 2.4, C.eye);
    r(3.5, hy + 1.8, 0.6, 0.8, C.white);
    r(6.7, hy + 1.8, 0.6, 0.8, C.white);
  }
}

function getPetVisual(now, sitting) {
  const releaseAge = petFx.releaseAt ? now - petFx.releaseAt : Infinity;
  const inRelease = sitting && releaseAge >= 0 && releaseAge < 1400;
  const active = sitting && petFx.active;
  const zone = active ? petFx.zone : (inRelease ? petFx.releaseZone : '');
  const noticeLead = Math.max(1, petFx.contactAt - petFx.startAt);
  const notice = active ? Math.max(0, Math.min(1, (now - petFx.startAt) / noticeLead)) : 0;
  const touching = active && now >= petFx.contactAt;
  const contact = touching ? Math.max(0, Math.min(1, (now - petFx.contactAt) / 300)) : 0;
  const afterGlow = inRelease ? Math.max(0, 1 - releaseAge / 1400) : 0;
  const sLeft = touching ? contact : afterGlow;
  const strength = Math.max(0, Math.min(1, sLeft * (0.72 + petFx.purr * 0.28)));
  const localMouse = catLocalPoint(lastMouse.x, lastMouse.y);
  const v = {
    zone, active, afterGlow, contact, notice, strength,
    bodyX: 0, bodyY: 0, headX: 0, headY: 0, headRot: 0,
    eyeMode: overCatNow && !petting && !petFx.active && sitting ? 'look' : 'normal',
    gazeX: Math.max(-0.35, Math.min(0.35, (localMouse.x - 5) * 0.045)),
    gazeY: Math.max(-0.2, Math.min(0.25, (localMouse.y + 12) * 0.035)),
    earRelax: 0, earPerk: overCatNow && !petting && sitting ? 0.18 : 0,
    tailAmp: 0, tailSpeed: 0, tailLift: 0, pawLift: 0, pawX: 0,
  };

  if (sitting && active && petFx.contactAt > now) {
    v.headY = -0.18 * notice;
    v.earPerk = 0.35 * notice;
    v.eyeMode = 'look';
    return v;
  }

  if (!zone || strength < 0.01) return v;
  const pulse = Math.sin(now / 125);
  const stroke = petFx.strokeDir || Math.sin(now / 340);
  if (zone === 'head') {
    v.bodyY = 0.5 * strength;
    v.headY = (0.78 + pulse * 0.06) * strength;
    v.headX = stroke * 0.13 * strength;
    v.headRot = stroke * 0.035 * strength;
    v.eyeMode = strength > 0.48 ? 'closed' : 'wide';
    v.earRelax = Math.min(0.9, strength * 1.08);
    v.tailAmp = -0.32 * strength;
    v.tailSpeed = -0.55 * strength;
    v.tailLift = 0.25 * strength;
    if (inRelease) {
      v.headX += Math.sin(releaseAge / 38) * 0.28 * afterGlow;
      v.headRot += Math.sin(releaseAge / 34) * 0.12 * afterGlow;
      v.eyeMode = releaseAge < 480 ? 'content' : 'normal';
      v.earRelax = 0.35 * afterGlow;
      v.tailAmp += Math.sin(releaseAge / 90) * 0.7 * afterGlow;
    }
  } else if (zone === 'chin') {
    v.headY = -0.62 * strength + pulse * 0.05 * strength;
    v.headRot = -0.045 * strength;
    v.eyeMode = strength > 0.55 ? 'content' : 'squint';
    v.earRelax = 0.25 * strength;
    v.tailAmp = 0.85 * strength;
    v.tailSpeed = 0.35 * strength;
    v.bodyY = 0.08 * strength;
  } else if (zone === 'back') {
    const arch = Math.sin(now / 150) * 0.16;
    v.bodyX = stroke * 0.32 * strength;
    v.bodyY = (0.12 + arch) * strength;
    v.headY = (0.5 - arch * 0.25) * strength;
    v.headRot = stroke * 0.04 * strength;
    v.eyeMode = strength > 0.4 ? 'closed' : 'squint';
    v.earRelax = 0.48 * strength;
    v.tailAmp = 0.72 * strength;
    v.tailSpeed = 0.2 * strength;
    v.tailLift = 1.55 * strength;
    v.pawLift = 0.16 * strength;
  } else if (zone === 'paw') {
    v.pawLift = 1.55 * strength + Math.sin(now / 105) * 0.12 * strength;
    v.pawX = 0.4 * strength;
    v.headY = -0.28 * strength;
    v.headRot = 0.035 * strength;
    v.eyeMode = strength > 0.62 ? 'content' : 'wide';
    v.earRelax = 0.18 * strength;
    v.tailAmp = 0.5 * strength;
  } else if (zone === 'belly') {
    v.bodyY = 0.62 * strength;
    v.headY = 0.3 * strength;
    v.headRot = -0.075 * strength;
    v.eyeMode = strength > 0.45 ? 'closed' : 'wide';
    v.earRelax = 0.35 * strength;
    v.tailAmp = 0.25 * strength;
    v.tailSpeed = -0.2 * strength;
    v.pawLift = 0.65 * strength;
  }
  return v;
}`,
  'pet drawing helpers'
);

rep(
`function drawCat(now) {
  const t = now / 1000;
  const sc = S * sizeScale;`,
`function drawCat(now) {
  const t = now / 1000;
  const sc = S * sizeScale;
  const sittingPose = cat.pose === 'sit' || cat.pose === 'peek';
  const pv = getPetVisual(now, sittingPose);`,
  'pet visual setup'
);

rep(
`  ctx.save();
  ctx.translate(cat.x, cat.y - bob - danceJump + dodgeHop + reactHop);
  ctx.scale(cat.dir * spinFlip * sc, sc);
  ctx.translate(-7, -1 + peekOff);

  const blink = cat.blink;
  const tailSway = Math.sin(t * 1.5);
  const typingBob = (bondLevel() >= 4 && curMode === 'typing' && cat.pose === 'sit') ? Math.sin(now / 160) * 0.6 : 0;`,
`  ctx.save();
  ctx.translate(cat.x, cat.y - bob - danceJump + dodgeHop + reactHop);
  ctx.scale(cat.dir * spinFlip * sc, sc);
  ctx.translate(-7 + pv.bodyX, -1 + peekOff + pv.bodyY);

  const blink = cat.blink;
  const tailSway = Math.sin(t * (1.5 + pv.tailSpeed)) * (1 + pv.tailAmp);
  const typingBob = (bondLevel() >= 4 && curMode === 'typing' && cat.pose === 'sit') ? Math.sin(now / 160) * 0.6 : 0;`,
  'cat transform'
);

rep(
`  if (cat.pose !== 'dance') {
    const baseY = cat.pose === 'walk' ? -8 : -6;
    for (let i = 0; i < 5; i++) {
      r(-8 - i * 0.9 + tailSway * 0.6, baseY - i * 1.5, 2, 2, i >= 3 ? C.stripe : C.body);
    }
  } else {`,
`  if (cat.pose !== 'dance') {
    const baseY = (cat.pose === 'walk' ? -8 : -6) - pv.tailLift;
    for (let i = 0; i < 5; i++) {
      r(-8 - i * 0.9 + tailSway * 0.6, baseY - i * 1.5, 2, 2, i >= 3 ? C.stripe : C.body);
    }
  } else {`,
  'tail motion'
);

const sitOld = `  } else {
    // sit（含 peek / 背对 / 打字）
    r(-6, -8, 12, 7, C.body);
    r(-6, -8, 4, 1, C.light);
    r(-5, -1, 3, 2, C.stripe); r(1, -1, 3, 2, C.stripe);
    const hy = -14 + typingBob;
    r(1, hy, 8, 7, C.body);
    const whining = now2() < whineUntil;
    drawEars(hy, whining);
    r(3, hy - 1, 3, 1, C.stripe);
    const backTurned = now2() < turnedUntil;
    if (!backTurned) {
      if (cat.happy > 0) {
        r(2.5, hy + 2, 2, 1, C.eye); r(6, hy + 2, 1.6, 1, C.eye);
      } else if (blink) {
        r(3, hy + 2.5, 2, 1, C.eye); r(6, hy + 2.5, 2, 1, C.eye);
      } else {
        r(3, hy + 1.5, 1.6, 2.4, C.eye); r(6.2, hy + 1.5, 1.6, 2.4, C.eye);
        r(3.5, hy + 1.8, 0.6, 0.8, C.white); r(6.7, hy + 1.8, 0.6, 0.8, C.white);
      }
      if (cat.happy > 0) r(4.5, hy + 4, 1.5, 1, C.pink);
      else r(4.5, hy + 4, 1.2, 0.8, C.eye);
      r(0.8, hy + 3.5, 1, 1, C.pink); r(8, hy + 3.5, 1, 1, C.pink);
      r(-3, -1, 2.5, 2, C.body); r(2, -1, 2.5, 2, C.body);
      if (reactActive && cat.reactKind === 'paw') {
        r(8, -6, 3, 2, C.body);
        r(9.5, -5.5, 1, 1, C.pink);
      } else if (reactActive && cat.reactKind === 'highfive') {
        r(8, -17, 2.5, 7, C.body);
        r(9, -18, 1.5, 1.5, C.pink);
      }
      if (bondLevel() >= 4 && curMode === 'typing' && Math.floor(t * 6) % 2 === 0) r(2, -3, 2.5, 2, C.stripe);
    } else {
      // 背对：只画后脑勺和条纹
      r(2, hy + 2, 6, 4, C.stripe);
      r(-3, -1, 2.5, 2, C.body); r(2, -1, 2.5, 2, C.body);
    }
    if (whining && Math.random() < 0.05) spawnParticle(cat.x - 20 * sizeScale, cat.y - 100 * sizeScale, '💧');
  }`;

const sitNew = `  } else {
    // sit（含 peek / 背对 / 打字）与分区抚摸反馈
    const breath = Math.sin(t * 1.65) * 0.08;
    r(-6, -8, 12, 7 + breath, C.body);
    r(-6, -8, 4, 1, C.light);
    r(-5, -1, 3, 2, C.stripe); r(1, -1, 3, 2, C.stripe);
    const hy = -14 + typingBob;
    const whining = now2() < whineUntil;
    const backTurned = now2() < turnedUntil;

    if (!backTurned) {
      r(-3, -1, 2.5, 2, C.body);
      if (pv.pawLift > 0.04) {
        r(6.3 + pv.pawX, -2.7 - pv.pawLift, 2.3, 2.2, C.body);
        r(7.05 + pv.pawX, -2.25 - pv.pawLift, 0.8, 0.8, C.pink);
        if (pv.zone === 'belly') r(-4.3, -1 - pv.pawLift * 0.65, 2.2, 2, C.body);
      } else {
        r(2, -1, 2.5, 2, C.body);
      }
      if (reactActive && cat.reactKind === 'highfive') {
        r(8, -17, 2.5, 7, C.body);
        r(9, -18, 1.5, 1.5, C.pink);
      }
    } else {
      r(-3, -1, 2.5, 2, C.body); r(2, -1, 2.5, 2, C.body);
    }

    ctx.save();
    const headCx = 5, headCy = hy + 3;
    ctx.translate(headCx + pv.headX, headCy + pv.headY);
    ctx.rotate(pv.headRot);
    ctx.translate(-headCx, -headCy);
    r(1, hy, 8, 7, C.body);
    drawEars(hy, whining, pv.earRelax, pv.earPerk);
    r(3, hy - 1, 3, 1, C.stripe);

    if (!backTurned) {
      const eyeMode = pv.eyeMode !== 'normal' ? pv.eyeMode : (cat.happy > 0 ? 'content' : (blink ? 'blink' : 'normal'));
      drawPetEyes(hy, eyeMode, pv.gazeX, pv.gazeY);
      if (pv.eyeMode === 'closed' || pv.eyeMode === 'content' || cat.happy > 0) {
        r(4.5, hy + 4, 1.5, 1, C.pink);
      } else {
        r(4.5, hy + 4, 1.2, 0.8, C.eye);
      }
      r(0.8, hy + 3.5, 1, 1, C.pink); r(8, hy + 3.5, 1, 1, C.pink);
      if (bondLevel() >= 4 && curMode === 'typing' && Math.floor(t * 6) % 2 === 0) r(2, -3, 2.5, 2, C.stripe);
    } else {
      // 背对：只画后脑勺和条纹
      r(2, hy + 2, 6, 4, C.stripe);
    }
    ctx.restore();

    if (whining && Math.random() < 0.05) spawnParticle(cat.x - 20 * sizeScale, cat.y - 100 * sizeScale, '💧');
  }`;

rep(sitOld, sitNew, 'sit pet drawing');

rep(
`function now2() { return performance.now(); }

function drawBubble() {`,
`function now2() { return performance.now(); }

function drawPetFeedback(now) {
  const releaseAge = petFx.releaseAt ? now - petFx.releaseAt : Infinity;
  if (!petFx.active && !(releaseAge >= 0 && releaseAge < 900)) return;
  const atContact = petFx.active && now >= petFx.contactAt;
  if (atContact) {
    const age = now - petFx.contactAt;
    if (age < 560) {
      const p = { x: petFx.pointerX, y: petFx.pointerY };
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - age / 560) * 0.72;
      ctx.strokeStyle = C.pink;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7 + age * 0.045, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
  if (petFx.purr > 0.24 && petFx.active) {
    const p = catZoneAnchor('head');
    const fade = Math.min(1, petFx.purr);
    ctx.save();
    ctx.globalAlpha = 0.14 + fade * 0.25;
    ctx.strokeStyle = C.pink;
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 2; i++) {
      const r0 = 22 + i * 9 + Math.sin(now / 210 + i) * 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r0, -2.45, -0.7);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawBubble() {`,
  'pet feedback'
);

rep(
`function drawStats() {
  if (!overCatNow || cat.pose === 'peek') return;`,
`function drawStats() {
  const releaseAge = petFx.releaseAt ? performance.now() - petFx.releaseAt : Infinity;
  if (!overCatNow || cat.pose === 'peek' || petting || petFx.active || releaseAge < 700) return;`,
  'hide stats while petting'
);

rep(
`  if (cat.spinEnd && now >= cat.spinEnd) {
    cat.spinEnd = 0;
    stats.mood = Math.min(100, stats.mood + 1.5);
    spawnParticle(cat.x, cat.y - 120 * sizeScale, '♪');
  }`,
`  if (cat.spinEnd && now >= cat.spinEnd) {
    cat.spinEnd = 0;
    stats.mood = Math.min(100, stats.mood + 1.5);
    spawnParticle(cat.x, cat.y - 120 * sizeScale, '♪');
  }

  if (petFx.active) {
    if (petFx.demo && now >= petFx.demoUntil) releasePetFx(now);
    if (!petFx.demo && now - petFx.lastMoveAt > 160) {
      petFx.purr *= Math.exp(-dt / 2100);
      petFx.strokeEnergy *= Math.exp(-dt / 420);
    }
    petFx.contactAt = Math.min(petFx.contactAt, now + 4000);
  } else if (petFx.releaseAt && now - petFx.releaseAt > 1500) {
    petFx.releaseAt = 0;
    petFx.releaseZone = '';
    petFx.zone = '';
    petFx.strokeEnergy = 0;
    petFx.purr = 0;
  }`,
  'pet state update'
);

rep(
`  drawBowl(performance.now());
  drawCat(performance.now());
  drawBubble();`,
`  const now = performance.now();
  drawBowl(now);
  drawCat(now);
  drawPetFeedback(now);
  drawBubble();`,
  'draw pet feedback'
);

rep(
`    ctxText(p.txt, p.x, p.y, '#ff6b9d', 15);`,
`    ctxText(p.txt, p.x, p.y, C.pink, 15);`,
  'theme particle color'
);

fs.writeFileSync(path, s, 'utf8');
console.log('P0.3 patch applied:', path, s.length, 'bytes');

