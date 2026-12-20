import { Application, Sprite, Texture, Ticker } from 'pixi.js';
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
let model;
let coreModel;
let modelUpdateHandler = null;
let currentModelName = 'orange';
let loadToken = 0;
let bubbleTimer = 0;
let lastApplied = null;
let lastParameters = null;
let typingActive = true;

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
  const hasLeft = [...activeKeys.values()].includes('left');
  const hasRight = [...activeKeys.values()].includes('right');
  leftHandEl.classList.toggle('pressed', hasLeft);
  rightHandEl.classList.toggle('pressed', hasRight);
  leftHandEl.querySelector('b').textContent = hasLeft ? '按下' : '待机';
  rightHandEl.querySelector('b').textContent = hasRight ? '按下' : '待机';

  const anyDown = hasLeft || hasRight;
  if (coreModel?.getParameterIndex(HAND_PARAM) >= 0) {
    paramState.textContent = `${HAND_PARAM} ${anyDown ? '按下' : '抬起'}`;
  }

  const labels = [...activeKeys.keys()].map(keyLabel);
  activeKeysEl.textContent = labels.length ? labels.join(' + ') : '无';
}

function setKey(code, down) {
  if (!typingActive || !keySide(code)) return;
  if (down) {
    if (!activeKeys.has(code)) showBubble(code);
    activeKeys.set(code, keySide(code));
  } else {
    activeKeys.delete(code);
  }
  refreshHands();
}

function setMouseButton(button, down) {
  if (!typingActive) return;
  if (button === 'left' || button === 'right') {
    buttonTargets[button] = down;
  }
}

function setPointerNormalized(x, y) {
  if (!typingActive) return;
  mouseTarget.x = Math.max(0, Math.min(1, x));
  mouseTarget.y = Math.max(0, Math.min(1, y));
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
  mouseState.textContent = `${mouseSmooth.x.toFixed(2)}, ${mouseSmooth.y.toFixed(2)}`;
}

function normalizedName(value) {
  return String(value || '').replace(/[\r\n\t]/g, '').trim().slice(0, 12) || '小橘';
}

function setName(value) {
  const next = normalizedName(value);
  nameInput.value = next;
  catName.textContent = next;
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
    app.stage.addChild(model);
    model.anchor.set(0.5, 0.5);
    model.interactive = true;
    model.cursor = 'pointer';
    model.on('pointertap', () => model.motion('CAT_motion', 1));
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
    paramState.textContent = `${hasHand ? '爪部参数已连接' : '缺少爪部参数'} · ${hasEyeFollow ? '视线已连接' : '视线降级'}`;
    setStatus('模型已就绪', 'ready');
  } catch (error) {
    console.error(error);
    setStatus('模型加载失败', 'error');
    paramState.textContent = String(error?.message || error);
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

  if (background) {
    background.width = viewportWidth;
    background.height = viewportHeight;
    background.position.set((width - viewportWidth) * 0.5, (height - viewportHeight) * 0.5);
  }

  model.scale.set(scale);
  model.position.set(width * 0.5, height * 0.5);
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

  nameInput.addEventListener('input', () => {
    catName.textContent = normalizedName(nameInput.value);
  });

  swatches.forEach((button) => button.addEventListener('click', () => loadModel(button.dataset.model)));

  actionButtons.forEach((button) => {
    button.addEventListener('click', () => {
      if (!model) return;
      if (button.dataset.motion) model.motion('CAT_motion', Number(button.dataset.motion));
      if (button.dataset.expression) model.expression(Number(button.dataset.expression));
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
    getState: () => ({
      ready: Boolean(model),
      model: currentModelName,
      modelSize: model ? { width: model.width, height: model.height } : null,
      stageChildren: app?.stage.children.length ?? 0,
      updateListeners: model?.internalModel?.listenerCount?.('beforeModelUpdate') ?? null,
      activeKeys: [...activeKeys.keys()],
      mouse: { ...mouseSmooth },
      applied: lastApplied ? { ...lastApplied } : null,
      parameters: lastParameters ? { ...lastParameters } : null
    })
  };

  await loadModel('orange');
  if (!typingActive) app.ticker.stop();
}

init().catch((error) => {
  console.error(error);
  setStatus('初始化失败', 'error');
  paramState.textContent = String(error?.message || error);
});
