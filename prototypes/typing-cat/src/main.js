import { Application, Container, Sprite, Texture, Ticker } from 'pixi.js';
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
let model;
let coreModel;
let modelUpdateHandler = null;
let currentModelName = 'orange';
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
const IDLE_HAT_DROOP = { calm: 0, drowsy: 0.008, yawn: 0.012, sleep: 0.018, waking: 0 };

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
  if (idle >= IDLE_SLEEP_MS) {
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
  const state = idleState.state;
  if (state === 'active') return;

  const breathByState = {
    calm: { period: 2200, amp: 0.4 },
    drowsy: { period: 2800, amp: 0.34 },
    yawn: { period: 2400, amp: 0.42 },
    sleep: { period: 4000, amp: 0.2 },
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
  } else if (state === 'waking') {
    const p = Math.min(1, (now - idleState.wakeStartedAt) / IDLE_WAKE_MS);
    setUnitParameter('ParamMouthOpenY', Math.sin(Math.PI * p) * 0.18);
  }

  const dampByState = { calm: 0.75, drowsy: 0.5, yawn: 0.4, sleep: 0.15, waking: 0.9 };
  const droopByState = { calm: 0, drowsy: 0.1, yawn: 0.12, sleep: 0.16, waking: 0 };
  const damp = dampByState[state] ?? 1;
  const droop = droopByState[state] ?? 0;
  const lookY = 1 - mouseSmooth.y;
  setUnitParameter('ParamAngleY', lookY * damp - droop);
  setUnitParameter('ParamEyeBallY', 0.5 + (lookY - 0.5) * damp);
  setUnitParameter('ParamEyeBallX', 0.5 + (mouseSmooth.x - 0.5) * damp);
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
  if (!['calm', 'drowsy', 'yawn', 'sleep'].includes(state)) return;
  idleState.state = state;
  idleState.yawnDone = state !== 'calm';
  if (state === 'yawn') idleState.yawnUntil = now + IDLE_YAWN_DURATION_MS;
  const offsets = { calm: IDLE_CALM_MS, drowsy: IDLE_DROWSY_MS, yawn: IDLE_YAWN_MS, sleep: IDLE_SLEEP_MS };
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
    notifyActivity();
    if (!activeKeys.has(code)) showBubble(code);
    activeKeys.set(code, keySide(code));
    showKeySprite(code);
  } else {
    activeKeys.delete(code);
    hideKeySprite(code);
  }
  refreshHands();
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
    if (down) notifyActivity();
  }
}

function setPointerNormalized(x, y) {
  if (!typingActive) return;
  mouseTarget.x = Math.max(0, Math.min(1, x));
  mouseTarget.y = Math.max(0, Math.min(1, y));
  notifyActivity();
}

// 动作、眨眼和物理会先更新参数，必须在前一帧保存后、模型计算前最后覆盖输入参数。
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
    coreModel = getCoreModel();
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

  keySprites.forEach(({ sprite }) => {
    if (!sprite) return;
    sprite.width = viewportWidth;
    sprite.height = viewportHeight;
    sprite.position.set((width - viewportWidth) * 0.5, height - viewportHeight - bottomMargin);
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

  window.FishCatTyping = {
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
