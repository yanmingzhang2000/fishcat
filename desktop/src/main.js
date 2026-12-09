// ============ 摸鱼喵 main.js v6（P0：引导+关系动作+多屏适配） ============
const dbgEl = document.getElementById('dbg');
function setDbg(t) { if (dbgEl) dbgEl.textContent = t; }

let invoke = null, listen = null;
try {
  invoke = window.__TAURI__.core.invoke;
  listen = window.__TAURI__.event.listen;
} catch (e) { setDbg('TAURI ERR: ' + e.message); }

const cv = document.getElementById('scene');
const ctx = cv.getContext('2d');
let W = innerWidth, H = innerHeight;
cv.width = W; cv.height = H;
function resize() {
  W = cv.width = innerWidth; H = cv.height = innerHeight;
  cat.y = clampDragY(cat.y);
  cat.x = clampX(cat.x);
  if (onboardingStep >= 0) syncOnboardingUI();
  setTimeout(() => refreshPointerState(lastMouse.x, lastMouse.y), 0);
}

const GROUND_PAD = 78;
const S = 6;
let sizeScale = 1;

// 皮肤调色板（默认橘猫，可被皮肤包覆盖）
const C = {
  body: '#f5a742', stripe: '#e08a2e', light: '#ffd28a',
  pink: '#ff9eb5', eye: '#2b1c10', white: '#fff8ee', dark: '#3a2a1a'
};

const cat = {
  x: Math.round(innerWidth * 0.5), y: 0, dir: 1,
  pose: 'sit', poseT: 0, target: null,
  blink: false, blinkT: 1500,
  bubble: null, bubbleT: 0,
  happy: 0, dodgeT: 0, danceEnd: 0, eatEnd: 0,
  stretchEnd: 0, peekUntil: 0,
  reactKind: '', reactStart: 0, reactEnd: 0, spinEnd: 0,
  walkTimer: 8000 + Math.random() * 8000,
};
cat.y = H - GROUND_PAD;

const stats = { hunger: 80, mood: 70 };
const BOND_LEVELS = [0, 4, 10, 20, 35, 55, 80, 115, 155, 200];
const BOND_NAMES = ['初见', '认得你', '会蹭手', '小跟班', '默契搭子', '贴贴搭档', '死党', '守护猫', '灵魂搭子', '家人猫'];
const BOND_UNLOCKS = [
  { level: 0, name: '眨眼与摇尾巴', hint: '待机时会眨眼、甩尾巴' },
  { level: 1, name: '爱心蹭蹭', hint: '摸摸时会冒出爱心' },
  { level: 2, name: '探头偷看', hint: '摸鱼时会探头看看你' },
  { level: 3, name: '小跟班散步', hint: '散步时会朝鼠标靠近' },
  { level: 4, name: '键盘点头', hint: '你打字时会在旁边轻轻点头' },
  { level: 5, name: '伸懒腰迎接', hint: '你回来时会伸个懒腰' },
  { level: 6, name: '开心转圈舞', hint: '休息时会主动跳一小段' },
  { level: 7, name: '跑来找你', hint: '久别回来会跑到鼠标附近' },
  { level: 8, name: '贴贴呼噜', hint: '休息时会靠近并冒出爱心' },
  { level: 9, name: '家人猫默契', hint: '全部默契动作已解锁' },
];
const companion = {
  firstSeen: Date.now(),
  lastSeen: Date.now(),
  totalActiveMs: 0,
  today: '',
  todayActiveMs: 0,
  interactions: 0,
  bond: 0,
  quietUntil: 0,
  onboardingDone: false,
};
let companionGapMs = 0;
let pendingGreetingAt = 0;
let awaySince = 0;
let lastMouse = { x: W / 2, y: H / 2 };
let lastUserActivity = performance.now();
let lastTyping = 0;
let fgMode = 'normal';
let curMode = 'normal';
let quietSettled = false;
let attentionNext = 0;
let fishNext = 0;
let freqMult = 1;              // 互动频率倍率：2=安静 1=正常 0.5=戏精
let currentSkinId = 'orange';
const skinsCache = {};         // id -> skin value
let screenLayout = { x: 0, y: 0, width: W, height: H, scale: window.devicePixelRatio || 1 };
let primaryMonitor = null;
let screenLayoutReady = false;
let onboardingStep = -1;
let onboardingEl = null;
let lastOnboardingUi = 0;

let overCatNow = false;
let uiPinned = false;
let clickThroughEnabled = true;
let petting = false, petMoves = 0, moving = false, dragStart = null;
let petStartedAt = 0, petLastPoint = null;
const petFx = {
  active: false, demo: false, zone: '', previousZone: '',
  startAt: 0, contactAt: 0, lastMoveAt: 0, releaseAt: 0, releaseZone: '',
  pointerX: 0, pointerY: 0, strokeDir: 0, strokeEnergy: 0, strokeX: 0, strokeY: 0, purr: 0,
  lastGainAt: 0, lastParticleAt: 0, demoUntil: 0, spoke: false,
};

// 逗猫棒是一段完整行为：手、棒尖、猫眼、头和爪子共用同一套实时坐标。
const WAND_PLAY_MS = 15000;
const wandPlay = {
  active: false,
  startAt: 0,
  endAt: 0,
  homeX: 0,
  homeY: 0,
  side: 1,
  contactPulseAt: 0,
};

function wpClamp01(v) { return Math.max(0, Math.min(1, v)); }
function wpLerp(a, b, k) { return a + (b - a) * k; }
function wpEaseInOut(v) { const k = wpClamp01(v); return k * k * (3 - 2 * k); }
function wpEaseOut(v) { const k = wpClamp01(v); return 1 - Math.pow(1 - k, 3); }
function wpSeg(v, a, b) { return wpClamp01((v - a) / Math.max(0.0001, b - a)); }

let pendingPokeTimer = 0;
let bowl = null, feedPhase = 0, feedStandX = null;
let feedPhaseStartedAt = 0, feedCooldownUntil = 0, pendingFeed = false;
let turnedUntil = 0, whineUntil = 0, lastWhine = 0;
let manualSleep = false;
let lastFrame = performance.now();
let lastSettingsUi = 0;

addEventListener('resize', () => {
  resize();
  if (screenLayoutReady) syncScreenLayout(false);
});

const hearts = [];
function spawnParticle(x, y, txt) { hearts.push({ x, y, vy: -0.8, life: 1, txt }); }
function say(text, dur) { cat.bubbleT = dur || 1800; cat.bubble = text; }
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

function clampX(x) { return Math.max(70, Math.min(W - 70, x)); }
function clampDragY(y) { return Math.max(150, Math.min(H - GROUND_PAD, y)); }
// 把屏幕坐标反算到猫的本地坐标，命中区域会跟着朝向、大小和探头姿势走。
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
  // 头部：耳朵、额头、脸颊；只有脸的下半部算下巴。
  if (p.x >= 0.6 && p.x <= 9.6 && p.y >= -17.3 && p.y <= -6.5) {
    if (p.y >= -9.45 && p.x >= 2.8) return 'chin';
    return 'head';
  }

  // 前爪单独收窄，避免原来的爪区覆盖大半肚皮。
  if (p.x >= 1.0 && p.x <= 5.2 && p.y >= -2.8 && p.y <= 1.3) return 'paw';
  if (p.x >= -3.3 && p.x <= 6.2 && p.y >= -6.0 && p.y <= 1.1) return 'belly';
  if (p.x >= -7.0 && p.x <= 4.6 && p.y >= -8.5 && p.y <= 1.1) return 'back';

  // 尾巴也沿用“顺毛”反馈，不让鼠标在猫尾巴上突然失去可互动感。
  if (p.x >= -13.6 && p.x <= -7.1 && p.y >= -13.4 && p.y <= -2.4) return 'back';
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
    belly: [2.2, -4.2], paw: [3.1, -1.2],
  };
  const p = points[zone] || points.back;
  return catLocalToScreen(p[0], p[1]);
}

function setPetCursor() {
  // 手背素材加载完成后，猫身上隐藏系统箭头；其余区域仍用系统箭头。
  const handReady = typeof PIXEL_HAND !== 'undefined' && PIXEL_HAND.ready;
  const cursor = (!uiPinned && overCatNow && handReady) ? 'none' : 'default';
  if (cv.style.cursor !== cursor) cv.style.cursor = cursor;
}

// 整屏透明窗口默认穿透；猫猫、菜单或状态面板需要交互时再临时接管鼠标。
function setClickThrough(enabled) {
  enabled = !!enabled;
  if (enabled === clickThroughEnabled) return;
  clickThroughEnabled = enabled;
  if (invoke) invoke('set_click_through', { enabled }).catch(() => {});
}
function refreshPointerState(px, py) {
  const onCat = !!(petting || moving || overCat(px, py));
  overCatNow = onCat;
  setClickThrough(!(uiPinned || onCat));
  setPetCursor();
}
function setUiPinned(on) {
  uiPinned = !!on;
  refreshPointerState(lastMouse.x, lastMouse.y);
}
function restorePointerState() {
  const menuOpen = document.getElementById('catmenu')?.style.display === 'block';
  const panelOpen = !!(catCard && catCard.style.display === 'block');
  const guideOpen = !!(onboardingEl && onboardingEl.style.display === 'block');
  setUiPinned(menuOpen || panelOpen || guideOpen);
}

function localizeMouse(x, y) {
  if (!screenLayoutReady) {
    const fallback = window.devicePixelRatio || 1;
    return { x: x / fallback, y: y / fallback };
  }
  const scale = screenLayout.scale || window.devicePixelRatio || 1;
  return { x: (x - screenLayout.x) / scale, y: (y - screenLayout.y) / scale };
}

async function syncScreenLayout(fit) {
  if (!invoke) return screenLayout;
  try {
    const layout = await invoke(fit ? 'fit_screens' : 'get_screen_layout');
    if (!layout) return screenLayout;
    screenLayout = {
      x: Number(layout.x) || 0,
      y: Number(layout.y) || 0,
      width: Number(layout.width) || innerWidth,
      height: Number(layout.height) || innerHeight,
      scale: Number(layout.scale) > 0 ? Number(layout.scale) : (window.devicePixelRatio || 1),
    };
    screenLayoutReady = true;
    cat.x = clampX(cat.x);
    cat.y = clampDragY(cat.y);
    if (onboardingStep >= 0) syncOnboardingUI();
    refreshPointerState(lastMouse.x, lastMouse.y);
  } catch (e) { /* 窗口布局不可用时保持当前坐标 */ }
  return screenLayout;
}

async function syncPrimaryMonitor() {
  if (!invoke || !screenLayoutReady) return primaryMonitor;
  try {
    const m = await invoke('get_primary_monitor_layout');
    if (m) {
      primaryMonitor = {
        x: Number(m.x) || 0,
        y: Number(m.y) || 0,
        width: Number(m.width) || screenLayout.width,
        height: Number(m.height) || screenLayout.height,
      };
    }
  } catch (e) { /* 旧版本或平台不支持时使用虚拟桌面中心 */ }
  return primaryMonitor;
}

function primaryHome() {
  if (!primaryMonitor) return { x: clampX(W / 2), y: H - GROUND_PAD };
  const scale = screenLayout.scale || window.devicePixelRatio || 1;
  const left = (primaryMonitor.x - screenLayout.x) / scale;
  const top = (primaryMonitor.y - screenLayout.y) / scale;
  const width = primaryMonitor.width / scale;
  const height = primaryMonitor.height / scale;
  const margin = Math.max(96, Math.min(180, width * 0.09));
  return {
    x: clampX(left + width - margin),
    y: clampDragY(top + height - GROUND_PAD),
  };
}

function isInsidePrimaryMonitor(x, y) {
  if (!primaryMonitor) return true;
  const scale = screenLayout.scale || window.devicePixelRatio || 1;
  const left = (primaryMonitor.x - screenLayout.x) / scale;
  const top = (primaryMonitor.y - screenLayout.y) / scale;
  const right = left + primaryMonitor.width / scale;
  const bottom = top + primaryMonitor.height / scale;
  const pad = 28;
  return x >= left - pad && x <= right + pad && y >= top - pad && y <= bottom + pad;
}

function summonCat() {
  const offset = lastMouse.x > W / 2 ? -105 : 105;
  cat.x = clampX(lastMouse.x + offset);
  cat.y = clampDragY(lastMouse.y + 26);
  cat.target = null;
  cat.dir = lastMouse.x >= cat.x ? 1 : -1;
  setPose('stretch');
  cat.stretchEnd = performance.now() + 1200;
  cat.happy = 1100;
  say('我在这儿！', 1800);
  spawnParticle(cat.x, cat.y - 112, '♥');
  saveNow();
}

// ============ 文案 ============
const T = {
  poke: ['喵？', '干嘛呀', '(=ↀωↀ=)', '喵呜~', '别戳了啦', '想我了？'],
  attention: ['在忙吗？', '摸鱼时间到！', '陪我玩会儿嘛', '你好久没看我了…', '(=ＴェＴ=)'],
  tease: ['在摸鱼？我看见了哦', '别刷啦，猫都看饿了', '这个有猫好看吗', '工作五分钟，摸鱼一整天喵'],
  hungry: ['好饿…', '饭！饭！', '肚子在叫…', '饿到不想动'],
  danceOk: ['喵呜~♪', '看我的！', '律动摸鱼版'],
  danceNo: ['没心情跳…先摸摸我'],
  hungryNo: ['饿到跳不动了，先投喂！'],
  eatDone: ['好吃！', '还想吃', '谢谢投喂喵~'],
  full: ['吃不下啦…肚子圆圆的'],
  ignored: ['哼！不理你'],
  skinOk: ['新皮肤，喵！', '换装完毕！', '今天也是好看的猫'],
  sizeLines: { s: '变小了喵', m: '恢复标准', l: '变大啦！' },
};

const ACTION_LINES = {
  head: ['头顶最舒服…呼噜', '眼睛都睁不开了', '再摸一会儿嘛'],
  chin: ['下巴这里…咕噜咕噜', '抬起来给你挠', '嗯…就这里'],
  brush: ['顺着毛摸摸', '今天也很蓬松', '背上一整条都酥了'],
  paw: ['爪爪轻轻按一下', '肉垫只给你碰', '喵…痒痒的'],
  wand: ['抓到了！', '再高一点！', '逗猫棒！！'],
  highfive: ['啪！击掌', '喵爪对上了', '默契满分'],
  stretch: ['伸个大大的懒腰', '骨头都舒展开了'],
  spin: ['转一圈！', '喵喵回旋', '看我的！'],
};

// ============ 皮肤 ============
function syncThemeVars() {
  const rs = document.documentElement.style;
  rs.setProperty('--cat-bg', C.white);
  rs.setProperty('--cat-accent', C.stripe);
  rs.setProperty('--cat-hover', C.body);
  rs.setProperty('--cat-text', C.eye);
}

function applySkin(id, silent) {
  const v = skinsCache[id];
  if (!v || !v.colors) return;
  const c = v.colors;
  if (c.body) C.body = c.body;
  if (c.stripe) C.stripe = c.stripe;
  if (c.light) C.light = c.light;
  if (c.pink) C.pink = c.pink;
  if (c.eye) C.eye = c.eye;
  if (c.white) C.white = c.white;
  currentSkinId = id;
  syncThemeVars();
  if (!silent) { say(pick(T.skinOk)); spawnParticle(cat.x, cat.y - 110, '✨'); saveNow(); }
}

// ============ 首次使用轻引导 ============
const ONBOARDING_STEPS = [
  { title: '先点我一下', body: '左键点我，我会喵一声回应你。以后我就住在桌面角落陪你。' },
  { title: '按住摸一摸', body: '按住我左右移动是摸摸。拖远一点，就能把我搬到别处。' },
  { title: '右键和我玩', body: '右键打开「撸一下」，双击我打开小猫卡片。找不到我时，点托盘里的「叫猫回来」。' },
];

function buildOnboarding() {
  if (onboardingEl) return;
  onboardingEl = document.createElement('div');
  onboardingEl.id = 'onboarding';
  onboardingEl.setAttribute('role', 'dialog');
  onboardingEl.innerHTML =
    '<div class="ob-kicker"><span id="obStep">1 / 3</span><span>第一次见面</span></div>' +
    '<div class="ob-title" id="obTitle"></div>' +
    '<div class="ob-body" id="obBody"></div>' +
    '<div class="ob-dots" id="obDots"></div>' +
    '<div class="ob-actions"><button id="obSkip">跳过</button><button id="obNext">下一步</button></div>';
  document.body.appendChild(onboardingEl);
  onboardingEl.addEventListener('pointerdown', (e) => e.stopPropagation());
  onboardingEl.querySelector('#obNext').addEventListener('click', () => advanceOnboarding());
  onboardingEl.querySelector('#obSkip').addEventListener('click', () => finishOnboarding(true));
}

function syncOnboardingUI() {
  if (!onboardingEl || onboardingStep < 0) return;
  const step = ONBOARDING_STEPS[onboardingStep];
  const dotHtml = ONBOARDING_STEPS.map((_, i) => '<i class="ob-dot' + (i === onboardingStep ? ' on' : '') + '"></i>').join('');
  onboardingEl.querySelector('#obStep').textContent = (onboardingStep + 1) + ' / ' + ONBOARDING_STEPS.length;
  onboardingEl.querySelector('#obTitle').textContent = step.title;
  onboardingEl.querySelector('#obBody').textContent = step.body;
  onboardingEl.querySelector('#obDots').innerHTML = dotHtml;
  onboardingEl.querySelector('#obNext').textContent = onboardingStep === ONBOARDING_STEPS.length - 1 ? '开始摸鱼' : '下一步';
  const panelW = onboardingEl.offsetWidth || 284;
  const panelH = onboardingEl.offsetHeight || 184;
  const left = Math.max(12, Math.min(W - panelW - 12, cat.x + 92));
  const top = Math.max(18, Math.min(H - panelH - 18, cat.y - 245));
  onboardingEl.style.left = left + 'px';
  onboardingEl.style.top = top + 'px';
}

function startOnboarding() {
  if (companion.onboardingDone) return;
  if (!onboardingEl) buildOnboarding();
  onboardingStep = 0;
  onboardingEl.style.display = 'block';
  syncOnboardingUI();
  setUiPinned(true);
}

function advanceOnboarding() {
  if (onboardingStep < 0) return;
  if (onboardingStep >= ONBOARDING_STEPS.length - 1) {
    finishOnboarding(false);
    return;
  }
  onboardingStep++;
  syncOnboardingUI();
}

function finishOnboarding(skipped) {
  if (onboardingStep < 0) return;
  onboardingStep = -1;
  companion.onboardingDone = true;
  if (onboardingEl) onboardingEl.style.display = 'none';
  saveNow();
  restorePointerState();
  if (skipped) say('好，想我时点一下就行', 1800);
}

// ============ 关系与设置 ============
function dateKey(d) {
  const x = d || new Date();
  return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
}
function syncCompanionDate() {
  const today = dateKey();
  if (companion.today !== today) {
    if (companion.today) companion.todayActiveMs = 0;
    companion.today = today;
  }
}
function companionDay() {
  const a = new Date(companion.firstSeen || Date.now());
  const b = new Date();
  a.setHours(0, 0, 0, 0); b.setHours(0, 0, 0, 0);
  return Math.max(1, Math.floor((b - a) / 86400000) + 1);
}
function bondLevel() {
  let level = 0;
  for (let i = 1; i < BOND_LEVELS.length; i++) {
    if (companion.bond >= BOND_LEVELS[i]) level = i;
  }
  return level;
}
function bondUnlock(level) { return BOND_UNLOCKS[Math.max(0, Math.min(level, BOND_UNLOCKS.length - 1))]; }
function bondLevelMessage(level) {
  const unlock = bondUnlock(level);
  return '亲密度 Lv.' + (level + 1) + ' · ' + BOND_NAMES[level] + ' · 解锁「' + unlock.name + '」';
}
function demonstrateBondUnlock(level, now) {
  if (curMode === 'quiet' || curMode === 'away' || feedPhase || cat.pose === 'sleep') return;
  cat.happy = Math.max(cat.happy, 900);
  if (level === 1) {
    spawnParticle(cat.x - 22, cat.y - 110, '♥');
    spawnParticle(cat.x + 18, cat.y - 126, '♥');
  } else if (level === 2) {
    setPose('peek');
    cat.peekUntil = now + 2200;
  } else if (level === 3) {
    walkTo(lastMouse.x + (Math.random() * 80 - 40));
  } else if (level === 5) {
    setPose('stretch');
    cat.stretchEnd = now + 1300;
  } else if (level === 6) {
    if (stats.hunger >= 15 && stats.mood >= 40) {
      setPose('dance');
      cat.danceEnd = now + 2200;
    }
  } else if (level === 7) {
    walkTo(lastMouse.x);
  } else if (level >= 8) {
    spawnParticle(cat.x - 24, cat.y - 110, '♥');
    spawnParticle(cat.x + 24, cat.y - 126, '♥');
    spawnParticle(cat.x, cat.y - 145, '✨');
  }
}

function addBond(amount) {
  const before = bondLevel();
  companion.bond = Math.max(0, companion.bond + amount);
  const after = bondLevel();
  if (after > before && curMode !== 'quiet' && curMode !== 'away') {
    say(bondLevelMessage(after), 3000);
    spawnParticle(cat.x, cat.y - 112, '✨');
    demonstrateBondUnlock(after, performance.now());
  }
  syncCatCardUI();
}
function formatDuration(ms) {
  const mins = Math.floor(Math.max(0, ms || 0) / 60000);
  if (mins < 60) return mins + ' 分钟';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h + ' 小时' + (m ? ' ' + m + ' 分' : '');
}
function modeLabel(mode) {
  return ({ quiet: '专注陪伴', typing: '打字陪伴', fish: '摸鱼时间', rest: '休息中', away: '离开中', normal: '安静陪着' })[mode] || '安静陪着';
}
function quietLeftMin() {
  return Math.max(0, Math.ceil((companion.quietUntil - Date.now()) / 60000));
}
function toggleQuiet() {
  if (companion.quietUntil > Date.now()) companion.quietUntil = 0;
  else companion.quietUntil = Date.now() + 30 * 60000;
  quietSettled = false;
  say(companion.quietUntil ? '好，我安静陪你一会儿' : '我回来啦', 1800);
  saveNow();
  syncCatCardUI();
}

let catCard = null;
function buildCatCard() {
  catCard = document.createElement('div');
  catCard.id = 'catcard';
  catCard.innerHTML =
    '<div class="card-head">' +
      '<div><span class="card-kicker">FISHCAT · 轻打卡</span><h3>小猫卡片</h3></div>' +
      '<button id="catCardClose" class="card-close" aria-label="收起卡片">×</button>' +
    '</div>' +
    '<div class="card-hello"><b>今天也见到你了</b><span>已陪伴 <strong id="spToday">0 分钟</strong></span></div>' +
    '<div class="sp-status">' +
      '<div><span>现在</span><b id="spMode">--</b></div>' +
      '<div><span>陪伴</span><b id="spDays">第 1 天</b></div>' +
      '<div><span>亲密度</span><b id="spBond">Lv.1 初见</b></div>' +
    '</div>' +
    '<div class="sp-meter"><i id="spBondFill"></i></div>' +
    '<div class="sp-row sp-vitals"><span id="spVitals">饱食 80% · 心情 70%</span></div>' +
    '<div class="card-section">' +
      '<div class="card-section-title">外观</div>' +
      '<div class="sp-row"><span>大小</span><div id="sizeSeg">' +
        '<span class="opt" data-v="0.75">小</span>' +
        '<span class="opt" data-v="1">标准</span>' +
        '<span class="opt" data-v="1.5">大</span></div></div>' +
      '<div class="sp-row"><span>皮肤</span><select id="skinSelect" class="skin-select" aria-label="选择皮肤"></select></div>' +
      '<button id="fitBtn" class="sp-action">重新适配屏幕</button>' +
    '</div>' +
    '<details class="sp-book" id="unlockBook"><summary><span>关系动作</span><b id="spUnlock">--</b></summary><div id="unlockList" class="sp-book-list"></div></details>' +
    '<details class="card-settings"><summary>更多设置</summary>' +
      '<div class="sp-row"><span>互动频率</span><div id="freqSeg">' +
        '<span class="opt" data-v="2">安静</span>' +
        '<span class="opt" data-v="1">正常</span>' +
        '<span class="opt" data-v="0.5">戏精</span></div></div>' +
      '<div class="sp-row"><button id="quietBtn" class="sp-action">安静 30 分钟</button></div>' +
      '<div class="sp-row"><label><input type="checkbox" id="autoChk"> 开机自启</label></div>' +
    '</details>' +
    '<div class="card-footer"><button id="setClose" class="card-done">收好卡片</button><button id="quitBtn" class="card-quit">退出 FishCat</button></div>';
  document.body.appendChild(catCard);
  catCard.addEventListener('pointerdown', (e) => e.stopPropagation());
  catCard.querySelector('#catCardClose').addEventListener('click', closeCatCard);
  catCard.querySelector('#setClose').addEventListener('click', closeCatCard);
  catCard.querySelector('#quietBtn').addEventListener('click', toggleQuiet);
  catCard.querySelectorAll('#sizeSeg .opt').forEach((el) => {
    el.addEventListener('click', () => {
      setSize(parseFloat(el.dataset.v), parseFloat(el.dataset.v) < 1 ? 's' : parseFloat(el.dataset.v) > 1 ? 'l' : 'm');
      syncSizeUI();
    });
  });
  catCard.querySelector('#skinSelect').addEventListener('change', (ev) => {
    applySkin(ev.target.value);
  });
  catCard.querySelector('#fitBtn').addEventListener('click', fitScreensAndReturnHome);
  catCard.querySelectorAll('#freqSeg .opt').forEach((el) => {
    el.addEventListener('click', () => {
      freqMult = parseFloat(el.dataset.v);
      syncFreqUI();
      saveNow();
    });
  });
  catCard.querySelector('#autoChk').addEventListener('change', (ev) => {
    if (invoke) invoke('set_autostart', { enable: ev.target.checked }).catch(() => {});
  });
  catCard.querySelector('#quitBtn').addEventListener('click', () => {
    if (invoke && confirm('要让小猫回家吗？')) invoke('quit_app').catch(() => {});
  });
}
function populateSkinOptions() {
  if (!catCard) return;
  const select = catCard.querySelector('#skinSelect');
  if (!select) return;
  select.innerHTML = '';
  Object.values(skinsCache).forEach((skin) => {
    if (!skin || !skin.id) return;
    const option = document.createElement('option');
    option.value = skin.id;
    option.textContent = skin.name || skin.id;
    select.appendChild(option);
  });
  select.value = currentSkinId;
}
function syncFreqUI() {
  if (!catCard) return;
  catCard.querySelectorAll('#freqSeg .opt').forEach((el) => {
    el.classList.toggle('on', parseFloat(el.dataset.v) === freqMult);
  });
}
function syncSizeUI() {
  if (!catCard) return;
  catCard.querySelectorAll('#sizeSeg .opt').forEach((el) => {
    el.classList.toggle('on', Math.abs(parseFloat(el.dataset.v) - sizeScale) < 0.01);
  });
}
function syncCatCardUI() {
  if (!catCard) return;
  const level = bondLevel();
  const modeEl = catCard.querySelector('#spMode');
  if (!modeEl) return;
  const manualQuiet = quietLeftMin();
  modeEl.textContent = modeLabel(curMode) + (manualQuiet ? ' · 剩 ' + manualQuiet + ' 分' : '');
  catCard.querySelector('#spDays').textContent = '第 ' + companionDay() + ' 天';
  catCard.querySelector('#spToday').textContent = formatDuration(companion.todayActiveMs);
  catCard.querySelector('#spBond').textContent = 'Lv.' + (level + 1) + ' ' + BOND_NAMES[level];
  const next = level < 9 ? BOND_LEVELS[level + 1] : BOND_LEVELS[9];
  const prev = BOND_LEVELS[level];
  const pct = level >= 9 ? 100 : Math.max(0, Math.min(100, (companion.bond - prev) / Math.max(1, next - prev) * 100));
  catCard.querySelector('#spBondFill').style.width = pct + '%';
  catCard.querySelector('#spVitals').textContent = '饱食 ' + Math.round(stats.hunger) + '% · 心情 ' + Math.round(stats.mood) + '%';
  const unlockedCount = BOND_UNLOCKS.reduce((n, _, i) => n + (level >= i ? 1 : 0), 0);
  const unlockEl = catCard.querySelector('#spUnlock');
  if (unlockEl) unlockEl.textContent = '已解锁 ' + unlockedCount + '/' + BOND_UNLOCKS.length;
  const unlockList = catCard.querySelector('#unlockList');
  if (unlockList && unlockList.dataset.ready !== '1') {
    unlockList.innerHTML = BOND_UNLOCKS.map((u, i) =>
      '<div class="sp-book-item" data-level="' + i + '">' +
        '<div class="sp-book-main"><span>' + u.name + '</span><b>待熟悉</b></div>' +
        '<small>' + u.hint + '</small>' +
      '</div>'
    ).join('');
    unlockList.dataset.ready = '1';
  }
  if (unlockList) {
    unlockList.querySelectorAll('.sp-book-item').forEach((item) => {
      const unlocked = level >= Number(item.dataset.level);
      item.classList.toggle('on', unlocked);
      const state = item.querySelector('b');
      if (state) state.textContent = unlocked ? '已解锁' : '待熟悉';
    });
  }
  catCard.querySelector('#quietBtn').textContent = manualQuiet ? '结束安静陪伴' : '安静 30 分钟';
  syncSizeUI();
}
function positionCatCard() {
  if (!catCard || catCard.style.display !== 'block') return;
  const width = catCard.offsetWidth || 304;
  const height = catCard.offsetHeight || 480;
  let left = cat.x < W / 2 ? cat.x + 92 * sizeScale : cat.x - width - 92 * sizeScale;
  let top = cat.y - height - 24;
  left = Math.max(12, Math.min(W - width - 12, left));
  top = Math.max(12, Math.min(H - height - 12, top));
  catCard.style.left = left + 'px';
  catCard.style.top = top + 'px';
}
async function openCatCard() {
  closeCatMenu();
  if (!catCard) buildCatCard();
  populateSkinOptions();
  syncFreqUI();
  syncCatCardUI();
  catCard.style.display = 'block';
  setUiPinned(true);
  positionCatCard();
  if (invoke) {
    try {
      const on = await invoke('get_autostart');
      catCard.querySelector('#autoChk').checked = !!on;
    } catch (e) { /* ignore */ }
  }
}
function closeCatCard() {
  if (!catCard) return;
  catCard.style.display = 'none';
  restorePointerState();
}

// ============ 行为指令 ============
function setPose(p) { cat.pose = p; cat.poseT = 0; }
function walkTo(x) {
  cat.target = clampX(x);
  if (Math.abs(cat.target - cat.x) > 10) setPose('walk');
}
function saveNow() {
  syncCompanionDate();
  companion.lastSeen = Date.now();
  if (invoke) invoke('save_stats', {
    hunger: stats.hunger, mood: stats.mood,
    cx: cat.x / W, cy: cat.y / H, sz: sizeScale, sk: currentSkinId, fq: freqMult,
    companion: { ...companion },
  }).catch(() => {});
}

function clearFeed() {
  bowl = null;
  feedStandX = null;
  feedPhase = 0;
  pendingFeed = false;
  cat.walkTimer = (8000 + Math.random() * 5000) * freqMult;
}

function placeFood(now) {
  if (stats.hunger > 92) {
    pendingFeed = false;
    say(pick(T.full));
    return;
  }
  cat.y = H - GROUND_PAD;
  cat.target = null;
  const side = cat.dir >= 0 ? 1 : -1;
  const bx = clampX(cat.x + side * 54 * sizeScale);
  const foodDir = bx >= cat.x ? 1 : -1;
  bowl = { x: bx, y: cat.y + 18, t0: 0 };
  feedStandX = clampX(bowl.x - foodDir * 31 * sizeScale);
  feedPhase = 1;
  feedPhaseStartedAt = now;
  cat.walkTimer = 999999;
  walkTo(feedStandX);
}

function feed() {
  if (feedPhase || pendingFeed) return;
  if (stats.hunger > 92) { say(pick(T.full)); return; }
  if (performance.now() < feedCooldownUntil) { say('刚吃完，等一小会儿再喂嘛', 1800); return; }
  if (cat.pose === 'sleep') {
    pendingFeed = true;
    say('呼噜…被饭香弄醒了', 1600);
    wakeFromSleep();
    return;
  }
  placeFood(performance.now());
}

function wakeFromSleep() {
  manualSleep = false;
  setPose('stretch');
  cat.stretchEnd = performance.now() + 1300;
}

function dance() {
  if (cat.pose === 'sleep') { say('（睡眼惺忪）Zzz…'); return; }
  if (feedPhase) { say('先让我把饭吃完嘛'); return; }
  if (stats.hunger < 15) { say(pick(T.hungryNo)); return; }
  if (stats.mood < 40) { say(pick(T.danceNo)); return; }
  setPose('dance');
  cat.danceEnd = performance.now() + 4200;
  say(pick(T.danceOk));
}

function sleepCmd() {
  pendingFeed = false;
  if (feedPhase) clearFeed();
  if (cat.pose !== 'sleep') { manualSleep = true; setPose('sleep'); say('Zzz…', 1500); }
}

function setSize(v, key) {
  sizeScale = v;
  say(T.sizeLines[key] || '');
  saveNow();
  syncSizeUI();
  positionCatCard();
}

async function fitScreensAndReturnHome() {
  await syncScreenLayout(true);
  await syncPrimaryMonitor();
  const home = primaryHome();
  cat.x = home.x;
  cat.y = home.y;
  say('屏幕适配好了', 1800);
  saveNow();
  positionCatCard();
}

// ============ 事件 ============
if (listen) {
  listen('mouse-pos', (e) => {
    const local = localizeMouse(e.payload.x, e.payload.y);
    lastMouse = { x: local.x, y: local.y };
    lastUserActivity = performance.now();
    refreshPointerState(local.x, local.y);
  }).catch((err) => setDbg('listen ERR: ' + err));

  listen('input-activity', (e) => {
    const now = performance.now();
    lastUserActivity = now;
    if (e.payload && e.payload.kind === 'key') lastTyping = now;
    if (cat.pose === 'sleep' && manualSleep) wakeFromSleep();
  }).catch(() => {});

  listen('fg-mode', (e) => { fgMode = e.payload.mode; }).catch(() => {});

  listen('tray-cmd', (e) => {
    const p = e.payload;
    if (p.cmd === 'card') { openCatCard(); return; }
    if (p.cmd === 'fit-screens') {
      fitScreensAndReturnHome();
      return;
    }
    if (p.cmd === 'summon') { summonCat(); return; }
  }).catch(() => {});
}

// ============ 直接交互 ============
function poke() {
  if (cat.pose === 'sleep') { wakeFromSleep(); return; }
  if (stats.hunger < 12) { say('（饿得没心情理你）'); return; }
  if (stats.mood < 30 && Math.random() < 0.5) {
    turnedUntil = performance.now() + 4000;
    cat.dir = lastMouse.x > cat.x ? -1 : 1; // 背对鼠标
    say(pick(T.ignored), 2000);
    return;
  }
  stats.mood = Math.min(100, stats.mood + 1);
  companion.interactions++;
  addBond(0.1);
  cat.happy = 600;
  say(pick(T.poke), 1400);
  spawnParticle(cat.x + (Math.random() * 40 - 20), cat.y - 110, '');
  if (onboardingStep === 0) advanceOnboarding();
}

function dodge(text) {
  const away = lastMouse.x > cat.x ? -1 : 1;
  cat.x = clampX(cat.x + away * 110);
  cat.dir = away;
  cat.dodgeT = 350;
  say(text || '哼！', 1600);
  stats.mood = Math.max(5, stats.mood - 2);
}

function noteFunInteraction(moodGain, bondGain) {
  stats.mood = Math.min(100, stats.mood + moodGain);
  companion.interactions++;
  addBond(bondGain);
  cat.happy = 1400;
  cat.walkTimer = (8000 + Math.random() * 6000) * freqMult;
  saveNow();
}

function releasePetFx(now) {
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
  petFx.strokeX = 0;
  petFx.strokeY = 0;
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
  petFx.strokeX = dx;
  petFx.strokeY = dy;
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

function finishWandPlay(now) {
  if (!wandPlay.active) return;
  wandPlay.active = false;
  wandPlay.endAt = 0;
  petFx.active = false;
  petFx.demo = false;
  setPose('sit');
  cat.happy = 1800;
  cat.dir = (lastMouse.x >= cat.x) ? 1 : -1;
  noteFunInteraction(5.2, 0.55);
  say(pick(['抓够了…舔舔爪子', '呼…这根归我了', '玩累了，靠你一会儿喵']), 2400);
  spawnParticle(cat.x - 22, cat.y - 104 * sizeScale, '♥');
  spawnParticle(cat.x + 24, cat.y - 118 * sizeScale, '✨');
  saveNow();
}

function startWandPlay(now) {
  if (wandPlay.active) return;
  if (feedPhase) { say('先让我把饭吃完嘛', 1500); return; }
  manualSleep = false;
  petting = false;
  moving = false;
  dragStart = null;
  petLastPoint = null;
  petFx.active = false;
  petFx.demo = false;
  cat.target = null;
  cat.dodgeT = 0;
  cat.spinEnd = 0;
  cat.peekUntil = 0;
  cat.walkTimer = 999999;
  wandPlay.active = true;
  wandPlay.startAt = now;
  wandPlay.endAt = now + WAND_PLAY_MS;
  wandPlay.homeX = cat.x;
  wandPlay.homeY = cat.y;
  // 手从离屏幕中心较远的一侧进来，避免在窗口边缘把逗猫棒截断。
  wandPlay.side = cat.x > W * 0.58 ? -1 : 1;
  wandPlay.contactPulseAt = 0;
  cat.dir = wandPlay.side;
  cat.happy = 1600;
  setPose('wand');
  say('盯住了…别跑', 1500);
}

function playCatAction(kind) {
  const now = performance.now();
  if ((kind === 'head' || kind === 'chin' || kind === 'brush' || kind === 'paw' ||
       kind === 'wand' || kind === 'highfive' || kind === 'stretch' || kind === 'spin') && feedPhase) {
    say('先让我把饭吃完嘛', 1500);
    return;
  }

  if (wandPlay.active) {
    if (kind !== 'wand') say('先等我把这根抓住嘛', 1200);
    return;
  }

  if (kind === 'head' || kind === 'chin' || kind === 'brush' || kind === 'paw') {
    const zone = kind === 'brush' ? 'back' : kind;
    startManualPet(zone, kind);
    noteFunInteraction(3.2, 0.3);
    const p = catZoneAnchor(zone);
    spawnParticle(p.x - 10, p.y - 8, '♥');
    spawnParticle(p.x + 16, p.y - 20, kind === 'brush' ? '✨' : '♥');
    say(pick(ACTION_LINES[kind]), 1500);
    return;
  }

  if (kind === 'wand') {
    startWandPlay(now);
    return;
  }

  if (kind === 'highfive') {
    cat.reactKind = 'highfive';
    cat.reactStart = now;
    cat.reactEnd = now + 1000;
    cat.dodgeT = 240;
    noteFunInteraction(4, 0.35);
    spawnParticle(cat.x + 28, cat.y - 120, '✦');
    say(pick(ACTION_LINES.highfive), 1600);
    return;
  }

  if (kind === 'stretch') {
    manualSleep = false;
    setPose('stretch');
    cat.stretchEnd = now + 1500;
    noteFunInteraction(2.5, 0.2);
    say(pick(ACTION_LINES.stretch), 1600);
    return;
  }

  if (kind === 'spin') {
    setPose('sit');
    cat.spinEnd = now + 1350;
    cat.dodgeT = 320;
    noteFunInteraction(4, 0.35);
    spawnParticle(cat.x, cat.y - 138, '♪');
    say(pick(ACTION_LINES.spin), 1600);
    return;
  }

  if (kind === 'feed') feed();
  else if (kind === 'dance') dance();
  else if (kind === 'sleep') sleepCmd();
}

cv.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  if (wandPlay.active) { say('先等我把这根抓住嘛', 1000); return; }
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

  // 轻点也必须结束接触态；否则摸一下就松手时，猫会一直停在“被摸”的姿势。
  releasePetFx(now);

  if (wasMoving) {
    addBond(0.08);
    saveNow();
    if (onboardingStep === 1) advanceOnboarding();
  } else if (movedCat > 0 && !cancelled) {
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
addEventListener('blur', () => finishPointerPet(null, true));

// 右键「撸一下」：高频动作在第一页，完整动作收在第二页。
const CAT_MENU_PAGES = [
  [
    { id: 'head', label: '摸头', tone: 'warm' },
    { id: 'chin', label: '挠下巴', tone: 'warm' },
    { id: 'brush', label: '顺毛', tone: 'warm' },
    { id: 'paw', label: '捏爪爪', tone: 'warm' },
    { id: 'wand', label: '逗猫棒', tone: 'play' },
  ],
  [
    { id: 'feed', label: '投喂', tone: 'play' },
    { id: 'dance', label: '跳舞', tone: 'play' },
    { id: 'sleep', label: '睡觉', tone: 'play' },
    { id: 'highfive', label: '击掌', tone: 'warm' },
    { id: 'stretch', label: '伸懒腰', tone: 'warm' },
    { id: 'spin', label: '转圈', tone: 'play' },
  ],
];
let catActionPage = 0;
const catMenu = document.createElement('div');
catMenu.id = 'catmenu';
catMenu.setAttribute('role', 'menu');
document.body.appendChild(catMenu);

function renderCatMenu(page) {
  catActionPage = page === 1 ? 1 : 0;
  const actions = CAT_MENU_PAGES[catActionPage];
  const keys = actions.map((action) =>
    '<button type="button" class="cm-key ' + action.tone + '" role="menuitem" data-action="' + action.id + '">' +
      '<span>' + action.label + '</span>' +
    '</button>'
  ).join('');
  const nextKey = catActionPage === 0
    ? '<button type="button" class="cm-key cm-next" data-page="1"><span>再玩会儿</span><b>›</b></button>'
    : '';
  const pager = catActionPage === 1
    ? '<button type="button" class="cm-back" data-page="0"><b>‹</b><span>返回</span></button>'
    : '';
  catMenu.innerHTML =
    '<div class="cm-head"><div><span class="cm-kicker">FISHCAT</span><b>' + (catActionPage === 0 ? '撸一下' : '再玩会儿') + '</b></div><span class="cm-count">' + (catActionPage + 1) + '/2</span></div>' +
    '<div class="cm-grid">' + keys + nextKey + '</div>' +
    '<div class="cm-foot' + (pager ? ' has-back' : '') + '">' + pager + '<button type="button" class="cm-hide" data-action="hide">躲起来</button></div>';
}

function closeCatMenu() {
  if (!catMenu || catMenu.style.display === 'none') return;
  catMenu.style.display = 'none';
  catMenu.style.visibility = '';
  restorePointerState();
}

function openCatMenu(x, y) {
  renderCatMenu(0);
  catMenu.style.visibility = 'hidden';
  catMenu.style.display = 'block';
  const width = catMenu.offsetWidth || 244;
  const height = catMenu.offsetHeight || 235;
  let left = x + 10;
  let top = y + 10;
  if (top + height > H - 12) top = y - height - 10;
  left = Math.max(12, Math.min(W - width - 12, left));
  top = Math.max(12, Math.min(H - height - 12, top));
  catMenu.style.left = left + 'px';
  catMenu.style.top = top + 'px';
  catMenu.style.visibility = 'visible';
  setUiPinned(true);
  if (onboardingStep === 2) finishOnboarding(false);
}

cv.addEventListener('contextmenu', (e) => {
  if (!overCat(e.clientX, e.clientY)) return;
  e.preventDefault();
  if (pendingPokeTimer) {
    clearTimeout(pendingPokeTimer);
    pendingPokeTimer = 0;
  }
  openCatMenu(e.clientX, e.clientY);
});

cv.addEventListener('dblclick', (e) => {
  if (!overCat(e.clientX, e.clientY)) return;
  e.preventDefault();
  if (pendingPokeTimer) {
    clearTimeout(pendingPokeTimer);
    pendingPokeTimer = 0;
  }
  petting = false;
  moving = false;
  dragStart = null;
  petLastPoint = null;
  petFx.active = false;
  petFx.demo = false;
  petFx.releaseAt = 0;
  petFx.releaseZone = '';
  refreshPointerState(e.clientX, e.clientY);
  openCatCard();
});

catMenu.addEventListener('click', (e) => {
  const key = e.target.closest('[data-action]');
  if (key) {
    const action = key.dataset.action;
    if (action === 'hide') {
      closeCatMenu();
      if (invoke) invoke('hide_window').catch(() => {});
    } else {
      playCatAction(action);
      closeCatMenu();
    }
    return;
  }
  const pager = e.target.closest('[data-page]');
  if (pager) {
    renderCatMenu(Number(pager.dataset.page));
    const width = catMenu.offsetWidth || 244;
    const height = catMenu.offsetHeight || 235;
    catMenu.style.left = Math.max(12, Math.min(W - width - 12, parseFloat(catMenu.style.left) || 12)) + 'px';
    catMenu.style.top = Math.max(12, Math.min(H - height - 12, parseFloat(catMenu.style.top) || 12)) + 'px';
  }
});

addEventListener('pointerdown', (e) => {
  const inMenu = !!(catMenu && catMenu.contains(e.target));
  const inCard = !!(catCard && catCard.contains(e.target));
  if (!inMenu && catMenu && catMenu.style.display === 'block') closeCatMenu();
  if (!inCard && !inMenu && catCard && catCard.style.display === 'block') closeCatCard();
}, true);

addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  const hadOpenPanel = (catMenu && catMenu.style.display === 'block') || (catCard && catCard.style.display === 'block');
  if (!hadOpenPanel) return;
  e.preventDefault();
  closeCatMenu();
  closeCatCard();
});

catMenu.addEventListener('pointerdown', (e) => e.stopPropagation());
catMenu.addEventListener('contextmenu', (e) => e.preventDefault());

// ============ 绘制 ============
function r(u, v, w, h, c) { ctx.fillStyle = c; ctx.fillRect(u, v, w, h); }
function roundRect(x, y, w, h, rad) {
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}
function ctxText(txt, x, y, color, size) {
  ctx.fillStyle = color;
  ctx.font = (size || 13) + 'px "Microsoft YaHei"';
  ctx.textAlign = 'center';
  ctx.fillText(txt, x, y);
}

function drawEars(hy, lower, relax, perk) {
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
}


// ===== 逗猫棒闭环 v9：原生扁平像素猫 + 单只手 =====
const WP_PIVOT_X = 0.2;
const WP_PIVOT_Y = -4.8;

function wpCatScreenPoint(wf, lx, ly) {
  const sc = S * wf.scale;
  const a = (wf.bodyRoll || 0) * cat.dir;
  const ca = Math.cos(a), sa = Math.sin(a);
  const dx = lx - WP_PIVOT_X, dy = ly - WP_PIVOT_Y;
  const rx = WP_PIVOT_X + dx * ca - dy * sa;
  const ry = WP_PIVOT_Y + dx * sa + dy * ca;
  return {
    x: cat.x + wf.rootDx + cat.dir * (rx - 7) * sc,
    y: cat.y + wf.rootDy + (ry - 1) * sc,
  };
}

function wpCatLocalPoint(wf, sx, sy) {
  const sc = Math.max(0.1, S * wf.scale);
  const rx = cat.dir * (sx - cat.x - wf.rootDx) / sc + 7;
  const ry = (sy - cat.y - wf.rootDy) / sc + 1;
  const a = -(wf.bodyRoll || 0) * cat.dir;
  const ca = Math.cos(a), sa = Math.sin(a);
  const dx = rx - WP_PIVOT_X, dy = ry - WP_PIVOT_Y;
  return {
    x: WP_PIVOT_X + dx * ca - dy * sa,
    y: WP_PIVOT_Y + dx * sa + dy * ca,
  };
}

function getWandPlayFrame(now) {
  const t = Math.max(0, Math.min(WAND_PLAY_MS / 1000, (now - wandPlay.startAt) / 1000));
  const u = sizeScale;
  const side = wandPlay.side;
  const baseX = wandPlay.homeX;
  const baseY = wandPlay.homeY;
  let phase = 'enter';
  let rootDx = 0, rootDy = 0;
  let crouchK = 0, pounceK = 0, lieK = 0, kickK = 0;
  let groomK = 0, settleK = 0, bodyRoll = 0;
  let actorAlpha = 1, propAlpha = 1;
  let holding = false, contactFresh = false, grip = 1;
  let handMotion = 0, handRetreat = 0;
  let tipX = baseX + side * 68 * u;
  let tipY = baseY - 86 * u;
  let tipLocal = null;

  if (t < 0.9) {
    phase = 'enter';
    const p = wpEaseOut(wpSeg(t, 0, 0.9));
    actorAlpha = wpSeg(t, 0.02, 0.16);
    tipX = wpLerp(baseX + side * 174 * u, baseX + side * 68 * u, p);
    tipY = wpLerp(baseY - 18 * u, baseY - 86 * u, p);
    handMotion = 1 - p;
  } else if (t < 2.25) {
    phase = 'tease';
    const p = wpSeg(t, 0.9, 2.25);
    tipX = baseX + side * (60 + Math.sin(p * Math.PI * 3.2) * 24) * u;
    tipY = baseY - (75 + Math.cos(p * Math.PI * 2.1) * 18) * u;
    handMotion = 0.38 + Math.abs(Math.cos(p * Math.PI * 3.2)) * 0.5;
  } else if (t < 3.0) {
    phase = 'stalk';
    const p = wpEaseInOut(wpSeg(t, 2.25, 3.0));
    crouchK = p;
    tipX = baseX + side * (38 + Math.sin(now / 80) * 4) * u;
    tipY = baseY - (38 + Math.sin(now / 112) * 2) * u;
    handMotion = 0.18 + Math.sin(now / 150) * 0.08;
  } else if (t < 3.72) {
    phase = 'pounce';
    const p = wpSeg(t, 3.0, 3.72);
    const e = wpEaseOut(p);
    crouchK = 1 - wpEaseInOut(wpSeg(p, 0, 0.45));
    pounceK = e;
    rootDx = side * 27 * u * e;
    rootDy = -Math.sin(p * Math.PI) * 23 * u;
    tipX = baseX + side * (44 + 25 * e) * u;
    tipY = baseY - (31 + 4 * e) * u;
    handMotion = Math.sin(p * Math.PI);
    contactFresh = p > 0.9;
  } else if (t < 5.2) {
    phase = t < 4.45 ? 'catch' : 'tug';
    const p = wpSeg(t, t < 4.45 ? 3.72 : 4.45, t < 4.45 ? 4.45 : 5.2);
    holding = true;
    pounceK = t < 4.45 ? 1 - p * 0.34 : 0.66;
    crouchK = 0;
    rootDx = side * (27 + Math.sin(p * Math.PI) * 3) * u;
    rootDy = t < 4.45 ? -Math.sin(p * Math.PI) * 4 * u : 0;
    const tug = t < 4.45 ? Math.sin(p * Math.PI) : Math.sin(now / 92) * 0.82;
    tipLocal = {
      x: 7.45 + side * Math.sin(now / 105) * 0.12,
      y: -4.35 - Math.abs(tug) * 0.22,
    };
    handMotion = 0.28 + Math.abs(tug) * 0.44;
    contactFresh = contactFresh || p < 0.12;
  } else if (t < 6.18) {
    phase = 'roll';
    const p = wpSeg(t, 5.2, 6.18);
    const e = wpEaseInOut(p);
    lieK = e;
    pounceK = 1 - e;
    rootDx = side * wpLerp(29, 13, e) * u;
    rootDy = -Math.sin(p * Math.PI) * 3.5 * u;
    bodyRoll = side * 1.34 * wpEaseOut(p);
    holding = true;
    tipLocal = {
      x: wpLerp(7.45, 5.05, e),
      y: wpLerp(-4.35, -3.9, e),
    };
    handMotion = 0.24 + Math.sin(p * Math.PI) * 0.34;
    contactFresh = p < 0.13;
  } else if (t < 7.3) {
    phase = 'belly';
    lieK = 1;
    rootDx = side * (13 + Math.sin(now / 360) * 1.6) * u;
    bodyRoll = side * (1.34 + Math.sin(now / 480) * 0.022);
    holding = true;
    tipLocal = {
      x: 5.05 + Math.sin(now / 250) * 0.3,
      y: -3.9 + Math.cos(now / 310) * 0.18,
    };
    handMotion = 0.2 + Math.sin(now / 210) * 0.06;
  } else if (t < 8.6) {
    phase = 'kick';
    lieK = 1;
    kickK = wpEaseOut(wpSeg(t, 7.3, 7.7));
    rootDx = side * (13 + Math.sin(now / 120) * 2.0) * u;
    bodyRoll = side * (1.34 + Math.sin(now / 165) * 0.018);
    holding = true;
    tipLocal = {
      x: 4.95 + Math.sin(now / 78) * 0.72,
      y: -3.95 + Math.cos(now / 94) * 0.5,
    };
    handMotion = 0.3 + Math.abs(Math.sin(now / 85)) * 0.45;
  } else if (t < 9.62) {
    phase = 'rollBack';
    const p = wpSeg(t, 8.6, 9.62);
    const e = wpEaseInOut(p);
    lieK = 1;
    kickK = 1 - wpEaseOut(wpSeg(p, 0.62, 1));
    rootDx = side * (13 + Math.sin(p * Math.PI) * 4) * u;
    rootDy = -Math.sin(p * Math.PI) * 4.5 * u;
    bodyRoll = side * wpLerp(1.34, 4.94, e); // 沿背滚一圈，避免回身时从正面折返
    holding = true;
    tipLocal = {
      x: wpLerp(4.95, 5.0, e),
      y: -3.95 + Math.sin(now / 112) * 0.32,
    };
    handMotion = 0.38;
  } else if (t < 10.45) {
    phase = 'belly2';
    lieK = 1;
    kickK = 0.18 + Math.sin(now / 180) * 0.07;
    rootDx = side * (13 + Math.sin(now / 390) * 1.2) * u;
    bodyRoll = -side * (1.34 + Math.sin(now / 510) * 0.018);
    holding = true;
    tipLocal = {
      x: 5.0 + Math.sin(now / 280) * 0.24,
      y: -3.96 + Math.cos(now / 330) * 0.15,
    };
    handMotion = 0.18;
  } else if (t < 11.22) {
    phase = 'release';
    const p = wpSeg(t, 10.45, 11.22);
    const open = wpEaseOut(wpSeg(p, 0, 0.3));
    lieK = 1 - wpEaseInOut(wpSeg(p, 0.12, 0.9));
    kickK = Math.max(0, 0.18 - p * 0.2);
    bodyRoll = -side * 1.34 * (1 - wpEaseInOut(wpSeg(p, 0.08, 0.94)));
    rootDx = side * wpLerp(13, 5, wpEaseInOut(p)) * u;
    holding = p < 0.42;
    grip = 1 - open;
    handRetreat = wpEaseInOut(wpSeg(p, 0.28, 1));
    tipLocal = {
      x: wpLerp(5.0, 7.2, wpEaseOut(p)),
      y: wpLerp(-3.96, -5.0, wpEaseOut(p)),
    };
    propAlpha = 1 - wpEaseInOut(wpSeg(p, 0.58, 1));
    handMotion = Math.sin(p * Math.PI);
    contactFresh = false;
  } else if (t < 11.95) {
    phase = 'recover';
    const p = wpEaseInOut(wpSeg(t, 11.22, 11.95));
    lieK = 1 - p;
    bodyRoll = 0;
    rootDx = side * wpLerp(5, 0, p) * u;
    holding = false;
    grip = 0;
    propAlpha = 0;
    handRetreat = 1;
  } else if (t < 13.5) {
    phase = 'groom';
    groomK = wpEaseInOut(wpSeg(t, 11.95, 12.42));
    propAlpha = 0;
    holding = false;
  } else {
    phase = 'settle';
    groomK = 1 - wpEaseInOut(wpSeg(t, 13.5, 14.45));
    settleK = wpEaseInOut(wpSeg(t, 13.5, 14.65));
    propAlpha = 0;
    holding = false;
  }

  const wf = {
    t, phase, side, scale: u,
    rootDx, rootDy, crouchK, pounceK, lieK, kickK, groomK, settleK,
    bodyRoll, actorAlpha, propAlpha, holding, contactFresh, grip, handMotion, handRetreat,
    tipX, tipY,
  };
  if (tipLocal) {
    const p = wpCatScreenPoint(wf, tipLocal.x, tipLocal.y);
    wf.tipX = p.x;
    wf.tipY = p.y;
  }
  wf.gripLocal = wpCatLocalPoint(wf, wf.tipX, wf.tipY);

  const handBob = Math.sin(now / 126 + side * 0.8) * (2.2 + handMotion * 4.2) * u;
  wf.handX = wf.tipX + side * (86 + handMotion * 6 + handRetreat * 146) * u;
  wf.handY = wf.tipY - (50 + handMotion * 7) * u + handBob + handRetreat * 32 * u;
  wf.wristX = wf.handX - side * (12 + handMotion * 2) * u;
  wf.wristY = wf.handY + 7 * u;
  wf.shoulderX = side > 0 ? W + 24 : -24;
  wf.shoulderY = Math.max(66, Math.min(H - GROUND_PAD - 36, baseY - 150 * u + handMotion * 7 * u));
  wf.rodEndX = wf.handX + (wf.tipX - wf.handX) * 0.66;
  wf.rodEndY = wf.handY + (wf.tipY - wf.handY) * 0.66;
  wf.palmAngle = Math.atan2(wf.rodEndY - wf.handY, wf.rodEndX - wf.handX);
  const rdx = wf.tipX - wf.rodEndX, rdy = wf.tipY - wf.rodEndY;
  const rlen = Math.max(1, Math.hypot(rdx, rdy));
  const bend = Math.sin(now / 165) * 4.5 * u + handMotion * 3.2 * u;
  wf.ctrlX = (wf.rodEndX + wf.tipX) / 2 - rdy / rlen * bend;
  wf.ctrlY = (wf.rodEndY + wf.tipY) / 2 + rdx / rlen * bend;
  return wf;
}

function wpLocalSeg(x1, y1, x2, y2, width, color) {
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.max(0.01, Math.hypot(dx, dy));
  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(Math.atan2(dy, dx));
  r(-width * 0.12, -width / 2, len + width * 0.24, width, color);
  ctx.restore();
}

function wpScreenSeg(x1, y1, x2, y2, width, color) {
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.max(0.01, Math.hypot(dx, dy));
  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(Math.atan2(dy, dx));
  r(-width * 0.12, -width / 2, len + width * 0.24, width, color);
  ctx.restore();
}

function drawWandPadLocal(x, y, rot, flip, alpha) {
  const padK = alpha == null ? 0 : wpClamp01(alpha);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot || 0);
  ctx.scale(flip ? -1 : 1, 1);
  r(-1.35, -0.92, 2.7, 1.84, C.light);
  r(-0.98, -0.64, 1.96, 1.3, '#ffd7a6');
  if (padK > 0.02) {
    ctx.globalAlpha *= padK;
    r(-0.72, 0.18, 1.44, 0.62, C.pink);
    r(-1.05, -0.62, 0.42, 0.34, C.pink);
    r(-0.23, -0.88, 0.42, 0.34, C.pink);
    r(0.58, -0.7, 0.42, 0.34, C.pink);
  }
  ctx.restore();
}

function drawWandTailLocal(now, wf, hipX, hipY) {
  const wag = Math.sin(now / (wf.crouchK > 0.2 ? 105 : 240)) * (0.5 + wf.crouchK * 0.45);
  const kick = wf.kickK * Math.sin(now / 88);
  for (let i = 0; i < 7; i++) {
    const k = i / 6;
    const x = hipX - 0.7 - i * (1.08 + wag * 0.08) + kick * k * 0.22;
    const y = hipY - i * 1.22 + Math.sin(k * Math.PI) * 0.3 + wag * k * 0.45 - kick * k * 0.16;
    const s = 1.72 - k * 0.18;
    r(x - 0.08, y - 0.08, s + 0.16, s + 0.16, i >= 4 ? C.stripe : C.body);
    if (i === 4 || i === 6) r(x + s * 0.24, y + s * 0.2, s * 0.52, s * 0.24, C.light);
  }
}

function drawWandHeadLocal(now, wf, x, y, tilt, mode) {
  const target = wf.gripLocal || { x: 8, y: -8 };
  const gx = Math.max(-0.4, Math.min(0.4, (target.x - x) * 0.07));
  const gy = Math.max(-0.22, Math.min(0.22, (target.y - y - 1.6) * 0.05));
  const wide = mode === 'wide';
  const closed = mode === 'content' || mode === 'closed';
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt || 0);

  r(-3.75, -4.7, 2.35, 2.9, C.body);
  r(1.35, -4.7, 2.35, 2.9, C.body);
  r(-3.18, -4.12, 1.15, 1.38, C.pink);
  r(1.98, -4.12, 1.15, 1.38, C.pink);

  r(-4.15, -3.0, 8.3, 6.9, C.body);
  r(-3.82, -2.68, 7.64, 1.02, C.stripe);
  r(-3.68, -1.46, 7.36, 4.98, C.body);

  if (closed) {
    r(-2.48 + gx * 0.25, 0.05, 1.8, 0.58, C.eye);
    r(0.68 + gx * 0.25, 0.05, 1.8, 0.58, C.eye);
  } else {
    const eh = wide ? 2.56 : 2.26;
    const ey = wide ? -0.63 : -0.48;
    r(-2.52 + gx, ey + gy, 1.75, eh, C.eye);
    r(0.77 + gx, ey + gy, 1.75, eh, C.eye);
    r(-2.18 + gx, ey + 0.3 + gy, 0.46, 0.58, C.white);
    r(1.11 + gx, ey + 0.3 + gy, 0.46, 0.58, C.white);
  }

  r(-3.5, 1.25, 1.2, 0.82, C.pink);
  r(2.3, 1.25, 1.2, 0.82, C.pink);
  if (wf.phase === 'catch' || wf.phase === 'belly' || wf.phase === 'kick' || wf.phase === 'belly2') {
    r(-0.46, 2.02, 0.92, 0.7, C.pink);
    r(-0.22, 2.33, 0.44, 0.18, '#ff7398');
  }
  ctx.restore();
}

function drawWandHindLegsLocal(now, wf, bodyX, bodyY) {
  const wave = Math.sin(now / 88);
  const lift = wf.lieK * 1.25 + wf.kickK * 1.05;
  const farFoot = {
    x: -4.35 + wave * wf.kickK * 0.42,
    y: 0.08 - lift * 0.8 + wave * wf.kickK * 0.95,
  };
  const nearFoot = {
    x: -1.6 - wave * wf.kickK * 0.5,
    y: 0.02 - lift + wave * wf.kickK * 1.3,
  };
  const farHip = { x: bodyX - 3.25, y: bodyY + 1.4 };
  const nearHip = { x: bodyX - 1.7, y: bodyY + 1.45 };
  wpLocalSeg(farHip.x, farHip.y, farFoot.x, farFoot.y, 2.25, '#df955f');
  drawWandPadLocal(farFoot.x, farFoot.y, Math.atan2(farFoot.y - farHip.y, farFoot.x - farHip.x) + Math.PI / 2, true, wf.lieK * 0.92);
  wpLocalSeg(nearHip.x, nearHip.y, nearFoot.x, nearFoot.y, 2.5, C.body);
  drawWandPadLocal(nearFoot.x, nearFoot.y, Math.atan2(nearFoot.y - nearHip.y, nearFoot.x - nearHip.x) + Math.PI / 2, false, wf.lieK);
}

function drawWandFrontLegsLocal(now, wf, bodyX, bodyY, farOnly) {
  const reach = Math.max(wf.holding ? 1 : 0, wf.pounceK * 0.94);
  const gp = wf.gripLocal || { x: 7.4, y: -4.4 };
  const sway = Math.sin(now / 104) * 0.16 * reach;
  const i = farOnly ? 0 : 1;
  const shoulder = {
    x: bodyX + (farOnly ? 2.55 : 3.52),
    y: bodyY + (farOnly ? 0.02 : 0.28),
  };
  const planted = {
    x: bodyX + (farOnly ? 3.62 : 4.72),
    y: 0.06,
  };
  const target = {
    x: gp.x + (farOnly ? -0.55 : 0.72) + sway,
    y: gp.y + 0.8 + (farOnly ? 0.12 : 0),
  };
  const paw = {
    x: wpLerp(planted.x, target.x, reach),
    y: wpLerp(planted.y, target.y, reach),
  };
  wpLocalSeg(shoulder.x, shoulder.y, paw.x, paw.y, farOnly ? 2.18 : 2.48, farOnly ? '#df955f' : C.body);
  drawWandPadLocal(paw.x, paw.y, Math.atan2(paw.y - shoulder.y, paw.x - shoulder.x) + Math.PI / 2, !farOnly, Math.max(wf.lieK, wf.pounceK * 0.62));
}

function drawWandBodyLocal(now, wf) {
  const breathe = Math.sin(now / 410) * 0.08;
  const crouch = wf.crouchK;
  const pounce = wf.pounceK;
  const bodyX = 0.25 + crouch * 0.28 + pounce * 1.55 + Math.sin(now / 510) * 0.04;
  const bodyY = -5.15 + crouch * 0.72 - pounce * 0.48 + breathe;
  const bodyW = 10.8 + crouch * 0.7;
  const bodyH = 5.75 - crouch * 0.32;
  const headX = bodyX + 4.68 + crouch * 0.25 + pounce * 0.72;
  const headY = bodyY - 6.0 + crouch * 0.38 - pounce * 0.18;

  drawWandTailLocal(now, wf, bodyX - 4.45, bodyY + 1.32);
  drawWandHindLegsLocal(now, wf, bodyX, bodyY);
  drawWandFrontLegsLocal(now, wf, bodyX, bodyY, true);

  r(bodyX - bodyW / 2, bodyY - bodyH / 2, bodyW, bodyH, C.body);
  r(bodyX - bodyW * 0.46, bodyY - bodyH * 0.42, bodyW * 0.92, 0.88, C.light);
  r(bodyX - bodyW * 0.39, bodyY - bodyH * 0.02, 0.78, 2.25, C.stripe);
  r(bodyX + bodyW * 0.24, bodyY - bodyH * 0.06, 0.7, 2.12, C.stripe);

  if (wf.lieK > 0.04) {
    ctx.save();
    ctx.globalAlpha *= wpClamp01(wf.lieK * 1.18);
    r(bodyX - 3.16, bodyY + 0.35, 6.32, 2.22, C.white);
    r(bodyX - 2.75, bodyY + 0.68, 5.5, 1.58, '#fffaf0');
    r(bodyX - 2.18, bodyY + 0.94, 0.66, 0.42, C.pink);
    r(bodyX - 0.56, bodyY + 0.86, 0.58, 0.4, C.pink);
    r(bodyX + 1.07, bodyY + 1.05, 0.54, 0.38, C.pink);
    ctx.restore();
  }

  const eyeMode = wf.phase === 'pounce' || wf.phase === 'catch' || wf.holding ? 'wide' :
    (wf.phase === 'release' || wf.phase === 'recover' ? 'content' : 'look');
  const tilt = (wf.phase === 'stalk' || wf.phase === 'pounce') ? 0.035 : Math.sin(now / 520) * 0.015;
  drawWandHeadLocal(now, wf, headX, headY, tilt - Math.sin(wf.bodyRoll) * 0.08, eyeMode);
  drawWandFrontLegsLocal(now, wf, bodyX, bodyY, false);

  if (wf.groomK > 0.01) {
    const wash = wpEaseInOut(wf.groomK);
    const settle = wf.settleK || 0;
    const lift = wash * (1 - settle * 0.86);
    const lick = Math.max(0, Math.sin(now / 150));
    const shoulder = { x: bodyX + 3.3, y: bodyY - 0.25 };
    const paw = {
      x: wpLerp(bodyX + 4.55, headX - 2.65, lift),
      y: wpLerp(0.0, headY + 5.42 + lick * 0.18, lift),
    };
    wpLocalSeg(shoulder.x, shoulder.y, paw.x, paw.y, 2.42, C.body);
    drawWandPadLocal(paw.x, paw.y, Math.atan2(paw.y - shoulder.y, paw.x - shoulder.x) + Math.PI / 2, false, 0.82 * lift + wf.settleK * 0.1);
    if (lift > 0.35) r(headX + 1.1, headY + 5.22, 0.9, 0.34 + lick * 0.18, C.pink);
  }
}

function drawWandCatWorld(now, wf) {
  const sc = S * wf.scale;
  ctx.save();
  ctx.globalAlpha = wpClamp01(wf.actorAlpha);
  ctx.translate(cat.x + wf.rootDx, cat.y + wf.rootDy);
  ctx.scale(cat.dir * sc, sc);
  ctx.translate(-7, -1);
  ctx.translate(WP_PIVOT_X, WP_PIVOT_Y);
  ctx.rotate(wf.bodyRoll * cat.dir);
  ctx.translate(-WP_PIVOT_X, -WP_PIVOT_Y);
  drawWandBodyLocal(now, wf);
  ctx.restore();
}

function drawWandArm(wf, now) {
  const u = wf.scale;
  const handWobble = Math.sin(now / 135 + wf.side * 0.7) * wf.handMotion * 0.8 * u;
  wpScreenSeg(wf.shoulderX, wf.shoulderY, wf.wristX, wf.wristY + handWobble, 7.2 * u, '#e4a071');
  wpScreenSeg(wf.shoulderX, wf.shoulderY - 1.15 * u, wf.wristX, wf.wristY - 1.05 * u + handWobble, 2.4 * u, '#ffd0a2');
}

function drawWandHandBack(wf, now) {
  const u = wf.scale;
  const open = 1 - wpClamp01(wf.grip);
  const tilt = wf.palmAngle + Math.sin(now / 132) * 0.014 * wf.handMotion;
  drawWandArm(wf, now);
  ctx.save();
  ctx.translate(wf.handX, wf.handY);
  ctx.rotate(tilt);
  ctx.scale(u, u);
  r(-5.2, -4.5, 10.4, 9.0, '#e6a071');
  r(-4.2, -3.55, 7.25, 6.15, '#f5bc8c');
  r(-3.0, -2.7, 3.8, 1.55, '#ffd1a2');
  r(-3.25, 2.45, 5.15, 1.25, '#d98f66');
  if (open > 0.2) r(2.45, -2.8, 1.35, 4.8, '#edae7c');
  ctx.restore();
}

function drawWandHandFront(wf, now) {
  const u = wf.scale;
  const grip = wpClamp01(wf.grip);
  const tilt = wf.palmAngle + Math.sin(now / 132) * 0.014 * wf.handMotion;
  ctx.save();
  ctx.translate(wf.handX, wf.handY);
  ctx.rotate(tilt);
  ctx.scale(u, u);
  if (grip > 0.08) {
    const squeeze = 0.35 * (1 - grip);
    r(1.25, -3.25 - squeeze, 2.65, 1.7, '#f0ae7d');
    r(1.18, -0.15 + squeeze, 2.8, 1.58, '#f0ae7d');
    r(-3.55, 1.55, 3.05, 1.55, '#d88f66');
  } else {
    r(2.0, -4.0, 1.25, 3.05, '#f2b181');
    r(3.3, -3.2, 1.18, 3.25, '#f7bc8d');
    r(4.5, -2.05, 1.08, 2.74, '#e9a574');
    r(-3.6, 1.6, 3.15, 1.5, '#dc956b');
  }
  ctx.restore();
}

function drawWandRod(wf, now) {
  const u = wf.scale;
  const dx = wf.rodEndX - wf.handX;
  const dy = wf.rodEndY - wf.handY;
  const len = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / len, uy = dy / len;
  wpScreenSeg(wf.handX - ux * 3 * u, wf.handY - uy * 3 * u, wf.rodEndX, wf.rodEndY, 4.9 * u, '#6d4327');
  wpScreenSeg(wf.handX, wf.handY, wf.rodEndX - ux * 1.5 * u, wf.rodEndY - uy * 1.5 * u, 2.25 * u, '#b57a49');
  wpScreenSeg(wf.handX + ux * 1.25 * u, wf.handY + uy * 1.25 * u, wf.rodEndX - ux * 5 * u, wf.rodEndY - uy * 5 * u, 0.72 * u, '#e1ad74');
  for (let i = 0; i < 4; i++) {
    const d = (7 + i * 4.8) * u;
    const x = wf.handX + ux * d, y = wf.handY + uy * d;
    wpScreenSeg(x - uy * 2.2 * u, y + ux * 2.2 * u, x + uy * 2.2 * u, y - ux * 2.2 * u, 0.85 * u, '#744a2d');
  }
  ctx.save();
  ctx.translate(wf.rodEndX, wf.rodEndY);
  ctx.rotate(Math.atan2(dy, dx));
  r(-1.7 * u, -1.8 * u, 3.4 * u, 3.6 * u, '#c88752');
  r(-0.8 * u, -1.1 * u, 1.7 * u, 2.2 * u, '#e4b077');
  ctx.restore();
}

function drawWandString(wf, now) {
  const u = wf.scale;
  ctx.lineCap = 'butt';
  ctx.strokeStyle = 'rgba(93,58,34,.9)';
  ctx.lineWidth = 1.2 * u;
  ctx.beginPath();
  ctx.moveTo(wf.rodEndX, wf.rodEndY);
  ctx.quadraticCurveTo(wf.ctrlX, wf.ctrlY, wf.tipX, wf.tipY);
  ctx.stroke();
}

function drawWandLure(wf, now) {
  const u = wf.scale;
  const sway = Math.sin(now / 125) * 0.22 + (wf.phase === 'tease' ? Math.sin(now / 70) * 0.2 : 0);
  ctx.save();
  ctx.translate(wf.tipX, wf.tipY);
  ctx.rotate(sway);
  ctx.scale(u, u);
  r(-1.65, -1.65, 3.3, 3.3, '#f1c457');
  r(-1.0, -1.0, 2.0, 2.0, '#fff1c0');
  const feathers = [
    [-0.48, '#ff739b', 8.4],
    [0.0, '#ef9a3a', 10.0],
    [0.48, '#59c7c7', 7.7],
  ];
  for (let i = 0; i < feathers.length; i++) {
    const a = feathers[i][0];
    const len = feathers[i][2];
    const col = feathers[i][1];
    ctx.save();
    ctx.rotate(a);
    r(-0.8, -1.14, len, 2.28, col);
    r(len * 0.62, -0.62, len * 0.38, 0.64, 'rgba(255,255,255,.42)');
    ctx.restore();
  }
  r(-0.55, -0.55, 1.1, 1.1, '#79502d');
  ctx.restore();
}

function drawWandGripPaws(now, wf) {
  if (!wf.holding || wf.grip <= 0.03) return;
  const u = wf.scale;
  const angle = Math.atan2(wf.tipY - wf.rodEndY, wf.tipX - wf.rodEndX) + Math.PI / 2;
  const spread = (4.2 + (1 - wf.grip) * 4.4) * u;
  const dx = Math.cos(angle) * spread;
  const dy = Math.sin(angle) * spread;
  for (const near of [false, true]) {
    ctx.save();
    ctx.globalAlpha *= wpClamp01(wf.actorAlpha) * wpClamp01(wf.grip * 1.2);
    ctx.translate(wf.tipX + (near ? dx : -dx), wf.tipY + (near ? dy : -dy) + Math.sin(now / 110 + (near ? 1 : 0)) * 0.45 * u);
    ctx.rotate(angle + (near ? 0.08 : -0.08));
    ctx.scale(u, u);
    r(-2.3, -1.55, 4.6, 3.1, near ? C.body : '#df955f');
    r(-1.5, -1.0, 2.85, 1.6, C.light);
    r(-0.42, 0.15, 0.84, 0.55, C.pink);
    ctx.restore();
  }
}

function drawWandPlay(now) {
  if (!wandPlay.active) return;
  const wf = getWandPlayFrame(now);
  if (wf.propAlpha <= 0.005 || wf.phase === 'groom' || wf.phase === 'settle') return;
  ctx.save();
  ctx.globalAlpha = wpClamp01(wf.propAlpha);
  drawWandHandBack(wf, now);
  drawWandRod(wf, now);
  drawWandString(wf, now);
  drawWandHandFront(wf, now);
  drawWandLure(wf, now);
  drawWandGripPaws(now, wf);
  if (wf.contactFresh) {
    const p = wpSeg(wf.t, 3.67, 3.97);
    ctx.globalAlpha *= 0.72 * (1 - p);
    const u = wf.scale;
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.35;
      r(wf.tipX + Math.cos(a) * (7 + p * 13) * u - 1.2 * u,
        wf.tipY + Math.sin(a) * (7 + p * 13) * u - 1.2 * u,
        2.4 * u, 2.4 * u, C.white);
    }
  }
  ctx.restore();
}

function drawCat(now) {
  const t = now / 1000;
  const sc = S * sizeScale;
  const sittingPose = cat.pose === 'sit' || cat.pose === 'peek';
  const pv = getPetVisual(now, sittingPose);
  const bob = cat.pose === 'walk' ? Math.round(Math.sin(t * 6)) : 0;
  const danceJump = cat.pose === 'dance' ? Math.abs(Math.sin(t * 4)) * 10 : 0;
  const dodgeHop = cat.dodgeT > 0 ? -Math.sin((cat.dodgeT / 350) * Math.PI) * 8 : 0;
  const peekOff = cat.pose === 'peek' ? 12 : 0;
  const reactActive = cat.reactEnd > now;
  const reactProgress = reactActive ? Math.max(0, Math.min(1, (now - cat.reactStart) / Math.max(1, cat.reactEnd - cat.reactStart))) : 0;
  const reactHop = reactActive && cat.reactKind === 'highfive'
    ? -Math.sin(reactProgress * Math.PI) * 7
    : 0;
  const spinFlip = cat.spinEnd > now && Math.floor((cat.spinEnd - now) / 140) % 2 === 0 ? -1 : 1;
  const wandFrame = cat.pose === 'wand' && wandPlay.active ? getWandPlayFrame(now) : null;
  const shadowX = cat.x + (wandFrame ? wandFrame.rootDx : 0);
  const shadowY = cat.y + (wandFrame ? wandFrame.rootDy : 0);
  const shadowW = 46 * sizeScale * (wandFrame ? 0.86 + wandFrame.lieK * 0.55 : 1);

  if (cat.pose !== 'peek') {
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.beginPath();
    ctx.ellipse(shadowX, shadowY + 6, shadowW, 9 * sizeScale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(
    cat.x + (wandFrame ? wandFrame.rootDx : 0),
    cat.y + (wandFrame ? wandFrame.rootDy : 0) - bob - danceJump + dodgeHop + reactHop
  );
  ctx.scale(cat.dir * spinFlip * sc, sc);
  ctx.translate(-7 + pv.bodyX, -1 + peekOff + pv.bodyY);

  const blink = cat.blink;
  const tailSway = Math.sin(t * (1.5 + pv.tailSpeed)) * (1 + pv.tailAmp);
  const typingBob = (bondLevel() >= 4 && curMode === 'typing' && cat.pose === 'sit') ? Math.sin(now / 160) * 0.6 : 0;

  if (wandFrame) {
    ctx.restore();
    drawWandCatWorld(now, wandFrame);
    return;
  }

  if (cat.pose === 'sleep') {
    r(-6, -8, 12, 7, C.body);
    r(-6, -9, 10, 2, C.body);
    r(-7, -6, 2, 2, C.body);
    r(2, -11, 7, 6, C.body);
    r(2, -12, 2, 2, C.body); r(6, -12, 2, 2, C.body);
    r(3, -9, 2, 1, C.eye); r(6, -9, 2, 1, C.eye);
    if (Math.floor(t * 1.2) % 2 === 0) ctxText('Z', 4, -14, C.dark, 10 / sc);
    ctx.restore();
    return;
  }

  if (cat.pose === 'stretch') {
    // 伸懒腰：身体压低拉长，前爪前伸
    r(-9, -6, 15, 4, C.body);
    r(4, -12, 7, 6, C.body);
    r(4, -13, 2, 2, C.body); r(8, -13, 2, 2, C.body);
    r(5, -10, 2, 1, C.eye); r(8, -10, 2, 1, C.eye);
    r(9, -7, 4, 2, C.body);
    r(-9, -4, 2, 3, C.body);
    for (let i = 0; i < 4; i++) r(-9 - i * 0.8, -8 + i * 0.8, 2, 2, i >= 2 ? C.stripe : C.body);
    ctx.restore();
    return;
  }

  if (cat.pose !== 'dance') {
    const baseY = (cat.pose === 'walk' ? -8 : -6) - pv.tailLift;
    for (let i = 0; i < 5; i++) {
      r(-8 - i * 0.9 + tailSway * 0.6, baseY - i * 1.5, 2, 2, i >= 3 ? C.stripe : C.body);
    }
  } else {
    r(6, -16 + Math.sin(t * 5) * 2, 3, 5, C.stripe);
  }

  if (cat.pose === 'walk') {
    r(-6, -9, 12, 6, C.body);
    r(-6, -9, 12, 1, C.light);
    r(2, -14, 7, 6, C.body);
    r(2, -15, 2, 2, C.body); r(6, -15, 2, 2, C.body);
    r(3, -14, 1, 1, C.pink);
    if (blink) { r(3, -12, 2, 1, C.eye); r(6, -12, 2, 1, C.eye); }
    else { r(3, -12, 1.5, 2, C.eye); r(6, -12, 1.5, 2, C.eye); }
    const f = Math.floor(t * 5) % 2;
    r(-5 + (f ? 0 : 1), -3, 2, 3, C.body);
    r(-1 + (f ? 1 : 0), -3, 2, 3, C.body);
    r(3, -3, 2, 3, C.stripe);
  } else if (cat.pose === 'eat') {
    r(-6, -7, 12, 5, C.body);
    r(2, -10, 7, 5, C.body);
    r(2, -11, 2, 2, C.body); r(6, -11, 2, 2, C.body);
    r(4, -8, 1.5, 2, C.eye); r(6.5, -8, 2, 1.5, C.eye);
    r(-5, -3, 2, 3, C.body); r(-1, -3, 2, 3, C.body);
    if (Math.floor(t * 6) % 2 === 0) r(5.5, -6, 3, 1, C.pink);
  } else if (cat.pose === 'dance') {
    r(-6, -9, 12, 6, C.body);
    r(-6, -9, 12, 1, C.light);
    r(2, -15, 7, 6, C.body);
    r(2, -16, 2, 2, C.body); r(6, -16, 2, 2, C.body);
    r(3, -13, 2, 1, C.eye); r(6, -13, 2, 1, C.eye);
    r(3, -11, 1, 1, C.pink); r(6, -11, 1, 1, C.pink);
    const arm = Math.sin(t * 5) * 1.5;
    r(0, -18 + arm, 2, 3, C.body);
    r(9, -18 - arm, 2, 3, C.body);
    r(-5, -3, 2, 3, C.body); r(1, -3, 2, 3, C.body);
    if (Math.random() < 0.06) spawnParticle(cat.x + (Math.random() * 80 - 40) * sizeScale, cat.y - 100 * sizeScale, pick(['♪', '✨', '🎶']));
  } else {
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
  }
  ctx.restore();
}

function now2() { return performance.now(); }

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

// 完整手背像素光标：直接使用用户提供的原素材，只调整运行时缩放与手掌落点。
const PIXEL_HAND = {
  img: new Image(),
  mirror: new Image(),
  ready: false,
  failed: false,
  scale: 0.0648,
  anchorX: 900,
  anchorY: 610,
  mirrorAnchorX: 635,
  // 单张开手在运行时完成按压/回弹，不再依赖抓握或按压姿态图片。
  press: 0,
  sway: 0,
  tilt: 0,
  lastAt: 0,
};
function refreshPixelHandReady() {
  PIXEL_HAND.ready = !PIXEL_HAND.failed && PIXEL_HAND.img.naturalWidth > 0 && PIXEL_HAND.mirror.naturalWidth > 0;
  setPetCursor();
}
PIXEL_HAND.img.decoding = 'sync';
PIXEL_HAND.mirror.decoding = 'sync';
PIXEL_HAND.img.onload = refreshPixelHandReady;
PIXEL_HAND.mirror.onload = refreshPixelHandReady;
PIXEL_HAND.img.onerror = () => {
  PIXEL_HAND.failed = true;
  refreshPixelHandReady();
};
PIXEL_HAND.mirror.onerror = PIXEL_HAND.img.onerror;
PIXEL_HAND.img.src = 'assets/pixel-hand-open.png?v=20261209-approved1';
PIXEL_HAND.mirror.src = 'assets/pixel-hand-open-mirror.png?v=20261209-approved1';

function drawPixelHand(now) {
  const demo = petFx.active && petFx.demo;
  if (wandPlay.active || !PIXEL_HAND.ready || (!demo && (!overCatNow || uiPinned))) {
    PIXEL_HAND.press = 0;
    PIXEL_HAND.sway = 0;
    PIXEL_HAND.tilt = 0;
    PIXEL_HAND.lastAt = now;
    return;
  }

  const x = Math.round(demo ? petFx.pointerX : lastMouse.x);
  const y = Math.round(demo ? petFx.pointerY : lastMouse.y);
  const touching = petting || (demo && now >= petFx.contactAt);
  const energy = Math.min(1, petFx.strokeEnergy || 0);
  const stroke = petFx.strokeDir || Math.sin(now / 330);
  const targetPress = touching ? 1 : 0;
  const targetSway = touching ? stroke * (0.35 + energy * 1.35) + Math.sin(now / 84) * 0.2 : 0;
  const targetTilt = touching ? stroke * (0.008 + energy * 0.028) : 0;
  const dt = PIXEL_HAND.lastAt ? Math.min(34, Math.max(0, now - PIXEL_HAND.lastAt)) : 16;
  const pressK = 1 - Math.exp(-dt / (targetPress > PIXEL_HAND.press ? 48 : 92));
  const followK = 1 - Math.exp(-dt / 56);

  PIXEL_HAND.press += (targetPress - PIXEL_HAND.press) * pressK;
  PIXEL_HAND.sway += (targetSway - PIXEL_HAND.sway) * followK;
  PIXEL_HAND.tilt += (targetTilt - PIXEL_HAND.tilt) * followK;
  PIXEL_HAND.lastAt = now;
  if (PIXEL_HAND.press < 0.002) PIXEL_HAND.press = 0;

  const motionX = petFx.strokeX || 0;
  const motionY = petFx.strokeY || 0;
  const motionMag = Math.hypot(motionX, motionY);
  const dirX = motionMag > 0.1 ? motionX / motionMag : 0;
  const dirY = motionMag > 0.1 ? motionY / motionMag : 0;
  const trailX = touching ? -dirX * (3 + energy * 8) : 0;
  const trailY = touching ? -dirY * (3 + energy * 8) : 0;

  const impactAge = petFx.contactAt ? now - petFx.contactAt : 9999;
  if (impactAge >= 0 && impactAge < 420) {
    const t = impactAge / 420;
    const ringR = 10 + t * 22;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.globalAlpha = (1 - t) * 0.7;
    ctx.strokeStyle = C.white;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x, y + 1, ringR, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = (1 - t) * 0.4;
    ctx.strokeStyle = C.pink;
    ctx.beginPath(); ctx.arc(x, y + 1, ringR + 5, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = C.white;
    ctx.globalAlpha = (1 - t) * 0.72;
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + impactAge * 0.004;
      ctx.fillRect(Math.round(x + Math.cos(a) * ringR) - 1, Math.round(y + 1 + Math.sin(a) * ringR) - 1, 2, 2);
    }
    ctx.restore();
  }
  if (PIXEL_HAND.press > 0.03) {
    const pulse = 0.5 + 0.5 * Math.sin(now / 145);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = C.pink;
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.18 + PIXEL_HAND.press * 0.28;
    ctx.beginPath(); ctx.arc(x, y + 1, 20 + pulse * 3, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha *= 0.55;
    ctx.beginPath(); ctx.arc(x, y + 1, 29 + pulse * 4, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  if (touching && motionMag > 0.1 && energy > 0.08) {
    ctx.save();
    const lineBack = 14 + energy * 16;
    ctx.globalAlpha = 0.18 + energy * 0.2;
    ctx.strokeStyle = C.pink;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      const ox = -dirY * i * 5;
      const oy = dirX * i * 5;
      ctx.beginPath();
      ctx.moveTo(x - dirX * lineBack + ox, y - dirY * lineBack + oy);
      ctx.lineTo(x - dirX * (lineBack * 0.45) + ox, y - dirY * (lineBack * 0.45) + oy);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (touching && energy > 0.16) {
    ctx.save();
    ctx.fillStyle = C.white;
    ctx.globalAlpha = 0.3 + energy * 0.4;
    for (let i = 0; i < 6; i++) {
      const a = now / 520 + i * Math.PI / 3;
      const r = 19 + (i % 3) * 4 + energy * 5;
      ctx.fillRect(Math.round(x + Math.cos(a) * r) - 1, Math.round(y + 1 + Math.sin(a) * r) - 1, 2, 2);
    }
    ctx.restore();
  }

  const mirrored = x > W - 118 || (x >= 118 && x < cat.x);
  const img = mirrored ? PIXEL_HAND.mirror : PIXEL_HAND.img;
  const anchorX = mirrored ? PIXEL_HAND.mirrorAnchorX : PIXEL_HAND.anchorX;
  const handBaseScale = PIXEL_HAND.scale * (sizeScale || 1);
  const drawW = img.width * handBaseScale;
  const drawH = img.height * handBaseScale;
  const breath = 1 + Math.sin(now / 480) * (0.003 + energy * 0.002);
  const squash = PIXEL_HAND.press * (0.065 + energy * 0.018);
  const handScaleX = breath * (1 + squash * 0.65);
  const handScaleY = breath * (1 - squash);
  const rotation = PIXEL_HAND.tilt + Math.sin(now / 620) * 0.003;
  function paintHand(alpha, ox, oy, sx, sy, rot) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = alpha;
    ctx.translate(x + PIXEL_HAND.sway + ox, y + PIXEL_HAND.press * 1.8 + oy);
    ctx.rotate((mirrored ? -1 : 1) * rot);
    ctx.scale(sx, sy);
    ctx.drawImage(img, -anchorX * handBaseScale, -PIXEL_HAND.anchorY * handBaseScale, drawW, drawH);
    ctx.restore();
  }
  if (touching && energy > 0.1) {
    paintHand(0.1 + energy * 0.16, trailX * 2.1, trailY * 2.1, handScaleX * 0.975, handScaleY * 0.975, rotation - 0.013 * energy);
    paintHand(0.16 + energy * 0.2, trailX * 1.0, trailY * 1.0, handScaleX * 0.99, handScaleY * 0.99, rotation - 0.006 * energy);
  }
  paintHand(1, 0, 0, handScaleX, handScaleY, rotation);
  ctx.imageSmoothingEnabled = true;
}

function drawBubble() {
  if (!cat.bubble || cat.bubbleT <= 0 || curMode === 'quiet' || curMode === 'away') return;
  const txt = cat.bubble;
  ctx.font = '13px "Microsoft YaHei"';
  const w = ctx.measureText(txt).width + 24;
  const x = cat.x - w / 2;
  const y = cat.y - 150 * sizeScale - (cat.pose === 'peek' ? 40 : 0);
  ctx.fillStyle = 'rgba(255,255,255,.95)';
  roundRect(x, y, w, 30, 8); ctx.fill();
  ctx.strokeStyle = '#c9b68a'; ctx.lineWidth = 1.5;
  roundRect(x, y, w, 30, 8); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.95)';
  ctx.beginPath();
  ctx.moveTo(cat.x - 6, y + 30); ctx.lineTo(cat.x + 6, y + 30); ctx.lineTo(cat.x, y + 38);
  ctx.fill();
  ctx.fillStyle = '#5a4632'; ctx.textAlign = 'center';
  ctx.fillText(txt, cat.x, y + 20);
}

// 悬停迷你状态条
function drawStats() {
  const releaseAge = petFx.releaseAt ? performance.now() - petFx.releaseAt : Infinity;
  if (!overCatNow || cat.pose === 'peek' || petting || petFx.active || releaseAge < 700) return;
  const txt = '饱食 ' + Math.round(stats.hunger) + '%   心情 ' + Math.round(stats.mood) + '%';
  const relation = '第 ' + companionDay() + ' 天 · ' + modeLabel(curMode) + ' · Lv.' + (bondLevel() + 1) + ' ' + BOND_NAMES[bondLevel()];
  ctx.font = '12px "Microsoft YaHei"';
  const w = Math.max(ctx.measureText(txt).width, ctx.measureText(relation).width) + 20;
  const x = cat.x - w / 2;
  const y = cat.y - 190 * sizeScale;
  ctx.fillStyle = 'rgba(20,26,44,.92)';
  roundRect(x, y, w, 43, 8); ctx.fill();
  ctx.strokeStyle = C.stripe; ctx.lineWidth = 1;
  roundRect(x, y, w, 43, 8); ctx.stroke();
  ctx.fillStyle = '#ffe9b8'; ctx.textAlign = 'center';
  ctx.font = '12px "Microsoft YaHei"';
  ctx.fillText(txt, cat.x, y + 16);
  ctx.fillStyle = '#aeb9e0';
  ctx.font = '11px "Microsoft YaHei"';
  ctx.fillText(relation, cat.x, y + 33);
}

function drawBowl(now) {
  if (!bowl) return;
  const by = bowl.y || (H - GROUND_PAD + 18);
  const bites = Math.max(0, 4 - Math.floor((now - bowl.t0) / 800));
  ctx.fillStyle = '#4a90d9';
  ctx.fillRect(bowl.x - 24, by - 12, 48, 12);
  ctx.fillStyle = '#3a7cc2';
  ctx.fillRect(bowl.x - 27, by - 12, 6, 10);
  ctx.fillRect(bowl.x + 21, by - 12, 6, 10);
  ctx.fillStyle = '#8a5a2b';
  for (let i = 0; i < bites; i++) ctx.fillRect(bowl.x - 15 + i * 9, by - 16, 6, 5);
}

// ============ 状态机 ============
function computeMode(now) {
  const idle = now - lastUserActivity;
  if (idle > 300000) return 'away';                         // 离开：5 分钟
  if (companion.quietUntil > Date.now() || fgMode === 'focus') return 'quiet';
  if (now - lastTyping < 2500) return 'typing';             // 打字陪伴
  if (fgMode === 'fish') return 'fish';
  if (idle > 120000) return 'rest';                         // 休息：2 分钟后才主动找人
  return 'normal';
}

function onModeChange(prev, next, now) {
  if (next === 'quiet') {
    quietSettled = false;
    cat.bubble = null;
    cat.bubbleT = 0;
  }
  if (next === 'rest') attentionNext = now + (90000 + Math.random() * 60000) * freqMult;
  if (next === 'fish') fishNext = now + (120000 + Math.random() * 120000) * freqMult;
  if (next === 'away') {
    awaySince = now;
    pendingFeed = false;
  } else if (prev === 'away') {
    pendingGreetingAt = now + 2200;
    attentionNext = now + (90000 + Math.random() * 60000) * freqMult;
    if (cat.pose === 'sleep') wakeFromSleep();
  }
  if (prev === 'quiet' || next === 'quiet') quietSettled = false;
}

function updateCompanion(dt, now) {
  syncCompanionDate();
  const active = now - lastUserActivity < 120000 && curMode !== 'away' && curMode !== 'rest';
  if (!active) return;
  companion.totalActiveMs += dt;
  companion.todayActiveMs += dt;
  const before = bondLevel();
  const rate = curMode === 'fish' ? 0.15 : 1;               // 纯摸鱼也算陪伴，但慢一些
  companion.bond = Math.min(200, companion.bond + dt / 3600000 * rate);
  if (bondLevel() > before && curMode !== 'quiet' && curMode !== 'away') {
    say(bondLevelMessage(bondLevel()), 3000);
    spawnParticle(cat.x, cat.y - 112, '✨');
    demonstrateBondUnlock(bondLevel(), now);
  }
}

function finishMeal(now) {
  stats.hunger = Math.min(100, stats.hunger + 30);
  stats.mood = Math.min(100, stats.mood + 8);
  companion.interactions++;
  addBond(1);
  bowl = null;
  feedStandX = null;
  feedPhase = 3;
  feedPhaseStartedAt = now;
  feedCooldownUntil = now + 6000;
  cat.target = null;
  setPose('sit');
  cat.happy = 1200;
  if (curMode !== 'quiet') say(pick(T.eatDone));
  saveNow();
}

function updateFeed(now) {
  if (pendingFeed && !feedPhase && cat.pose !== 'sleep' && cat.pose !== 'stretch') {
    pendingFeed = false;
    placeFood(now);
  }

  if (feedPhase === 1) {
    if (!bowl || feedStandX === null) { clearFeed(); return; }
    const arrived = Math.abs(cat.x - feedStandX) < 12;
    if (arrived) {
      cat.x = feedStandX;
      cat.target = null;
      cat.dir = bowl.x >= cat.x ? 1 : -1;
      setPose('eat');
      feedPhase = 2;
      feedPhaseStartedAt = now;
      cat.eatEnd = now + 3600;
      if (bowl) bowl.t0 = now;
    } else if (now - feedPhaseStartedAt > 12000) {
      clearFeed();
      if (curMode !== 'quiet') say('饭盆跑偏了，再喂一次吧', 1800);
    }
  }

  if (feedPhase === 2) {
    if (now >= cat.eatEnd || now - feedPhaseStartedAt > 7000) finishMeal(now);
  } else if (feedPhase === 3 && now - feedPhaseStartedAt > 3500) {
    feedPhase = 0;
    feedStandX = null;
    cat.walkTimer = (8000 + Math.random() * 6000) * freqMult;
  }
}

function update(now) {
  const dt = Math.min(50, now - lastFrame);
  lastFrame = now;
  cat.poseT += dt; cat.bubbleT -= dt;
  if (cat.happy > 0) cat.happy -= dt;
  if (cat.dodgeT > 0) { cat.dodgeT -= dt; if (cat.dodgeT <= 0) setPose('sit'); }
  if (cat.reactEnd && now >= cat.reactEnd) {
    cat.reactKind = '';
    cat.reactStart = 0;
    cat.reactEnd = 0;
  }
  if (cat.spinEnd && now >= cat.spinEnd) {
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
  } else if (petFx.releaseAt && now - petFx.releaseAt > 1500) {
    petFx.releaseAt = 0;
    petFx.releaseZone = '';
    petFx.zone = '';
    petFx.strokeEnergy = 0;
    petFx.purr = 0;
  }

  const prevMode = curMode;
  const nextMode = computeMode(now);
  if (nextMode !== curMode) {
    curMode = nextMode;
    onModeChange(prevMode, nextMode, now);
  }
  updateCompanion(dt, now);
  if (catCard && catCard.style.display === 'block' && now - lastSettingsUi > 800) {
    lastSettingsUi = now;
    syncCatCardUI();
  }
  if (onboardingStep >= 0 && now - lastOnboardingUi > 120) {
    lastOnboardingUi = now;
    syncOnboardingUI();
  }

  const dec = cat.pose === 'sleep' ? 0.5 : 1;
  stats.hunger = Math.max(0, stats.hunger - dt * (100 / 18000000) * dec);
  stats.mood = Math.max(0, stats.mood - dt * (100 / 21600000) * dec);

  cat.blinkT -= dt;
  if (cat.blinkT <= 0) { cat.blink = !cat.blink; cat.blinkT = cat.blink ? 150 : 2200 + Math.random() * 2500; }

  if (cat.pose === 'stretch' && now > cat.stretchEnd) setPose('sit');
  if (cat.pose === 'peek' && now > cat.peekUntil) setPose('sit');
  if (cat.pose === 'dance' && now > cat.danceEnd) {
    setPose('sit');
    stats.mood = Math.min(100, stats.mood + 5);
    addBond(0.3);
  }

  if (wandPlay.active) {
    if (now >= wandPlay.endAt) finishWandPlay(now);
    cat.happy = Math.max(cat.happy, 240);
    for (let i = hearts.length - 1; i >= 0; i--) {
      const p = hearts[i];
      p.y += p.vy * dt / 16;
      p.life -= dt / 1400;
      if (p.life <= 0) hearts.splice(i, 1);
    }
    return;
  }

  if (curMode === 'away') {
    if (!feedPhase && !pendingFeed && cat.pose !== 'sleep') {
      manualSleep = false;
      setPose('sleep');
    }
  } else if (cat.pose === 'sleep' && !manualSleep) {
    wakeFromSleep();
  }

  if (cat.pose === 'walk' && cat.target !== null) {
    const dx = cat.target - cat.x;
    if (Math.abs(dx) < 6) { setPose('sit'); cat.target = null; }
    else {
      cat.dir = dx > 0 ? 1 : -1;
      cat.x += Math.sign(dx) * Math.min(Math.abs(dx), 0.045 * dt);
    }
  }

  updateFeed(now);

  if (pendingGreetingAt && now >= pendingGreetingAt && curMode !== 'quiet' && curMode !== 'away') {
    pendingGreetingAt = 0;
    const warm = bondLevel() >= 2;
    say(warm ? pick(['你回来啦！我一直在这儿', '终于等到你了喵', '先伸个懒腰，再陪你一会儿']) : pick(['你回来啦', '刚刚在打盹…', '喵，继续一起吧']), 2800);
    cat.happy = 1100;
    if (bondLevel() >= 5) {
      setPose('stretch');
      cat.stretchEnd = now + 1300;
    }
    if (bondLevel() >= 7) walkTo(lastMouse.x);
  }

  if (curMode === 'quiet' && !quietSettled && !feedPhase && (cat.pose === 'sit' || cat.pose === 'stretch')) {
    quietSettled = true;
    walkTo(cat.x < W / 2 ? 70 : W - 70);
  }

  if ((curMode === 'normal' || curMode === 'fish') && cat.pose === 'sit' && !feedPhase) {
    cat.walkTimer -= dt;
    if (cat.walkTimer <= 0) {
      cat.walkTimer = (10000 + Math.random() * 12000) * freqMult;
      const followCursor = bondLevel() >= 3 && Math.random() < 0.38;
      walkTo(followCursor ? lastMouse.x + (Math.random() * 80 - 40) : cat.x + (Math.random() * 300 - 150));
    }
  }

  if (curMode === 'rest' && cat.pose === 'sit' && !feedPhase) {
    if (now >= attentionNext) {
      attentionNext = now + (90000 + Math.random() * 60000) * freqMult;
      cat.happy = 800;
      if (bondLevel() >= 6 && stats.mood >= 40 && Math.random() < 0.4) {
        setPose('dance');
        cat.danceEnd = now + 2600;
        say('解锁动作：围着你转一圈 ♪', 2400);
      } else {
        say(pick(T.attention), 2600);
        walkTo(lastMouse.x);
        if (bondLevel() >= 8) spawnParticle(lastMouse.x, lastMouse.y - 20, '♥');
      }
    }
  }

  if (curMode === 'fish' && cat.pose === 'sit' && !feedPhase) {
    if (now >= fishNext) {
      fishNext = now + (120000 + Math.random() * 120000) * freqMult;
      if (bondLevel() < 2 || Math.random() < 0.58) say(pick(T.tease), 2400);
      else {
        cat.x = clampX(lastMouse.x + (Math.random() * 180 - 90));
        setPose('peek');
        cat.peekUntil = now + 3200;
      }
    }
  }

  if (stats.hunger < 15 && lastUserActivity && now - lastWhine > 300000 && cat.pose === 'sit' && !feedPhase &&
      (curMode === 'normal' || curMode === 'fish') && cat.bubbleT <= 0 && Math.random() < 0.001) {
    lastWhine = now;
    whineUntil = now + 2500;
    say(pick(T.hungry));
  }

  for (let i = hearts.length - 1; i >= 0; i--) {
    const p = hearts[i];
    p.y += p.vy * dt / 16;
    p.life -= dt / 1400;
    if (p.life <= 0) hearts.splice(i, 1);
  }
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  const now = performance.now();
  drawBowl(now);
  drawCat(now);
  drawWandPlay(now);
  drawPetFeedback(now);
  drawBubble();
  drawStats();
  for (const p of hearts) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctxText(p.txt, p.x, p.y, C.pink, 15);
    ctx.globalAlpha = 1;
  }
  drawPixelHand(now);
}

// ============ 启动：存档 + 皮肤列表 ============
async function init() {
  if (!invoke) return;
  await syncScreenLayout(false);
  await syncPrimaryMonitor();
  let hadSave = false;
  let positionMigrationPending = false;
  try {
    const s = await invoke('load_stats');
    if (s) {
      hadSave = true;
      const nowSec = Date.now() / 1000;
      const mins = Math.max(0, (nowSec - (s.t || nowSec)) / 60);
      stats.hunger = Math.max(40, Math.min(100, (s.hunger ?? 80) - mins * 0.2));
      stats.mood = Math.max(40, Math.min(100, (s.mood ?? 70) - mins * 0.2));
      if (typeof s.cx === 'number') cat.x = clampX(s.cx * innerWidth);
      if (typeof s.cy === 'number') cat.y = clampDragY(s.cy * innerHeight);
      else positionMigrationPending = true;
      if (typeof s.sz === 'number') sizeScale = s.sz;
      if (typeof s.fq === 'number' && s.fq > 0) freqMult = s.fq;
      if (typeof s.sk === 'string') currentSkinId = s.sk;
      if (s.companion && typeof s.companion === 'object') {
        Object.assign(companion, s.companion);
        if (s.companion.displayMigrated !== true) positionMigrationPending = true;
        const lastSeen = Number(companion.lastSeen || (s.t ? s.t * 1000 : Date.now()));
        companionGapMs = Math.max(0, Date.now() - lastSeen);
        if (companionGapMs > 2 * 3600000) pendingGreetingAt = performance.now() + 2800;
      }
      companion.firstSeen = Number(companion.firstSeen) || Date.now();
      companion.bond = Math.max(0, Math.min(200, Number(companion.bond) || 0));
      companion.totalActiveMs = Math.max(0, Number(companion.totalActiveMs) || 0);
      companion.todayActiveMs = Math.max(0, Number(companion.todayActiveMs) || 0);
      companion.interactions = Math.max(0, Number(companion.interactions) || 0);
      companion.quietUntil = Number(companion.quietUntil) || 0;
      if (typeof companion.onboardingDone !== 'boolean') companion.onboardingDone = true;
      syncCompanionDate();
    }
  } catch (e) { /* 首次启动 */ }

  if (!hadSave) {
    const home = primaryHome();
    cat.x = home.x;
    cat.y = home.y;
  } else if (positionMigrationPending && !isInsidePrimaryMonitor(cat.x, cat.y)) {
    // 旧版存档第一次升级时，如果坐标落在主屏外，先迁移到主屏右下角；之后尊重用户主动放到的副屏位置。
    const home = primaryHome();
    cat.x = home.x;
    cat.y = home.y;
  }
  companion.displayMigrated = true;

  try {
    const skins = await invoke('list_skins');
    for (const sk of skins) if (sk && sk.id) skinsCache[sk.id] = sk;
  } catch (e) { /* 皮肤加载失败用默认 */

  }
  applySkin(skinsCache[currentSkinId] ? currentSkinId : 'orange', true);
  if (!companion.onboardingDone) startOnboarding();

  setInterval(() => saveNow(), 5000);
}
init();

let lastDrawAt = 0;
function loop(now) {
  update(now);
  const interval = (curMode === 'quiet' || curMode === 'away') ? 66 : 33;
  if (now - lastDrawAt >= interval) {
    lastDrawAt = now;
    draw();
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);


