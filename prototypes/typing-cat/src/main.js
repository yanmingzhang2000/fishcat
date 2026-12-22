import { Application, Container, Graphics, Sprite, Text, Texture, Ticker, TextStyle } from 'pixi.js';
import { Live2DModel } from 'pixi-live2d-display/cubism4';

Live2DModel.registerTicker(Ticker);

const stage = document.querySelector('#stage');
const statusChip = document.querySelector('#statusChip');
const stageWrap = document.querySelector('#stageWrap');
const keyBubble = document.querySelector('#keyBubble');
const lastKeyEl = document.querySelector('#lastKey');
const keySideEl = document.querySelector('#keySide');
const nameInput = document.querySelector('#nameInput');
const catName = document.querySelector('#catName');
const paramState = document.querySelector('#paramState');
const mouseState = document.querySelector('#mouseState');
const activeKeysEl = document.querySelector('#activeKeys');
const leftHandEl = document.querySelector('#leftHand');
const rightHandEl = document.querySelector('#rightHand');
const swatches = [...document.querySelectorAll('[data-model]')];
const actionButtons = [...document.querySelectorAll('[data-motion], [data-expression]')];
const embedMode = new URLSearchParams(location.search).get('embed') === '1';
if (embedMode) document.documentElement.classList.add('embed');

const MODEL_ROOT = './models';
const MODEL_FILES = 'cat.model3.json';
const MODEL_LABELS = { orange: '橘猫', black: '黑猫', gray: '灰猫', calico: '三花' };
const MODEL_VIEWPORT = { width: 612, height: 354 };
const BACKGROUND_FILE = './models/background.png';
const HAND_PARAM = 'CatParamLeftHandDown';
const LEFT_CODES = new Set([
  'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5',
  'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT',
  'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG',
  'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB',
  'Tab', 'CapsLock', 'ShiftLeft', 'ControlLeft', 'AltLeft', 'MetaLeft',
  'Backquote', 'Escape', 'Backspace'
]);
const RIGHT_CODES = new Set([
  'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0',
  'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP',
  'KeyH', 'KeyJ', 'KeyK', 'KeyL',
  'KeyN', 'KeyM',
  'Enter', 'Space', 'ShiftRight', 'ControlRight', 'AltRight', 'MetaRight',
  'Minus', 'Equal', 'BracketLeft', 'BracketRight', 'Backslash',
  'Semicolon', 'Quote', 'Comma', 'Period', 'Slash'
]);
const KEY_LABELS = {
  Space: '空格', Enter: 'Enter', Escape: 'Esc', Backspace: '退格', Tab: 'Tab', CapsLock: 'Caps',
  ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl',
  AltLeft: 'Alt', AltRight: 'Alt', MetaLeft: 'Win', MetaRight: 'Win',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→'
};

const activeKeys = new Map();
const mouseTarget = { x: 0.5, y: 0.5 };
const mouseSmooth = { x: 0.5, y: 0.5 };
const buttonTargets = { left: false, right: false };

let app;
let background;
let keyLayer = null;
const keySprites = new Map();
const keyTimestamps = [];
let fireModeUntil = 0;
let fireModeCooldownUntil = 0;
const fireFx = { layer: null, cheekHot: false };
const keyCentroids = new Map();
const sparks = [];
let sceneOrigin = { x: 0, y: 0, scale: 1 };
let sleepFx = { layer: null, text: null, drool: null, baseTextY: 0 };

function ensureSleepFx() {
  if (!app) return null;
  if (!sleepFx.layer) {
    sleepFx.layer = new Container();
    app.stage.addChild(sleepFx.layer);
    const style = new TextStyle({ fontFamily: 'Microsoft YaHei, PingFang SC, sans-serif', fontSize: 42, fontWeight: '800', fill: 0x1c1a17, stroke: { color: 0xf2ead9, width: 3 } });
    sleepFx.text = new Text('z z Z', style);
    sleepFx.text.anchor.set(0.5, 1);
    sleepFx.text.alpha = 0.85;
    sleepFx.text.position.set(model.x + model.width * 0.32, model.y - model.height * 0.52);
    sleepFx.baseTextY = sleepFx.text.y;
    sleepFx.layer.addChild(sleepFx.text);
    const drool = new Graphics();
    drool.beginFill(0xbfe3ef, 0.85);
    drool.drawEllipse(0, 2, 10, 16);
    drool.drawEllipse(2, 26, 5, 8);
    drool.endFill();
    drool.x = model.x - model.width * 0.5 + model.width * 0.515;
    drool.y = model.y - model.height * 0.5 + model.height * 0.46;
    sleepFx.drool = drool;
    sleepFx.layer.addChild(drool);
  }
  return sleepFx.layer;
}
let model;
let coreModel;
let modelUpdateHandler = null;
let currentModelName = 'orange';
let thugLifePartIndex = -1;
let haloPartIndex = -1;
let loadToken = 0;
let bubbleTimer = 0;
let lastApplied = null;
let lastParameters = null;
let typingActive = true;

// ============ 圣诞帽 ============
const HAT_FILE = './assets/christmas-hat-angled.png';
const HAT_FIT = { w: 0.38, dx: 0.095, dy: 0.059, swayX: 0.012, swayY: 0.01, tilt: 0.05 };
let hatSprite = null;
let hatEnabled = true;

function updateHat() {
  if (!app || !model || !hatSprite || !hatEnabled) return;
  const tex = hatSprite.texture;
  if (!tex || !tex.width || !tex.height) return;
  const w = model.width * HAT_FIT.w;
  hatSprite.width = w;
  hatSprite.height = (w * tex.height) / tex.width;
  const ax = coreModel ? coreModel.getParameterValueById('ParamAngleX') : 0;
  const ay = coreModel ? coreModel.getParameterValueById('ParamAngleY') : 0;
  const droop = IDLE_HAT_DROOP[idleState.state] || 0;
  hatSprite.x = model.x + model.width * HAT_FIT.dx + (ax / 30) * model.width * HAT_FIT.swayX;
  hatSprite.y = model.y - model.height * 0.5 + model.height * HAT_FIT.dy
    - (ay / 30) * model.height * HAT_FIT.swayY
    + model.height * droop;
  hatSprite.rotation = (ax / 30) * HAT_FIT.tilt - 0.03;
}

function setChristmasHat(enabled) {
  hatEnabled = enabled !== false;
  if (hatSprite) hatSprite.visible = hatEnabled;
}

// ============ 待机偷懒状态机 ============
const IDLE_CALM_MS = 30000;
const IDLE_DROWSY_MS = 60000;
const IDLE_YAWN_MS = 90000;
const IDLE_SLEEP_MS = 105000;
const IDLE_WAKE_MS = 550;
const IDLE_YAWN_DURATION_MS = 1300;
const IDLE_DEEP_MS = 210000;
const IDLE_HAT_DROOP = { calm: 0, drowsy: 0.008, yawn: 0.012, sleep: 0.018, deep: 0.2, waking: 0 };

const idleState = {
  state: 'active',
  lastActivityAt: 0,
  wakeStartedAt: 0,
  yawnUntil: 0,
  yawnDone: false,
  breathPhase: 0,
  lastFrameAt: 0
};

function notifyActivity() {
  const now = performance.now();
  idleState.lastActivityAt = now;
  idleState.yawnDone = false;
  if (idleState.state === 'drowsy' || idleState.state === 'yawn' || idleState.state === 'sleep') {
    idleState.state = 'waking';
    idleState.wakeStartedAt = now;
  } else if (idleState.state === 'calm') {
    idleState.state = 'active';
  }
}

function advanceIdleState(now) {
  if (!typingActive) {
    idleState.state = 'active';
    return;
  }
  if (idleState.state === 'waking') {
    if (now - idleState.wakeStartedAt >= IDLE_WAKE_MS) {
      idleState.state = 'active';
      idleState.lastActivityAt = now;
    }
    return;
  }
  if (idleState.state === 'yawn') {
    if (now >= idleState.yawnUntil) idleState.state = 'drowsy';
    return;
  }
  const idle = now - idleState.lastActivityAt;
  if (idle >= IDLE_DEEP_MS) {
    idleState.state = 'deep';
  } else if (idle >= IDLE_SLEEP_MS) {
    idleState.state = 'sleep';
  } else if (idle >= IDLE_YAWN_MS && !idleState.yawnDone) {
    idleState.state = 'yawn';
    idleState.yawnUntil = now + IDLE_YAWN_DURATION_MS;
    idleState.yawnDone = true;
  } else if (idle >= IDLE_DROWSY_MS) {
    idleState.state = 'drowsy';
  } else if (idle >= IDLE_CALM_MS) {
    idleState.state = 'calm';
  } else if (idleState.state !== 'active') {
    idleState.state = 'active';
  }
}

function applyIdleParameters(now) {
  if (!coreModel) return;
  const dt = idleState.lastFrameAt ? Math.min(now - idleState.lastFrameAt, 100) : 16;
  idleState.lastFrameAt = now;
  advanceIdleState(now);
  updateFireMode(now);
  updateEggs(now);
  const state = idleState.state;
  if (state === 'active') {
    if (sleepFx.text) {
      sleepFx.text.visible = false;
      sleepFx.drool.visible = false;
    }
    // 彩蛋（眩晕/摸头等）优先于普通待机状态。
    applyEggOverrides(now);
    return;
  }

  // 睡觉/深睡特效：zZZ 气泡 + 深睡口水，位置跟随模型。
  if (ensureSleepFx() && model) {
    const top = model.y - model.height * 0.5;
    const fxVisible = state === 'sleep' || state === 'deep';
    sleepFx.text.visible = fxVisible;
    if (fxVisible) {
      sleepFx.text.x = model.x + model.width * 0.32;
      sleepFx.text.y = top - model.height * 0.02 - Math.sin(now / 650) * model.height * 0.014;
      sleepFx.text.alpha = 0.86 + Math.sin(now / 900) * 0.14;
      sleepFx.text.scale.set(state === 'deep' ? 1.15 : 1);
    }
    sleepFx.drool.visible = state === 'deep';
    if (sleepFx.drool.visible) {
      const drip = (Math.sin(now / 1400) + 1) / 2;
      sleepFx.drool.x = model.x - model.width * 0.5 + model.width * 0.515;
      sleepFx.drool.y = top + model.height * (0.46 + drip * 0.012);
      sleepFx.drool.scale.set(1 + drip * 0.18);
      sleepFx.drool.alpha = 0.7 + drip * 0.3;
    }
  }

  const breathByState = {
    calm: { period: 2200, amp: 0.4 },
    drowsy: { period: 2800, amp: 0.34 },
    yawn: { period: 2400, amp: 0.42 },
    sleep: { period: 4000, amp: 0.2 },
    deep: { period: 5200, amp: 0.24 },
    waking: { period: 1900, amp: 0.45 }
  };
  const breath = breathByState[state];
  if (breath) {
    idleState.breathPhase = (idleState.breathPhase + (dt / breath.period) * Math.PI * 2) % (Math.PI * 2);
    setUnitParameter('ParamBreath', Math.max(0, Math.min(1, 0.5 - Math.cos(idleState.breathPhase) * breath.amp)));
  }

  let eye = null;
  if (state === 'drowsy') eye = 0.45 + Math.sin(now / 900) * 0.04;
  else if (state === 'yawn') eye = 0.06;
  else if (state === 'sleep') eye = 0.03;
  else if (state === 'deep') eye = 0;
  else if (state === 'waking') eye = 0.05 + 0.95 * Math.min(1, (now - idleState.wakeStartedAt) / IDLE_WAKE_MS);
  if (eye !== null) {
    setUnitParameter('ParamEyeLOpen', eye);
    setUnitParameter('ParamEyeROpen', eye);
  }

  if (state === 'yawn') {
    const p = Math.min(1, Math.max(0, 1 - (idleState.yawnUntil - now) / IDLE_YAWN_DURATION_MS));
    setUnitParameter('ParamMouthOpenY', Math.sin(Math.PI * p) * 0.78);
    setUnitParameter('ParamMouthForm', 0.2);
  } else if (state === 'sleep') {
    setUnitParameter('ParamMouthOpenY', 0.04);
  } else if (state === 'deep') {
    setUnitParameter('ParamMouthOpenY', 0.09);
  } else if (state === 'waking') {
    const p = Math.min(1, (now - idleState.wakeStartedAt) / IDLE_WAKE_MS);
    setUnitParameter('ParamMouthOpenY', Math.sin(Math.PI * p) * 0.18);
  }

  const dampByState = { calm: 0.75, drowsy: 0.5, yawn: 0.4, sleep: 0.08, deep: 0.08, waking: 0.9 };
  const droopByState = { calm: 0, drowsy: 0.1, yawn: 0.12, sleep: 0.16, deep: 0.2, waking: 0 };
  const damp = dampByState[state] ?? 1;
  const droop = droopByState[state] ?? 0;
  const lookY = 1 - mouseSmooth.y;
  setUnitParameter('ParamAngleY', lookY * damp - droop);
  setUnitParameter('ParamEyeBallY', 0.5 + (lookY - 0.5) * damp);
  setUnitParameter('ParamEyeBallX', 0.5 + (mouseSmooth.x - 0.5) * damp);
  applyEggOverrides(now);
}

function forceIdleState(state) {
  const now = performance.now();
  if (state === 'wake') {
    idleState.state = 'waking';
    idleState.wakeStartedAt = now;
    return;
  }
  if (state === 'reset') {
    idleState.state = 'active';
    idleState.lastActivityAt = now;
    idleState.yawnDone = false;
    return;
  }
  if (!['calm', 'drowsy', 'yawn', 'sleep', 'deep'].includes(state)) return;
  idleState.state = state;
  idleState.yawnDone = state !== 'calm';
  if (state === 'yawn') idleState.yawnUntil = now + IDLE_YAWN_DURATION_MS;
  const offsets = { calm: IDLE_CALM_MS, drowsy: IDLE_DROWSY_MS, yawn: IDLE_YAWN_MS, sleep: IDLE_SLEEP_MS, deep: IDLE_DEEP_MS };
  idleState.lastActivityAt = now - offsets[state] - 100;
}

function setStatus(text, state = '') {
  statusChip.className = 'status-chip ' + state;
  statusChip.querySelector('span').textContent = text;
}

function keyLabel(code) {
  if (KEY_LABELS[code]) return KEY_LABELS[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('F') && /^\F\d+$/.test(code)) return code;
  return code.replace(/Left$|Right$/, '');
}

function keySide(code) {
  if (LEFT_CODES.has(code)) return 'left';
  if (RIGHT_CODES.has(code)) return 'right';
  return null;
}

function getCoreModel() {
  return model?.internalModel?.coreModel || null;
}

function parameterRange(id) {
  if (!coreModel) return null;
  const index = coreModel.getParameterIndex(id);
  if (index < 0) return null;
  return {
    min: coreModel.getParameterMinimumValue(index),
    max: coreModel.getParameterMaximumValue(index),
    defaultValue: coreModel.getParameterDefaultValue(index)
  };
}

function setUnitParameter(id, unit) {
  const range = parameterRange(id);
  if (!range) return;
  const value = range.min + (range.max - range.min) * Math.max(0, Math.min(1, unit));
  coreModel.setParameterValueById(id, value);
}

function setButtonParameter(id, down) {
  const range = parameterRange(id);
  if (!range) return;
  coreModel.setParameterValueById(id, down ? range.max : range.min);
}

function showBubble(code) {
  if (!keyBubble || !lastKeyEl || !keySideEl) return;
  const side = keySide(code);
  if (!side) return;
  clearTimeout(bubbleTimer);
  lastKeyEl.textContent = keyLabel(code);
  keySideEl.textContent = side === 'left' ? '左手区' : '右手区';
  keyBubble.classList.remove('show');
  void keyBubble.offsetWidth;
  keyBubble.classList.add('show');
  bubbleTimer = window.setTimeout(() => keyBubble.classList.remove('show'), 850);
}

function refreshHands() {
  if (!leftHandEl || !rightHandEl) return;
  const hasLeft = [...activeKeys.values()].includes('left');
  const hasRight = [...activeKeys.values()].includes('right');
  leftHandEl.classList.toggle('pressed', hasLeft);
  rightHandEl.classList.toggle('pressed', hasRight);
  leftHandEl.querySelector('b').textContent = hasLeft ? '按下' : '待机';
  rightHandEl.querySelector('b').textContent = hasRight ? '按下' : '待机';

  const anyDown = hasLeft || hasRight;
  if (coreModel?.getParameterIndex(HAND_PARAM) >= 0) {
    if (paramState) paramState.textContent = `${HAND_PARAM} ${anyDown ? '按下' : '抬起'}`;
  }

  const labels = [...activeKeys.keys()].map(keyLabel);
  activeKeysEl.textContent = labels.length ? labels.join(' + ') : '无';
}

function setKey(code, down) {
  if (!typingActive || !keySide(code)) return;
  if (down) {
    const now = performance.now();
    notifyActivity();
    if (!activeKeys.has(code)) showBubble(code);
    activeKeys.set(code, keySide(code));
    showKeySprite(code);

    // 热血模式：短时间内高频敲键触发（只统计按键频率，不读取内容）。
    keyTimestamps.push(now);
    while (keyTimestamps.length && now - keyTimestamps[0] > 3000) keyTimestamps.shift();
    if (now > fireModeCooldownUntil && keyTimestamps.length >= 18) {
      fireModeUntil = now + 12000;
      fireModeCooldownUntil = now + 15000;
    }
    if (now < fireModeUntil) {
      const point = keyPoint(code);
      spawnSparks(sceneOrigin.x + point.x * sceneOrigin.scale, sceneOrigin.y + point.y * sceneOrigin.scale);
    }
  } else {
    activeKeys.delete(code);
    hideKeySprite(code);
  }
  refreshHands();
}

// 热血模式的键盘反馈：按下的键位上冒出小圆点，原地轻微上浮后渐隐。
function ensureSparkLayer() {
  if (!app) return null;
  if (!fireFx.layer) {
    fireFx.layer = new Container();
    app.stage.addChild(fireFx.layer);
  }
  return fireFx.layer;
}

function spawnSparks(x, y) {
  const layer = ensureSparkLayer();
  if (!layer) return;
  for (let i = 0; i < 3; i++) {
    const g = new Graphics();
    g.beginFill(Math.random() > 0.4 ? 0xffb347 : 0xffd54a, 0.95);
    g.drawCircle(0, 0, 1.8 + Math.random() * 1.4);
    g.endFill();
    g.x = x + (Math.random() - 0.5) * 14;
    g.y = y + (Math.random() - 0.5) * 8;
    sparks.push({
      g,
      vx: (Math.random() - 0.5) * 0.06,
      vy: -0.03 - Math.random() * 0.05,
      life: 0,
      ttl: 420 + Math.random() * 200
    });
    fireFx.layer.addChild(g);
  }
}

function updateSparks(now) {
  for (let i = sparks.length - 1; i >= 0; i--) {
    const p = sparks[i];
    const dt = p.lastFrame ? Math.min(now - p.lastFrame, 60) : 16;
    p.lastFrame = now;
    p.life += dt;
    p.g.x += p.vx * dt;
    p.g.y += p.vy * dt;
    p.vy += 0.0004 * dt;
    p.g.alpha = Math.max(0, 1 - p.life / p.ttl);
    if (p.life >= p.ttl) {
      p.g.destroy();
      sparks.splice(i, 1);
    }
  }
}

// 从“猫爪拍键”贴图里找发光键帽的青色像素重心，作为火花生成点。
function keyPoint(code) {
  const key = currentModelName + ':' + code;
  if (keyCentroids.has(key)) return keyCentroids.get(key);
  const fallback = { x: (keySide(code) === 'left' ? 0.54 : 0.72) * MODEL_VIEWPORT.width, y: 0.78 * MODEL_VIEWPORT.height };
  keyCentroids.set(key, fallback);
  const entry = keySprites.get(code);
  const source = entry && entry.sprite && entry.sprite.texture && entry.sprite.texture.baseTexture.resource;
  const image = source && source.source;
  if (image && image.width && image.width > 100) {
    try {
      const c = document.createElement('canvas');
      c.width = image.width;
      c.height = image.height;
      const ctx2 = c.getContext('2d');
      ctx2.drawImage(image, 0, 0);
      const data = ctx2.getImageData(0, 0, c.width, c.height).data;
      let sumX = 0, sumY = 0, count = 0;
      for (let i = 0; i < data.length; i += 16) {
        const alpha = data[i + 3];
        const red = data[i];
        const green = data[i + 1];
        const blue = data[i + 2];
        if (alpha > 120 && red < 150 && green > 150 && blue > 150) {
          sumX += (i / 4) % c.width;
          sumY += Math.floor(i / 4 / c.width);
          count++;
        }
      }
      if (count > 40) {
        fallback.x = (sumX / count) * (MODEL_VIEWPORT.width / c.width);
        fallback.y = (sumY / count) * (MODEL_VIEWPORT.height / c.height);
      }
    } catch (error) {
      // 读不到像素就用键盘区域兜底位置。
    }
  }
  return fallback;
}

// 热血模式的红温：脸蛋上叠柔和的径向渐变红晕，边缘自然过渡，不显脏。
function ensureFireFx() {
  if (!app) return null;
  if (!fireFx.layer) {
    fireFx.layer = new Container();
    app.stage.addChild(fireFx.layer);
  }
  if (!fireFx.cheeks) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    gradient.addColorStop(0, 'rgba(255,110,92,0.5)');
    gradient.addColorStop(0.55, 'rgba(255,120,100,0.28)');
    gradient.addColorStop(1, 'rgba(255,120,100,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    const texture = Texture.from(canvas);
    fireFx.cheeks = [{ dx: -0.135, dy: 0.42 }, { dx: 0.135, dy: 0.48 }].map((pos) => {
      const g = new Sprite(texture);
      g.anchor.set(0.5);
      fireFx.layer.addChild(g);
      return { g, pos };
    });
  }
  return fireFx.layer;
}

function updateFireMode(now) {
  // 红温三种来源：打字热血 > 连点生气 > 摸头害羞，共用同一套柔和红晕。
  const fireActive = now < fireModeUntil;
  const annoyed = now < EGG.annoyedUntil;
  const petting = EGG.petActive;
  const wantBlush = fireActive || annoyed || petting;
  if (wantBlush) ensureFireFx();
  if (fireFx.layer) {
    fireFx.layer.visible = wantBlush;
    if (wantBlush && model) {
      const top = model.y - model.height * 0.5;
      const base = fireActive ? 0.8 : annoyed ? 0.72 : 0.45;
      fireFx.cheeks.forEach(({ g, pos }, i) => {
        g.x = model.x + model.width * pos.dx;
        g.y = top + model.height * pos.dy;
        g.width = g.height = model.width * 0.24;
        g.alpha = base + Math.sin(now / 320 + i * 2) * 0.12;
      });
    }
  }
  updateSparks(now);
}

// ============ 互动彩蛋 ============
// 全部走「事件检测 -> 临时状态 -> 模型参数/叠加层」，互不冲突，带冷却防刷屏。
const DIZZY_FX_SCALE = 0.64;
const EGG = {
  dizzyUntil: -100000, dizzyStart: 0,
  petActive: false, petAccum: 0, petLastMove: 0, petLastPoint: null,
  clickTimes: [], annoyedUntil: -100000,
  hoverAt: 0, hoverShownAt: 0, hoverUntil: -100000,
  rightDownAt: 0, swatUntil: 0, swatFired: false,
  nightShownAt: 0, sleepEntryAt: 0
};
let eggLayer = null;
const eggFx = { stars: [], swirls: null, hearts: [], question: null, night: null, anger: null, lastPointer: null, lastPointerAt: 0, pointerSpeed: 0 };

function eggHeadCenter() {
  return { x: model.x - model.width * 0.03, y: model.y - model.height * 0.5 + model.height * 0.3 };
}

function eggPointer() {
  return { x: mouseSmooth.x * app.screen.width, y: mouseSmooth.y * app.screen.height };
}

function eggSetCheek(value) {
  if (performance.now() >= fireModeUntil && !fireFx.cheekHot) setUnitParameter('ParamCheek', value);
}

function ensureEggLayer() {
  if (!app) return null;
  if (!eggLayer) eggLayer = new Container();
  // 模型切换后要确保彩蛋层继续叠在模型之上。
  app.stage.addChild(eggLayer);
  return eggLayer;
}

function eggSetDegrees(id, degrees) {
  const range = parameterRange(id);
  if (!range) return;
  coreModel.setParameterValueById(id, range.defaultValue + degrees);
}
function eggStarGraphic(size, color) {
  const g = new Graphics();
  g.beginFill(color, 0.92);
  g.drawPolygon([0, -size, size * 0.3, -size * 0.3, size, 0, size * 0.3, size * 0.3, 0, size, -size * 0.3, size * 0.3, -size, 0, -size * 0.3, -size * 0.3]);
  g.endFill();
  return g;
}

function eggText(content, fontSize, color) {
  return new Text(content, new TextStyle({
    fontFamily: 'Microsoft YaHei, PingFang SC, sans-serif',
    fontSize,
    fontWeight: '800',
    fill: color,
    stroke: { color: 0xf2ead9, width: 3 }
  }));
}

// 1) 鼠标绕头转圈 >= 2 圈 -> 眩晕
function trackDizzyEgg(now, dx, dy, dist, speed) {
  if (speed > 3.2) {
    EGG.dizzyAccum = 0;
    EGG.dizzyLastAngle = null;
    return;
  }
  // 离开有效环带(太贴近头部/超出范围,含指针被舞台边缘钳制的情况)只暂停累计,不清零
  if (dist < model.height * 0.24 || dist > model.height * 0.75) {
    EGG.dizzyLastAngle = null;
    return;
  }
  const angle = Math.atan2(dy, dx);
  if (EGG.dizzyLastAngle !== null) {
    const gap = now - (EGG.dizzyLastAt || now);
    if (gap > 700) {
      EGG.dizzyAccum = 0;
    } else {
      let delta = angle - EGG.dizzyLastAngle;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      EGG.dizzyAccum = (EGG.dizzyAccum || 0) + delta;
    }
  }
  EGG.dizzyLastAngle = angle;
  EGG.dizzyLastAt = now;
  const dizzyCool = EGG.dizzyUntil + 20000;
  if (Math.abs(EGG.dizzyAccum || 0) >= Math.PI * 4 && now > dizzyCool) {
    EGG.dizzyAccum = 0;
    EGG.dizzyUntil = now + 2600;
    EGG.dizzyStart = now;
  }
}

// 2) 摸头:指针在头上小幅移动
function trackPetEgg(now, dist, speed) {
  const onHead = dist < model.height * 0.32 && speed > 0.04 && speed < 2.5;
  if (onHead) {
    if (!EGG.petLastMove) EGG.petLastMove = now;
    EGG.petAccum += Math.min(now - EGG.petLastMove, 80);
    EGG.petLastMove = now;
    if (!EGG.petActive && EGG.petAccum >= 650) {
      EGG.petActive = true;
    }
  } else {
    EGG.petLastMove = 0;
    EGG.petAccum = Math.max(0, EGG.petAccum - 120);
    if (EGG.petActive && (dist > model.height * 0.3 || (speed < 0.02 && now - EGG.petLastMove > 900))) {
      EGG.petActive = false;
    }
  }
}

// 3) 连点猫 -> 生气
function trackClickEgg(now) {
  EGG.clickTimes = EGG.clickTimes.filter((t) => now - t < 3000);
  if (EGG.clickTimes.length >= 5 && now > EGG.annoyedUntil + 20000) {
    EGG.annoyedUntil = now + 2600;
    EGG.clickTimes = [];
  }
}

// 5) 悬停头顶 -> 歪头疑惑
function trackHoverEgg(now, dist, speed) {
  if (dist < model.height * 0.22 && speed < 0.05) {
    if (!EGG.hoverAt) EGG.hoverAt = now;
    if (!EGG.hoverShownAt && now - EGG.hoverAt > 1900 && now > EGG.hoverShownAt + 20000) {
      EGG.hoverShownAt = now;
      EGG.hoverUntil = now + 2200;
    }
  } else {
    EGG.hoverAt = 0;
  }
}

// 叠加层:眩晕星星 / 摸头爱心 / 疑惑问号 / 深夜气泡
function updateEggOverlays(now) {
  const layer = ensureEggLayer();
  if (!layer || !model) return;
  const top = model.y - model.height * 0.5;

  if (now < EGG.dizzyUntil) {
    const t = (now - EGG.dizzyStart) / 1000;
    if (!eggFx.swirls) {
      eggFx.swirls = [0, 1].map(() => {
        const g = new Graphics();
        g.lineStyle({ width: model.width * 0.011 * DIZZY_FX_SCALE, color: 0x1c1a17, cap: 1 });
        const pts = 44;
        for (let i = 1; i <= pts; i++) {
          const th = (i / pts) * 2.3 * Math.PI * 2;
          const r = (i / pts) * model.width * 0.05 * DIZZY_FX_SCALE;
          if (i === 1) g.moveTo(Math.cos(th) * r, Math.sin(th) * r);
          else g.lineTo(Math.cos(th) * r, Math.sin(th) * r);
        }
        layer.addChild(g);
        return g;
      });
    }
    const az = coreModel ? ((coreModel.getParameterValueById('ParamAngleZ') || 0) * Math.PI) / 180 : 0;
    const cosA = Math.cos(az);
    const sinA = Math.sin(az);
    eggFx.swirls.forEach((sw, i) => {
      sw.visible = true;
      const eyePos = i === 0
        ? { x: 0.38, y: 0.395 }
        : { x: 0.590, y: 0.455 };
      const ox = eyePos.x - 0.47;
      const oy = eyePos.y - 0.30;
      const rx = ox * cosA - oy * sinA;
      const ry = ox * sinA + oy * cosA;
      sw.x = model.x - model.width * 0.5 + model.width * (0.47 + rx);
      sw.y = model.y - model.height * 0.5 + model.height * (0.30 + ry);
      sw.rotation = now / 300;
      sw.alpha = 0.92;
    });
    while (eggFx.stars.length < 3) {
      const star = eggStarGraphic(model.width * 0.028 * DIZZY_FX_SCALE, 0xffd54a);
      eggFx.stars.push(star);
      layer.addChild(star);
    }
    eggFx.stars.forEach((star, i) => {
      star.visible = true;
      const angle = t * 3.4 + (i * Math.PI * 2) / 3;
      star.x = model.x + Math.cos(angle) * model.width * 0.13 * DIZZY_FX_SCALE;
      star.y = top + model.height * 0.02 + Math.sin(angle) * model.height * 0.05 * DIZZY_FX_SCALE;
      star.alpha = 0.85;
      star.rotation = angle;
    });
  } else {
    eggFx.stars.forEach((star) => { star.visible = false; });
    if (eggFx.swirls) eggFx.swirls.forEach((sw) => { sw.visible = false; });
  }

  if (EGG.petActive && Math.random() < 0.02 + 0.02) {
    const heart = eggText('♥', model.width * 0.075, 0xff8a9b);
    heart.anchor.set(0.5, 0.5);
    heart.x = model.x + (Math.random() - 0.5) * model.width * 0.2;
    heart.y = top + model.height * 0.1;
    heart.alpha = 0.95;
    eggFx.hearts.push({ text: heart, born: now });
    layer.addChild(heart);
  }
  eggFx.hearts = eggFx.hearts.filter((h) => {
    const age = now - h.born;
    h.text.y -= 0.55;
    h.text.alpha = Math.max(0, 0.95 - age / 1300);
    if (age > 1300) {
      h.text.destroy();
      return false;
    }
    return true;
  });

  const questionOn = now < EGG.hoverUntil;
  if (questionOn) {
    if (!eggFx.question) {
      eggFx.question = eggText('?', model.width * 0.15, 0x1c1a17);
      eggFx.question.anchor.set(0.5, 0.5);
      layer.addChild(eggFx.question);
    }
    eggFx.question.visible = true;
    eggFx.question.x = model.x + model.width * 0.3;
    eggFx.question.y = top - model.height * 0.02 + Math.sin(now / 300) * model.height * 0.012;
  } else if (eggFx.question) {
    eggFx.question.visible = false;
  }

  const angerOn = now < EGG.annoyedUntil;
  if (angerOn) {
    if (!eggFx.anger) {
      eggFx.anger = eggText('💢', model.width * 0.07, 0xff4444);
      eggFx.anger.anchor.set(0.5, 0.5);
      layer.addChild(eggFx.anger);
    }
    eggFx.anger.visible = true;
    eggFx.anger.x = model.x + model.width * 0.33;
    eggFx.anger.y = top - model.height * 0.01 + Math.sin(now / 90) * model.height * 0.008;
    eggFx.anger.scale.set(1 + Math.sin(now / 130) * 0.12);
  } else if (eggFx.anger) {
    eggFx.anger.visible = false;
  }

  const nightOn = now < EGG.nightShownAt + 4200 && EGG.nightShownAt > 0;
  if (nightOn) {
    if (!eggFx.night) {
      eggFx.night = eggText('这么晚还不睡…', model.width * 0.05, 0x1c1a17);
      eggFx.night.anchor.set(0.5, 0.5);
      layer.addChild(eggFx.night);
    }
    eggFx.night.visible = true;
    eggFx.night.x = model.x + model.width * 0.3;
    eggFx.night.y = top - model.height * 0.05;
    eggFx.night.alpha = Math.min(1, (now - EGG.nightShownAt) / 300) * 0.95;
  } else if (eggFx.night) {
    eggFx.night.visible = false;
  }
}

function updateEggs(now) {
  if (!model || !app) return;
  const head = eggHeadCenter();
  const pointer = eggPointer();
  const dx = pointer.x - head.x;
  const dy = pointer.y - head.y;
  const dist = Math.hypot(dx, dy);
  const gap = now - eggFx.lastPointerAt;
  if (eggFx.lastPointer && gap > 0 && gap < 400) {
    eggFx.pointerSpeed = Math.hypot(pointer.x - eggFx.lastPointer.x, pointer.y - eggFx.lastPointer.y) / gap;
  }
  eggFx.lastPointer = pointer;
  eggFx.lastPointerAt = now;
  const speed = eggFx.pointerSpeed || 0;

  trackDizzyEgg(now, dx, dy, dist, speed);
  trackPetEgg(now, dist, speed);
  trackClickEgg(now);
  trackHoverEgg(now, dist, speed);
  updateEggOverlays(now);
  updateNightEgg(now);
  trackSwatEgg(now);
}

function trackSwatEgg(now) {
  if (buttonTargets.right && EGG.rightDownAt && !EGG.swatFired && now - EGG.rightDownAt >= 900) {
    EGG.swatFired = true;
    EGG.swatStart = now;
    EGG.swatUntil = now + 800;
  }
}

function applyEggOverrides(now) {
  if (!coreModel) return;

  // 1) 鼠标绕头转圈 -> 眩晕:摇头 + 眼球打转 + 漩涡眼
  if (now < EGG.dizzyUntil) {
    const t = (now - EGG.dizzyStart) / 1000;
    const decay = now < EGG.dizzyUntil - 600 ? 1 : Math.max(0, (EGG.dizzyUntil - now) / 600);
    eggSetDegrees('ParamAngleX', Math.sin(t * 7.2) * 12 * decay);
    eggSetDegrees('ParamAngleZ', Math.sin(t * 5.6) * 14 * decay);
    eggSetDegrees('ParamBodyAngleZ', Math.sin(t * 5.6) * 8 * decay);
    setUnitParameter('ParamEyeBallX', 0.5);
    setUnitParameter('ParamEyeBallY', 0.5);
    setUnitParameter('ParamEyeLOpen', 0);
    setUnitParameter('ParamEyeROpen', 0);
    setUnitParameter('ParamEyeLSmile', 0);
    setUnitParameter('ParamEyeRSmile', 0);
    return;
  }

  // 2) 摸头 -> 眯眼 + 脸红
  if (EGG.petActive) {
    setUnitParameter('ParamEyeLSmile', 1);
    setUnitParameter('ParamEyeRSmile', 1);
    setUnitParameter('ParamEyeLOpen', 0.3);
    setUnitParameter('ParamEyeROpen', 0.3);
  }

  // 3) 连点 -> 生气:快速摇头 + 眯眼 + 红温 + 怒气符号
  if (now < EGG.annoyedUntil) {
    const t = (now - (EGG.annoyedUntil - 2600)) / 1000;
    const decay = Math.max(0, 1 - t / 2.6);
    setUnitParameter('ParamEyeLOpen', 0.3);
    setUnitParameter('ParamEyeROpen', 0.3);
    setUnitParameter('ParamMouthOpenY', 0.12);
    setUnitParameter('ParamMouthForm', 0.1);
    eggSetDegrees('ParamAngleX', Math.sin(t * 16) * 10 * decay);
    eggSetDegrees('ParamBodyAngleX', Math.sin(t * 16) * 6 * decay);
  }

  // 5) 悬停头顶 -> 明显歪头 + 问号
  if (now < EGG.hoverUntil) {
    const p = Math.min(1, (now - (EGG.hoverUntil - 2200)) / 500);
    eggSetDegrees('ParamAngleZ', 22 * p);
    eggSetDegrees('ParamBodyAngleZ', 10 * p);
  }

  // 7) 右键长按 -> 拍开
  if (now < EGG.swatUntil) {
    const p = (now - EGG.swatStart) / (EGG.swatUntil - EGG.swatStart);
    setUnitParameter('CatParamLeftHandDown', p < 0.45 ? 0 : 1);
    eggSetDegrees('ParamBodyAngleX', -8 * Math.sin(Math.PI * Math.min(1, p * 1.4)));
  }
}

// 8) 深夜彩蛋:23 点到次日 5 点进入睡眠时,先冒一句劝说
function updateNightEgg(now) {
  const hour = new Date().getHours();
  const night = hour >= 23 || hour < 5;
  if (night && idleState.state === 'sleep' && EGG.sleepEntryAt !== idleState.lastActivityAt) {
    EGG.sleepEntryAt = idleState.lastActivityAt;
    EGG.nightShownAt = now;
  }
}

// Bongo Cat 的模型包里自带每个按键的“猫爪+发光键帽”贴图，
// 按下按键时把对应贴图叠到键盘上，还原爪子按键盘、按键发光的效果。
function keyTextureUrl(model, code) {
  return `${MODEL_ROOT}/${model}/keys/${code}.png`;
}

async function showKeySprite(code) {
  if (!keyLayer || !currentModelName) return;
  let entry = keySprites.get(code);
  if (!entry) {
    entry = { sprite: null, model: '', missing: false };
    keySprites.set(code, entry);
  }
  if (entry.missing) return;
  if (entry.model !== currentModelName) {
    try {
      const head = await fetch(keyTextureUrl(currentModelName, code), { method: 'HEAD' });
      if (!head.ok) { entry.missing = true; return; }
    } catch (error) {
      entry.missing = true;
      return;
    }
    if (!entry.sprite) {
      entry.sprite = new Sprite(Texture.from(keyTextureUrl(currentModelName, code)));
      keyLayer.addChild(entry.sprite);
    } else {
      entry.sprite.texture = Texture.from(keyTextureUrl(currentModelName, code));
    }
    entry.model = currentModelName;
    fitModel();
  }
  entry.sprite.visible = true;
}

function hideKeySprite(code) {
  const entry = keySprites.get(code);
  if (entry && entry.sprite) entry.sprite.visible = false;
}

function hideAllKeySprites() {
  keySprites.forEach((entry) => { if (entry.sprite) entry.sprite.visible = false; });
}

function setMouseButton(button, down) {
  if (!typingActive) return;
  if (button === 'left' || button === 'right') {
    buttonTargets[button] = down;
    if (down) {
      notifyActivity();
      trackEggButton(button);
    }
  }
}

function trackEggButton(button) {
  if (!model || !app) return;
  const now = performance.now();
  const head = eggHeadCenter();
  const pointer = eggPointer();
  const dist = Math.hypot(pointer.x - head.x, pointer.y - head.y);
  if (button === 'left' && dist < model.height * 0.55) {
    EGG.clickTimes.push(now);
  }
  if (button === 'right') {
    EGG.rightDownAt = now;
    EGG.swatFired = false;
  }
}

function setPointerNormalized(x, y) {
  if (!typingActive) return;
  mouseTarget.x = Math.max(0, Math.min(1, x));
  mouseTarget.y = Math.max(0, Math.min(1, y));
  notifyActivity();
}

// 动作、眨眼和物理会先更新参数，必须在前一帧保存后、模型计算前最后覆盖输入参数。
function applyAccessoryVisibility() {
  if (!coreModel) return;
  try {
    if (thugLifePartIndex >= 0) {
      const on = coreModel.getParameterValueById('Param4') > 0.5;
      coreModel.setPartOpacityByIndex(thugLifePartIndex, on ? 1 : 0);
    }
    if (haloPartIndex >= 0) {
      const on = coreModel.getParameterValueById('Param5') > 0.5;
      coreModel.setPartOpacityByIndex(haloPartIndex, on ? 1 : 0);
    }
  } catch (error) {
    // 部件透明度接口不可用时保持默认行为。
  }
}

function applyInputParameters() {
  if (!coreModel || !model) return;

  mouseSmooth.x += (mouseTarget.x - mouseSmooth.x) * 0.16;
  mouseSmooth.y += (mouseTarget.y - mouseSmooth.y) * 0.16;

  for (const id of ['ParamMouseX', 'ParamAngleX', 'ParamEyeBallX']) {
    setUnitParameter(id, mouseSmooth.x);
  }
  for (const id of ['ParamMouseY', 'ParamAngleY', 'ParamEyeBallY']) {
    setUnitParameter(id, 1 - mouseSmooth.y);
  }
  setButtonParameter('ParamMouseLeftDown', buttonTargets.left);
  setButtonParameter('ParamMouseRightDown', buttonTargets.right);

  applyIdleParameters(performance.now());

  const anyKeyDown = [...activeKeys.values()].some(Boolean);
  setButtonParameter(HAND_PARAM, anyKeyDown);
  lastApplied = {
    hand: anyKeyDown ? 1 : 0,
    leftButton: buttonTargets.left ? 1 : 0,
    rightButton: buttonTargets.right ? 1 : 0,
    mouseX: mouseSmooth.x,
    mouseY: mouseSmooth.y
  };
  // 保存模型实际写入后的参数快照。Cubism 会在帧末恢复参数，
  // 因此 tick 结束后直接回读会得到 0，不能代表本帧真正用于绘制的值。
  lastParameters = {
    hand: coreModel.getParameterValueById(HAND_PARAM),
    leftButton: coreModel.getParameterValueById('ParamMouseLeftDown'),
    rightButton: coreModel.getParameterValueById('ParamMouseRightDown'),
    mouseX: coreModel.getParameterValueById('ParamMouseX'),
    mouseY: coreModel.getParameterValueById('ParamMouseY')
  };
  if (mouseState) mouseState.textContent = `${mouseSmooth.x.toFixed(2)}, ${mouseSmooth.y.toFixed(2)}`;
  updateHat();
  applyAccessoryVisibility();
}

function playMotion(index) {
  if (!model) return;
  // PRIORITY_FORCE(3)：允许打断正在播放的动作，否则右键换动作会失效
  model.motion('CAT_motion', Number(index), 3);
}

function playExpression(index) {
  if (!model) return;
  model.expression(Number(index));
}

function clearAction() {
  if (!model) return false;
  const mm = model.internalModel && model.internalModel.motionManager;
  if (mm && mm.stopAllMotions) mm.stopAllMotions();
  if (mm && mm.expressionManager && mm.expressionManager.resetExpression) mm.expressionManager.resetExpression();
  return true;
}

function setAction(options) {
  if (!options || typeof options !== 'object') return false;
  if (options.reset === true) return clearAction();
  let handled = false;
  if (typeof options.motion === 'number') {
    playMotion(options.motion);
    handled = true;
  }
  if (typeof options.expression === 'number') {
    playExpression(options.expression);
    handled = true;
  }
  return handled;
}

function normalizedName(value) {
  return String(value || '').replace(/[\r\n\t]/g, '').trim().slice(0, 12) || '小橘';
}

function setName(value) {
  const next = normalizedName(value);
  if (nameInput) nameInput.value = next;
  if (catName) catName.textContent = next;
}

function clearInput() {
  activeKeys.clear();
  buttonTargets.left = false;
  buttonTargets.right = false;
  refreshHands();
}

function setActive(active) {
  typingActive = active !== false;
  if (!typingActive) clearInput();
  idleState.state = 'active';
  idleState.lastActivityAt = performance.now();
  if (app) {
    if (typingActive) {
      app.ticker.start();
      app.resize();
      fitModel();
    } else {
      app.ticker.stop();
    }
  }
}

function setModel(name) {
  const next = MODEL_LABELS[name] ? name : 'orange';
  if (model && currentModelName === next) return Promise.resolve();
  return loadModel(next);
}
async function loadModel(name) {
  const token = ++loadToken;
  setStatus('正在加载 ' + (MODEL_LABELS[name] || name), '');
  swatches.forEach((button) => button.classList.toggle('active', button.dataset.model === name));

  try {
    const next = await Live2DModel.from(`${MODEL_ROOT}/${name}/${MODEL_FILES}`, { autoInteract: false });
    if (token !== loadToken) {
      next.destroy();
      return;
    }

    const previous = model;
    const previousUpdateHandler = modelUpdateHandler;
    model = next;
    currentModelName = name;
    try {
      const rawModel = coreModel ? coreModel.getModel() : null;
      if (rawModel && rawModel.parts && rawModel.parts.ids) {
        rawModel.parts.ids.forEach((id, index) => {
          if (id === 'Part8') thugLifePartIndex = index;
          if (id === 'Part10') haloPartIndex = index;
        });
      }
    } catch (error) {
      // 拿不到部件列表就保持默认行为。
    }
    coreModel = getCoreModel();
    // 墨镜(thug life)/天使环部件索引:表情未激活时强制透明,防止晃动把它们甩进画面
    thugLifePartIndex = -1;
    haloPartIndex = -1;
    try {
      const rawModel = coreModel ? coreModel.getModel() : null;
      if (rawModel && rawModel.parts && rawModel.parts.ids) {
        rawModel.parts.ids.forEach((id, index) => {
          if (id === 'Part8') thugLifePartIndex = index;
          if (id === 'Part10') haloPartIndex = index;
        });
      }
    } catch (error) {}
    modelUpdateHandler = () => {
      if (model === next) applyInputParameters();
    };
    next.internalModel.on('beforeModelUpdate', modelUpdateHandler);
    if (!background) {
      background = new Sprite(Texture.from(BACKGROUND_FILE));
      app.stage.addChild(background);
    }
    if (!keyLayer) {
      keyLayer = new Container();
      app.stage.addChild(keyLayer);
    }
    app.stage.addChild(model);
    if (!hatSprite) {
      hatSprite = new Sprite(Texture.from(HAT_FILE));
      hatSprite.anchor.set(0.5, 0.5);
      hatSprite.visible = hatEnabled;
    }
    app.stage.addChild(hatSprite);
    model.anchor.set(0.5, 0.5);
    fitModel();

    if (previous) {
      if (previousUpdateHandler) {
        previous.internalModel.off('beforeModelUpdate', previousUpdateHandler);
      }
      app.stage.removeChild(previous);
      previous.destroy();
    }

    const hasHand = coreModel.getParameterIndex(HAND_PARAM) >= 0;
    const hasEyeFollow = ['ParamMouseX', 'ParamMouseY', 'ParamAngleX', 'ParamAngleY'].every((id) => coreModel.getParameterIndex(id) >= 0);
    if (paramState) paramState.textContent = `${hasHand ? '爪部参数已连接' : '缺少爪部参数'} · ${hasEyeFollow ? '视线已连接' : '视线降级'}`;
    setStatus('模型已就绪', 'ready');
  } catch (error) {
    console.error(error);
    setStatus('模型加载失败', 'error');
    if (paramState) paramState.textContent = String(error?.message || error);
  }
}

function fitModel() {
  if (!app || !model) return;
  const width = app.screen.width;
  const height = app.screen.height;

  // BongoCat 的模型与键盘背景共用 612x354 制作画布。
  // 保持这个比例并居中，避免窗口变化时猫、键盘和鼠标错位。
  const scale = Math.min(width / MODEL_VIEWPORT.width, height / MODEL_VIEWPORT.height);
  const viewportWidth = MODEL_VIEWPORT.width * scale;
  const viewportHeight = MODEL_VIEWPORT.height * scale;

  // 桌面端嵌入模式底部对齐：窗口加高的留白全部留给顶部的圣诞帽。
  const bottomMargin = embedMode ? 18 : 0;
  if (background) {
    background.width = viewportWidth;
    background.height = viewportHeight;
    background.position.set((width - viewportWidth) * 0.5, height - viewportHeight - bottomMargin);
  }

  sceneOrigin = { x: (width - viewportWidth) * 0.5, y: height - viewportHeight - bottomMargin, scale };
  keySprites.forEach(({ sprite }) => {
    if (!sprite) return;
    sprite.width = viewportWidth;
    sprite.height = viewportHeight;
    sprite.position.set(sceneOrigin.x, sceneOrigin.y);
  });

  model.scale.set(scale);
  model.position.set(width * 0.5, height - model.height * 0.5 - bottomMargin);
  updateHat();
}

async function init() {
  app = new Application({
    resizeTo: stage,
    backgroundAlpha: 0,
    antialias: true,
    autoDensity: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2)
  });
  stage.appendChild(app.view);

  window.addEventListener('resize', () => {
    app.resize();
    fitModel();
  });

  window.addEventListener('keydown', (event) => {
    if (event.target instanceof HTMLInputElement) return;
    if (['Tab', 'Space'].includes(event.code)) event.preventDefault();
    if (!event.repeat) setKey(event.code, true);
    else refreshHands();
  });

  window.addEventListener('keyup', (event) => {
    if (event.target instanceof HTMLInputElement) return;
    setKey(event.code, false);
  });

  window.addEventListener('blur', () => {
    activeKeys.clear();
    hideAllKeySprites();
    setMouseButton('left', false);
    setMouseButton('right', false);
    refreshHands();
  });

  stageWrap.addEventListener('pointermove', (event) => {
    const rect = stageWrap.getBoundingClientRect();
    setPointerNormalized((event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
  });

  stageWrap.addEventListener('pointerdown', (event) => {
    if (event.button === 0 || event.button === 2) {
      setMouseButton(event.button === 0 ? 'left' : 'right', true);
    }
  });

  window.addEventListener('pointerup', (event) => {
    if (event.button === 0 || event.button === 2) {
      setMouseButton(event.button === 0 ? 'left' : 'right', false);
    }
  });

  stageWrap.addEventListener('contextmenu', (event) => event.preventDefault());

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    idleState.state = 'active';
    idleState.lastActivityAt = performance.now();
  });

  document.querySelectorAll('[data-idle]').forEach((button) => {
    button.addEventListener('click', () => forceIdleState(button.dataset.idle));
  });

  document.querySelectorAll('[data-egg]').forEach((button) => {
    button.addEventListener('click', () => triggerEggPreview(button.dataset.egg));
  });


  nameInput.addEventListener('input', () => {
    catName.textContent = normalizedName(nameInput.value);
  });

  swatches.forEach((button) => button.addEventListener('click', () => loadModel(button.dataset.model)));

  actionButtons.forEach((button) => {
    button.addEventListener('click', () => {
      if (!model) return;
      if (button.dataset.motion) playMotion(Number(button.dataset.motion));
      if (button.dataset.expression) playExpression(Number(button.dataset.expression));
    });
  });

  function triggerEggPreview(name) {
    const now = performance.now();
    if (name === 'dizzy') {
      EGG.dizzyStart = now;
      EGG.dizzyUntil = now + 2600;
    } else if (name === 'pet') {
      EGG.petActive = true;
      EGG.petAccum = 999;
      EGG.petLastMove = now;
    } else if (name === 'anger') {
      EGG.annoyedUntil = now + 2600;
    } else if (name === 'hover') {
      EGG.hoverShownAt = now;
      EGG.hoverUntil = now + 2200;
    } else if (name === 'swat') {
      EGG.swatStart = now;
      EGG.swatUntil = now + 800;
    } else if (name === 'night') {
      forceIdleState('sleep');
      EGG.nightShownAt = now;
    } else if (name === 'reset') {
      EGG.dizzyUntil = -100000;
      EGG.petActive = false;
      EGG.annoyedUntil = -100000;
      EGG.hoverUntil = -100000;
      EGG.swatUntil = 0;
      EGG.nightShownAt = 0;
    }
  }
  window.FishCatTyping = {
    __egg: EGG,
    setKey,
    setPointerNormalized,
    setMouseButton,
    setActive,
    setName,
    setModel,
    clearInput,
    loadModel,
    setChristmasHat,
    setAction,
    clearAction,
    notifyActivity,
    forceIdleState,
    getState: () => ({
      ready: Boolean(model),
      model: currentModelName,
      modelSize: model ? { width: model.width, height: model.height } : null,
      stageChildren: app?.stage.children.length ?? 0,
      updateListeners: model?.internalModel?.listenerCount?.('beforeModelUpdate') ?? null,
      activeKeys: [...activeKeys.keys()],
      mouse: { ...mouseSmooth },
      applied: lastApplied ? { ...lastApplied } : null,
      parameters: lastParameters ? { ...lastParameters } : null,
      hat: { enabled: hatEnabled, ready: !!(hatSprite && hatSprite.texture.width) },
      idle: { state: idleState.state }
    })
  };

  await loadModel('orange');
  if (!typingActive) app.ticker.stop();
}

init().catch((error) => {
  console.error(error);
  setStatus('初始化失败', 'error');
  if (paramState) paramState.textContent = String(error?.message || error);
});
