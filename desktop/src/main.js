// ============ 摸鱼喵 main.js v6（P0：引导+关系动作+多屏适配） ============
const dbgEl = document.getElementById('dbg');
function setDbg(t) { if (dbgEl) dbgEl.textContent = t; }

let invoke = null, listen = null;
try {
  invoke = window.__TAURI__.core.invoke;
  listen = window.__TAURI__.event.listen;
} catch (e) { setDbg('TAURI ERR: ' + e.message); }

const cv = document.getElementById('scene');
let ctx = cv.getContext('2d');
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
  moodFx: { kind: '', startAt: 0, dur: 0 },
  walkTimer: 8000 + Math.random() * 8000,
};
cat.y = H - GROUND_PAD;

const stats = { hunger: 80, mood: 70 };
const BOND_LEVELS = [0, 10, 30, 60, 100, 150, 210, 280, 360, 450];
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
  momentDate: '',
  momentFeed: false,
  momentPet: false,
  momentWand: false,
  surpriseDate: '',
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
let catMenuPetZone = 'head';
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
  poke: {
    sweet: ['想我了？', '喵呜~', '再戳一下嘛', '(=ↀωↀ=)'],
    neutral: ['喵？', '干嘛呀', '(=ↀωↀ=)'],
    cold: ['别戳了啦', '哼。'],
    mean: ['哼！不理你', '别戳了喵！'],
  },
  attention: ['在忙吗？', '摸鱼时间到！', '陪我玩会儿嘛', '你好久没看我了…', '(=ＴェＴ=)'],
  tease: ['在摸鱼？我看见了哦', '别刷啦，猫都看饿了', '这个有猫好看吗', '工作五分钟，摸鱼一整天喵'],
  hungry: ['好饿…', '饭！饭！', '肚子在叫…', '饿到不想动'],
  danceOk: ['喵呜~♪', '看我的！', '律动摸鱼版'],
  danceNo: ['没心情跳…先摸摸我'],
  hungryNo: ['饿到跳不动了，先投喂！'],
  eatDone: {
    sweet: ['好吃！', '谢谢投喂喵~', '幸福感满满'],
    neutral: ['好吃！', '还想吃'],
    cold: ['没胃口…慢慢嚼', '勉强填饱肚子'],
  },
  full: ['吃不下啦…肚子圆圆的'],
  ignored: ['哼！不理你'],
  skinOk: ['新皮肤，喵！', '换装完毕！', '今天也是好看的猫'],
  sizeLines: { s: '变小了喵', m: '恢复标准', l: '变大啦！' },
};

const ACTION_LINES = {
  head: {
    sweet: ['头顶最舒服…呼噜', '蹭你手心！', '再摸一会儿嘛'],
    neutral: ['头顶最舒服…呼噜', '嗯，可以摸'],
    cold: ['心情不好，先别摸头', '别碰我…哼'],
  },
  chin: {
    sweet: ['下巴这里…咕噜咕噜', '仰起头：再挠一下嘛', '嗯…就这里'],
    neutral: ['抬起来给你挠', '下巴这里…咕噜咕噜'],
    cold: ['哼，今天不让挠', '下巴收好了喵'],
  },
  brush: {
    sweet: ['顺着毛摸摸', '今天也很蓬松', '背上一整条都酥了'],
    neutral: ['顺着毛摸摸', '嗯，还行'],
    cold: ['别顺毛！正在炸毛', '毛都竖起来了喵'],
  },
  belly: {
    sweet: ['肚皮软乎乎的…呼噜', '翻过来让你摸摸肚皮', '这里最暖和了'],
    neutral: ['轻轻揉了揉肚皮', '肚皮…只摸一下'],
    cold: ['肚皮不行，今天不碰', '别碰肚皮喵！'],
  },
  paw: {
    sweet: ['爪爪轻轻按一下', '肉垫只给你碰', '喵…痒痒的'],
    neutral: ['爪爪轻轻按一下', '爪爪…收一半'],
    cold: ['爪爪不是随便碰的', '爪爪收回去了喵！'],
  },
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
  if (companion.momentDate !== today) {
    companion.momentDate = today;
    companion.momentFeed = false;
    companion.momentPet = false;
    companion.momentWand = false;
  }
}
// ============ 随机性系统：心情加权反馈 ============
// 心情分三档：>=70 撒娇 / 40~69 中性 / <40 高冷
function moodTier() {
  if (stats.mood >= 70) return 'sweet';
  if (stats.mood >= 40) return 'neutral';
  return 'cold';
}
// 各档心情下选词风格分布（撒娇 / 普通 / 高冷 / 使小性子）
const TIER_MIX = {
  sweet:   { sweet: 0.60, neutral: 0.30, cold: 0.10 },
  neutral: { sweet: 0.25, neutral: 0.60, cold: 0.15 },
  cold:    { sweet: 0.10, neutral: 0.30, cold: 0.40, mean: 0.20 },
};
// 按当前心情+亲密度加权挑台词；亲密度 Lv5+ 时负面权重减半（养熟了更少闹脾气）
function weightedLine(pools) {
  const mix = Object.assign({}, TIER_MIX[moodTier()]);
  if (bondLevel() >= 5) {
    if (mix.cold) mix.cold *= 0.5;
    if (mix.mean) mix.mean *= 0.5;
  }
  let total = 0;
  for (const w of Object.values(mix)) total += w;
  let r = Math.random() * total;
  let tier = Object.keys(mix)[0];
  for (const k of Object.keys(mix)) {
    r -= mix[k];
    if (r < 0) { tier = k; break; }
  }
  const pool = pools[tier] || pools.neutral || Object.values(pools)[0];
  return { tier: tier, line: pool[Math.floor(Math.random() * pool.length)] };
}
// 每日首次互动（喂饭/摸摸/逗猫棒）给小额亲密度加成，鼓励每天来一趟
function dailyMoment(kind) {
  syncCompanionDate();
  if (companion['moment' + kind]) return 0;
  companion['moment' + kind] = true;
  return 0.5;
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
  // 上限跟随曲线终点，避免互动路径把亲密度顶过满级
  companion.bond = Math.min(450, Math.max(0, companion.bond + amount));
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
  const reply = weightedLine(T.poke);
  if (reply.tier === 'mean') {
    turnedUntil = performance.now() + 4000;
    cat.dir = lastMouse.x > cat.x ? -1 : 1; // 背对鼠标
    triggerMoodFx('tailFlick', 1300);
    say(reply.line, 2000);
    return;
  }
  stats.mood = Math.min(100, stats.mood + 1);
  companion.interactions++;
  addBond(0.1);
  cat.happy = 600;
  say(reply.line, 1400);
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
  if (touchScene.active) return;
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
    // 边际递减：前 20 下正常给，之后只剩两成，避免靠狂撸刷级
    stats.mood = Math.min(100, stats.mood + (petMoves <= 20 ? 0.9 : 0.2));
    addBond(petMoves <= 20 ? 0.018 : 0.0036);
    if (petMoves === 21) say('（被摸得有点腻了…）', 2200);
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
  noteFunInteraction(5.2, 0.55 + dailyMoment('Wand'));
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

const PET_ACTION_KINDS = new Set(['pet', 'head', 'chin', 'brush', 'belly', 'paw']);
const PET_FEEDBACK_BY_ZONE = {
  head: 'head',
  chin: 'chin',
  back: 'brush',
  belly: 'belly',
  paw: 'paw',
};

function playCatAction(kind) {
  const now = performance.now();
  if ((PET_ACTION_KINDS.has(kind) ||
       kind === 'wand' || kind === 'highfive' || kind === 'stretch' || kind === 'spin') && feedPhase) {
    say('先让我把饭吃完嘛', 1500);
    return;
  }

  if (wandPlay.active) {
    if (kind !== 'wand') say('先等我把这根抓住嘛', 1200);
    return;
  }

  if (PET_ACTION_KINDS.has(kind)) {
    const zone = kind === 'pet'
      ? (catMenuPetZone || 'head')
      : (kind === 'brush' ? 'back' : kind);
    const feedbackKind = PET_FEEDBACK_BY_ZONE[zone] || zone;
    if (zone === 'paw' || zone === 'head' || zone === 'belly') {
      startTouchScene(zone, { tier: moodTier() });
      return;
    }
    startManualPet(zone, feedbackKind);
    noteFunInteraction(3.2, 0.3);
    const p = catZoneAnchor(zone);
    spawnParticle(p.x - 10, p.y - 8, '♥');
    spawnParticle(p.x + 16, p.y - 20, feedbackKind === 'brush' ? '✨' : '♥');
    const reply = weightedLine(ACTION_LINES[feedbackKind]);
    say(reply.line, 1500);
    if (reply.tier === 'cold') {
      const fxKind = { head: 'headDodge', chin: 'chinBlock', brush: 'puff', belly: 'bellyGuard', paw: 'pawPull' }[feedbackKind] || 'headDodge';
      triggerMoodFx(fxKind, feedbackKind === 'paw' ? 900 : 1200);
    } else if (reply.tier === 'neutral' && feedbackKind === 'paw') {
      triggerMoodFx('pawHalf', 700);
    }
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
  if (touchScene.active) return;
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
  petLastPoint = null;
  dragStart = {
    x: e.clientX, y: e.clientY,
    catX: cat.x, catY: cat.y,
    zone: zone, pointerId: e.pointerId,
  };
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
  if (!moving && dist > 16) {
    moving = true;
    releasePetFx(performance.now());
  }
  if (moving) {
    cat.x = clampX(dragStart.catX + (e.clientX - dragStart.x));
    cat.y = clampDragY(dragStart.catY + (e.clientY - dragStart.y));
    refreshPointerState(e.clientX, e.clientY);
    return;
  }
  refreshPointerState(e.clientX, e.clientY);
});

function triggerPetZone(zone) {
  if (touchScene.active) return;
  if (zone === 'head' || zone === 'paw' || zone === 'belly') {
    startTouchScene(zone, { tier: moodTier() });
    return;
  }
  if (zone !== 'chin' && zone !== 'back') return;

  const feedbackKind = PET_FEEDBACK_BY_ZONE[zone] || zone;
  startManualPet(zone, feedbackKind);
  noteFunInteraction(3.2, 0.3);
  const reply = weightedLine(ACTION_LINES[feedbackKind]);
  say(reply.line, 1500);
  if (reply.tier === 'cold') {
    triggerMoodFx(feedbackKind === 'brush' ? 'puff' : 'chinBlock', 1200);
  }
}

function finishPointerPet(e, cancelled) {
  if (!petting) return;
  const now = performance.now();
  const start = dragStart;
  const wasMoving = moving;
  const movedCat = petMoves;
  const endX = e ? e.clientX : lastMouse.x;
  const endY = e ? e.clientY : lastMouse.y;
  const endZone = cancelled ? '' : catPetZone(endX, endY);
  const totalDist = start ? Math.hypot(endX - start.x, endY - start.y) : Infinity;
  const validClick = !cancelled && !!start && !wasMoving && totalDist <= 16 &&
    endZone === start.zone;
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
    addBond(0.045 + Math.min(0.08, movedCat * 0.006) + dailyMoment('Pet'));
    cat.happy = Math.max(cat.happy, 1000);
    saveNow();
    if (onboardingStep === 1) advanceOnboarding();
  } else if (validClick) {
    if (pendingPokeTimer) clearTimeout(pendingPokeTimer);
    pendingPokeTimer = setTimeout(() => {
      pendingPokeTimer = 0;
      if (catCard && catCard.style.display === 'block') return;
      if (catMenu && catMenu.style.display === 'block') return;
      triggerPetZone(start.zone);
    }, 220);
  }

  petMoves = 0;
  refreshPointerState(e ? e.clientX : lastMouse.x, e ? e.clientY : lastMouse.y);
}

addEventListener('pointerup', (e) => finishPointerPet(e, false));
addEventListener('pointercancel', (e) => finishPointerPet(e, true));
addEventListener('blur', () => finishPointerPet(null, true));

// 右键「撸一下」：只保留五个核心动作，“摸摸”按右键位置决定反馈。
const CAT_MENU_ACTIONS = [
  { id: 'pet', label: '摸摸', tone: 'warm' },
  { id: 'feed', label: '投喂', tone: 'play' },
  { id: 'wand', label: '逗猫棒', tone: 'play' },
  { id: 'dance', label: '跳舞', tone: 'play' },
  { id: 'sleep', label: '睡觉', tone: 'play' },
];
const catMenu = document.createElement('div');
catMenu.id = 'catmenu';
catMenu.setAttribute('role', 'menu');
document.body.appendChild(catMenu);

function renderCatMenu() {
  const keys = CAT_MENU_ACTIONS.map((action) =>
    '<button type="button" class="cm-key ' + action.tone + '" role="menuitem" data-action="' + action.id + '">' +
      '<span>' + action.label + '</span>' +
    '</button>'
  ).join('');
  catMenu.innerHTML =
    '<div class="cm-head"><div><span class="cm-kicker">FISHCAT</span><b>撸一下</b></div><span class="cm-count">' + CAT_MENU_ACTIONS.length + ' 个动作</span></div>' +
    '<div class="cm-grid">' + keys + '</div>' +
    '<div class="cm-foot"><button type="button" class="cm-hide" data-action="hide">躲起来</button></div>';
}

function closeCatMenu() {
  if (!catMenu || catMenu.style.display === 'none') return;
  catMenu.style.display = 'none';
  catMenu.style.visibility = '';
  restorePointerState();
}

function openCatMenu(x, y) {
  renderCatMenu();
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
  const zone = catPetZone(e.clientX, e.clientY);
  if (!zone) return;
  e.preventDefault();
  catMenuPetZone = zone;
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
  if (!key) return;
  const action = key.dataset.action;
  if (action === 'hide') {
    closeCatMenu();
    if (invoke) invoke('hide_window').catch(() => {});
  } else {
    playCatAction(action);
    closeCatMenu();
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

function drawEars(hy, lower, relax, perk, options) {
  const o = options || {};
  const dy = lower ? 1.5 : 0;
  const baseFold = Math.max(0, Math.min(1, relax || 0));
  const lift = Math.max(-0.2, Math.min(0.8, perk || 0));
  const flat = Math.max(0, Math.min(1, o.flat || 0));
  const foldL = Math.max(0, Math.min(1, baseFold + (o.foldL || 0)));
  const foldR = Math.max(0, Math.min(1, baseFold + (o.foldR || 0)));
  const liftL = o.liftL || 0;
  const liftR = o.liftR || 0;
  const twitchL = o.twitchL || 0;
  const twitchR = o.twitchR || 0;

  function ear(side, fold, liftOffset, twitch) {
    const baseX = side < 0 ? 2.25 : 7.75;
    const baseY = hy - 0.45 + dy - lift - liftOffset + fold * 0.38;
    const earH = Math.max(0.85, 3 - fold * 0.82);
    ctx.save();
    ctx.translate(
      baseX - side * (fold * 0.42 + flat * 0.1) + twitch * 0.55,
      baseY + flat * 0.08
    );

    // 飞机耳不旋转矩形，否则会变成菱形贴片；改用四级阶梯摊向两侧。
    if (flat > 0.18) {
      const blocks = [
        [-1.25, -0.92, 2.5, 0.9],
        [-2.25, -1.2, 2.3, 0.7],
        [-3.02, -1.43, 1.55, 0.5],
        [-3.55, -1.6, 0.78, 0.34],
      ];
      for (const b of blocks) {
        const bx = side < 0 ? b[0] : -b[0] - b[2];
        r(bx, b[1], b[2], b[3], C.body);
      }
      if (!lower) {
        const inner = [
          [-0.82, -0.79, 1.45, 0.44],
          [-1.87, -1.08, 1.15, 0.32],
          [-2.56, -1.32, 0.66, 0.22],
        ];
        for (const b of inner) {
          const bx = side < 0 ? b[0] : -b[0] - b[2];
          r(bx, b[1], b[2], b[3], C.pink);
        }
      }
      ctx.restore();
      return;
    }

    r(-1.25, -earH, 2.5, earH, C.body);
    if (!lower) {
      r(-0.75, -earH + 0.55, 1, Math.max(0.7, 1.52 - fold * 0.55), C.pink);
    }
    ctx.restore();
  }

  ear(-1, foldL, liftL, twitchL);
  ear(1, foldR, liftR, twitchR);
}

function drawPetLine(points, width, color) {
  if (!points || points.length < 2) return;
  ctx.save();
  ctx.strokeStyle = color || C.eye;
  ctx.lineWidth = width || 0.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    const p = points[i];
    if (p.length === 4) ctx.quadraticCurveTo(p[0], p[1], p[2], p[3]);
    else ctx.lineTo(p[0], p[1]);
  }
  ctx.stroke();
  ctx.restore();
}

// 像素表情底层：只用方块与阶梯块，不用眼白、虹膜、圆眼或圆弧嘴。
function drawPetOpenEye(cx, cy, w, h, options) {
  const o = options || {};
  const gx = Math.max(-0.35, Math.min(0.35, o.gazeX || 0));
  const gy = Math.max(-0.2, Math.min(0.25, o.gazeY || 0));
  const style = o.shape || 'normal';
  const ew = Math.max(1.12, Math.min(1.82, w));
  const eh = Math.max(0.7, h);

  if (style === 'annoyed') {
    // 错一格的窄眼缝，靠眼块本身表达不爽，不加人类式眉毛。
    const outerW = ew * 0.56;
    const innerW = ew * 0.54;
    const x = cx - ew * 0.5 + gx;
    if (cx < 5.2) {
      r(x, cy - 0.3 + gy, outerW, 0.62, C.eye);
      r(x + outerW + 0.02, cy - 0.08 + gy, innerW, 0.62, C.eye);
    } else {
      r(x, cy - 0.08 + gy, innerW, 0.62, C.eye);
      r(x + innerW + 0.02, cy - 0.3 + gy, outerW, 0.62, C.eye);
    }
    return;
  }

  const left = cx - ew * 0.5 + gx;
  const top = cy - eh * 0.5 + gy;
  r(left, top, ew, eh, C.eye);
  if (style !== 'squint' && o.highlight !== false) {
    // 原版高光是偏左上的竖方块，不做圆形虹膜。
    r(left + Math.min(0.62, ew * 0.34), top + Math.min(0.3, eh * 0.16),
      Math.min(0.6, ew * 0.4), Math.min(0.8, eh * 0.36), C.white);
  }
}

function drawPetArcEye(cx, cy, w, depth, thickness) {
  // 三块阶梯拼成的像素拱眼，硬边、无圆弧。
  const th = Math.max(0.24, thickness || 0.28);
  const half = w * 0.5;
  r(cx - half, cy + depth * 0.03, w * 0.34, th, C.eye);
  r(cx - w * 0.18, cy - depth * 0.44, w * 0.36, th, C.eye);
  r(cx + half - w * 0.34, cy + depth * 0.03, w * 0.34, th, C.eye);
}

function drawPetBrows(hy, kind, gazeX) {
  if (!kind || kind === 'none') return;
  const gx = Math.max(-0.35, Math.min(0.35, gazeX || 0));
  const y = hy + 0.78;
  const lx = 3.8 + gx * 0.35;
  const rx = 7 + gx * 0.35;
  const eye = C.eye;
  if (kind === 'angry') {
    r(lx - 0.52, y, 0.46, 0.16, eye); r(lx - 0.06, y + 0.16, 0.46, 0.16, eye);
    r(rx + 0.06, y, 0.46, 0.16, eye); r(rx - 0.4, y + 0.16, 0.46, 0.16, eye);
  } else if (kind === 'worried') {
    r(lx - 0.52, y + 0.16, 0.46, 0.16, eye); r(lx - 0.06, y, 0.46, 0.16, eye);
    r(rx + 0.06, y + 0.16, 0.46, 0.16, eye); r(rx - 0.4, y, 0.46, 0.16, eye);
  } else if (kind === 'raised') {
    r(lx - 0.5, y + 0.08, 0.44, 0.16, eye); r(lx + 0.02, y - 0.04, 0.44, 0.16, eye);
    r(rx - 0.02, y - 0.04, 0.44, 0.16, eye); r(rx + 0.46, y + 0.08, 0.44, 0.16, eye);
  } else if (kind === 'curious') {
    r(lx - 0.44, y + 0.08, 0.88, 0.15, eye);
    r(rx - 0.44, y + 0.02, 0.42, 0.15, eye); r(rx + 0.02, y - 0.12, 0.42, 0.15, eye);
  } else if (kind === 'soft' || kind === 'neutral') {
    r(lx - 0.4, y + 0.08, 0.8, 0.14, eye);
    r(rx - 0.4, y + 0.08, 0.8, 0.14, eye);
  }
}

function drawPetEyes(hy, mode, gazeX, gazeY, options) {
  const o = options || {};
  const eyeMode = mode || 'normal';
  const gx = Math.max(-0.35, Math.min(0.35, gazeX || 0));
  const gy = Math.max(-0.2, Math.min(0.25, gazeY || 0));
  // 原版基准：左眼 x=3、右眼 x=6.2，1.6×2.4，顶部 hy+1.5。
  const cy = hy + 2.7;
  const lx = 3.8;
  const rx = 7;
  const eyeOpt = { gazeX: gx, gazeY: gy };

  if (eyeMode === 'happy') {
    drawPetArcEye(lx, cy + 0.06, 1.56, 0.66, 0.28);
    drawPetArcEye(rx, cy + 0.06, 1.56, 0.66, 0.28);
  } else if (eyeMode === 'content' || eyeMode === 'closed' || eyeMode === 'blink') {
    // 沿用原版的闭眼横块；content 两端各抬一格。
    r(2.5, hy + 2.55, 2.15, 0.72, C.eye);
    r(6.05, hy + 2.55, 2.15, 0.72, C.eye);
    if (eyeMode === 'content') {
      r(2.3, hy + 2.35, 0.45, 0.5, C.eye);
      r(7.85, hy + 2.35, 0.45, 0.5, C.eye);
    }
  } else if (eyeMode === 'squint') {
    r(2.65, hy + 2.28, 1.8, 1.2, C.eye);
    r(6.1, hy + 2.28, 1.8, 1.2, C.eye);
    r(3.3, hy + 2.34, 1.1, 0.45, C.white);
    r(6.75, hy + 2.34, 1.1, 0.45, C.white);
  } else if (eyeMode === 'wide') {
    drawPetOpenEye(lx, cy, 1.7, 2.66, Object.assign({}, eyeOpt, { highlight: true }));
    drawPetOpenEye(rx, cy, 1.7, 2.66, Object.assign({}, eyeOpt, { highlight: true }));
  } else if (eyeMode === 'annoyed') {
    drawPetOpenEye(lx, cy + 0.08, 1.7, 1.08, Object.assign({}, eyeOpt, { shape: 'annoyed' }));
    drawPetOpenEye(rx, cy + 0.08, 1.7, 1.08, Object.assign({}, eyeOpt, { shape: 'annoyed' }));
  } else if (eyeMode === 'half') {
    drawPetOpenEye(lx, cy + 0.12, 1.6, 1.08, Object.assign({}, eyeOpt, { highlight: true }));
    drawPetOpenEye(rx, cy + 0.12, 1.6, 1.08, Object.assign({}, eyeOpt, { highlight: true }));
  } else if (eyeMode === 'worried') {
    drawPetOpenEye(lx, cy + 0.06, 1.56, 2.08, Object.assign({}, eyeOpt, { highlight: true }));
    drawPetOpenEye(rx, cy + 0.06, 1.56, 2.08, Object.assign({}, eyeOpt, { highlight: true }));
  } else {
    drawPetOpenEye(lx, cy, 1.6, 2.4, eyeOpt);
    drawPetOpenEye(rx, cy, 1.6, 2.4, eyeOpt);
  }

  const brow = o.brow === undefined ? null : o.brow;
  drawPetBrows(hy, brow, gx);
}

function drawPetNose(hy, tone) {
  // 原版默认是一枚小棕方鼻；只有开心、舒服时换成小粉鼻。
  if (tone === 'pink') {
    r(4.5, hy + 4, 1.5, 1, C.pink);
  } else {
    r(4.5, hy + 4, 1.2, 0.8, C.eye);
  }
}

function drawPetMouth(hy, mode) {
  const m = mode || 'none';
  if (m === 'none' || m === 'neutral') return;
  const mx = 5.1;
  // 嘴紧贴鼻子下缘，避免把脸视觉上拉长。
  const my = hy + 4.55;
  const px = (x, y, w, h, color) => r(mx + x, my + y, w, h, color || C.eye);

  if (m === 'grin' || m === 'happy') {
    px(-0.5, 0.02, 0.96, 0.16);
    px(-0.38, 0.18, 0.76, 0.18);
    px(-0.22, 0.36, 0.44, 0.16);
    px(-0.16, 0.35, 0.32, 0.1, C.pink);
  } else if (m === 'o') {
    px(-0.2, 0.03, 0.4, 0.14);
    px(-0.3, 0.17, 0.6, 0.3);
    px(-0.2, 0.47, 0.4, 0.14);
  } else if (m === 'yawn') {
    px(-0.34, 0.02, 0.68, 0.14);
    px(-0.48, 0.16, 0.96, 0.34);
    px(-0.34, 0.5, 0.68, 0.22);
    px(-0.24, 0.58, 0.48, 0.12, C.pink);
  } else if (m === 'w') {
    px(-0.1, -0.02, 0.2, 0.22);
    px(-0.46, 0.12, 0.36, 0.14);
    px(-0.58, 0.26, 0.18, 0.14);
    px(0.1, 0.12, 0.36, 0.14);
    px(0.4, 0.26, 0.18, 0.14);
  } else if (m === 'smile') {
    px(-0.52, 0.02, 0.32, 0.14);
    px(-0.24, 0.16, 0.48, 0.14);
    px(0.2, 0.02, 0.32, 0.14);
  } else if (m === 'flat') {
    px(-0.28, 0.14, 0.56, 0.14);
  } else if (m === 'pout' || m === 'frown') {
    px(-0.46, 0.22, 0.3, 0.14);
    px(-0.2, 0.08, 0.4, 0.14);
    px(0.16, 0.22, 0.3, 0.14);
  } else if (m === 'worry' || m === 'worried') {
    px(-0.48, 0.02, 0.3, 0.14);
    px(-0.2, 0.15, 0.26, 0.14);
    px(0.02, 0.04, 0.22, 0.14);
    px(0.24, 0.17, 0.24, 0.14);
  } else if (m === 'tongue') {
    px(-0.5, 0.02, 0.3, 0.14);
    px(-0.22, 0.16, 0.44, 0.14);
    px(0.2, 0.02, 0.3, 0.14);
    px(-0.16, 0.3, 0.32, 0.24, C.pink);
  }
}

function defaultBrowForFace(eye, mouth) {
  // 表情由眼块、耳朵、歪头和嘴型共同承担，不额外补人类式眉毛。
  return 'none';
}

function drawPetFace(hy, face, options) {
  const f = face || {};
  const eye = f.eye || 'normal';
  const mouth = f.mouth || 'none';
  const brow = f.brow === undefined ? defaultBrowForFace(eye, mouth) : f.brow;
  drawPetEyes(hy, eye, f.gazeX || 0, f.gazeY || 0, { brow: brow });

  const cheek = Math.max(0, Math.min(1, f.cheek === undefined ? 0 : f.cheek));
  if (cheek > 0.01) {
    // 恢复原版两侧小方块腮红，不再使用横向双条。
    ctx.save();
    ctx.globalAlpha *= cheek;
    r(0.8, hy + 3.5, 1, 1, C.pink);
    r(8, hy + 3.5, 1, 1, C.pink);
    ctx.restore();
  }

  drawPetNose(hy, f.nose);
  drawPetMouth(hy, mouth);
}
const EXPRESSION_PRESETS = [
  { id: 'joy', name: '开心大笑', note: '阶梯拱眼 · 小粉鼻 · 张嘴笑', eye: 'happy', brow: 'none', mouth: 'grin', nose: 'pink', cheek: 0.92, ears: { relax: 0.1, perk: 0.46 } },
  { id: 'cozy', name: '舒服眯眼', note: '闭眼横块 · 小粉鼻 · 猫嘴', eye: 'content', brow: 'none', mouth: 'w', nose: 'pink', cheek: 0.84, ears: { relax: 0.3, perk: 0.08 } },
  { id: 'calm', name: '平静', note: '原版方眼 · 小棕鼻 · 无默认嘴', eye: 'normal', brow: 'none', mouth: 'none', cheek: 1, ears: { relax: 0, perk: 0 } },
  { id: 'curious', name: '好奇侧看', note: '歪头 · 单耳抬起 · 小方嘴', eye: 'look', gazeX: 0.12, gazeY: -0.06, brow: 'none', mouth: 'o', cheek: 0.34, headRot: -0.035, ears: { relax: 0, perk: 0.2, liftL: 0.14, liftR: 0.56 } },
  { id: 'neutral', name: '一般 / 半眯', note: '窄方眼 · 小棕鼻 · 不收嘴', eye: 'half', brow: 'none', mouth: 'none', cheek: 0.48, ears: { relax: 0.2, perk: 0.04 } },
  { id: 'cold', name: '高冷不爽', note: '飞机耳 · 错格眼缝 · 小横嘴', eye: 'annoyed', gazeX: -0.12, gazeY: 0.03, brow: 'none', mouth: 'flat', cheek: 0.2, headRot: 0.04, ears: { relax: 0.56, perk: -0.12, flat: 0.68 } },
  { id: 'alert', name: '惊讶戒备', note: '竖方眼 · 小方嘴 · 双耳竖起', eye: 'wide', brow: 'none', mouth: 'o', cheek: 0.3, headRot: -0.012, ears: { relax: 0, perk: 0.78 } },
  { id: 'worry', name: '委屈紧张', note: '低耳 · 锯齿嘴 · 眼神下垂', eye: 'worried', gazeX: -0.06, gazeY: 0.06, brow: 'none', mouth: 'worry', cheek: 0.42, ears: { relax: 0.5, perk: -0.16, foldR: 0.3 } },
];
function drawExpressionPortrait(targetCtx, id, options) {
  const o = options || {};
  const preset = EXPRESSION_PRESETS.find((item) => item.id === id) || EXPRESSION_PRESETS[0];
  const prevCtx = ctx;
  ctx = targetCtx;
  try {
    const cw = targetCtx.canvas.width;
    const ch = targetCtx.canvas.height;
    targetCtx.clearRect(0, 0, cw, ch);
    targetCtx.save();
    targetCtx.translate(o.x === undefined ? cw * 0.5 : o.x, o.y === undefined ? ch * 0.61 : o.y);
    targetCtx.scale(o.scale || 17, o.scale || 17);
    // 以原版头部中心定位；不再给头像补独立地面阴影，避免卡片里出现悬空细线。
    targetCtx.translate(-5, 6.4);

    targetCtx.save();
    targetCtx.translate(5, -6.5);
    targetCtx.rotate(preset.headRot || 0);
    targetCtx.translate(-5, 6.5);

    r(1, -10, 8, 7, C.body);
    r(3, -11, 3, 1, C.stripe);
    drawEars(-10, false, preset.ears && preset.ears.relax || 0, preset.ears && preset.ears.perk || 0, preset.ears || {});
    drawPetFace(-10, preset, { size: 1 });
    targetCtx.restore();
    targetCtx.restore();
  } finally {
    ctx = prevCtx;
  }
}

window.__fishcatExpressionApi = {
  presets: EXPRESSION_PRESETS,
  draw: drawExpressionPortrait,
};

// P4 冷场反应：短时间线姿势参数（躲头/挡下巴/炸毛/护肚皮/缩爪/抽爪/甩尾/慢舔）
function triggerMoodFx(kind, dur) {
  cat.moodFx = { kind: kind, startAt: performance.now(), dur: dur || 1200 };
}
function applyMoodFx(v, now) {
  const fx = cat.moodFx;
  if (!fx || !fx.kind) return;
  const p = (now - fx.startAt) / fx.dur;
  if (p >= 1 || p < 0) return;
  const e = p < 0.16 ? p / 0.16 : 1 - wpEaseOut((p - 0.16) / 0.84);
  const strokeSign = petFx.strokeDir || 1;
  switch (fx.kind) {
    case 'headDodge':
      v.bodyX += -0.3 * e * strokeSign;
      v.headX += -0.95 * e * strokeSign;
      v.headRot += -0.09 * e * strokeSign;
      v.headY += 0.12 * e;
      v.earPerk = Math.max(v.earPerk, 0.5 * e);
      v.eyeMode = 'wide';
      break;
    case 'chinBlock':
      v.headY += 0.55 * e;
      v.headRot += 0.06 * e;
      v.blockK = e;
      v.earPerk = Math.max(v.earPerk, 0.5 * e);
      v.eyeMode = 'wide';
      break;
    case 'puff':
      v.bodyX += Math.sin(now / 26) * 0.45 * e;
      v.puffK = e;
      v.earPerk = Math.max(v.earPerk, 0.55 * e);
      v.tailAmp += 1.6 * e;
      v.tailSpeed += 1.2 * e;
      v.eyeMode = 'wide';
      break;
    case 'bellyGuard':
      v.bodyY += 0.5 * e;
      v.headY += 0.85 * e;
      v.headRot += 0.1 * e;
      v.guardK = e;
      v.pawLift = 0;
      v.earRelax = Math.max(v.earRelax, 0.4 * e);
      v.eyeMode = 'closed';
      break;
    case 'pawHalf':
      v.pawLift *= 1 - 0.5 * e;
      v.eyeMode = 'wide';
      break;
    case 'pawPull':
      v.pawLift *= Math.max(0, 1 - e * 1.8);
      v.bodyX += -0.5 * e * strokeSign;
      v.headY += 0.25 * e;
      v.earPerk = Math.max(v.earPerk, 0.4 * e);
      v.eyeMode = 'wide';
      break;
    case 'tailFlick':
      v.tailAmp += 2.2 * e;
      v.tailSpeed += 1.8 * e;
      break;
    case 'slowLick':
      v.headY += 0.85 * e * (0.7 + 0.3 * Math.sin(now / 210));
      v.lickK = e;
      v.eyeMode = 'closed';
      break;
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
    blockK: 0, guardK: 0, puffK: 0, lickK: 0,
  };

  if (sitting && active && petFx.contactAt > now) {
    v.headY = -0.18 * notice;
    v.earPerk = 0.35 * notice;
    v.eyeMode = 'look';
    return v;
  }

  if (!zone || strength < 0.01) {
    applyMoodFx(v, now);
    return v;
  }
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
  applyMoodFx(v, now);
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
  let flat = false;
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
    flat = p > 0.35;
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
    flat = true;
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
    flat = true;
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
    flat = p < 0.5;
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
    flat = true;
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
    flat = lieK > 0.5;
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

  bodyRoll = flat ? -side * (1.34 + Math.sin(now / 480) * 0.02) : 0;

  const wf = {
    t, phase, side, scale: u, flat,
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
  wf.handX = wf.tipX + side * (105 + handMotion * 5 + handRetreat * 146) * u;
  wf.handY = wf.tipY - (48 + handMotion * 5) * u + handBob * 0.55 + handRetreat * 32 * u;
  wf.rodEndX = wf.handX + (wf.tipX - wf.handX) * 0.58;
  wf.rodEndY = wf.handY + (wf.tipY - wf.handY) * 0.58;
  wf.palmAngle = Math.atan2(wf.rodEndY - wf.handY, wf.rodEndX - wf.handX);
  const rdx = wf.tipX - wf.rodEndX, rdy = wf.tipY - wf.rodEndY;
  const rlen = Math.max(1, Math.hypot(rdx, rdy));
  const bend = Math.sin(now / 165) * 4.5 * u + handMotion * 3.2 * u;
  wf.ctrlX = (wf.rodEndX + wf.tipX) / 2 - rdy / rlen * bend;
  wf.ctrlY = (wf.rodEndY + wf.tipY) / 2 + rdx / rlen * bend;
  return wf;
}

// 与主猫同款的 L 形直角肢体与方爪，全部轴对齐，保持像素感
function wpLimb(x1, y1, x2, y2, w, color) {
  r(Math.min(x1, x2), y1 - w / 2, Math.abs(x2 - x1) + w, w, color);
  r(x2 - w / 2, Math.min(y1, y2), w, Math.abs(y2 - y1) + w / 2, color);
}

function wpPaw(x, y, s, pad) {
  r(x - s / 2, y - s / 2, s, s * 0.85, C.body);
  if (pad) r(x - s * 0.16, y + s * 0.02, s * 0.32, s * 0.26, C.pink);
}

// 主猫同款尾巴：2×2 阶梯块，末两节深色
function drawWandTailLocal(now, wf, baseX, baseY) {
  const t = now / 1000;
  const amp = 0.5 + wf.crouchK * 0.45 + wf.kickK * 0.7;
  const spd = 1.5 + wf.crouchK * 1.4 + wf.kickK * 3.5;
  const sway = Math.sin(t * spd) * amp;
  for (let i = 0; i < 5; i++) {
    r(baseX - i * 0.9 - sway * 0.6, baseY - i * 1.5, 2, 2, i >= 3 ? C.stripe : C.body);
  }
}

// 主猫同款头部：8×7 头 + drawEars + drawPetEyes，只平移不旋转
// 头随身体一起旋转（仰躺时整体侧转约 90 度，耳朵朝向身体头端一侧）
function drawWandHeadLocal(now, wf, hx, hy, flipH) {
  const g = wf.gripLocal || { x: 6, y: -10 };
  const lookX = Math.max(-1.1, Math.min(1.1, (g.x - 5) * 0.06));
  const lookY = Math.max(-0.6, Math.min(1, (g.y + 10) * 0.05));
  ctx.save();
  ctx.translate(hx + lookX * 0.7, hy + lookY * 0.8);
  if (flipH) {
    // 头相对身体再转 ~167 度：身体翻滚 + 头部旋转 = 净顺时针约 90 度，耳朵朝右
    const rot = Math.PI / 2 - (wf.bodyRoll || 0) * cat.dir;
    ctx.translate(5, 3.5);
    ctx.rotate(rot);
    ctx.translate(-5, -3.5);
  }
  r(1, 0, 8, 7, C.body);
  drawEars(0, false, 0, (wf.phase === 'tease' || wf.phase === 'stalk') ? 0.35 : 0);
  r(3, -1, 3, 1, C.stripe);
  const wide = wf.phase === 'pounce' || wf.phase === 'catch' || wf.holding;
  const content = wf.phase === 'release' || wf.phase === 'recover';
  drawPetEyes(0, wide ? 'wide' : (content ? 'content' : 'look'), lookX * 0.4, lookY * 0.5);
  if (content) r(4.5, 4, 1.5, 1, C.pink);
  else r(4.5, 4, 1.2, 0.8, C.eye);
  r(0.8, 3.5, 1, 1, C.pink);
  r(8, 3.5, 1, 1, C.pink);
  ctx.restore();
}

// 站坐姿：与主猫同构图（身体 12×7、头 8×7、尾巴左上方向），蹲下/前扑只改变位置与尺寸
function drawWandUprightPose(now, wf) {
  const crouch = wf.crouchK;
  const pounce = wf.pounceK;
  const g = wf.gripLocal || { x: 6, y: -10 };
  const bw = 12 + crouch * 0.8 + pounce * 1.6;
  const bh = 7 - crouch * 0.9 - pounce * 0.6;
  const bx = -6 - (bw - 12);
  const by = -1 - bh;
  drawWandTailLocal(now, wf, bx - 2, by + 2);
  if (pounce > 0.15) r(bx - 1.2 - pounce * 2.4, by + bh - 2.2, 4, 2, C.body);
  r(bx, by, bw, bh, C.body);
  r(bx, by, 4, 1, C.light);
  r(bx + 1, by + bh - 2, 3, 2, C.stripe);
  r(bx + bw - 4, by + bh - 2, 3, 2, C.stripe);
  drawWandHeadLocal(now, wf, 1, by - 6);
  const reach = Math.max(wf.holding ? 1 : 0, Math.min(1, pounce * 1.15));
  if (reach < 0.04) {
    r(-3, -1, 2.5, 2, C.body);
    r(2, -1, 2.5, 2, C.body);
  } else {
    const px = wpLerp(3.2, g.x, reach);
    const py = wpLerp(-0.4, g.y, reach);
    wpLimb(2.4, -4.2, px - 1.2, py + 0.6, 2, C.body);
    wpPaw(px - 1.2, py + 0.6, 2.2, false);
    wpLimb(3.4, -4.4, px, py, 2.2, C.body);
    wpPaw(px, py, 2.4, wf.holding);
  }
}

// 仰面姿：整体旋转由外层控制，内部零件仍为主猫同款轴对齐色块
function drawWandLyingPose(now, wf) {
  const g = wf.gripLocal || { x: 5, y: -4 };
  const kick = wf.kickK;
  const kickUp = kick * 1.6;
  drawWandTailLocal(now, wf, -8.5, -1);
  r(-6.8, -6.5 - kickUp, 2.2, 4.5 + kickUp, C.body);
  r(-3.9, -6 - kickUp * 0.7, 2.2, 4, C.body);
  wpPaw(-5.7, -6.9 - kickUp, 2.3, true);
  wpPaw(-2.8, -6.4 - kickUp * 0.7, 2.3, true);
  r(-6.5, -3, 13, 6, C.body);
  r(-4.5, -3, 8.5, 2.1, C.white);
  r(-2.6, -2.2, 0.6, 0.4, C.pink);
  r(-0.9, -2.4, 0.6, 0.4, C.pink);
  r(0.8, -2.2, 0.6, 0.4, C.pink);
  drawWandHeadLocal(now, wf, 5.5, -3.5, true);
  wpLimb(4.5, -4.5, g.x - 1.1, g.y + 0.5, 2, C.body);
  wpPaw(g.x - 1.1, g.y + 0.5, 2.2, false);
  wpLimb(5.5, -4, g.x, g.y, 2.2, C.body);
  wpPaw(g.x, g.y, 2.4, wf.holding);
}

function drawWandBodyLocal(now, wf) {
  if (wf.flat) drawWandLyingPose(now, wf);
  else drawWandUprightPose(now, wf);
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

// 逗猫棒的手：纯像素小手，和猫的画风一致，握住短杆尾端。
function drawWandPixelHand(wf, now) {
  const u = wf.scale;
  const dx = wf.tipX - wf.handX, dy = wf.tipY - wf.handY;
  const ang = Math.atan2(dy, dx);
  const bob = Math.sin(now / 126 + wf.side * 0.8) * 0.03 * wf.handMotion;
  ctx.save();
  ctx.translate(wf.handX, wf.handY);
  ctx.rotate(ang + bob);
  // 手腕
  r(-9.5 * u, -4.2 * u, 3.2 * u, 8.4 * u, '#dda87c');
  // 手掌
  r(-6.6 * u, -5.4 * u, 6.2 * u, 10.8 * u, '#efc39b');
  r(-6.6 * u, -5.4 * u, 2.2 * u, 3.4 * u, '#ffe0ba');
  // 四根手指包住杆身
  const fingers = [
    [-1.2, -6.0, '#f7d0a8'],
    [-1.2, -2.0, '#efc39b'],
    [-1.2, 2.0, '#f7d0a8'],
    [-1.2, 6.0, '#efc39b'],
  ];
  for (const [fx, fy, col] of fingers) {
    r(fx * u, (fy - 1.8) * u, 4.6 * u, 3.6 * u, col);
    r(fx * u, (fy + 1.2) * u, 4.6 * u, 0.7 * u, '#d99f72');
  }
  // 拇指压在杆上方
  r(1.6 * u, -4.6 * u, 2.6 * u, 3.2 * u, '#ffe0ba');
  r(1.6 * u, -2.2 * u, 2.6 * u, 0.8 * u, '#d99f72');
  ctx.restore();
}

function drawWandRod(wf, now) {
  const u = wf.scale;
  const dx = wf.rodEndX - wf.handX;
  const dy = wf.rodEndY - wf.handY;
  const len = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / len, uy = dy / len;
  const step = Math.max(2.4, 3 * u);
  for (let d = 0; d < len; d += step) {
    const band = Math.round(d / step);
    const cx = wf.handX + ux * (d + step / 2);
    const cy = wf.handY + uy * (d + step / 2);
    const w = (band % 2 === 0 ? 4.1 : 3.5) * u;
    r(cx - ux * step / 2 - w / 2, cy - uy * step / 2 - w / 2, w, w, band % 2 === 0 ? '#8a5a33' : '#7a4d2b');
    // 左上高光小方块，保持像素受光感
    r(cx - ux * step / 2 - w / 2 + w * 0.18, cy - uy * step / 2 - w / 2 + w * 0.14, w * 0.28, w * 0.28, '#c98d55');
  }
  const cap = 2.6 * u;
  r(wf.rodEndX - cap / 2, wf.rodEndY - cap / 2, cap, cap, '#5d3a20');
  r(wf.rodEndX - cap * 0.22, wf.rodEndY - cap * 0.3, cap * 0.5, cap * 0.5, '#8a5a33');
}

function drawWandString(wf, now) {
  const u = wf.scale;
  const dist = Math.hypot(wf.tipX - wf.rodEndX, wf.tipY - wf.rodEndY);
  const n = Math.max(4, Math.round(dist / Math.max(1.8, 2.2 * u)));
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const inv = 1 - k;
    const x = inv * inv * wf.rodEndX + 2 * inv * k * wf.ctrlX + k * k * wf.tipX;
    const y = inv * inv * wf.rodEndY + 2 * inv * k * wf.ctrlY + k * k * wf.tipY;
    const d = Math.max(1.2, 1.7 * u);
    r(x - d / 2, y - d / 2, d, d, i % 2 === 0 ? 'rgba(93,58,34,.95)' : 'rgba(140,92,55,.85)');
  }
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
  const spread = (2.8 + (1 - wf.grip) * 2.4) * u;
  const bob = Math.round(Math.sin(now / 110) * 1.5) * 0.5 * u;
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.globalAlpha *= wpClamp01(wf.grip * 1.2);
    r(wf.tipX + s * spread - 1.3 * u, wf.tipY - 1.2 * u + bob, 2.6 * u, 2.3 * u, C.body);
    r(wf.tipX + s * spread - 0.45 * u, wf.tipY - 0.1 * u + bob, 0.9 * u, 0.7 * u, C.pink);
    ctx.restore();
  }
}

function drawWandPlay(now) {
  if (!wandPlay.active) return;
  const wf = getWandPlayFrame(now);
  if (wf.propAlpha <= 0.005 || wf.phase === 'groom' || wf.phase === 'settle') return;
  ctx.save();
  ctx.globalAlpha = wpClamp01(wf.propAlpha);
  drawWandRod(wf, now);
  drawWandPixelHand(wf, now);
  drawWandString(wf, now);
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

// ===== 触摸特写场景（P4）：推近镜头看部位，复用逗猫棒时间线模式 =====
const touchScene = { active: false, zone: '', tier: 'neutral', startAt: 0, dur: 0 };
const TOUCH_SCENE_MS = { paw: 5400, head: 6200, belly: 8200 };
const TOUCH_SCENE_SAY = {
  paw: {
    sweet: ['软软的肉垫…轻一点戳喵', '豆豆！好多豆豆', '再碰一下下嘛'],
    neutral: ['就…就戳一下下', '轻一点，爪爪还在', '嗯…可以'],
    cold: ['爪爪不是随便碰的', '就一下，别得寸进尺', '哼，收走了'],
  },
  head: {
    sweet: ['蹭蹭…头顶最舒服', '再摸一会儿嘛', '手心好暖…呼噜'],
    neutral: ['嗯…轻一点', '可以摸，但别太久', '就…这样吧'],
    cold: ['停。今天不摸头', '不要按我的耳朵', '说了不行，哼'],
  },
  belly: {
    sweet: ['肚皮…只给你摸一下', '呼噜…再挠挠', '翻过来啦，轻一点'],
    neutral: ['先看看你想做什么', '就…摸一下下', '肚皮不是随便碰的'],
    cold: ['爪子护住了，没门', '肚皮不行', '再伸过来就躲开'],
  },
};

function startTouchScene(zone, options) {
  if (feedPhase) { say('先让我把饭吃完嘛', 1500); return; }
  if (wandPlay.active) { say('先等我把这根抓住嘛', 1200); return; }
  if (!TOUCH_SCENE_MS[zone]) return;
  const o = options || {};
  // 先锁定本次互动的表情档位，避免 noteFunInteraction 抬心情后动画和台词串档。
  const tier = o.tier === 'sweet' || o.tier === 'neutral' || o.tier === 'cold'
    ? o.tier
    : moodTier();
  manualSleep = false;
  petting = false; moving = false; dragStart = null; petLastPoint = null;
  petFx.active = false; petFx.demo = false;
  cat.target = null;
  touchScene.active = true;
  touchScene.zone = zone;
  touchScene.tier = tier;
  touchScene.startAt = performance.now();
  touchScene.dur = TOUCH_SCENE_MS[zone];
  cat.reactKind = '';
  cat.happy = 1200;
  const lines = TOUCH_SCENE_SAY[zone] || TOUCH_SCENE_SAY.head;
  say(pick(lines[tier] || lines.neutral), tier === 'cold' ? 2200 : 1800);
  noteFunInteraction(3.2, 0.3);
}

function getHeadTouchFrame(t, D) {
  const fr = {
    alpha: 1, partScale: 1, press: 0, spring: 0, strokeX: 0, done: false,
    handDX: 0, handDY: 0, handRot: 0, handAlpha: 1, handScale: 1,
    headDX: 0, headDY: 0, headRot: 0,
    earRelax: 0, earLift: 0, earFlat: 0, earFoldL: 0, earFoldR: 0,
    earTwitchL: 0, earTwitchR: 0,
    eyeMode: 'look', gazeX: 0, gazeY: 0, mouth: 'neutral',
    cheeks: 0, angry: 0, heartRate: 0,
  };
  if (t >= D) { fr.done = true; fr.alpha = 0; return fr; }
  const fadeOut = wpEaseInOut(wpSeg(t, D - 0.5, D));
  fr.alpha = Math.max(0, Math.min(wpEaseOut(wpSeg(t, 0, 0.2)), 1 - fadeOut));
  fr.partScale = 0.91 + 0.09 * wpEaseOut(wpSeg(t, 0, 0.62)) - 0.06 * fadeOut;
  const tier = touchScene.tier;

  if (tier === 'sweet') {
    if (t < 0.9) {
      const p = wpEaseOut(wpSeg(t, 0, 0.9));
      fr.handDX = (1 - p) * 150;
      fr.handDY = -(1 - p) * 72;
      fr.handAlpha = wpSeg(t, 0.02, 0.2);
      fr.eyeMode = p < 0.42 ? 'look' : 'squint';
      fr.gazeX = 0.22; fr.gazeY = -0.03;
      fr.earLift = 0.14 * p;
      fr.headDX = 3 * p;
      fr.mouth = p < 0.45 ? 'neutral' : 'happy';
    } else if (t < 2.35) {
      const it = t - 0.9;
      const wave = Math.sin(it * 2.75);
      fr.strokeX = wave * 0.82;
      fr.press = 0.38 + Math.abs(Math.cos(it * 2.75)) * 0.44;
      fr.headDX = 3.5;
      fr.eyeMode = 'content';
      fr.earRelax = 0.34;
      fr.mouth = 'happy';
      fr.cheeks = 0.85;
      fr.heartRate = 0.025;
    } else if (t < 3.55) {
      const q = wpSeg(t, 2.35, 3.55);
      const nuzzle = Math.sin(q * Math.PI);
      fr.strokeX = Math.sin(q * Math.PI * 1.45) * 0.42;
      fr.press = 0.52;
      fr.headDX = 12 * nuzzle;
      fr.headRot = 0.026 * nuzzle;
      fr.handDX = -5 * nuzzle;
      fr.eyeMode = 'content';
      fr.earRelax = 0.38;
      fr.mouth = 'happy';
      fr.cheeks = 0.9;
      fr.heartRate = 0.03 + nuzzle * 0.035;
    } else if (t < 5.0) {
      const it = t - 3.55;
      fr.strokeX = Math.sin(it * 2.65) * 0.76;
      fr.press = 0.46 + Math.abs(Math.cos(it * 2.65)) * 0.34;
      fr.headDX = 7;
      fr.eyeMode = 'content';
      fr.earRelax = 0.42;
      fr.mouth = 'happy';
      fr.cheeks = 0.8;
      fr.heartRate = 0.022;
    } else {
      const q = wpEaseInOut(wpSeg(t, 5.0, D));
      fr.handDX = 70 * q;
      fr.handDY = -70 * q;
      fr.handAlpha = 1 - q;
      fr.headDX = 12 * (1 - q);
      fr.press = 0.35 * (1 - q);
      fr.eyeMode = q < 0.58 ? 'squint' : 'content';
      fr.earRelax = 0.4 * (1 - q);
      fr.mouth = q < 0.55 ? 'neutral' : 'happy';
      fr.cheeks = 0.6 * (1 - q);
    }
  } else if (tier === 'neutral') {
    if (t < 0.95) {
      const p = wpEaseOut(wpSeg(t, 0, 0.95));
      fr.handDX = (1 - p) * 150;
      fr.handDY = -(1 - p) * 72;
      fr.handAlpha = wpSeg(t, 0.02, 0.2);
      fr.eyeMode = 'look';
      fr.gazeX = 0.22; fr.gazeY = -0.02;
      fr.earLift = 0.2 * p;
      fr.mouth = 'neutral';
    } else if (t < 4.65) {
      const it = t - 0.95;
      fr.strokeX = Math.sin(it * 2.35) * 0.72;
      fr.press = 0.32 + Math.abs(Math.cos(it * 2.35)) * 0.34;
      fr.headDX = 1.5 + Math.sin(it * 1.8) * 1.2;
      fr.eyeMode = 'squint';
      fr.gazeX = 0.04; fr.gazeY = 0.02;
      fr.earRelax = 0.2;
      fr.mouth = 'neutral';
      fr.cheeks = 0.22;
      // 只让右耳轻抖一下：表现“还行，但没那么投入”。
      if (t > 2.35 && t < 3.18) {
        fr.earTwitchR = Math.sin((t - 2.35) * 38) * 0.45;
        fr.earFoldR = 0.12;
      }
    } else if (t < 5.55) {
      const q = wpEaseInOut(wpSeg(t, 4.65, 5.55));
      fr.handDX = 70 * q;
      fr.handDY = -62 * q;
      fr.handAlpha = 1 - q;
      fr.press = 0.45 * (1 - q);
      fr.eyeMode = q < 0.55 ? 'squint' : 'look';
      fr.gazeX = 0.08; fr.gazeY = -0.08;
      fr.earRelax = 0.22 * (1 - q);
      fr.earFoldR = 0.1 * (1 - q);
      fr.mouth = 'neutral';
    } else {
      const q = wpEaseInOut(wpSeg(t, 5.55, D));
      fr.eyeMode = 'look';
      fr.gazeX = 0.1; fr.gazeY = -0.05;
      fr.earRelax = 0.12 * (1 - q);
      fr.mouth = 'neutral';
      fr.cheeks = 0.1 * (1 - q);
    }
  } else {
    // 高冷档：先立耳看手，接触瞬间压耳，再摊成飞机耳并侧头躲开。
    fr.handScale = 0.88;
    if (t < 0.72) {
      const p = wpEaseOut(wpSeg(t, 0, 0.72));
      fr.handDX = (1 - p) * 150;
      fr.handDY = -(1 - p) * 72;
      fr.handAlpha = wpSeg(t, 0.02, 0.2);
      fr.eyeMode = p < 0.42 ? 'look' : 'wide';
      fr.gazeX = 0.23; fr.gazeY = -0.02;
      fr.earLift = 0.62 * p;
      fr.headDX = -5 * p;
      fr.mouth = p < 0.45 ? 'neutral' : 'worried';
    } else if (t < 1.25) {
      const q = wpEaseOut(wpSeg(t, 0.72, 1.0));
      fr.press = 0.58 * q;
      fr.headDX = -8 - 8 * q;
      fr.headDY = 2 * q;
      fr.headRot = -0.025 * q;
      fr.eyeMode = q < 0.5 ? 'wide' : 'annoyed';
      fr.earRelax = 0.78 * q;
      fr.earLift = 0.08 * (1 - q);
      fr.mouth = 'worried';
      fr.angry = q * 0.45;
    } else if (t < 2.05) {
      const q = wpEaseOut(wpSeg(t, 1.25, 2.05));
      fr.press = 0.55 * (1 - q);
      fr.earFlat = q * 0.95;
      fr.eyeMode = q < 0.62 ? 'wide' : 'annoyed';
      fr.headDX = -16 - 22 * q;
      fr.headDY = 2;
      fr.headRot = -0.09 * q;
      fr.handDX = 8 + 152 * q;
      fr.handDY = -2 - 54 * q;
      fr.handRot = 0.22 * q;
      fr.gazeX = -0.18;
      fr.mouth = 'frown';
      fr.angry = 0.55 + q * 0.45;
    } else if (t < 4.35) {
      const wiggle = Math.sin((t - 2.05) * 4.7);
      fr.earFlat = 0.95;
      fr.eyeMode = 'annoyed';
      fr.headDX = -43 + wiggle * 2.5;
      fr.headDY = 2.5;
      fr.headRot = -0.09 + wiggle * 0.007;
      fr.handDX = 172 + (t - 2.05) * 14 + wiggle * 6;
      fr.handDY = -84 + Math.cos((t - 2.05) * 4.7) * 4;
      fr.handRot = 0.1;
      fr.gazeX = -0.24; fr.gazeY = 0.04;
      fr.mouth = 'frown';
      fr.angry = 1;
      if (t > 3.1) fr.earTwitchR = Math.sin((t - 3.1) * 34) * 0.16;
    } else if (t < 5.45) {
      const q = wpEaseInOut(wpSeg(t, 4.35, 5.45));
      fr.earFlat = 0.92 - 0.42 * q;
      fr.eyeMode = q < 0.52 ? 'annoyed' : 'look';
      fr.gazeX = -0.2; fr.gazeY = 0.02;
      fr.headDX = -28 * (1 - q * 0.3);
      fr.headDY = 2.5 * (1 - q);
      fr.headRot = -0.075 * (1 - q);
      fr.handDX = 185 + 55 * q;
      fr.handDY = -82 - 35 * q;
      fr.handAlpha = 1 - q;
      fr.mouth = q < 0.68 ? 'frown' : 'neutral';
      fr.angry = 1 - q;
    } else {
      const q = wpEaseInOut(wpSeg(t, 5.45, D));
      fr.earFlat = 0.35 * (1 - q);
      fr.eyeMode = 'look';
      fr.gazeX = -0.17; fr.gazeY = -0.02;
      fr.headDX = -22 * (1 - q);
      fr.headDY = 1.2 * (1 - q);
      fr.headRot = -0.025 * (1 - q);
      fr.handDX = 130;
      fr.handDY = -68;
      fr.handAlpha = 0;
      fr.mouth = 'neutral';
      fr.angry = 0;
    }
  }
  if (!fr.brow) {
    fr.brow = fr.eyeMode === 'annoyed' ? 'angry'
      : fr.eyeMode === 'wide' ? 'worried'
        : fr.eyeMode === 'look' ? 'curious'
          : fr.eyeMode === 'content' || fr.eyeMode === 'squint' ? 'soft'
            : 'none';
  }
  return fr;
}

function getBellyTouchFrame(t, D) {
  const fr = {
    alpha: 1, done: false,
    rootX: 0, rootY: 0, rootRot: 0, rootSX: 1, rootSY: 1,
    exposeK: 0, press: 0, spring: 0, guardK: 0, retreatK: 0,
    pawKick: 0, tailSwing: 0, rollWave: 0,
    headDX: 0, headDY: 0, headRot: 0,
    earRelax: 0, earPerk: 0, earFlat: 0, earFoldL: 0, earFoldR: 0,
    earTwitchL: 0, earTwitchR: 0,
    eyeMode: 'look', gazeX: 0, gazeY: 0, mouth: 'neutral', cheeks: 0, angry: 0,
    handDX: 0, handDY: 0, handRot: 0, handAlpha: 1, handScale: 1,
    heartRate: 0,
  };
  if (t >= D) { fr.done = true; fr.alpha = 0; return fr; }
  fr.alpha = Math.max(0, Math.min(wpEaseOut(wpSeg(t, 0, 0.18)), 1 - wpEaseInOut(wpSeg(t, D - 0.5, D))));
  const tier = touchScene.tier;

  if (tier === 'sweet') {
    if (t < 0.72) {
      const p = wpEaseOut(wpSeg(t, 0, 0.72));
      fr.handDX = (1 - p) * 132;
      fr.handDY = -(1 - p) * 34;
      fr.handAlpha = wpSeg(t, 0.02, 0.2);
      fr.eyeMode = p < 0.58 ? 'look' : 'squint';
      fr.gazeX = 0.22; fr.gazeY = -0.02;
      fr.earPerk = 0.22 * p;
      fr.headDX = 2 * p; fr.headRot = -0.018 * p;
      fr.mouth = 'neutral';
    } else if (t < 1.38) {
      const q = wpEaseOut(wpSeg(t, 0.72, 1.38));
      fr.handAlpha = 1;
      fr.press = 0.82 * Math.sin(q * Math.PI * 0.72);
      fr.exposeK = 0.42 * q;
      fr.rootRot = -0.08 * q;
      fr.rootX = -2 * q;
      fr.rootSX = 1 - 0.035 * q;
      fr.rootSY = 1 - 0.045 * fr.press;
      fr.eyeMode = q < 0.62 ? 'squint' : 'content';
      fr.gazeX = 0.08; fr.earRelax = 0.12 * q;
      fr.pawKick = 0.18 * q;
      fr.tailSwing = Math.sin(t * 8) * 0.24;
      fr.mouth = 'neutral';
    } else if (t < 6.0) {
      const p = wpSeg(t, 1.38, 6.0);
      const phase = p * Math.PI * 4;
      const wave = Math.sin(phase);
      fr.rollWave = wave;
      fr.exposeK = 1;
      fr.rootRot = wave * 0.72;
      fr.rootX = wave * 30;
      fr.rootY = -Math.abs(wave) * 2.2 + Math.cos(phase * 2) * 0.6;
      fr.rootSX = 1 - Math.abs(wave) * 0.055;
      fr.rootSY = 1 + Math.abs(wave) * 0.035;
      fr.press = 0.2 + Math.abs(Math.cos(phase)) * 0.18;
      fr.spring = Math.sin(phase * 2) * 0.055 * (0.45 + Math.abs(wave));
      fr.pawKick = Math.abs(wave) * 0.5 + Math.max(0, wave) * 0.22;
      fr.tailSwing = Math.sin(phase + 0.8) * (0.8 + Math.abs(wave) * 0.85);
      fr.headRot = -wave * 0.035;
      fr.headDX = wave * 2.4;
      fr.headDY = Math.abs(wave) * -0.55;
      fr.eyeMode = 'content';
      fr.earRelax = 0.46;
      fr.earTwitchR = Math.sin((t - 1.38) * 9) * 0.035;
      fr.mouth = 'happy';
      fr.cheeks = 0.82;
      fr.heartRate = 0.022;
    } else if (t < 7.35) {
      const q = wpEaseInOut(wpSeg(t, 6.0, 7.35));
      fr.exposeK = 1 - q * 0.86;
      fr.rootRot = Math.sin((t - 6.0) * 15) * 0.12 * (1 - q);
      fr.rootX = Math.sin((t - 6.0) * 13) * 13 * (1 - q);
      fr.rootY = -Math.sin(q * Math.PI) * 2;
      fr.rootSX = 1 - 0.06 * Math.sin(q * Math.PI);
      fr.rootSY = 1 + 0.07 * Math.sin(q * Math.PI);
      fr.press = 0.12 * (1 - q);
      fr.spring = Math.sin((t - 6.0) * 18) * 0.09 * (1 - q);
      fr.pawKick = 0.1 * (1 - q);
      fr.tailSwing = Math.sin(t * 4.5) * 0.35 * (1 - q);
      fr.headDX = 1.4 * (1 - q);
      fr.eyeMode = q < 0.7 ? 'content' : 'squint';
      fr.earRelax = 0.42 * (1 - q * 0.45);
      fr.mouth = q < 0.68 ? 'happy' : 'neutral';
      fr.cheeks = 0.62 * (1 - q * 0.5);
    } else {
      const q = wpEaseInOut(wpSeg(t, 7.35, D - 0.5));
      fr.exposeK = 0.14 * (1 - q);
      fr.rootX = 7 * (1 - q);
      fr.rootRot = -0.025 * (1 - q);
      fr.handDX = 122 * q;
      fr.handDY = -42 * q;
      fr.handAlpha = 1 - q;
      fr.eyeMode = 'squint';
      fr.gazeX = 0.1; fr.gazeY = -0.04;
      fr.earRelax = 0.25 * (1 - q);
      fr.mouth = 'neutral';
    }
  } else if (tier === 'neutral') {
    if (t < 0.9) {
      const p = wpEaseOut(wpSeg(t, 0, 0.9));
      fr.handDX = (1 - p) * 132;
      fr.handDY = -(1 - p) * 34;
      fr.handAlpha = wpSeg(t, 0.02, 0.2);
      fr.eyeMode = 'look';
      fr.gazeX = 0.23; fr.gazeY = -0.03;
      fr.earPerk = 0.3 * p;
      fr.headDX = -3 * p; fr.headRot = 0.02 * p;
      fr.mouth = 'neutral';
    } else if (t < 1.88) {
      const q = wpEaseOut(wpSeg(t, 0.9, 1.88));
      fr.exposeK = 0.48 * q;
      fr.rootRot = -0.23 * q;
      fr.rootX = -6 * q;
      fr.press = 0.48 * Math.sin(q * Math.PI * 0.7);
      fr.rootSX = 1 - 0.025 * q;
      fr.rootSY = 1 - 0.035 * fr.press;
      fr.headDX = -5 * q; fr.headRot = 0.045 * q;
      fr.eyeMode = q < 0.65 ? 'look' : 'squint';
      fr.gazeX = 0.16; fr.gazeY = 0.03;
      fr.earPerk = 0.22 * (1 - q); fr.earRelax = 0.18 * q;
      fr.mouth = 'neutral';
    } else if (t < 3.12) {
      const p = wpSeg(t, 1.88, 3.12);
      fr.exposeK = 0.48;
      fr.rootRot = -0.23 + Math.sin(p * Math.PI * 2) * 0.035;
      fr.rootX = -6;
      fr.press = 0.22 + Math.abs(Math.cos(p * Math.PI * 2)) * 0.22;
      fr.spring = Math.sin(p * Math.PI * 4) * 0.06;
      fr.rootSX = 0.975 - fr.press * 0.018;
      fr.rootSY = 1 - fr.press * 0.035;
      fr.headDX = -5; fr.headRot = 0.045;
      fr.eyeMode = 'squint'; fr.gazeX = 0.06; fr.gazeY = 0.03;
      fr.earRelax = 0.3; fr.mouth = 'neutral'; fr.cheeks = 0.18;
      fr.tailSwing = Math.sin(t * 4.1) * 0.24;
    } else if (t < 5.35) {
      const p = wpSeg(t, 3.12, 5.35);
      const wave = Math.sin(p * Math.PI * 2);
      fr.rollWave = wave;
      fr.exposeK = 0.48 + Math.abs(wave) * 0.08;
      fr.rootRot = -0.23 + wave * 0.13;
      fr.rootX = -6 + wave * 8;
      fr.rootY = -Math.abs(wave) * 0.9;
      fr.rootSX = 0.975 - Math.abs(wave) * 0.018;
      fr.rootSY = 1 + Math.abs(wave) * 0.018;
      fr.press = 0.24 + Math.abs(Math.cos(p * Math.PI * 2)) * 0.1;
      fr.headDX = -5; fr.headRot = 0.045 - wave * 0.012;
      fr.eyeMode = 'squint'; fr.gazeX = 0.04; fr.gazeY = 0.02;
      fr.earRelax = 0.3; fr.mouth = 'neutral'; fr.cheeks = 0.14;
      fr.tailSwing = Math.sin(p * Math.PI * 2 + 0.7) * 0.34;
    } else if (t < 6.35) {
      const q = wpEaseInOut(wpSeg(t, 5.35, 6.35));
      fr.exposeK = 0.42 * (1 - q);
      fr.rootRot = -0.2 * (1 - q);
      fr.rootX = -5 * (1 - q);
      fr.handDX = 116 * q;
      fr.handDY = -36 * q;
      fr.handAlpha = 1 - q;
      fr.eyeMode = q < 0.45 ? 'squint' : 'look';
      fr.gazeX = 0.12; fr.gazeY = -0.02;
      fr.earRelax = 0.24 * (1 - q);
      fr.mouth = 'neutral';
    } else {
      const q = wpEaseInOut(wpSeg(t, 6.35, D - 0.5));
      fr.rootX = -2 * (1 - q); fr.rootRot = -0.04 * (1 - q);
      fr.eyeMode = 'look'; fr.gazeX = 0.1; fr.gazeY = -0.03;
      fr.mouth = 'neutral';
    }
  } else {
    if (t < 0.95) {
      const p = wpEaseOut(wpSeg(t, 0, 0.95));
      fr.handScale = 0.9;
      fr.handDX = (1 - p) * 142;
      fr.handDY = -(1 - p) * 38;
      fr.handAlpha = wpSeg(t, 0.02, 0.2);
      fr.eyeMode = p < 0.48 ? 'look' : 'wide';
      fr.gazeX = 0.24; fr.gazeY = -0.01;
      fr.earPerk = 0.65 * p;
      fr.headDX = -4 * p; fr.headRot = 0.022 * p;
      fr.mouth = p < 0.55 ? 'neutral' : 'worried';
    } else if (t < 1.25) {
      const q = wpEaseOut(wpSeg(t, 0.95, 1.25));
      fr.guardK = q;
      fr.press = 0.62 * q;
      fr.rootSY = 1 - 0.05 * q;
      fr.eyeMode = 'wide'; fr.gazeX = 0.18;
      fr.earPerk = 0.52 * (1 - q); fr.earRelax = 0.6 * q;
      fr.headDX = -7 * q; fr.headRot = 0.05 * q;
      fr.mouth = 'worried'; fr.angry = 0.2 * q;
    } else if (t < 3.25) {
      const q = wpEaseOut(wpSeg(t, 1.25, 3.25));
      fr.guardK = 1;
      fr.retreatK = q;
      fr.rootX = -42 * q;
      fr.rootY = -3 * q;
      fr.rootRot = -0.17 * q;
      fr.rootSX = 0.96; fr.rootSY = 0.95;
      fr.headDX = -12 - 18 * q; fr.headDY = 1.5;
      fr.headRot = 0.07 * q;
      fr.earFlat = 0.96 * q; fr.earRelax = 0.45;
      fr.eyeMode = q < 0.58 ? 'wide' : 'annoyed';
      fr.gazeX = -0.22; fr.gazeY = 0.03;
      fr.mouth = 'frown'; fr.angry = 0.45 + q * 0.55;
      fr.handDX = 78 * q; fr.handDY = -38 * q; fr.handRot = 0.34 * q;
      fr.handAlpha = 1 - q * 0.78;
      fr.tailSwing = -Math.sin(q * Math.PI) * 0.75;
    } else if (t < 6.6) {
      const wiggle = Math.sin((t - 3.25) * 5.2);
      fr.guardK = 1; fr.retreatK = 1;
      fr.rootX = -42 + wiggle * 1.4;
      fr.rootY = -3; fr.rootRot = -0.17 + wiggle * 0.006;
      fr.rootSX = 0.96; fr.rootSY = 0.95;
      fr.headDX = -30; fr.headDY = 1.5; fr.headRot = 0.07;
      fr.earFlat = 0.96; fr.earRelax = 0.45;
      fr.eyeMode = 'annoyed'; fr.gazeX = -0.24; fr.gazeY = 0.04;
      fr.mouth = 'frown'; fr.angry = 1;
      fr.handDX = 126; fr.handDY = -62; fr.handAlpha = 0;
      fr.tailSwing = wiggle * 0.42;
      if (t > 5.4) fr.earTwitchR = Math.sin((t - 5.4) * 32) * 0.14;
    } else {
      const q = wpEaseInOut(wpSeg(t, 6.6, D - 0.5));
      fr.guardK = 1 - q * 0.55; fr.retreatK = 1 - q;
      fr.rootX = -42 * (1 - q);
      fr.rootY = -3 * (1 - q); fr.rootRot = -0.17 * (1 - q);
      fr.rootSX = 0.96 + 0.04 * q; fr.rootSY = 0.95 + 0.05 * q;
      fr.headDX = -30 * (1 - q); fr.headDY = 1.5 * (1 - q);
      fr.headRot = 0.07 * (1 - q);
      fr.earFlat = 0.96 - 0.5 * q; fr.earRelax = 0.45;
      fr.eyeMode = q < 0.58 ? 'annoyed' : 'look';
      fr.gazeX = -0.2; fr.gazeY = 0.02;
      fr.mouth = q < 0.65 ? 'frown' : 'neutral';
      fr.angry = 1 - q;
    }
  }
  return fr;
}
function getTouchSceneFrame(now) {
  const t = (now - touchScene.startAt) / 1000;
  const D = touchScene.dur / 1000;
  if (touchScene.zone === 'head') return getHeadTouchFrame(t, D);
  if (touchScene.zone === 'belly') return getBellyTouchFrame(t, D);

  const fr = { alpha: 1, partScale: 1, press: 0, spring: 0, strokeX: 0, handRise: 0, done: false };
  if (t < 0.7) {
    const p = wpEaseOut(t / 0.7);
    fr.alpha = p;
    fr.partScale = 0.9 + 0.1 * p;
    fr.handRise = (1 - p) * 110;
  } else if (t < D - 0.8) {
    const it = t - 0.7;
    // 戳肉垫：约 1.05s 一次，按下-压扁-回弹
    const p = (it % 1.05) / 1.05;
    fr.press = p < 0.16 ? wpEaseOut(p / 0.16)
      : p < 0.32 ? 1
      : Math.max(0, 1 - wpEaseOut((p - 0.32) / 0.52));
    fr.spring = (p >= 0.32 && p < 0.88)
      ? Math.sin((p - 0.32) * 26) * 0.5 * (1 - (p - 0.32) / 0.56) : 0;
  } else if (t < D) {
    const p = wpEaseInOut((t - (D - 0.8)) / 0.8);
    fr.alpha = 1 - p;
    fr.partScale = 1 - 0.1 * p;
    fr.handRise = p * 110;
  } else fr.done = true;
  return fr;
}

function drawTouchScene(now) {
  const fr = getTouchSceneFrame(now);
  if (fr.done) { touchScene.active = false; return; }
  ctx.save();
  ctx.globalAlpha = fr.alpha;
  if (touchScene.zone === 'paw') drawPawCloseup(now, fr);
  else if (touchScene.zone === 'belly') drawBellyCloseup(now, fr);
  else drawHeadCloseup(now, fr);
  ctx.restore();
}

// 爪垫特写：软萌爪印造型（大肉垫 + 四颗悬浮趾豆）+ 戳手指从画面下方顶肉垫
const FINGER_UP_TIP = { x: 505.5, y: 28.7 }; // 指尖在翻转素材里的锚点
function shadeHex(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  return 'rgb(' + Math.round(((n >> 16) & 255) * f) + ',' + Math.round(((n >> 8) & 255) * f) + ',' + Math.round((n & 255) * f) + ')';
}
function mixHex(a, b, t) {
  const na = parseInt(a.slice(1), 16), nb = parseInt(b.slice(1), 16);
  return 'rgb('
    + Math.round(((na >> 16) & 255) * (1 - t) + ((nb >> 16) & 255) * t) + ','
    + Math.round(((na >> 8) & 255) * (1 - t) + ((nb >> 8) & 255) * t) + ','
    + Math.round((na & 255) * (1 - t) + (nb & 255) * t) + ')';
}
function drawPawCloseup(now, fr) {
  const u = S * sizeScale;
  const p = u;
  const cx = W * 0.5, cy = H * 0.44;
  const padScaleY = 1 - fr.press * 0.14 + fr.spring * 0.1;
  const beanSpread = 1 + fr.press * 0.06;
  ctx.fillStyle = 'rgba(0,0,0,.14)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 24 * p, 22 * p, 5.5 * p, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(fr.partScale * p, fr.partScale * p * (1 - fr.press * 0.03));
  // 颜色跟随当前皮肤色的肉垫色
  const padDark = mixHex(C.pink, '#c94f74', 0.45);
  const padLight = mixHex(C.pink, '#ffffff', 0.6);
  // 圆形像素填充：一行一格、宽度按半格取整，圆润不方正
  function pxCircle(cx0, cy0, rad, color) {
    for (let y = Math.ceil(-rad); y < rad; y += 1) {
      const half = Math.sqrt(Math.max(0, rad * rad - (y + 0.5) * (y + 0.5)));
      const w = Math.max(0.5, Math.round(half * 4) / 2); // 圆的整宽 = 2*half，再按半格取整
      r(cx0 - w / 2, cy0 + y, w, 1, color);
    }
  }
  // —— 四颗趾豆：中间高两边低，深色描边 + 高光 ——
  const beans = [[-11.2, -4.6], [-5.1, -11], [5.1, -11], [11.2, -4.6]];
  for (const [bx0, by] of beans) {
    const bx = bx0 + (bx0 < 0 ? -1 : 1) * (beanSpread - 1) * 3;
    ctx.save();
    ctx.translate(bx, by);
    ctx.scale(0.92, 1);
    pxCircle(0, 0, 4.5, padDark);
    pxCircle(0, 0, 3.6, C.pink);
    r(-2.2, -2.4, 1.8, 1.6, padLight);
    ctx.restore();
  }
  // —— 大肉垫：圆形，压下压扁、松开 Q 弹 ——
  ctx.save();
  ctx.translate(0, 8);
  ctx.scale(1 + (1 - padScaleY) * 0.45, padScaleY);
  pxCircle(0, 0, 12, padDark);
  pxCircle(0, 0, 11, C.pink);
  // 底部沿弧线压一圈暗色
  ctx.save();
  ctx.beginPath();
  ctx.rect(-12, 4, 24, 9);
  ctx.clip();
  pxCircle(0, 1.5, 10.2, shadeHex(C.pink, 0.9));
  ctx.restore();
  r(-8, -6, 4, 3, padLight);      // 左上高光
  r(-9.5, -2, 2, 4.5, padLight);  // 侧边高光
  ctx.restore();
  ctx.restore();
  // 戳手指：翻转素材，指尖锚点 (505.5, 28.7)，从下往上顶
  if (PIXEL_HAND.finger && PIXEL_HAND.finger.ready) {
    const fs = 0.5 * (sizeScale || 1);
    const img = PIXEL_HAND.finger.img;
    const dw = img.naturalWidth * fs, dh = img.naturalHeight * fs;
    const tipX = cx - 4 * u + Math.sin(now / 620) * 2 * u;
    const tipY = cy + 14 * p + 30 - fr.press * 24 + fr.handRise + Math.sin(now / 200) * 2;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, tipX - FINGER_UP_TIP.x * fs, tipY - FINGER_UP_TIP.y * fs, dw, dh);
    ctx.imageSmoothingEnabled = true;
  }
  if (fr.press > 0.96 && Math.random() < 0.3) spawnParticle(cx + (Math.random() * 40 - 20), cy - 40 * u, '♥');
}

// 摸肚皮特写：整只猫共享根旋转与压缩，主动侧翻后再左右打滚。
function drawBellyCloseup(now, fr) {
  const u = S * sizeScale;
  const k = u * 3.05;
  const cx = W * 0.5;
  const cy = H * 0.47;
  const rootX = cx + (fr.rootX || 0) * sizeScale;
  const rootY = cy + (fr.rootY || 0) * sizeScale + (fr.press || 0) * 1.8 * sizeScale;
  const rootRot = fr.rootRot || 0;
  const rootSX = fr.rootSX || 1;
  const rootSY = (fr.rootSY || 1) * (1 - (fr.press || 0) * 0.035);

  ctx.save();
  ctx.globalAlpha *= 0.16;
  ctx.fillStyle = C.dark;
  ctx.beginPath();
  ctx.ellipse(rootX, rootY + 96 * sizeScale, 116 * sizeScale, 19 * sizeScale, rootRot * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 滚到两侧时补几条硬边速度线，速度靠形状和位置表达，不额外加圆润特效。
  if (Math.abs(fr.rollWave || 0) > 0.28) {
    const side = fr.rollWave > 0 ? -1 : 1;
    ctx.save();
    ctx.globalAlpha *= 0.26 + Math.abs(fr.rollWave) * 0.2;
    for (let i = 0; i < 4; i++) {
      r(rootX + side * (122 + i * 13) * sizeScale,
        rootY - 38 * sizeScale + i * 18 * sizeScale,
        (13 + i * 3) * sizeScale, 2 * sizeScale, C.stripe);
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(rootX, rootY + (fr.spring || 0) * 15 * sizeScale);
  ctx.rotate(rootRot);
  ctx.scale(k * rootSX, k * rootSY);

  // 尾巴是最外层的重量提示：根旋转之外再单独缓慢甩动。
  ctx.save();
  ctx.translate(-10.5, 4.3);
  ctx.rotate(-0.16 + (fr.tailSwing || 0) * 0.18);
  for (let i = 0; i < 6; i++) {
    r(-i * 1.28, -0.6 + i * 0.62 + Math.sin(i * 0.9) * 0.16,
      1.9, 1.55, i >= 4 ? C.stripe : C.body);
  }
  r(-7.2, 2.2, 1.7, 1.45, C.stripe);
  ctx.restore();

  // 后腿垫在身体下方，让翻肚时有真实重量，而不是一块布票。
  r(-10.2, 4.4, 7.2, 5.1, C.body);
  r(-10.8, 7.2, 6.8, 2.3, C.body);
  r(-9.4, 8.4, 3.7, 1.35, C.stripe);
  r(-10.2, 8.5, 1.25, 0.9, C.pink);

  // 身体采用阶梯轮廓；背脊和侧腹都随根变换一起翻滚。
  r(-6.2, -5.7, 12.1, 1.5, C.body);
  r(-8.7, -4.25, 15.9, 2.0, C.body);
  r(-10.7, -2.35, 20.2, 3.1, C.body);
  r(-11.3, 0.3, 21.6, 6.6, C.body);
  r(-9.5, 6.5, 18.0, 2.15, C.body);
  r(-7.0, 8.25, 13.2, 1.25, C.body);
  r(-5.0, -6.15, 8.8, 1.05, C.stripe);
  r(-8.8, -3.4, 4.9, 1.1, C.stripe);
  r(-10.4, -0.8, 4.0, 1.25, C.stripe);
  r(-10.7, 2.1, 4.8, 1.1, C.stripe);
  r(-9.4, 5.0, 3.9, 0.95, C.stripe);

  // 肚皮只露浅色方块和一层阶梯阴影，保持现有橘猫皮肤的原版配色。
  const expose = wpClamp01(fr.exposeK || 0);
  if (expose > 0.03) {
    const top = -0.55 + (1 - expose) * 1.1;
    const width = 4.8 + expose * 5.7;
    ctx.save();
    ctx.globalAlpha *= 0.42 + expose * 0.58;
    r(-width * 0.72, top, width * 1.44, 1.45, C.light);
    r(-width, top + 1.25, width * 2, 3.65, C.light);
    r(-width * 0.79, top + 4.7, width * 1.58, 1.75, C.light);
    r(-width * 0.62, top + 3.1, width * 1.05, 1.0, shadeHex(C.light, 0.92));
    r(-width * 0.96, top + 5.2, width * 1.15, 0.65, shadeHex(C.light, 0.88));
    r(-1.1, top + 2.25, 0.7, 1.2, C.pink);
    r(1.25, top + 2.25, 0.7, 1.2, C.pink);
    r(-2.3, top + 0.5, 1.1, 0.55, C.white);
    ctx.restore();
  }

  // 高冷档的两只前爪真正压到肚皮上，掌心是方豆，不是圆形肉垫。
  const guard = wpClamp01(fr.guardK || 0);
  if (guard > 0.02) {
    ctx.save();
    ctx.globalAlpha *= guard;
    const pawLift = 2.9 * (1 - guard);
    r(-6.7, 0.1 - pawLift, 4.15, 3.4, C.body);
    r(2.55, 0.1 - pawLift, 4.15, 3.4, C.body);
    r(-5.25, -0.15 - pawLift, 1.4, 1.15, C.pink);
    r(3.1, -0.15 - pawLift, 1.4, 1.15, C.pink);
    r(-6.1, 2.35 - pawLift, 2.6, 0.7, C.stripe);
    r(3.0, 2.35 - pawLift, 2.6, 0.7, C.stripe);
    ctx.restore();
  }

  // 翻肚时后爪会跟着弹一下，防止身体动、脚却钉在原地。
  if ((fr.pawKick || 0) > 0.02) {
    ctx.save();
    ctx.globalAlpha *= Math.min(1, 0.35 + fr.pawKick * 0.8);
    r(7.3, 3.55 - fr.pawKick * 1.55, 4.0, 2.05, C.body);
    r(9.0, 3.2 - fr.pawKick * 1.55, 1.25, 0.8, C.pink);
    r(7.8, 5.3 - fr.pawKick * 1.55, 2.2, 0.65, C.stripe);
    ctx.restore();
  }

  // 头部与身体共根旋转，再叠加小幅歪头；方形五官和原有耳朵不变。
  r(2.15, -6.4, 5.9, 2.2, C.body);
  ctx.save();
  ctx.translate(5 + (fr.headDX || 0), -6.55 + (fr.headDY || 0));
  ctx.rotate(fr.headRot || 0);
  ctx.translate(-5, 6.55);
  r(1, -10, 8, 7, C.body);
  r(3, -11, 3, 1, C.stripe);
  drawEars(-10, false, fr.earRelax || 0, fr.earPerk || 0, {
    flat: fr.earFlat || 0,
    foldL: fr.earFoldL || 0,
    foldR: fr.earFoldR || 0,
    twitchL: fr.earTwitchL || 0,
    twitchR: fr.earTwitchR || 0,
  });
  drawPetFace(-10, {
    eye: fr.eyeMode || 'look',
    gazeX: fr.gazeX || 0,
    gazeY: fr.gazeY || 0,
    mouth: fr.mouth || 'neutral',
    cheek: fr.cheeks || 0,
  });
  const anger = wpClamp01(fr.angry || 0);
  if (anger > 0.02) {
    ctx.save();
    ctx.globalAlpha *= anger * (0.78 + Math.sin(now / 100) * 0.1);
    r(9.35, -12.45, 0.38, 1.5, '#d95454');
    r(8.28, -11.48, 1.55, 0.36, '#d95454');
    ctx.restore();
  }
  ctx.restore();

  if ((fr.heartRate || 0) > 0 && Math.random() < fr.heartRate * 0.55) {
    ctx.save();
    ctx.globalAlpha *= 0.72;
    ctxText(Math.random() < 0.72 ? '♥' : '✨',
      -2 + Math.random() * 14, -15 - Math.random() * 3,
      Math.random() < 0.72 ? C.pink : C.white, 1.5);
    ctx.restore();
  }

  if (fr.rollWave > 0.55) {
    ctx.save();
    ctx.globalAlpha *= 0.38;
    r(-13.8, -1.3, 1.7, 1.1, C.white);
    r(12.0, 1.8, 1.6, 1.0, C.white);
    ctx.restore();
  }

  ctx.restore();

  // 手按在“已经变换后的肚皮”上，掌心锚点跟随旋转、位移和压缩。
  const handAlpha = typeof fr.handAlpha === 'number' ? Math.max(0, Math.min(1, fr.handAlpha)) : 1;
  if (PIXEL_HAND.ready && handAlpha > 0.01) {
    const ca = Math.cos(rootRot), sa = Math.sin(rootRot);
    const bellyLX = 1.6 + (fr.pawKick || 0) * 0.35;
    const bellyLY = 1.25;
    const transformedX = k * rootSX * bellyLX * ca - k * rootSY * bellyLY * sa;
    const transformedY = k * rootSX * bellyLX * sa + k * rootSY * bellyLY * ca;
    const contactX = rootX + transformedX + (fr.handDX || 0) * sizeScale;
    const contactY = rootY + transformedY + (fr.handDY || 0) * sizeScale;
    const fs = 0.55 * sizeScale * (fr.handScale || 1);
    const img = PIXEL_HAND.img;
    const dw = img.naturalWidth * fs;
    const dh = img.naturalHeight * fs;
    ctx.save();
    ctx.globalAlpha *= handAlpha;
    ctx.imageSmoothingEnabled = false;
    ctx.translate(contactX, contactY);
    ctx.rotate((fr.handRot || 0) + Math.sin(now / 520) * 0.006);
    ctx.drawImage(img, -337 * fs, -185 * fs, dw, dh);
    ctx.restore();
    ctx.imageSmoothingEnabled = true;
  }
}
// 摸头特写：头部绘制放大 3.4 倍，表情由三档触摸时间线共同驱动。
function drawHeadCloseup(now, fr) {
  const u = S * sizeScale;
  const k = u * 3.4 * (fr.partScale || 1);
  const cx = W * 0.5, cy = H * 0.46;
  const sx = fr.strokeX || 0;
  const press = fr.press || 0;
  const headScreenX = cx + (fr.headDX || 0) * sizeScale;
  const headScreenY = cy + (fr.headDY || 0) * sizeScale;

  // 躲手时画一点速度线，让“侧头躲开”不只靠位置变化来表达。
  if ((fr.earFlat || 0) > 0.55 && (fr.headDX || 0) < -12) {
    ctx.save();
    ctx.globalAlpha *= 0.38;
    for (let i = 0; i < 3; i++) {
      r(headScreenX - 118 * sizeScale - i * 13 * sizeScale,
        headScreenY - 30 * sizeScale + i * 21 * sizeScale,
        18 * sizeScale, 2 * sizeScale, C.stripe);
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(headScreenX + sx * 2.5 * u, headScreenY + press * 1.4 * u);
  ctx.rotate(fr.headRot || 0);
  ctx.scale(k, k * (1 - press * 0.05));
  ctx.translate(-5, 6.5);
  const hy = -10;

  r(1, hy, 8, 7, C.body);
  r(3, hy - 1, 3, 1, C.stripe);
  drawEars(hy, false, fr.earRelax || 0, fr.earLift || 0, {
    flat: fr.earFlat || 0,
    foldL: fr.earFoldL || 0,
    foldR: fr.earFoldR || 0,
    twitchL: fr.earTwitchL || 0,
    twitchR: fr.earTwitchR || 0,
  });
  drawPetFace(hy, {
    eye: fr.eyeMode || 'look',
    gazeX: fr.gazeX || 0,
    gazeY: fr.gazeY || 0,
    brow: fr.brow || undefined,
    mouth: fr.mouth || 'neutral',
    cheek: fr.cheeks || 0,
  });

  const anger = Math.max(0, Math.min(1, fr.angry || 0));
  if (anger > 0.02) {
    ctx.save();
    ctx.globalAlpha *= anger * (0.78 + Math.sin(now / 100) * 0.12);
    r(9.5, hy - 2.45, 0.36, 1.55, '#d95454');
    r(8.33, hy - 1.42, 1.7, 0.36, '#d95454');
    ctx.restore();
  }
  ctx.restore();

  // 手掌掌心锚点 (337, 185) 压在头顶，跟撸动方向和猫的躲闪一起移动。
  const handAlpha = typeof fr.handAlpha === 'number' ? Math.max(0, Math.min(1, fr.handAlpha)) : 1;
  if (PIXEL_HAND.ready && handAlpha > 0.01) {
    const fs = 0.35 * (sizeScale || 1) * (fr.handScale || 1);
    const img = PIXEL_HAND.img;
    const dw = img.naturalWidth * fs, dh = img.naturalHeight * fs;
    const hx = cx + sx * 30 * (sizeScale || 1) + (fr.handDX || 0) * sizeScale;
    const palmY = cy - 3.5 * k + press * 7 * (sizeScale || 1) + (fr.handDY || 0) * sizeScale;
    ctx.save();
    ctx.globalAlpha *= handAlpha;
    ctx.imageSmoothingEnabled = false;
    ctx.translate(hx, palmY);
    ctx.rotate(sx * 0.06 + (fr.handRot || 0));
    ctx.drawImage(img, -337 * fs, -185 * fs, dw, dh);
    ctx.restore();
    ctx.imageSmoothingEnabled = true;
  }

  if ((fr.heartRate || 0) > 0 && Math.random() < fr.heartRate) {
    spawnParticle(
      cx + (fr.headDX || 0) * sizeScale + sx * 26,
      cy - 78 * sizeScale,
      Math.random() < 0.72 ? '♥' : '✨'
    );
  }
}

function drawCat(now) {
  if (touchScene.active) { drawTouchScene(now); return; }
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
    if ((pv.puffK || 0) > 0.05) {
      // 炸毛：背脊立起一排炸开的毛刺 + 高频抖动（bodyX 已在 fx 里）
      for (let i = 0; i < 4; i++) {
        const s = (1.2 + (i % 2) * 0.7) * pv.puffK;
        r(-5.4 + i * 2.7, -9.2 - s, 1.5, s + 1, C.stripe);
      }
    }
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
      if ((pv.blockK || 0) > 0.05) {
        // 挡下巴：前爪举到下巴前
        r(6.2, -2.9 - 4.2 * pv.blockK, 2.4, 2.2, C.body);
        r(6.95, -2.55 - 4.2 * pv.blockK, 0.9, 0.9, C.pink);
      }
      if ((pv.guardK || 0) > 0.05) {
        // 护肚皮：两只前爪收拢按在肚皮上
        r(-4.5, -1.3 - 0.7 * pv.guardK, 2.3, 2, C.body);
        r(1.3, -1.3 - 0.7 * pv.guardK, 2.3, 2, C.body);
      }
      if ((pv.lickK || 0) > 0.05) {
        // 慢舔爪：爪子举到嘴边，头低下来（headY 在 fx 里）
        r(5.8, -6.6, 2.2, 2, C.body);
        r(6.4, -6.9, 1.1, 0.9, C.pink);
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
      const relaxedFace = pv.eyeMode === 'closed' || pv.eyeMode === 'content' || cat.happy > 0;
      drawPetNose(hy, relaxedFace ? 'pink' : 'dark');
      if (relaxedFace) drawPetMouth(hy, 'w');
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
  scale: 0.0933,
  anchorX: 337,
  anchorY: 185,
  mirrorAnchorX: 175,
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
PIXEL_HAND.img.src = 'assets/pixel-hand-open.png?v=20261211-hand2';
PIXEL_HAND.mirror.src = 'assets/pixel-hand-open-mirror.png?v=20261211-hand2';
PIXEL_HAND.finger = { img: new Image(), ready: false };
PIXEL_HAND.finger.img.onload = () => { PIXEL_HAND.finger.ready = true; };
PIXEL_HAND.finger.img.src = 'assets/pixel-hand-finger-up.png?v=20261211-finger2';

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
  companion.bond = Math.min(450, companion.bond + dt / 3600000 * rate);
  if (bondLevel() > before && curMode !== 'quiet' && curMode !== 'away') {
    say(bondLevelMessage(bondLevel()), 3000);
    spawnParticle(cat.x, cat.y - 112, '✨');
    demonstrateBondUnlock(bondLevel(), now);
  }
}

function finishMeal(now) {
  stats.hunger = Math.min(100, stats.hunger + 40);
  stats.mood = Math.min(100, stats.mood + 8);
  companion.interactions++;
  addBond(0.3 + dailyMoment('Feed'));
  bowl = null;
  feedStandX = null;
  feedPhase = 3;
  feedPhaseStartedAt = now;
  feedCooldownUntil = now + 6000;
  cat.target = null;
  setPose('sit');
  cat.happy = 1200;
  if (curMode !== 'quiet') {
    // 稀有惊喜：饭后叼袜子（心情好+亲密度达标，8% 概率，一天最多一次）
    if (stats.mood >= 60 && bondLevel() >= 2 && companion.surpriseDate !== companion.today && Math.random() < 0.08) {
      companion.surpriseDate = companion.today;
      say('（叼来一只袜子）送你的！别嫌弃', 3200);
      spawnParticle(cat.x, cat.y - 130, '✧');
    } else {
      const reply = weightedLine(T.eatDone);
      say(reply.line);
      if (reply.tier === 'cold') triggerMoodFx('slowLick', 2000);
    }
  }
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
  if (cat.moodFx.kind && now - cat.moodFx.startAt >= cat.moodFx.dur) cat.moodFx = { kind: '', startAt: 0, dur: 0 };
  if (touchScene.active && now - touchScene.startAt >= touchScene.dur) touchScene.active = false;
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
  stats.hunger = Math.max(0, stats.hunger - dt * (100 / 108000000) * dec);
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
      // 稀有彩蛋：突然发疯跑酷，冲向屏幕另一端
      if (stats.mood >= 50 && Math.random() < 0.04) {
        say('（突然发疯跑酷！）', 1600);
        cat.happy = 1500;
        walkTo(cat.x < W / 2 ? W - 100 : 100);
      } else {
        const followCursor = bondLevel() >= 3 && Math.random() < 0.38;
        walkTo(followCursor ? lastMouse.x + (Math.random() * 80 - 40) : cat.x + (Math.random() * 300 - 150));
      }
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
      stats.hunger = Math.max(40, Math.min(100, (s.hunger ?? 80) - mins * 0.028));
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
      companion.bond = Math.max(0, Math.min(450, Number(companion.bond) || 0));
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
