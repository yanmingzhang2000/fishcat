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
  positionTypingCatStage();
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
  pose: 'sit', poseT: 0, poseFrom: null, poseStart: 0, poseDuration: 0, target: null,
  blink: false, blinkT: 1500,
  bubble: null, bubbleT: 0,
  happy: 0, dodgeT: 0, danceEnd: 0, eatEnd: 0, walkSpeed: 0.075,
  stretchEnd: 0, peekUntil: 0,
  // v0.3.0 表现层动作标志（不接管状态机）
  rubUntil: 0, rubSide: 1, nextRubHeart: 0,
  zoomiesUntil: 0, zoomiesDashes: 0,
  kneadUntil: 0, kneadAt: 0,
  carryUntil: 0, carryKind: '',
  puffUntil: 0, groomSide: -1, dodgeFxAt: 0,
  reactKind: '', reactStart: 0, reactEnd: 0, spinEnd: 0,
  walkTimer: 8000 + Math.random() * 8000,
};
cat.y = H - GROUND_PAD;

// 已确认的叼物像素贴图。老鼠只使用身体，尾巴在 Canvas 中逐段摆动。
const CARRY_VISUALS = {
  fish: { image: new Image(), path: 'assets/carry/fish-dried-gold.png', size: 8.8, top: -1.1 },
  mouse: { image: new Image(), path: 'assets/carry/mouse-body-gray.png', size: 5.9, top: -0.65 },
  sock: { image: new Image(), path: 'assets/carry/sock-gray-green.png', size: 6.1, top: -0.86 },
};
for (const visual of Object.values(CARRY_VISUALS)) {
  visual.image.decoding = 'async';
  visual.image.src = visual.path;
}

// 第四张正坐母版的位图动作帧。只替换默认橘猫，其他皮肤继续使用 Canvas 版本。
const RASTER_CAT_A = {
  sit: { image: new Image(), path: 'assets/fishcat-a/a-sit.webp?v=20261219-slim1' },
  blink: { image: new Image(), path: 'assets/fishcat-a/a-blink.webp?v=20261219-slim1' },
  petLeft: { image: new Image(), path: 'assets/fishcat-a/a-pet-left.webp?v=20261219-slim1' },
  petRight: { image: new Image(), path: 'assets/fishcat-a/a-pet-right.webp?v=20261219-slim1' },
  tailLeft: { image: new Image(), path: 'assets/fishcat-a/a-tail-left.webp?v=20261219-slim1' },
  tailRight: { image: new Image(), path: 'assets/fishcat-a/a-tail-right.webp?v=20261219-slim1' },
  sleep: { image: new Image(), path: 'assets/fishcat-a/a-sleep.webp?v=20261219-slim1' },
  walkA: { image: new Image(), path: 'assets/fishcat-a/a-walk-a.webp?v=20261219-slim1' },
  walkB: { image: new Image(), path: 'assets/fishcat-a/a-walk-b.webp?v=20261219-slim1' },
  peek: { image: new Image(), path: 'assets/fishcat-a/a-peek.webp?v=20261219-slim1' },
  eat: { image: new Image(), path: 'assets/fishcat-a/a-eat.webp?v=20261219-slim1' },
  dance: { image: new Image(), path: 'assets/fishcat-a/a-dance.webp?v=20261219-slim1' },
  surprised: { image: new Image(), path: 'assets/fishcat-a/a-surprised.webp?v=20261219-slim1' },
  stretch: { image: new Image(), path: 'assets/fishcat-a/a-stretch.webp?v=20261219-slim1' },
  wandPlay: { image: new Image(), path: 'assets/fishcat-a/a-wand-play.webp?v=20261219-slim1' },
  groom: { image: new Image(), path: 'assets/fishcat-a/a-groom.webp?v=20261219-slim1' },
  scratch: { image: new Image(), path: 'assets/fishcat-a/a-scratch.webp?v=20261219-slim1' },
  annoyed: { image: new Image(), path: 'assets/fishcat-a/a-annoyed.webp?v=20261219-slim1' },
  turnBack: { image: new Image(), path: 'assets/fishcat-a/a-turn-back.webp?v=20261219-slim1' },
  puff: { image: new Image(), path: 'assets/fishcat-a/a-puff.webp?v=20261219-slim1' },
  yawn: { image: new Image(), path: 'assets/fishcat-a/a-yawn.webp?v=20261219-slim1' },
  knead: { image: new Image(), path: 'assets/fishcat-a/a-knead.webp?v=20261219-slim1' },
};
const RASTER_CAT_ALPHA = new WeakMap();
for (const frame of Object.values(RASTER_CAT_A)) {
  frame.image.decoding = 'async';
  frame.image.src = frame.path;
}
// 走路序列帧：从走路视频抽取的 28 张连续帧，24fps 无缝循环。
const RASTER_WALK_SEQ = Array.from({ length: 28 }, (_, i) => ({
  image: new Image(),
  path: `assets/fishcat-a/a-walk-seq-${String(i).padStart(2, '0')}.webp?v=20261219-slim1`,
}));
for (const frame of RASTER_WALK_SEQ) {
  frame.image.decoding = 'async';
  frame.image.src = frame.path;
}

// 动作序列帧：转头张望 / 坐姿摆尾 / 舔毛。低频动作按需加载，加载前回退静态帧。
function createRasterSeq(name, count) {
  return Array.from({ length: count }, (_, i) => ({
    image: new Image(),
    path: `assets/fishcat-a/${name}-seq/${name}-seq-${String(i).padStart(2, '0')}.webp?v=20261219-slim1`,
    loaded: false,
  }));
}
function preloadRasterSeq(seq) {
  for (const frame of seq) {
    if (frame.loaded) continue;
    frame.loaded = true;
    frame.image.decoding = 'async';
    frame.image.src = frame.path;
  }
}
function rasterSeqFrame(seq, now, interval) {
  return seq[Math.floor(now / interval) % seq.length];
}
const RASTER_TURN_SEQ = createRasterSeq('turn', 16);
const RASTER_TAIL_SEQ = createRasterSeq('tail', 16);
const RASTER_GROOM_SEQ = createRasterSeq('groom', 32);
// 坐姿 ⇄ 走路转场：w2s 素材正放（走→坐），倒放当 s2w（坐→走，尾巴自然翘起）。
// 素材只有偶数帧（00~56 共 29 张），按偶数索引建表，避免引用不存在的文件导致转场丢帧闪烁。
const RASTER_W2S_SEQ = Array.from({ length: 29 }, (_, i) => ({
  image: new Image(),
  path: `assets/fishcat-a/w2s-seq/w2s-seq-${String(i * 2).padStart(2, '0')}.webp?v=20261219-slim1`,
  loaded: false,
}));
// 转场时间轴：剪掉两端冗余行走帧，起身/落座段加速，整体更利落
const POSE_TRANS_MIN_MOVE = 110;  // 短距离位移不播转身转场，走普通交叉淡化
function buildPoseTransTimeline(kind) {
  const frames = [];
  let t = 0;
  if (kind === 's2w') {
    for (let fi = 28; fi >= 4; fi -= 2) {
      frames.push({ fi, at: t });
      t += fi > 18 ? 52 : 84;   // 起身段提速
    }
  } else {
    for (let fi = 14; fi <= 28; fi += 2) {
      frames.push({ fi, at: t });
      t += fi >= 22 ? 60 : 84;  // 只保留转身+落座，不再有原地行走帧
    }
  }
  return { frames, total: t };
}
const POSE_TRANS = {
  s2w: buildPoseTransTimeline('s2w'),
  w2s: buildPoseTransTimeline('w2s'),
};
let poseTransition = null; // { kind, start, tl }
function poseTransitionFrame(now) {
  if (!poseTransition) return null;
  const e = now - poseTransition.start;
  if (e >= poseTransition.tl.total) return null;
  let cur = poseTransition.tl.frames[0];
  for (const f of poseTransition.tl.frames) {
    if (f.at <= e) cur = f; else break;
  }
  return cur;
}
function poseTransitionMoveK(now) {
  if (!poseTransition || poseTransition.kind !== 's2w') return 1;
  const cur = poseTransitionFrame(now);
  if (!cur) return 1;
  // 进入行走帧（fi<=36）就开始位移，6 帧内加速到全速；起身段（fi>36）不动
  return Math.max(0, Math.min(1, (18 - cur.fi) / 3));
}

// 献宝是低频彩蛋：情境只提高对应物品权重，不锁死物品选择。
const GIFT_WALK_SPEED = 0.13;
const GIFT_MIN_BOND_LEVEL = 2;
const GIFT_MIN_MOOD = 58;
const GIFT_MIN_HUNGER = 32;
const GIFT_CONTEXT_WINDOW_MS = 35 * 60 * 1000;
const GIFT_CONTEXT_WEIGHT = 3.2;
const GIFT_RELEASE_HOLD_MS = 260;
const GIFT_TARGET_MIN_MS = 8 * 60 * 1000;
const GIFT_TARGET_MAX_MS = 12 * 60 * 1000;
const GIFT_INTERACTION_TARGET = 3;
const GIFT_COOLDOWN_MIN_MS = 48 * 60 * 60 * 1000;
const GIFT_COOLDOWN_MAX_MS = 84 * 60 * 60 * 1000;
const GIFT_BASE_WEIGHTS = { fish: 1, mouse: 1, sock: 1 };
const GIFT_ITEM_LINES = {
  fish: ['给你留的小鱼干，分你一口', '刚吃饱，也要给你带一条', '这个最好吃，送你'],
  mouse: ['抓到啦，战利品送你', '刚才玩得超尽兴，给你', '这个可是我追到的宝贝'],
  sock: ['这只袜子…送给你', '陪了我这么久，奖励你', '你回来啦，我给你叼来的'],
};
const giftRun = {
  active: false,
  phase: '',
  kind: '',
  side: 1,
  exitX: 0,
  dropX: 0,
  catTargetX: 0,
  enterAt: 0,
  nextSparkAt: 0,
  releaseAt: 0,
  carrying: false,
  forced: false,
};
let giftDrop = null;
let giftNextCheckAt = 0;
// 低优先级的小动作只叠加姿势参数，不接管整个状态机。
// 唤醒链使用 wake-yawn -> wake-stretch 两个连续片段。
const microAction = { id: '', startAt: 0, duration: 0, meta: null };
let nextIdleActionAt = 0;
const IDLE_GROOM_MIN_MS = 120000;
const IDLE_GROOM_SPREAD_MS = 120000;
const WAKE_YAWN_MS = 1250;
const WAKE_STRETCH_MS = 1350;
const GROOM_MS = 2600;

const CAT_POSE_NUMERIC_KEYS = [
  'hitY', 'bodyX', 'bodyY', 'bodyW', 'bodyH', 'bodyArch', 'furPuff',
  'headX', 'headY', 'headW', 'headH', 'headRot', 'headShake',
  'earFold', 'earLift', 'earSpread', 'cheek',
  'backLegX', 'backLegY', 'backLegW', 'backLegH',
  'frontLegX', 'frontLegY', 'frontLegW', 'frontLegH',
  'tailX', 'tailY', 'tailLift', 'tailDroop', 'tailWave', 'tailSpeed', 'tailSlap',
  'breath', 'walkCycle', 'danceJump', 'danceArm', 'sleepZ', 'backTurned',
  'pawRaise', 'groomPaw', 'mouthOpen', 'bodyLight', 'bodyStripe', 'shadowScale'
];
const CAT_POSE_DISCRETE_KEYS = ['eyeMode', 'eyeLock', 'mouth'];
const CAT_BASE_POSE = {
  hitY: 0,
  bodyX: -6, bodyY: -8, bodyW: 12, bodyH: 7, bodyArch: 0.12, furPuff: 0,
  headX: 1, headY: -14, headW: 8, headH: 7, headRot: 0, headShake: 0,
  earFold: 0, earLift: 0, earSpread: 0, cheek: 1,
  backLegX: -5, backLegY: -1.5, backLegW: 3, backLegH: 2.5,
  frontLegX: 2, frontLegY: -1.5, frontLegW: 2.5, frontLegH: 2.5,
  tailX: -8, tailY: -6, tailLift: 1.45, tailDroop: 0, tailWave: 0.8, tailSpeed: 1.6, tailSlap: 0,
  breath: 1, walkCycle: 0, danceJump: 0, danceArm: 0, sleepZ: 0, backTurned: 0,
  pawRaise: 0, groomPaw: 0, mouthOpen: 0, bodyLight: 1, bodyStripe: 1, shadowScale: 1,
  eyeMode: 'normal', mouth: 'normal',
};
const CAT_POSE_PARAMS = {
  sit: { ...CAT_BASE_POSE },
  peek: { ...CAT_BASE_POSE, hitY: 12, headY: -14.2 },
  walk: {
    ...CAT_BASE_POSE, bodyY: -9, bodyH: 6, headX: 2, headY: -14, headW: 7, headH: 6,
    backLegY: -3, backLegH: 3, frontLegY: -3, frontLegH: 3, tailY: -8,
    tailLift: 1.65, tailWave: 1.05, walkCycle: 1,
  },
  sleep: {
    ...CAT_BASE_POSE, bodyX: -6, bodyY: -8, bodyW: 12, bodyH: 7, bodyArch: 0.05,
    headX: 2, headY: -11, headW: 7, headH: 6, earFold: 0.35, earLift: -0.05,
    backLegW: 0, backLegH: 0, frontLegW: 0, frontLegH: 0,
    tailX: -6, tailY: -3, tailLift: 0.05, tailDroop: 0.18, tailWave: 0.25, tailSpeed: 1,
    breath: 0.45, sleepZ: 1, eyeMode: 'closed', mouth: 'none',
  },
  stretch: {
    ...CAT_BASE_POSE, bodyX: -9, bodyY: -6, bodyW: 15, bodyH: 4, bodyArch: 0.22,
    headX: 4, headY: -12, headW: 7, headH: 6, earFold: 0.12, earLift: 0.12,
    backLegX: -9, backLegY: -4, backLegW: 2, backLegH: 3,
    frontLegX: 8, frontLegY: -7, frontLegW: 4, frontLegH: 2,
    tailX: -13, tailY: -4, tailLift: 1.7, tailWave: 1.2,
    eyeMode: 'content', mouth: 'smile', bodyStripe: 0,
  },
  eat: {
    ...CAT_BASE_POSE, bodyY: -7, bodyH: 5, headX: 2, headY: -10, headW: 7, headH: 5,
    earFold: 0.08, backLegY: -3, frontLegY: -3,
    tailY: -5.5, tailLift: 1.1, eyeMode: 'squint', mouth: 'open', mouthOpen: 1,
  },
  dance: {
    ...CAT_BASE_POSE, bodyY: -9, bodyH: 6, headX: 2, headY: -15, headW: 7, headH: 6,
    backLegY: -3, frontLegY: -3, tailX: -7, tailY: -8, tailLift: 2.4,
    danceJump: 1, danceArm: 1, eyeMode: 'content', mouth: 'smile',
  },
  annoyed: {
    ...CAT_BASE_POSE, bodyY: -7.8, bodyArch: 0.42, furPuff: 0.18,
    headY: -13.3, headRot: -0.03, headShake: 1, earFold: 0.95, earSpread: 0.55,
    tailY: -6, tailLift: 0.1, tailWave: 1.2, tailSpeed: 9.5, tailSlap: 1,
    pawRaise: 1.1, eyeMode: 'squint', mouth: 'flat',
  },
  turnback: {
    ...CAT_BASE_POSE, bodyY: -8, bodyArch: 0.2, furPuff: 0.1,
    headY: -13.8, headRot: 0.025, headShake: 0.2,
    earFold: 0.72, earSpread: 0.35, tailY: -6, tailLift: 0.35,
    tailWave: 0.7, tailSpeed: 3.2, tailSlap: 0.35, backTurned: 1,
    eyeMode: 'closed', mouth: 'none',
  },
  crouch: {
    ...CAT_BASE_POSE, bodyY: -5.8, bodyH: 4.8, bodyArch: 0.04, furPuff: 0.38,
    headX: 2, headY: -10.4, headW: 7, headH: 5.6, headRot: -0.04,
    earFold: 1, earSpread: 0.72, backLegY: -1.2, backLegH: 2.2,
    frontLegX: 2, frontLegY: -1.2, frontLegH: 2.2,
    tailY: -3.6, tailLift: 0.1, tailWave: 0.65, tailSpeed: 5.5, tailSlap: 0.75,
    eyeMode: 'wide', mouth: 'flat', shadowScale: 1.16,
  },
  puff: {
    ...CAT_BASE_POSE, bodyY: -7.2, bodyW: 12.4, bodyH: 6.2, bodyArch: 0.9, furPuff: 1.02,
    headX: 2, headY: -11.5, headW: 7.2, headH: 5.8, headRot: -0.055,
    earFold: 1, earSpread: 0.92,
    backLegY: -2.4, backLegH: 2.4, frontLegY: -2.4, frontLegH: 2.4,
    tailY: -6.7, tailLift: 2.85, tailWave: 1.75, tailSpeed: 8.5, tailSlap: 0.55,
    eyeMode: 'wide', mouth: 'open', mouthOpen: 0.52, shadowScale: 1.08,
  },
  wand: { ...CAT_BASE_POSE },
};
const PET_VISUAL_POSES = new Set(['sit', 'peek', 'annoyed', 'turnback', 'crouch']);

function catPoseLerp(a, b, k) { return a + (b - a) * k; }
function catPoseEase(k) {
  const v = Math.max(0, Math.min(1, k));
  return v * v * (3 - 2 * v);
}
function microEase(k) {
  const v = Math.max(0, Math.min(1, k));
  return v * v * (3 - 2 * v);
}
function microPulse(k, edge = 0.2) {
  const v = Math.max(0, Math.min(1, k));
  if (v < edge) return microEase(v / edge);
  if (v > 1 - edge) return microEase((1 - v) / edge);
  return 1;
}
// 以下旧接口保留给表现层和 Demo 使用，真实动作状态统一由 ActionController 管理。
function hasMicroAction() {
  return actionController.hasMicroAction();
}
function startMicroAction(id, now, duration, meta) {
  const result = actionController.startMicroAction(id, now, duration, meta || null);
  applyActionResult(result);
  return result.accepted;
}
function cancelMicroAction(now = performance.now(), reschedule = true) {
  const result = actionController.cancelMicroAction(now, 'micro-cancelled');
  applyActionResult(result);
  if (result.accepted && reschedule) {
    nextIdleActionAt = now + IDLE_GROOM_MIN_MS + Math.random() * IDLE_GROOM_SPREAD_MS;
  }
  return result.accepted;
}
function applyMicroPose(out, now) {
  if (!microAction.id) return out;
  const elapsed = Math.max(0, now - microAction.startAt);
  const k = Math.max(0, Math.min(1, elapsed / Math.max(1, microAction.duration)));

  if (microAction.id === 'yawn' || microAction.id === 'wake-yawn') {
    const open = microPulse(k, 0.23);
    out.mouthOpen = Math.max(out.mouthOpen, open * 1.45);
    if (open > 0.035) out.mouth = 'open';
    if (open > 0.08) {
      out.eyeMode = 'closed';
      out.eyeLock = true;
    }
    out.headY -= open * 0.82;
    out.headRot -= open * 0.055;
    out.earFold = Math.max(out.earFold, 0.18 + open * 0.3);
    out.earSpread = Math.max(out.earSpread, open * 0.18);
    out.bodyY += open * 0.25;
    out.bodyH += open * 0.25;
    out.breath = Math.max(out.breath, 1 + open * 0.85);
  } else if (microAction.id === 'wake-stretch') {
    out.bodyY += Math.sin(k * Math.PI) * 0.18;
    out.tailWave = Math.max(out.tailWave, 1.25);
  } else if (microAction.id === 'groom') {
    const env = microPulse(k, 0.16);
    const lap = 0.5 + Math.sin(elapsed / 155) * 0.5;
    const nuzzle = Math.sin(elapsed / 205);
    const side = cat.groomSide < 0 ? -1 : 1;
    out.groomPaw = Math.max(out.groomPaw, env * (0.72 + lap * 0.28));
    out.headX += env * 0.24 * side;
    out.headY += env * (0.18 + lap * 0.08);
    out.headRot += env * (0.045 + nuzzle * 0.014) * side;
    out.earFold = Math.max(out.earFold, env * 0.16);
    if (env > 0.12) {
      out.eyeMode = 'content';
      out.eyeLock = true;
    }
    if (env > 0.18) out.mouth = 'open';
    out.mouthOpen = Math.max(out.mouthOpen, env * (0.16 + lap * 0.22));
    out.tailWave = Math.max(out.tailWave, 0.9 + env * 0.25);
    out.tailSpeed = Math.max(out.tailSpeed, 1.9);
  }
  return out;
}
function resolveCatPose(now) {
  const out = resolveCatPoseInner(now);
  // —— v0.3.0 表现层叠加（在姿势插值结果之上）——
  if (cat.zoomiesUntil > now) {
    // 跑酷：尾巴拉直立起、摆幅加大，小跑时轻微颠簸
    out.tailLift = Math.max(out.tailLift, 2.45);
    out.tailWave = Math.max(out.tailWave, 1.5);
    out.tailSpeed = Math.max(out.tailSpeed, 7);
    if (cat.pose === 'walk') out.bodyY += Math.sin(now / 70) * 0.5;
  } else if (cat.rubUntil > now) {
    // 蹭腿：身体朝人那边一压一压地蹭，眯眼开心
    const rk = Math.min(1, (cat.rubUntil - now) / 2100);
    const env = Math.sin(rk * Math.PI);
    out.bodyX += env * Math.sin(now / 95) * 0.75 * cat.rubSide;
    out.headRot += env * 0.09 * cat.rubSide;
    out.earFold = Math.max(out.earFold, env * 0.3);
    if (env > 0.3) {
      out.eyeMode = 'content';
      out.eyeLock = true;
      out.mouth = 'smile';
    }
    out.tailWave = Math.max(out.tailWave, 1.2);
  } else if (cat.kneadUntil > now) {
    // 踩奶：前爪交替按压、身体轻轻起伏、眯眼呼噜
    const kk = Math.min(1, (cat.kneadUntil - now) / 2600);
    const env = Math.sin(kk * Math.PI);
    const press = Math.abs(Math.sin(now / 230));
    out.pawRaise = Math.max(out.pawRaise, env * (0.3 + press * 0.8));
    out.bodyY += env * press * 0.4;
    out.earFold = Math.max(out.earFold, env * 0.22);
    out.tailWave = Math.max(out.tailWave, 0.9);
    out.eyeMode = 'content';
    out.eyeLock = true;
    out.mouth = 'none';
  } else if (cat.puffUntil > now) {
    // 炸毛弓背：背拱高、全身毛发炸开、尾巴像瓶刷一样竖起
    const pk = Math.min(1, (cat.puffUntil - now) / 1700);
    const env = Math.sin(Math.min(1, (1 - pk) * 3) * Math.PI * 0.5);
    out.bodyArch = Math.max(out.bodyArch, 0.72 + Math.sin(now / 95) * 0.12 * env);
    out.furPuff = Math.max(out.furPuff, 0.92 + Math.sin(now / 130) * 0.1 * env);
    out.tailLift = Math.max(out.tailLift, 2.75);
    out.tailWave = Math.max(out.tailWave, 1.8);
    out.tailSpeed = Math.max(out.tailSpeed, 8.2);
    out.earFold = Math.max(out.earFold, 0.96);
    out.earSpread = Math.max(out.earSpread, 0.9);
    out.headShake = Math.max(out.headShake, 0.22 * env);
    out.eyeMode = 'wide';
    out.eyeLock = true;
    out.mouth = 'open';
    out.mouthOpen = Math.max(out.mouthOpen, 0.42 + Math.abs(Math.sin(now / 120)) * 0.25);
  } else if (cat.dodgeT > 0 && cat.pose !== 'crouch') {
    // 躲闪：眼睛瞪圆、耳朵后压、嘴角绷平，配合原地小跳
    const dk = Math.min(1, cat.dodgeT / 350);
    out.eyeMode = 'wide';
    out.eyeLock = true;
    out.earFold = Math.max(out.earFold, 0.52 + dk * 0.2);
    out.earSpread = Math.max(out.earSpread, 0.32);
    out.headRot += 0.045 * dk;
    out.headShake = Math.max(out.headShake, 0.18 * dk);
    out.mouth = 'flat';
    out.tailLift = Math.max(out.tailLift, 1.95);
    out.tailWave = Math.max(out.tailWave, 1.15);
  } else if (cat.pose === 'walk' && moodTier() === 'sweet') {
    // 心情好走路时尾巴竖得高高的（竖尾行走参考 14-tail-up-walk）
    out.tailLift = Math.max(out.tailLift, 2.25);
    out.tailWave = Math.max(out.tailWave, 1.3);
  }
  return out;
}
function resolveCatPoseInner(now) {
  const target = CAT_POSE_PARAMS[cat.pose] || CAT_POSE_PARAMS.sit;
  if (!cat.poseFrom || !cat.poseDuration) return applyMicroPose({ ...target }, now);
  const k = catPoseEase((now - cat.poseStart) / cat.poseDuration);
  if (k >= 1) return applyMicroPose({ ...target }, now);
  const out = {};
  for (const key of CAT_POSE_NUMERIC_KEYS) {
    out[key] = catPoseLerp(Number(cat.poseFrom[key]) || 0, Number(target[key]) || 0, k);
  }
  for (const key of CAT_POSE_DISCRETE_KEYS) {
    out[key] = k < 0.52 ? (cat.poseFrom[key] || target[key]) : target[key];
  }
  return applyMicroPose(out, now);
}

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
  catName: '',
  momentDate: '',
  momentFeed: false,
  momentPet: false,
  momentWand: false,
  surpriseDate: '',
  quietUntil: 0,
  onboardingDone: false,
  giftDate: '',
  giftActiveMs: 0,
  giftInteractions: 0,
  giftTargetMs: GIFT_TARGET_MIN_MS,
  giftCooldownUntil: 0,
  lastGiftAt: 0,
  lastFeedAt: 0,
  lastPlayAt: 0,
  lastPetAt: 0,
  lastReturnAt: 0,
  christmasHat: true,
  christmasCampaign: { version: '2026', seenDates: [] },
};
const CHRISTMAS_HAT_FRONT_IMAGE = new Image();
CHRISTMAS_HAT_FRONT_IMAGE.decoding = 'async';
CHRISTMAS_HAT_FRONT_IMAGE.src = 'assets/fishcat-a/hats/christmas-hat-front.png';

function christmasHatEnabled() { return companion.christmasHat === true; }
function christmasHatSeasonActive() {
  try {
    if (localStorage.getItem('fishcat.qa.christmas') === 'on') return true;
    const qa = localStorage.getItem('fishcat.qa.date');
    if (/^\d{4}-\d{2}-\d{2}$/.test(qa)) {
      const m = Number(qa.slice(5, 7));
      const day = Number(qa.slice(8, 10));
      return m === 12 && day >= 23 && day <= 25;
    }
  } catch (e) { /* ignore */ }
  const now = new Date();
  return now.getMonth() === 11 && now.getDate() >= 23 && now.getDate() <= 25;
}
function christmasHatVisible() { return christmasHatEnabled() && christmasHatSeasonActive(); }
// 只在坐姿帧上戴帽：位图本地坐标（脚底为原点），头顶约 y=-852，头中心 x≈-78
function drawChristmasHatLocal(kind, now) {
  if (!christmasHatVisible() || kind !== 'sit' || !CHRISTMAS_HAT_FRONT_IMAGE.complete || !CHRISTMAS_HAT_FRONT_IMAGE.naturalWidth) return;
  const hatW = 340;
  const hatH = hatW * CHRISTMAS_HAT_FRONT_IMAGE.naturalHeight / CHRISTMAS_HAT_FRONT_IMAGE.naturalWidth;
  ctx.save();
  ctx.translate(-78, -689);
  ctx.rotate(-0.06);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(CHRISTMAS_HAT_FRONT_IMAGE, -hatW / 2, -hatH, hatW, hatH);
  ctx.restore();
}
const DEFAULT_CAT_NAME = '小橘';
function catDisplayName() {
  return (companion.catName || '').trim() || DEFAULT_CAT_NAME;
}

// 形态偏好只影响展示层，养成状态、名字和亲密度由两种形态共用。
const CAT_FORM_KEY = 'fishcat.form.v1';
const TYPING_MODEL_KEY = 'fishcat.typing.model.v1';
const TYPING_SIZE_KEY = 'fishcat.typing.size.v1';
const TYPING_POS_KEY = 'fishcat.typing.pos.v1';
const TYPING_MODELS = new Set(['orange', 'black', 'gray', 'calico']);
const TYPING_SIZES = { small: 0.32, medium: 0.42, large: 0.55 };
function storedCatForm() {
  try {
    const stored = localStorage.getItem(CAT_FORM_KEY);
    return stored === 'classic' || stored === 'typing' ? stored : 'typing';
  } catch (e) { return 'typing'; }
}
function storedTypingModel() {
  try {
    const value = localStorage.getItem(TYPING_MODEL_KEY);
    return TYPING_MODELS.has(value) ? value : 'orange';
  } catch (e) { return 'orange'; }
}
function storedTypingSize() {
  try {
    const value = localStorage.getItem(TYPING_SIZE_KEY);
    return TYPING_SIZES[value] ? value : 'medium';
  } catch (e) { return 'medium'; }
}
function storedTypingPos() {
  try {
    const value = JSON.parse(localStorage.getItem(TYPING_POS_KEY) || 'null');
    if (value && Number.isFinite(value.x) && Number.isFinite(value.y)) return { x: value.x, y: value.y };
  } catch (e) { /* ignore */ }
  return { x: 0, y: 0 };
}
let catFormMode = storedCatForm();
let typingCatModel = storedTypingModel();
let typingCatSize = storedTypingSize();
let typingCatPos = storedTypingPos();
let typingPosSaveTimer = 0;
let lastTypingStage = null;
let typingCatFrame = null;
let typingCatReady = false;
let typingCatActive = false;

function typingCatApi() {
  if (!typingCatFrame || !typingCatReady) return null;
  try { return typingCatFrame.contentWindow?.FishCatTyping || null; } catch (e) { return null; }
}

function typingStageGeometry() {
  const scale = screenLayout.scale || window.devicePixelRatio || 1;
  const localLeft = primaryMonitor ? (primaryMonitor.x - screenLayout.x) / scale : 0;
  const localTop = primaryMonitor ? (primaryMonitor.y - screenLayout.y) / scale : 0;
  const monitorWidth = primaryMonitor ? primaryMonitor.width / scale : W;
  const monitorHeight = primaryMonitor ? primaryMonitor.height / scale : H;
  const base = Math.max(300, Math.min(680, monitorWidth * 0.46, monitorHeight * 0.62 * 612 / 354, monitorWidth - 32));
  const width = base * (TYPING_SIZES[typingCatSize] || TYPING_SIZES.medium);
  const height = width * 354 / 612 + 70; // 顶部留白给帽子，避免顶边裁切
  return {
    left: localLeft + (monitorWidth - width) / 2 + typingCatPos.x,
    top: localTop + monitorHeight - height - 24 + typingCatPos.y,
    width,
    height,
  };
}

function positionTypingCatStage() {
  if (!typingCatFrame) return;
  const stage = typingStageGeometry();
  // 夹在整个虚拟桌面范围内，允许拖到其他屏幕
  {
    const clampedLeft = Math.max(4, Math.min(W - stage.width - 4, stage.left));
    const clampedTop = Math.max(4, Math.min(H - stage.height - 4, stage.top));
    typingCatPos.x += clampedLeft - stage.left;
    typingCatPos.y += clampedTop - stage.top;
    stage.left = clampedLeft;
    stage.top = clampedTop;
  }
  lastTypingStage = stage;
  typingCatFrame.style.left = stage.left + 'px';
  typingCatFrame.style.top = stage.top + 'px';
  typingCatFrame.style.width = stage.width + 'px';
  typingCatFrame.style.height = stage.height + 'px';
}

function setTypingCatSize(size) {
  typingCatSize = TYPING_SIZES[size] ? size : 'medium';
  try { localStorage.setItem(TYPING_SIZE_KEY, typingCatSize); } catch (e) { /* ignore */ }
  positionTypingCatStage();
  saveNow();
  syncCatCardUI();
}

function persistTypingPos() {
  try { localStorage.setItem(TYPING_POS_KEY, JSON.stringify({ x: Math.round(typingCatPos.x), y: Math.round(typingCatPos.y) })); } catch (e) { /* ignore */ }
}

function scheduleTypingPosSave() {
  clearTimeout(typingPosSaveTimer);
  typingPosSaveTimer = setTimeout(persistTypingPos, 400);
}

function ensureTypingCatFrame() {
  if (typingCatFrame) return typingCatFrame;
  typingCatFrame = document.createElement('iframe');
  typingCatFrame.id = 'typingCatStage';
  typingCatFrame.title = catDisplayName() + '的上班摸鱼舞台';
  typingCatFrame.setAttribute('aria-hidden', 'true');
  typingCatFrame.src = 'typing-cat/index.html?embed=1';
  typingCatFrame.addEventListener('load', () => {
    typingCatReady = true;
    const api = typingCatApi();
    if (!api) {
      setDbg('TYPING CAT API ERR');
      return;
    }
    api.setName(catDisplayName());
    api.setActive(typingCatActive);
    api.setChristmasHat(christmasHatVisible());
    if (typingCatActive) api.setModel(typingCatModel).catch(() => {});
  });
  document.body.appendChild(typingCatFrame);
  positionTypingCatStage();
  return typingCatFrame;
}

function syncTypingCatName() {
  const api = typingCatApi();
  if (api) api.setName(catDisplayName());
  if (typingCatFrame) typingCatFrame.title = catDisplayName() + '的上班摸鱼舞台';
}

function setTypingCatModel(name) {
  typingCatModel = TYPING_MODELS.has(name) ? name : 'orange';
  try { localStorage.setItem(TYPING_MODEL_KEY, typingCatModel); } catch (e) { /* ignore */ }
  saveNow();
  const api = typingCatApi();
  if (api && typingCatActive) {
    api.setChristmasHat(christmasHatVisible());
    api.setModel(typingCatModel).catch(() => {});
  }
  syncCatCardUI();
}

function setCatForm(mode, options = {}) {
  const next = mode === 'typing' ? 'typing' : 'classic';
  const changed = next !== catFormMode;
  catFormMode = next;
  typingCatActive = next === 'typing';
  try { localStorage.setItem(CAT_FORM_KEY, catFormMode); } catch (e) { /* ignore */ }
  saveNow();

  if (typingCatActive) {
    ensureTypingCatFrame();
    typingCatFrame.style.display = 'block';
    positionTypingCatStage();
    ctx.clearRect(0, 0, W, H);
    const api = typingCatApi();
    if (api) {
      api.setName(catDisplayName());
      api.clearInput();
      api.setActive(true);
      api.setChristmasHat(christmasHatVisible());
      api.setModel(typingCatModel).catch(() => {});
    }
  } else {
    const api = typingCatApi();
    if (api) {
      api.clearInput();
      api.setActive(false);
      api.setChristmasHat(christmasHatVisible());
    }
    if (typingCatFrame) typingCatFrame.style.display = 'none';
    lastFrame = performance.now();
    lastDrawAt = performance.now();
    // 切回互动猫：清掉残留转场、强制回坐姿，短暂禁止自发动作，避免切换瞬间闪烁抽搐。
    const nowMs = performance.now();
    cancelMicroAction(nowMs, false);
    poseTransition = null;
    rasterFade = null;
    cat.target = null;
    cat.dodgeT = 0;
    setPose('sit', 300);
    nextIdleActionAt = nowMs + 1000;
  }

  syncCatCardUI();
  if (changed && options.announce !== false) {
    say(typingCatActive ? '切到上班摸鱼，我陪你敲键盘' : '切回互动贴贴，来蹭蹭', 2200);
  }
}

function toggleCatForm() {
  setCatForm(catFormMode === 'typing' ? 'classic' : 'typing');
}

function forwardMouseToTypingCat(x, y) {
  if (!typingCatActive || !typingCatFrame || typingDragging) return;
  const rect = typingCatFrame.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const api = typingCatApi();
  if (api) api.setPointerNormalized((x - rect.left) / rect.width, (y - rect.top) / rect.height);
}

// 打字猫拖动：由 rdev 全局钩子驱动（iframe 是 pointer-events:none 的纯渲染器）。
// 拖动中 = true，用于悬停时接管鼠标 + 冻结眼神跟随。
let typingDragging = false;
let typingDragStart = null;

function overTypingStage(px, py) {
  return catFormMode === 'typing' && !!lastTypingStage &&
    px >= lastTypingStage.left && px <= lastTypingStage.left + lastTypingStage.width &&
    py >= lastTypingStage.top && py <= lastTypingStage.top + lastTypingStage.height;
}

globalThis.__FISH_CAT_FORM__ = {
  getMode: () => catFormMode,
  setMode: setCatForm,
  toggle: toggleCatForm,
  getTypingState: () => typingCatApi()?.getState?.() || { ready: false },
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
// 此版本仅橘猫：皮肤系统已下线，固定橙色位图猫
const currentSkinId = 'orange';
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
let petPatience = 0, petReaction = '', lastPetTickAt = 0, petDecayAt = 0, petDecayStepAt = 0, petThresholdAnnounced = 0;
const PET_ANNOYED_AT = 6;
const PET_TURNBACK_AT = 9;
const PET_CROUCH_AT = 999; // temp: wait for exact crouch bitmap
const PET_REACTION_POSES = new Set(['annoyed', 'turnback', 'crouch']);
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

// ============ 共享行为仲裁 ============
// 表现层继续留在 main.js；动作优先级、摸头耐心和睡醒链由无 DOM 的核心统一管理。
const catActionCore = globalThis.CatActionCore;
if (!catActionCore) throw new Error('CatActionCore 未加载');
const actionController = new catActionCore.ActionController({
  now: performance.now(),
  mode: curMode,
  config: {
    annoyedAt: PET_ANNOYED_AT,
    turnbackAt: PET_TURNBACK_AT,
    crouchAt: PET_CROUCH_AT,
    patienceDecayDelayMs: 1900,
    patienceDecayStepMs: 1600,
    wakeYawnMs: WAKE_YAWN_MS,
    wakeStretchMs: WAKE_STRETCH_MS,
    groomMs: GROOM_MS,
    wandMs: WAND_PLAY_MS,
  },
});
globalThis.catActionController = actionController;

// 真实需求状态机：内部驱动“为什么想动”，不写入存档，也不向用户暴露百分比。
const catStateCore = globalThis.CatStateCore;
if (!catStateCore) throw new Error('CatStateCore 未加载');
const catStateController = new catStateCore.CatStateController({
  now: performance.now(),
  mode: curMode,
});
globalThis.catStateController = catStateController;
let catStateIntent = null;
let quickDragSent = false;
let dragLastPoint = null;
globalThis.fishCatDebug = {
  state: catStateController,
  action: actionController,
};

const CONTROLLER_MICRO_IDS = new Set(['groom', 'yawn', 'wake-yawn', 'wake-stretch']);
const PET_REACTION_LINES = {
  annoyed: '（耳朵压下来，尾巴开始拍地）',
  turnback: '（哼，转过去不给你摸了）',
  crouch: '（压低身体，飞机耳警告）',
};

function syncActionState() {
  const snapshot = actionController.snapshot();
  const current = snapshot.current;
  petPatience = snapshot.pet.patience;
  petReaction = snapshot.pet.reaction;
  petDecayAt = snapshot.pet.decayAt;
  petDecayStepAt = snapshot.pet.decayStepAt;
  petThresholdAnnounced = snapshot.pet.thresholdAnnounced;
  manualSleep = snapshot.manualSleep;

  if (CONTROLLER_MICRO_IDS.has(current.id)) {
    microAction.id = current.id;
    microAction.startAt = current.startAt;
    microAction.duration = current.duration;
    microAction.meta = current.meta;
  } else {
    microAction.id = '';
    microAction.startAt = 0;
    microAction.duration = 0;
    microAction.meta = null;
  }
}

function setReactionPose(reaction, duration) {
  if (!reaction) {
    if (PET_REACTION_POSES.has(cat.pose)) setPose('sit', duration || 320);
    return;
  }
  if (reaction === 'turnback') cat.dir = lastMouse.x >= cat.x ? -1 : 1;
  setPose(reaction, duration || 420);
}

function handleActionEvents(events, fallbackNow = performance.now()) {
  for (const event of events || []) {
    const at = Number(event.at) || fallbackNow;
    switch (event.type) {
      case 'pet-started':
        if (cat.pose === 'sleep' || PET_REACTION_POSES.has(cat.pose)) {
          setReactionPose(petReaction, 420);
        }
        break;
      case 'pet-reaction-changed':
        setReactionPose(event.reaction, 420);
        break;
      case 'pet-reaction-announced':
        if (PET_REACTION_LINES[event.reaction]) say(PET_REACTION_LINES[event.reaction], 2300);
        break;
      case 'pet-reaction-ended':
        if (PET_REACTION_POSES.has(cat.pose)) setPose('sit', 420);
        break;
      case 'pet-woke-cat':
        if (curMode !== 'quiet') say('（从呼噜里被摸醒了）', 1500);
        break;
      case 'wake-started':
        cat.target = null;
        cat.dodgeT = 0;
        setPose('sit', 360);
        cat.stretchEnd = at + WAKE_YAWN_MS;
        break;
      case 'wake-phase':
        setPose('stretch', 280);
        cat.stretchEnd = at + WAKE_STRETCH_MS;
        break;
      case 'wake-complete': {
        catStateApply('WAKE_FINISHED', {}, at);
        nextIdleActionAt = at + IDLE_GROOM_MIN_MS + Math.random() * IDLE_GROOM_SPREAD_MS;
        setPose('sit', 300);
        const shouldWalk = event.walk && !pendingFeed && !feedPhase &&
          curMode !== 'quiet' && curMode !== 'away';
        if (shouldWalk) {
          const distance = 140 + Math.random() * 140;
          const direction = Math.random() < 0.5 ? -1 : 1;
          walkTo(clampX(cat.x + direction * distance));
        }
        break;
      }
      case 'groom-started':
        cat.target = null;
        cat.dodgeT = 0;
        setPose('sit', 420);
        cat.walkTimer = Math.max(cat.walkTimer, GROOM_MS + 3500);
        break;
      case 'groom-complete':
        catStateApply('GROOM_FINISHED', {}, at);
        nextIdleActionAt = at + IDLE_GROOM_MIN_MS + Math.random() * IDLE_GROOM_SPREAD_MS;
        setPose('sit', 220);
        break;
      case 'sleep-entered':
        cat.target = null;
        cat.dodgeT = 0;
        setPose('sleep', 220);
        catStateApply('SLEEP_STARTED', { manual: event.manual !== false, napMs: event.napMs || 0 }, at);
        break;
      default:
        break;
    }
  }
}

function applyActionResult(result, now = performance.now()) {
  if (!result) return result;
  syncActionState();
  handleActionEvents(result.events, now);
  syncActionState();
  return result;
}

function resetCatActions(now = performance.now(), options = {}) {
  const result = actionController.reset(now, options);
  applyActionResult(result, now);
  return result;
}

function catStateApply(type, payload = {}, now = performance.now()) {
  const result = catStateController.apply(type, payload, now);
  if (result && result.events && result.events.length) {
    handleCatStateEvents(result.events, now);
  }
  return result;
}

function runCatStateIntent(event, now) {
  const state = event.state;
  switch (state) {
    case 'sleeping':
      return actionController.beginSleep(now, { manual: false, force: true }).accepted;
    case 'waking':
      return actionController.beginWake(now, { walk: true, manual: false }).accepted;
    case 'grooming':
      return beginGroom(now, true);
    case 'seeking_food': {
      const direction = cat.x < W * 0.5 ? 1 : -1;
      walkTo(clampX(cat.x + direction * (140 + Math.random() * 120)));
      return true;
    }
    case 'wandering': {
      const direction = Math.random() < 0.5 ? -1 : 1;
      walkTo(clampX(cat.x + direction * (220 + Math.random() * 240)));
      return true;
    }
    case 'observing':
      cat.target = null;
      setPose('peek', 300);
      cat.peekUntil = now + 5200;
      return true;
    case 'seeking_affection': {
      const side = lastMouse.x >= cat.x ? 1 : -1;
      cat.dir = side;
      walkTo(clampX(lastMouse.x - side * 46));
      return true;
    }
    case 'playing':
      startZoomies(now);
      return true;
    case 'alert':
      cat.target = null;
      cat.dodgeT = 0;
      cat.puffUntil = now + 1700;
      setPose('puff', 160);
      spawnParticle(cat.x, cat.y - 135 * sizeScale, '！');
      if (curMode !== 'quiet' && curMode !== 'away' && Math.random() < 0.5) say('嘶——', 900);
      return true;
    case 'irritated':
      // 摸头耐心链已经接管表情和动作；这里只记录状态，不抢表现。
      return true;
    default:
      return false;
  }
}

function markCatStateIntent(state, now) {
  const snapshot = catStateController.snapshot();
  catStateIntent = {
    state,
    until: snapshot.stateDeadline || 0,
  };
}

function handleCatStateEvents(events, fallbackNow = performance.now()) {
  for (const event of events || []) {
    const at = Number(event.at) || fallbackNow;
    if (event.type === 'state-changed') {
      catStateIntent = null;
      if (event.to === 'idle' && [
        'wandering', 'observing', 'seeking_food', 'seeking_affection', 'playing',
      ].includes(event.from)) {
        cat.target = null;
        if (event.from === 'playing') cat.walkSpeed = 0.075;
      }
      if (event.from === 'alert' && cat.pose === 'puff') {
        cat.puffUntil = 0;
        setPose('sit', 260);
      }
      continue;
    }
    if (event.type !== 'action-intent') continue;
    const accepted = runCatStateIntent(event, at);
    if (accepted) {
      markCatStateIntent(event.state, at);
    } else {
      const rejected = catStateController.apply('ACTION_REJECTED', { state: event.state }, at);
      catStateIntent = null;
      if (rejected.events && rejected.events.length) {
        handleCatStateEvents(rejected.events, at);
      }
    }
  }
}

function finishStateMotion(now) {
  if (!catStateIntent) return;
  // 走路类意图必须真正走到目标位才算完成（到达处理会 setPose('sit') 并清 target）
  if (cat.pose === 'walk' && cat.target != null) return;
  if (catStateIntent.state === 'playing') cat.walkSpeed = 0.075;
  const state = catStateIntent.state;
  const events = {
    wandering: 'WALK_FINISHED',
    seeking_food: 'WALK_FINISHED',
    seeking_affection: 'AFFECTION_FINISHED',
    playing: 'PLAY_FINISHED',
  };
  if (!events[state]) return;
  if (state === 'seeking_affection') startRub(now);
  catStateIntent = null;
  catStateApply(events[state], {}, now);
}

function holdCatReaction(reaction, now = performance.now(), hold = true) {
  const result = actionController.setReactionPose(reaction, now, { hold });
  applyActionResult(result, now);
  return result;
}
let lastFrame = performance.now();
let lastSettingsUi = 0;

addEventListener('resize', () => {
  resize();
  if (screenLayoutReady) syncScreenLayout(false);
  positionTypingCatStage();
  if (catCard && catCard.style.display === 'block') positionCatCard();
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
  const pose = typeof resolveCatPose === 'function' ? resolveCatPose(performance.now()) : null;
  const hitY = pose ? pose.hitY : (cat.pose === 'peek' ? 12 : 0);
  return {
    x: ((px - cat.x) / sc) * cat.dir + 7,
    y: (py - cat.y) / sc + 1 - hitY,
  };
}

function catPetZone(px, py) {
  if (typeof currentSkinId === 'string' && currentSkinId === 'orange' &&
      typeof rasterCatPetZone === 'function') {
    const rasterZone = rasterCatPetZone(px, py);
    if (rasterZone !== null) return rasterZone;
  }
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
  const pose = typeof resolveCatPose === 'function' ? resolveCatPose(performance.now()) : null;
  const hitY = pose ? pose.hitY : (cat.pose === 'peek' ? 12 : 0);
  return {
    x: cat.x + cat.dir * (lx - 7) * sc,
    y: cat.y + (ly - 1 + hitY) * sc,
  };
}

function catZoneAnchor(zone) {
  if (typeof rasterCatZoneAnchor === 'function') {
    const rasterAnchor = rasterCatZoneAnchor(zone);
    if (rasterAnchor) return rasterAnchor;
  }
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
  // 互动猫：走到猫身上才接管鼠标；打字猫：悬停在舞台范围（含拖动/右键）时接管鼠标。
  const onCat = (catFormMode !== 'typing' && !!(petting || moving || overCat(px, py))) || overTypingStage(px, py) || typingDragging;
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
  const campaignOpen = !!(typeof christmasOverlay !== 'undefined' && christmasOverlay && christmasOverlay.style.display === 'flex');
  setUiPinned(menuOpen || panelOpen || guideOpen || campaignOpen);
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
    positionTypingCatStage();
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
  positionTypingCatStage();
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
  cancelMicroAction(performance.now(), false);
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
    mean: ['哼！不理你', '（尾巴甩了甩，背对你）'],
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
    cold: ['（慢吞吞地吃完）', '勉强填饱肚子'],
  },
  full: ['吃不下啦…肚子圆圆的'],
  ignored: ['哼！不理你'],
  sizeLines: { s: '变小了喵', m: '恢复标准', l: '变大啦！' },
};

const ACTION_LINES = {
  head: {
    sweet: ['头顶最舒服…呼噜', '蹭你手心！', '再摸一会儿嘛'],
    neutral: ['头顶最舒服…呼噜', '嗯，可以摸'],
    cold: ['（偏头躲开）', '心情不好，先别摸头'],
  },
  chin: {
    sweet: ['下巴这里…咕噜咕噜', '仰起头：再挠一下嘛', '嗯…就这里'],
    neutral: ['抬起来给你挠', '下巴这里…咕噜咕噜'],
    cold: ['（用爪挡住下巴）', '哼，今天不让挠'],
  },
  brush: {
    sweet: ['顺着毛摸摸', '今天也很蓬松', '背上一整条都酥了'],
    neutral: ['顺着毛摸摸', '嗯，还行'],
    cold: ['（毛炸开抖了一下）', '别顺毛！正在炸毛'],
  },
  belly: {
    sweet: ['肚皮软乎乎的…呼噜', '翻过来让你摸摸肚皮', '这里最暖和了'],
    neutral: ['轻轻揉了揉肚皮', '肚皮…只摸一下'],
    cold: ['（翻身护住肚皮）', '肚皮不行，今天不碰'],
  },
  paw: {
    sweet: ['爪爪轻轻按一下', '肉垫只给你碰', '喵…痒痒的'],
    neutral: ['爪爪轻轻按一下', '（爪爪缩了半下）'],
    cold: ['（嗖地抽走爪子）', '爪爪不是随便碰的'],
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
  if (!d) {
    try {
      const qa = localStorage.getItem('fishcat.qa.date');
      if (/^\d{4}-\d{2}-\d{2}$/.test(qa)) return qa;
    } catch (e) { /* ignore */ }
  }
  const x = d || new Date();
  return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
}

const CHRISTMAS_CAMPAIGN_DATES = {
  '2026-12-23': 'unlock', '2026-12-24': 'apple', '2026-12-25': 'blessing'
};
let christmasOverlay = null;
let christmasQueueEnabled = false;
let christmasRevealTimer = 0;
let christmasDateNextCheckAt = 0;
const christmasState = { open: false, date: '', queued: false };
const christmasShownThisSession = new Set();
function normalizeCompanionState() {
  companion.christmasHat = companion.christmasHat === false ? false : true;
  const campaign = companion.christmasCampaign && typeof companion.christmasCampaign === 'object' ? companion.christmasCampaign : {};
  const seen = Array.isArray(campaign.seenDates) ? campaign.seenDates : [];
  companion.christmasCampaign = {
    version: '2026',
    seenDates: [...new Set(seen.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))]
  };
}
function syncChristmasHat() {
  typingCatApi()?.setChristmasHat?.(christmasHatVisible());
  const box = catCard?.querySelector('#christmasHatToggle');
  if (box) box.checked = christmasHatEnabled();
}
function setChristmasHat(enabled) {
  companion.christmasHat = enabled !== false;
  syncChristmasHat();
  saveNow();
  syncCatCardUI();
}
function hasSeenChristmasDate(date) {
  return (companion.christmasCampaign?.seenDates || []).includes(date);
}
function markChristmasSeen(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
  const seen = companion.christmasCampaign?.seenDates || [];
  if (!seen.includes(date)) seen.push(date);
  companion.christmasCampaign.seenDates = seen;
  saveNow();
}
function christmasCampaignReady() {
  if (christmasState.open) return false;
  if (onboardingStep >= 0 || !companion.onboardingDone) return false;
  if (giftRun.active || giftDrop) return false;
  if (catCard && catCard.style.display === 'block') return false;
  if (catMenu && catMenu.style.display === 'block') return false;
  if (updateToast && updateToast.style.display === 'flex') return false;
  return true;
}
function ensureChristmasOverlay() {
  if (christmasOverlay) return christmasOverlay;
  christmasOverlay = document.createElement('div');
  christmasOverlay.id = 'christmasOverlay';
  christmasOverlay.setAttribute('role', 'dialog');
  christmasOverlay.setAttribute('aria-modal', 'true');
  christmasOverlay.addEventListener('pointerdown', (e) => e.stopPropagation());
  christmasOverlay.addEventListener('click', (e) => {
    const key = e.target.closest('[data-christmas-action]');
    if (!key) return;
    if (key.dataset.christmasAction === 'primary') {
      if (christmasState.date === '2026-12-23') {
        if (catFormMode !== 'typing') setCatForm('typing', { announce: false });
        say('好，一起摸鱼。它困了会自己睡。', 2200);
      } else if (christmasState.date === '2026-12-24') {
        say('平安夜快乐，记得早点休息。', 2400);
      } else if (christmasState.date === '2026-12-25') {
        if (!christmasHatEnabled()) setChristmasHat(true);
        say('圣诞快乐！今天的帽子是我偷偷准备的。', 2400);
      }
      closeChristmasCampaign();
    } else if (key.dataset.christmasAction === 'secondary') closeChristmasCampaign();
  });
  document.body.appendChild(christmasOverlay);
  return christmasOverlay;
}
function openChristmasCampaign(date) {
  let qaRepeat = false;
  try { qaRepeat = /^\d{4}-\d{2}-\d{2}$/.test(localStorage.getItem('fishcat.qa.date') || ''); } catch (e) { /* ignore */ }
  if (!CHRISTMAS_CAMPAIGN_DATES[date] || (hasSeenChristmasDate(date) && !qaRepeat)) return;
  if (christmasShownThisSession.has(date)) return;
  ensureChristmasOverlay();
  const typing = catFormMode === 'typing';
  const content = {
    '2026-12-23': {
      kicker: 'CHRISTMAS · DAY 1', title: '解锁新同事：上班摸鱼模式',
      body: '它会跟着你的键盘敲字，也会在你离开时偷偷睡着。去试试，别让老板发现。',
      emoji: '⌨️', primary: typing ? '继续摸鱼' : '去试试', secondary: typing ? '知道啦' : '先陪贴贴猫'
    },
    '2026-12-24': {
      kicker: 'CHRISTMAS EVE', title: '平安夜的小苹果',
      body: '一颗平安果，送给今天也要记得休息的你。平安夜快乐。',
      emoji: '🍎', primary: '收下平安果', secondary: '谢谢'
    },
    '2026-12-25': {
      kicker: 'CHRISTMAS DAY', title: '圣诞快乐',
      body: '谢谢你让这只小猫陪你敲键盘、发呆和摸鱼。愿今天的你也被温柔照顾，记得早点休息。',
      emoji: '🎄', primary: christmasHatEnabled() ? '收下祝福' : '戴上圣诞帽',
      secondary: christmasHatEnabled() ? '先不啦' : '先收祝福'
    }
  }[date];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  christmasOverlay.innerHTML =
    '<div class="christmas-card">' +
      '<div class="christmas-kicker">' + content.kicker + '</div>' +
      '<h3>' + content.title + '</h3>' +
      '<div class="gift-stage' + (reduced ? ' reduced' : '') + '">' +
        '<div class="gift-box"><i class="ribbon-v"></i><i class="ribbon-h"></i><i class="lid"></i></div>' +
        '<div class="gift-content"><span>' + content.emoji + '</span></div>' +
        '<div class="gift-stars"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>' +
      '</div>' +
      '<p>' + content.body + '</p>' +
      '<div class="christmas-actions">' +
        '<button type="button" data-christmas-action="secondary">' + content.secondary + '</button>' +
        '<button type="button" class="primary" data-christmas-action="primary">' + content.primary + '</button>' +
      '</div>' +
    '</div>';
  christmasOverlay.style.display = 'flex';
  christmasState.open = true;
  christmasState.date = date;
  markChristmasSeen(date);
  christmasShownThisSession.add(date);
  setUiPinned(true);
  clearTimeout(christmasRevealTimer);
  christmasRevealTimer = setTimeout(() => {
    if (christmasOverlay) christmasOverlay.classList.add('revealed');
  }, reduced ? 80 : 1100);
}
function closeChristmasCampaign() {
  if (!christmasOverlay) return;
  clearTimeout(christmasRevealTimer);
  christmasOverlay.classList.remove('revealed');
  christmasOverlay.style.display = 'none';
  christmasOverlay.innerHTML = '';
  christmasState.open = false;
  christmasState.date = '';
  restorePointerState();
}
function updateChristmasCampaignQueue(now) {
  if (!christmasQueueEnabled) return;
  if (now < christmasDateNextCheckAt) return;
  christmasDateNextCheckAt = now + 1000;
  const today = dateKey();
  let qaRepeat = false;
  try { qaRepeat = /^\d{4}-\d{2}-\d{2}$/.test(localStorage.getItem('fishcat.qa.date') || ''); } catch (e) { /* ignore */ }
  if (!CHRISTMAS_CAMPAIGN_DATES[today] || (hasSeenChristmasDate(today) && !qaRepeat)) return;
  if (christmasCampaignReady()) openChristmasCampaign(today);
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
  return ({ quiet: '专注陪伴', typing: '上班摸鱼', fish: '摸鱼时间', rest: '休息中', away: '离开中', normal: '安静陪着' })[mode] || '安静陪着';
}
function quietLeftMin() {
  return Math.max(0, Math.ceil((companion.quietUntil - Date.now()) / 60000));
}
function commitCatName() {
  if (!catCard) return;
  const input = catCard.querySelector('#nameInput');
  if (!input) return;
  const next = input.value.replace(/[\r\n\t]/g, '').trim().slice(0, 12);
  if (next === (companion.catName || '')) { input.value = companion.catName || ''; return; }
  companion.catName = next;
  saveNow();
  syncCatCardUI();
  syncTypingCatName();
  say(next ? '以后请多指教，我是「' + next + '」' : '那我还是叫' + DEFAULT_CAT_NAME + '吧', 2400);
}
function toggleQuiet() {
  if (companion.quietUntil > Date.now()) companion.quietUntil = 0;
  else companion.quietUntil = Date.now() + 30 * 60000;
  quietSettled = false;
  say(companion.quietUntil ? '好，我安静陪你一会儿' : '我回来啦', 1800);
  saveNow();
  syncCatCardUI();
}

const CAT_CARD_POSITION_KEY = 'fishcat.card.position.v1';
let catCard = null;
let catCardManualPosition = false;
let catCardSavedPosition = null;
const catCardDrag = {
  active: false, pointerId: null, handle: null,
  startX: 0, startY: 0, startLeft: 0, startTop: 0, moved: false,
};
function buildCatCard() {
  catCard = document.createElement('div');
  catCard.id = 'catcard';
  catCard.innerHTML =
    '<div class="card-head">' +
      '<div class="card-drag-handle" title="按住这里拖动小猫卡片">' +
        '<span class="card-grip" aria-hidden="true"></span>' +
        '<div class="card-heading"><span class="card-kicker">FISHCAT · 轻打卡</span><h3 id="spName">小猫卡片</h3></div>' +
      '</div>' +
      '<button id="catCardClose" class="card-close" aria-label="收起卡片">×</button>' +
    '</div>' +
    '<div class="card-hello"><b>今天也见到你了</b><span>已陪伴 <strong id="spToday">0 分钟</strong></span></div>' +
    '<div class="sp-status">' +
      '<div><span>现在</span><b id="spMode">--</b></div>' +
      '<div><span>陪伴</span><b id="spDays">第 1 天</b></div>' +
      '<div><span>亲密度</span><b id="spBond">Lv.1 初见</b></div>' +
    '</div>' +
    '<div class="sp-meter"><i id="spBondFill"></i></div>' +
    '<div class="sp-row sp-vitals"><span id="spVitals">惬意地待着</span></div>' +
    '<div class="card-section">' +
      '<div class="card-section-title">外观</div>' +
      '<div class="sp-row"><span>模式</span><div id="formSeg" class="seg">' +
        '<span class="opt" data-v="classic">互动贴贴</span>' +
        '<span class="opt" data-v="typing">上班摸鱼</span></div></div>' +
      '<div class="sp-row"><span>大小</span><div id="sizeSeg">' +
        '<span class="opt" data-v="0.75">小</span>' +
        '<span class="opt" data-v="1">标准</span>' +
        '<span class="opt" data-v="1.5">大</span></div></div>' +
      '<div class="sp-row" id="typingBreedRow" style="display:none"><span>品种</span><div id="typingColorSeg" class="seg">' +
        '<span class="opt" data-color="orange">橘猫</span>' +
        '<span class="opt" data-color="black">黑猫</span>' +
        '<span class="opt" data-color="gray">灰猫</span>' +
        '<span class="opt" data-color="calico">三花</span></div></div>' +
      '<button id="fitBtn" class="sp-action">重新适配屏幕</button>' +
      '<div class="sp-row decoration-row"><span>装饰</span><label><input type="checkbox" id="christmasHatToggle" /> 圣诞帽</label></div>' +
    '<div class="sp-row decoration-row" id="live2dTrialRow"><span>新形象</span><label><input type="checkbox" id="live2dTrialToggle" /> Live2D 试用</label></div>' +
    '</div>' +
    '<details class="sp-book" id="unlockBook"><summary><span>关系动作</span><b id="spUnlock">--</b></summary><div id="unlockList" class="sp-book-list"></div></details>' +
    '<details class="card-settings" id="cardSettings"><summary>更多设置</summary>' +
      '<div class="sp-row"><span>名字</span><input id="nameInput" class="sp-name-input" type="text" maxlength="12" placeholder="小橘（留空恢复默认）" /></div>' +
      '<div class="sp-row"><span>互动频率</span><div id="freqSeg">' +
        '<span class="opt" data-v="2">安静</span>' +
        '<span class="opt" data-v="1">正常</span>' +
        '<span class="opt" data-v="0.5">戏精</span></div></div>' +
      '<div class="sp-row"><button id="quietBtn" class="sp-action">安静 30 分钟</button></div>' +
      '<div class="sp-row"><label><input type="checkbox" id="autoChk"> 开机自启</label></div>' +
      '<div class="sp-row"><button id="checkUpdateBtn" class="sp-action">检查更新</button></div>' +
    '</details>' +
    '<div class="card-footer"><button id="setClose" class="card-done">收好卡片</button><button id="quitBtn" class="card-quit">退出 FishCat</button></div>';
  document.body.appendChild(catCard);
  restoreCatCardPosition();
  catCard.addEventListener('pointerdown', (e) => e.stopPropagation());
  const dragHandle = catCard.querySelector('.card-drag-handle');
  dragHandle.addEventListener('pointerdown', beginCatCardDrag);
  dragHandle.addEventListener('pointermove', moveCatCardDrag);
  dragHandle.addEventListener('pointerup', endCatCardDrag);
  dragHandle.addEventListener('pointercancel', endCatCardDrag);
  dragHandle.addEventListener('lostpointercapture', endCatCardDrag);
  dragHandle.addEventListener('contextmenu', (e) => e.preventDefault());
  catCard.querySelector('#catCardClose').addEventListener('click', closeCatCard);
  catCard.querySelector('#setClose').addEventListener('click', closeCatCard);
  catCard.querySelector('#quietBtn').addEventListener('click', toggleQuiet);
  catCard.querySelectorAll('#sizeSeg .opt').forEach((el) => {
    el.addEventListener('click', () => {
      const value = parseFloat(el.dataset.v);
      if (catFormMode === 'typing') {
        setTypingCatSize(value < 1 ? 'small' : value > 1 ? 'large' : 'medium');
      } else {
        setSize(value, value < 1 ? 's' : value > 1 ? 'l' : 'm');
      }
      syncSizeUI();
    });
  });
  catCard.querySelectorAll('#formSeg .opt').forEach((el) => {
    el.addEventListener('click', () => setCatForm(el.dataset.v));
  });
  catCard.querySelectorAll('#typingColorSeg .opt').forEach((el) => {
    el.addEventListener('click', () => setTypingCatModel(el.dataset.color));
  });
  catCard.querySelector('#christmasHatToggle').addEventListener('change', (ev) => {
    setChristmasHat(ev.target.checked);
  });
  const live2dTrialToggle = catCard.querySelector('#live2dTrialToggle');
  live2dTrialToggle.checked = !!window.FishCatLive2D?.isEnabled();
  live2dTrialToggle.addEventListener('change', (ev) => {
    window.FishCatLive2D?.setEnabled(ev.target.checked);
  });
  catCard.querySelector('#fitBtn').addEventListener('click', fitScreensAndReturnHome);
  catCard.querySelectorAll('#freqSeg .opt').forEach((el) => {
    el.addEventListener('click', () => {
      freqMult = parseFloat(el.dataset.v);
      syncFreqUI();
      saveNow();
    });
  });
  const nameInput = catCard.querySelector('#nameInput');
  if (nameInput) {
    nameInput.value = companion.catName || '';
    nameInput.addEventListener('change', commitCatName);
    nameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); nameInput.blur(); }
    });
  }
  catCard.querySelector('#checkUpdateBtn').addEventListener('click', (e) => {
    const btn = e.currentTarget;
    if (btn.dataset.action === 'download') {
      if (invoke) invoke('open_download_page').catch(() => {});
      return;
    }
    checkForUpdate('manual');
  });
  catCard.querySelector('#autoChk').addEventListener('change', (ev) => {
    if (invoke) invoke('set_autostart', { enable: ev.target.checked }).catch(() => {});
  });
  catCard.querySelector('#quitBtn').addEventListener('click', () => {
    if (invoke && confirm('要让' + catDisplayName() + '回家吗？')) invoke('quit_app').catch(() => {});
  });
}
function syncFreqUI() {
  if (!catCard) return;
  catCard.querySelectorAll('#freqSeg .opt').forEach((el) => {
    el.classList.toggle('on', parseFloat(el.dataset.v) === freqMult);
  });
}
function syncSizeUI() {
  if (!catCard) return;
  const selectedValue = catFormMode === 'typing'
    ? (typingCatSize === 'small' ? 0.75 : typingCatSize === 'large' ? 1.5 : 1)
    : sizeScale;
  catCard.querySelectorAll('#sizeSeg .opt').forEach((el) => {
    el.classList.toggle('on', Math.abs(parseFloat(el.dataset.v) - selectedValue) < 0.01);
  });
}

function syncFormUI() {
  if (!catCard) return;
  catCard.querySelectorAll('#formSeg .opt').forEach((el) => {
    el.classList.toggle('on', el.dataset.v === catFormMode);
  });
  const breedRow = catCard.querySelector('#typingBreedRow');
  if (breedRow) breedRow.style.display = catFormMode === 'typing' ? '' : 'none';
  const trialRow = catCard.querySelector('#live2dTrialRow');
  if (trialRow) trialRow.style.display = catFormMode === 'classic' ? '' : 'none';
  const unlockBook = catCard.querySelector('#unlockBook');
  if (unlockBook) {
    unlockBook.style.display = catFormMode === 'classic' ? '' : 'none';
    if (catFormMode !== 'classic') unlockBook.open = false;
  }
  const settings = catCard.querySelector('#cardSettings');
  if (settings) {
    settings.style.display = catFormMode === 'classic' ? '' : 'none';
    if (catFormMode !== 'classic') settings.open = false;
  }
  catCard.querySelectorAll('#typingColorSeg .opt').forEach((el) => {
    el.classList.toggle('on', el.dataset.color === typingCatModel);
  });
  syncSizeUI();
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
  const nameEl = catCard.querySelector('#spName');
  if (nameEl) nameEl.textContent = catDisplayName() + '的小卡片';
  const nameInput = catCard.querySelector('#nameInput');
  if (nameInput && document.activeElement !== nameInput) nameInput.value = companion.catName || '';
  catCard.querySelector('#spVitals').textContent = catStateController.snapshot().statusText;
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
  const decoRow = catCard.querySelector('.decoration-row');
  if (decoRow) decoRow.style.display = christmasHatSeasonActive() ? '' : 'none';
  const hatToggle = catCard.querySelector('#christmasHatToggle');
  if (hatToggle) hatToggle.checked = christmasHatEnabled();
  syncSizeUI();
  syncFormUI();
}

function clampCatCardPosition(left, top) {
  const width = catCard.offsetWidth || 312;
  const height = catCard.offsetHeight || Math.min(480, H - 24);
  const maxLeft = Math.max(12, W - width - 12);
  const maxTop = Math.max(12, H - height - 12);
  return {
    left: Math.max(12, Math.min(maxLeft, left)),
    top: Math.max(12, Math.min(maxTop, top)),
  };
}
function setCatCardPosition(left, top) {
  const pos = clampCatCardPosition(left, top);
  catCard.style.left = pos.left + 'px';
  catCard.style.top = pos.top + 'px';
}
function restoreCatCardPosition() {
  try {
    const saved = JSON.parse(localStorage.getItem(CAT_CARD_POSITION_KEY) || 'null');
    if (saved && Number.isFinite(saved.left) && Number.isFinite(saved.top)) {
      catCardSavedPosition = { left: saved.left, top: saved.top };
      catCardManualPosition = true;
    }
  } catch (e) { /* localStorage may be unavailable */ }
}
function saveCatCardPosition() {
  if (!catCard) return;
  const left = parseFloat(catCard.style.left);
  const top = parseFloat(catCard.style.top);
  if (!Number.isFinite(left) || !Number.isFinite(top)) return;
  catCardSavedPosition = { left, top };
  try {
    localStorage.setItem(CAT_CARD_POSITION_KEY, JSON.stringify(catCardSavedPosition));
  } catch (e) { /* localStorage may be unavailable */ }
}
function beginCatCardDrag(e) {
  if (!catCard || catCardDrag.active || e.button !== 0 || !e.isPrimary) return;
  const rect = catCard.getBoundingClientRect();
  catCardDrag.active = true;
  catCardDrag.pointerId = e.pointerId;
  catCardDrag.handle = e.currentTarget;
  catCardDrag.startX = e.clientX;
  catCardDrag.startY = e.clientY;
  catCardDrag.startLeft = rect.left;
  catCardDrag.startTop = rect.top;
  catCardDrag.moved = false;
  e.currentTarget.setPointerCapture(e.pointerId);
  e.currentTarget.classList.add('dragging');
  catCard.classList.add('is-dragging');
  e.preventDefault();
  e.stopPropagation();
}
function moveCatCardDrag(e) {
  if (!catCardDrag.active || e.pointerId !== catCardDrag.pointerId) return;
  const dx = e.clientX - catCardDrag.startX;
  const dy = e.clientY - catCardDrag.startY;
  if (!catCardDrag.moved && Math.hypot(dx, dy) < 2) return;
  catCardDrag.moved = true;
  catCardManualPosition = true;
  setCatCardPosition(catCardDrag.startLeft + dx, catCardDrag.startTop + dy);
  e.preventDefault();
  e.stopPropagation();
}
function endCatCardDrag(e) {
  if (!catCardDrag.active || (e && e.pointerId !== catCardDrag.pointerId)) return;
  const handle = catCardDrag.handle;
  const pointerId = catCardDrag.pointerId;
  const moved = catCardDrag.moved;
  catCardDrag.active = false;
  catCardDrag.pointerId = null;
  catCardDrag.handle = null;
  catCardDrag.moved = false;
  if (handle) {
    handle.classList.remove('dragging');
    if (pointerId != null && handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId);
  }
  if (catCard) catCard.classList.remove('is-dragging');
  if (moved) saveCatCardPosition();
  if (e) {
    e.preventDefault();
    e.stopPropagation();
  }
}
function positionCatCard() {
  if (!catCard || catCard.style.display !== 'block') return;
  if (catCardManualPosition) {
    const left = parseFloat(catCard.style.left);
    const top = parseFloat(catCard.style.top);
    const fallback = catCardSavedPosition || { left: 12, top: 12 };
    setCatCardPosition(
      Number.isFinite(left) ? left : fallback.left,
      Number.isFinite(top) ? top : fallback.top
    );
    return;
  }
  const width = catCard.offsetWidth || 312;
  const height = catCard.offsetHeight || 480;
  const left = cat.x < W / 2 ? cat.x + 92 * sizeScale : cat.x - width - 92 * sizeScale;
  const top = cat.y - height - 24;
  setCatCardPosition(left, top);
}
let lastCardClick = { at: 0, x: 0, y: 0 };
function cardOpenClick(x, y) {
  const now = performance.now();
  const isDouble = now - lastCardClick.at < 450 && Math.hypot(x - lastCardClick.x, y - lastCardClick.y) < 26;
  lastCardClick = { at: now, x, y };
  if (isDouble) {
    lastCardClick.at = 0;
    return true;
  }
  return false;
}

async function openCatCard() {
  closeCatMenu();
  if (!catCard) buildCatCard();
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
function setPose(p, duration) {
  const next = CAT_POSE_PARAMS[p] ? p : 'sit';
  if (next === cat.pose) {
    cat.poseT = 0;
    return;
  }
  const now = performance.now();
  const prev = cat.pose;
  cat.poseFrom = resolveCatPose(now);
  cat.poseStart = now;
  cat.poseDuration = Math.max(0, duration == null ? 220 : duration);
  cat.pose = next;
  cat.poseT = 0;
  // 坐 ⇄ 走转场：距离够远才播转身序列，近距离小碎步用普通交叉淡化
  if (poseTransition && !(
    (poseTransition.kind === 's2w' && next === 'walk') ||
    (poseTransition.kind === 'w2s' && next === 'sit'))) {
    poseTransition = null;
  }
  if (next === 'walk') cat.walkStartX = cat.x;
  if (!poseTransition) {
    if (prev === 'sit' && next === 'walk') {
      const far = cat.target != null && Math.abs(cat.target - cat.x) >= POSE_TRANS_MIN_MOVE;
      if (cat.target != null) cat.dir = cat.target >= cat.x ? 1 : -1;
      if (far) poseTransition = { kind: 's2w', start: now, tl: POSE_TRANS.s2w };
    } else if (prev === 'walk' && next === 'sit') {
      const from = cat.walkStartX != null ? cat.walkStartX : cat.x;
      if (Math.abs(cat.x - from) >= POSE_TRANS_MIN_MOVE) {
        poseTransition = { kind: 'w2s', start: now, tl: POSE_TRANS.w2s };
      }
    }
  }
}
function walkTo(x) {
  cat.target = clampX(x);
  if (Math.abs(cat.target - cat.x) > 10) setPose('walk');
}
function saveNow() {
  syncCompanionDate();
  companion.lastSeen = Date.now();
  if (invoke) invoke('save_stats', {
    hunger: stats.hunger, mood: stats.mood,
    cx: cat.x / W, cy: cat.y / H, sz: sizeScale, fq: freqMult,
    form: catFormMode, typingModel: typingCatModel,
    companion: { ...companion },
  }).catch(() => {});
}

function clearFeed() {
  const result = actionController.endFeed(performance.now());
  if (result.accepted) applyActionResult(result);
  if (catStateController.snapshot().state === 'eating') {
    catStateApply('ACTION_REJECTED', { state: 'eating' }, performance.now());
  }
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
  if (petFx.active) releasePetFx(now);
  const started = actionController.beginFeed(now, { force: true });
  applyActionResult(started, now);
  if (!started.accepted) {
    pendingFeed = false;
    return;
  }
  catStateApply('FEED_STARTED', { source: 'user' }, now);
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
  if (giftRun.active) cancelGiftRun(performance.now());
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

function beginGroom(now = performance.now(), force = false) {
  if (wandPlay.active || feedPhase || pendingFeed) return false;
  if (!force && (hasMicroAction() || cat.pose !== 'sit' ||
      (curMode !== 'normal' && curMode !== 'fish') ||
      petting || moving || petFx.active || manualSleep)) return false;
  const result = actionController.beginGroom(now, {
    duration: GROOM_MS,
    force,
    demo: !!force,
    idle: !force,
  });
  applyActionResult(result, now);
  if (result.accepted) cat.groomSide = cat.groomSide < 0 ? 1 : -1;
  return result.accepted;
}

// ===== v0.3.0 表现层动作：跑酷冲刺 / 到手蹭腿 =====
// 不走 ActionController（它只认 groom/yawn 等），用 cat 标志位直接驱动视觉。
function startZoomies(now) {
  if (giftRun.active) cancelGiftRun(now);
  markGiftContext('play', false);
  cat.zoomiesUntil = now + 3800 + Math.random() * 1600;
  cat.zoomiesDashes = 2 + Math.floor(Math.random() * 2);
  cat.walkSpeed = 0.55;
  cat.happy = Math.max(cat.happy, 1600);
  if (curMode !== 'quiet' && curMode !== 'away') say('（突然发疯跑酷！）', 1600);
  walkTo(cat.x < W / 2 ? W - 100 : 100);
}

function startRub(now) {
  if (curMode === 'quiet' || curMode === 'away') return;
  cat.rubUntil = now + 2000 + Math.random() * 500;
  cat.rubSide = cat.dir >= 0 ? 1 : -1;
  cat.nextRubHeart = 0;
  cat.happy = Math.max(cat.happy, 900);
  // 蹭完接着踩奶（参考 15-knead），一次性排程
  cat.kneadAt = now + (cat.rubUntil - now);
}

function maybeStartIdleGroom(now) {
  if (globalThis.__FISH_CAT_STATE_PAUSED__ || catStateController.snapshot().state !== 'idle') return false;
  if (curMode !== 'normal' && curMode !== 'fish') return false;
  if (cat.pose !== 'sit' || feedPhase || pendingFeed) return false;
  if (!nextIdleActionAt) {
    nextIdleActionAt = now + IDLE_GROOM_MIN_MS + Math.random() * IDLE_GROOM_SPREAD_MS;
    return false;
  }
  if (now < nextIdleActionAt) return false;
  nextIdleActionAt = now + IDLE_GROOM_MIN_MS + Math.random() * IDLE_GROOM_SPREAD_MS;
  const roll = Math.random();
  if (roll < 0.58) return beginGroom(now, false);
  if (roll < 0.8) {
    if (startMicroAction('yawn', now, 1450, { idle: true })) {
      if (curMode !== 'quiet' && curMode !== 'away') say(pick(['（打了个哈欠…）', '哈啊——']), 1100);
      return true;
    }
    return false;
  }
  setPose('stretch', 300);
  cat.stretchEnd = now + 1750;
  cat.happy = Math.max(cat.happy, 300);
  if (curMode !== 'quiet' && curMode !== 'away') say(pick(['伸个懒腰…', '骨头都舒展开啦']), 1500);
  return true;
}

function wakeFromSleep(now = performance.now(), options = {}) {
  const manual = options.manual === true;
  if (manual) catStateApply('WAKE_REQUESTED', {}, now);
  const result = actionController.beginWake(now, { walk: true, manual });
  applyActionResult(result, now);
  return result.accepted;
}

// 兼容旧调用点；控制器通过 TICK 事件推进睡醒链。
function updateMicroAction() {
  return false;
}
function dance() {
  if (giftRun.active) cancelGiftRun(performance.now());
  if (cat.pose === 'sleep') { say('（睡眼惺忪）Zzz…'); return; }
  if (feedPhase) { say('先让我把饭吃完嘛'); return; }
  if (stats.hunger < 15) { say(pick(T.hungryNo)); return; }
  if (stats.mood < 40) { say(pick(T.danceNo)); return; }
  cancelMicroAction(performance.now());
  setPose('dance');
  cat.danceEnd = performance.now() + 4200;
  say(pick(T.danceOk));
}

function sleepCmd() {
  const now = performance.now();
  if (giftRun.active) cancelGiftRun(now);
  pendingFeed = false;
  if (feedPhase) clearFeed();
  resetCatActions(now, { reason: 'sleep-command' });
  const result = actionController.beginSleep(now, { manual: true, force: true });
  applyActionResult(result, now);
  if (result.accepted && curMode !== 'quiet') say('Zzz…', 1500);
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
    catStateApply('USER_ACTIVITY', {}, performance.now());
    refreshPointerState(local.x, local.y);
    forwardMouseToTypingCat(local.x, local.y);
  }).catch((err) => setDbg('listen ERR: ' + err));

  listen('input-activity', (e) => {
    const now = performance.now();
    lastUserActivity = now;
    catStateApply('USER_ACTIVITY', {}, now);
    if (e.payload && e.payload.kind === 'key') lastTyping = now;
    if (cat.pose === 'sleep' && manualSleep) wakeFromSleep(now, { manual: true });
  }).catch(() => {});

  // 高频鼠标移动：拖动跟手 + 打字猫眼神跟随（比 20Hz 轮询平滑）
  listen('mouse-move', (e) => {
    if (catFormMode !== 'typing' || !e.payload) return;
    const local = localizeMouse(e.payload.x, e.payload.y);
    lastMouse = { x: local.x, y: local.y };
    if (typingDragging && typingDragStart) {
      typingCatApi()?.notifyActivity?.('drag');
      if (!typingDragStart.moved && Math.hypot(local.x - typingDragStart.mx, local.y - typingDragStart.my) >= 3) {
        typingDragStart.moved = true;
      }
      if (typingDragStart.moved) {
        typingCatPos.x = typingDragStart.px + (local.x - typingDragStart.mx);
        typingCatPos.y = typingDragStart.py + (local.y - typingDragStart.my);
        positionTypingCatStage();
      }
      return;
    }
    forwardMouseToTypingCat(local.x, local.y);
  }).catch(() => {});

  listen('key-event', (e) => {
    if (catFormMode !== 'typing' || !e.payload) return;
    typingCatApi()?.setKey(e.payload.code, !!e.payload.down);
  }).catch(() => {});

  listen('mouse-button', (e) => {
    if (catFormMode !== 'typing' || !e.payload) return;
    typingCatApi()?.setMouseButton(e.payload.button, !!e.payload.down);
    if (e.payload.button === 'left') {
      if (e.payload.down) {
        if (overTypingStage(lastMouse.x, lastMouse.y)) {
          typingDragging = true;
          typingDragStart = { mx: lastMouse.x, my: lastMouse.y, px: typingCatPos.x, py: typingCatPos.y, moved: false };
          refreshPointerState(lastMouse.x, lastMouse.y);
        }
      } else if (typingDragging) {
        typingDragging = false;
        const start = typingDragStart;
        typingDragStart = null;
        positionTypingCatStage();
        if (start && !start.moved) { if (cardOpenClick(lastMouse.x, lastMouse.y)) { closeCatMenu(); openCatCard(); } } else { persistTypingPos(); }
        refreshPointerState(lastMouse.x, lastMouse.y);
      }
    }
    if (e.payload.button === 'right' && e.payload.down && overTypingStage(lastMouse.x, lastMouse.y)) {
      openCatMenu(lastMouse.x, lastMouse.y);
    }
  }).catch(() => {});

  listen('fg-mode', (e) => { fgMode = e.payload.mode; }).catch(() => {});

  listen('tray-cmd', (e) => {
    const p = e.payload;
    if (p.cmd === 'toggle-form') { toggleCatForm(); return; }
    if (p.cmd === 'card') { openCatCard(); return; }
    if (p.cmd === 'check-update') { checkForUpdate('manual'); return; }
    if (p.cmd === 'fit-screens') {
      fitScreensAndReturnHome();
      return;
    }
    if (p.cmd === 'summon') { summonCat(); return; }
  }).catch(() => {});
}

// ============ 直接交互 ============
function poke() {
  if (giftRun.active) cancelGiftRun(performance.now());
  if (cat.pose === 'sleep') { wakeFromSleep(performance.now(), { manual: true }); return; }
  cancelMicroAction(performance.now());
  if (stats.hunger < 12) { say('（饿得没心情理你）'); return; }
  const reply = weightedLine(T.poke);
  if (reply.tier === 'mean') {
    turnedUntil = performance.now() + 4000;
    cat.dir = lastMouse.x > cat.x ? -1 : 1; // 背对鼠标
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
  say(text || '哼！', 1600);
  stats.mood = Math.max(5, stats.mood - 2);
  if (petPatience >= PET_CROUCH_AT) {
    cat.dodgeT = 0;
    setPose('crouch', 160);
  } else {
    cat.dodgeT = 350;
    if (!petReaction) setPose('sit');
  }
}

function noteFunInteraction(moodGain, bondGain) {
  stats.mood = Math.min(100, stats.mood + moodGain);
  companion.interactions++;
  addBond(bondGain);
  cat.happy = 1400;
  cat.walkTimer = (8000 + Math.random() * 6000) * freqMult;
  saveNow();
}

function randomGiftTargetMs() {
  return GIFT_TARGET_MIN_MS + Math.random() * (GIFT_TARGET_MAX_MS - GIFT_TARGET_MIN_MS);
}

function markGiftContext(kind, countsAsInteraction = true) {
  const at = Date.now();
  if (kind === 'feed') companion.lastFeedAt = at;
  else if (kind === 'play') companion.lastPlayAt = at;
  else if (kind === 'pet') companion.lastPetAt = at;
  else if (kind === 'return') companion.lastReturnAt = at;
  if (countsAsInteraction) {
    companion.giftInteractions = Math.max(0, Number(companion.giftInteractions) || 0) + 1;
  }
}

function giftKindWeights(at = Date.now()) {
  const weights = { ...GIFT_BASE_WEIGHTS };
  const recent = (stamp) => {
    const t = Number(stamp) || 0;
    return t > 0 && at >= t && at - t <= GIFT_CONTEXT_WINDOW_MS;
  };
  if (recent(companion.lastFeedAt)) weights.fish *= GIFT_CONTEXT_WEIGHT;
  if (recent(companion.lastPlayAt)) weights.mouse *= GIFT_CONTEXT_WEIGHT;
  const targetActiveMs = Number(companion.giftTargetMs) || GIFT_TARGET_MIN_MS;
  const longCompanionship =
    (Number(companion.giftActiveMs) || 0) >= targetActiveMs;
  if (recent(companion.lastPetAt) ||
      recent(companion.lastReturnAt) ||
      longCompanionship) {
    weights.sock *= GIFT_CONTEXT_WEIGHT;
  }
  return weights;
}

function chooseGiftKind(at = Date.now()) {
  const weights = giftKindWeights(at);
  const kinds = Object.keys(weights);
  let roll = Math.random() * kinds.reduce((sum, kind) => sum + weights[kind], 0);
  for (const kind of kinds) {
    roll -= weights[kind];
    if (roll < 0) return kind;
  }
  return kinds[kinds.length - 1];
}

function chooseGiftDropX(now) {
  const pointerRecent = now - lastUserActivity < 90000;
  const pointerUsable = lastMouse.x > W * 0.14 && lastMouse.x < W * 0.86;
  if (pointerRecent && pointerUsable && Math.random() < 0.7) return clampX(lastMouse.x);
  return clampX(W * 0.5 + (Math.random() * 0.16 - 0.08) * W);
}

function giftQualifies(now) {
  if (!companion.onboardingDone || giftRun.active) return false;
  if (bondLevel() < GIFT_MIN_BOND_LEVEL) return false;
  if (stats.mood < GIFT_MIN_MOOD || stats.hunger < GIFT_MIN_HUNGER) return false;
  if (curMode !== 'normal' && curMode !== 'fish') return false;
  if (Date.now() < (Number(companion.giftCooldownUntil) || 0)) return false;
  if (companion.giftDate === companion.today) return false;
  const activeEnough = (Number(companion.giftActiveMs) || 0) >=
    (Number(companion.giftTargetMs) || GIFT_TARGET_MIN_MS);
  const interactedEnough = (Number(companion.giftInteractions) || 0) >= GIFT_INTERACTION_TARGET;
  if (!activeEnough && !interactedEnough) return false;
  if (catStateController.snapshot().state !== 'idle' || actionController.isBusy()) return false;
  if (cat.pose !== 'sit' || hasMicroAction()) return false;
  if (feedPhase || pendingFeed || wandPlay.active) return false;
  if (petting || moving || petFx.active || manualSleep) return false;
  if (cat.bubbleT > 0 || globalThis.__FISH_CAT_STATE_PAUSED__) return false;
  return true;
}

function startGiftRun(now = performance.now(), options = {}) {
  if (giftRun.active) return false;
  if (!options.force && !giftQualifies(now)) return false;
  const kind = Object.prototype.hasOwnProperty.call(CARRY_VISUALS, options.kind)
    ? options.kind
    : chooseGiftKind();
  const side = cat.x <= W * 0.5 ? -1 : 1;
  const dropX = chooseGiftDropX(now);
  const enterDir = -side;
  giftRun.active = true;
  giftRun.phase = 'exit';
  giftRun.kind = kind;
  giftRun.side = side;
  giftRun.exitX = side < 0 ? -80 : W + 80;
  giftRun.dropX = dropX;
  giftRun.catTargetX = clampX(dropX - enterDir * 18 * sizeScale);
  giftRun.enterAt = 0;
  giftRun.nextSparkAt = 0;
  giftRun.carrying = false;
  giftRun.forced = !!options.force;
  giftDrop = null;
  cat.carryUntil = 0;
  cat.carryKind = '';
  cat.target = null;
  cancelMicroAction(now, false);
  setPose('walk', 160);
  cat.dir = side;
  cat.happy = Math.max(cat.happy, 1200);
  if (!options.force || options.consume) {
    companion.giftDate = companion.today;
    companion.lastGiftAt = Date.now();
    companion.giftCooldownUntil = Date.now() +
      GIFT_COOLDOWN_MIN_MS + Math.random() * (GIFT_COOLDOWN_MAX_MS - GIFT_COOLDOWN_MIN_MS);
    companion.giftActiveMs = 0;
    companion.giftInteractions = 0;
    companion.giftTargetMs = randomGiftTargetMs();
    saveNow();
  }
  return true;
}

function cancelGiftRun(now = performance.now()) {
  if (!giftRun.active && !giftDrop) return false;
  giftRun.active = false;
  giftRun.phase = '';
  giftRun.releaseAt = 0;
  giftRun.carrying = false;
  giftRun.kind = '';
  giftDrop = null;
  cat.carryUntil = 0;
  cat.carryKind = '';
  cat.target = null;
  cat.x = clampX(cat.x);
  setPose('sit', 180);
  cat.walkTimer = (6000 + Math.random() * 5000) * freqMult;
  saveNow();
  return true;
}

function beginGiftDrop(now) {
  giftRun.phase = 'hold';
  giftRun.releaseAt = now + GIFT_RELEASE_HOLD_MS;
  giftRun.carrying = true;
  cat.carryUntil = Number.MAX_SAFE_INTEGER;
  cat.target = null;
  cat.x = giftRun.catTargetX;
  setPose('sit', 220);
  stats.mood = Math.min(100, stats.mood + 4);
  addBond(0.25);
  spawnParticle(giftRun.dropX, cat.y - 54 * sizeScale, '✨');
  spawnParticle(cat.x - cat.dir * 22 * sizeScale, cat.y - 92 * sizeScale, '♥');
  if (curMode !== 'quiet' && curMode !== 'away') say(pick(GIFT_ITEM_LINES[giftRun.kind] || ['送给你']), 3200);
  saveNow();
}

function releaseGiftItem(now) {
  giftRun.phase = 'drop';
  giftRun.releaseAt = 0;
  giftRun.carrying = false;
  cat.carryUntil = 0;
  cat.carryKind = '';
  giftDrop = {
    kind: giftRun.kind,
    startAt: now,
    until: now + 3900,
    x: giftRun.dropX,
    y: cat.y,
    nextSparkAt: now + 220,
  };
}

function finishGiftRun(now) {
  giftRun.active = false;
  giftRun.phase = '';
  giftRun.releaseAt = 0;
  giftRun.carrying = false;
  giftRun.kind = '';
  giftDrop = null;
  cat.carryUntil = 0;
  cat.carryKind = '';
  cat.target = null;
  setPose('sit', 240);
  cat.walkTimer = (12000 + Math.random() * 10000) * freqMult;
  saveNow();
}

function updateGiftRun(now, dt) {
  if (!giftRun.active) return false;
  if (giftRun.phase === 'exit') {
    cat.dir = giftRun.side;
    if (cat.pose !== 'walk') setPose('walk', 120);
    cat.x += giftRun.side * GIFT_WALK_SPEED * dt;
    if ((giftRun.side < 0 && cat.x <= giftRun.exitX) ||
        (giftRun.side > 0 && cat.x >= giftRun.exitX)) {
      cat.x = giftRun.exitX;
      giftRun.phase = 'waiting';
      giftRun.enterAt = now + 420;
    }
    return true;
  }
  if (giftRun.phase === 'waiting') {
    if (now < giftRun.enterAt) return true;
    giftRun.phase = 'enter';
    giftRun.carrying = true;
    cat.carryKind = giftRun.kind;
    cat.carryUntil = Number.MAX_SAFE_INTEGER;
    cat.dir = -giftRun.side;
    setPose('walk', 120);
    return true;
  }
  if (giftRun.phase === 'enter') {
    const dx = giftRun.catTargetX - cat.x;
    cat.dir = dx >= 0 ? 1 : -1;
    if (Math.abs(dx) < 3) {
      cat.x = giftRun.catTargetX;
      beginGiftDrop(now);
    } else {
      cat.x += Math.sign(dx) * Math.min(Math.abs(dx), GIFT_WALK_SPEED * dt);
    }
    if (now >= giftRun.nextSparkAt && cat.x > -20 && cat.x < W + 20) {
      giftRun.nextSparkAt = now + 620;
      spawnParticle(cat.x - cat.dir * 24 * sizeScale, cat.y - 64 * sizeScale,
        Math.random() < 0.72 ? '✨' : '♥');
    }
    return true;
  }
  if (giftRun.phase === 'hold') {
    if (now >= giftRun.releaseAt) releaseGiftItem(now);
    return true;
  }
  if (giftRun.phase === 'drop') {
    if (giftDrop && now >= giftDrop.nextSparkAt) {
      giftDrop.nextSparkAt = now + 420;
      spawnParticle(giftDrop.x + (Math.random() * 54 - 27) * sizeScale,
        giftDrop.y - (34 + Math.random() * 42) * sizeScale,
        Math.random() < 0.68 ? '✨' : '♥');
    }
    if (!giftDrop || now >= giftDrop.until) finishGiftRun(now);
    return true;
  }
  return true;
}

function maybeStartGiftRun(now) {
  if (now < giftNextCheckAt) return false;
  giftNextCheckAt = now + 3500;
  if (!giftQualifies(now)) return false;
  return startGiftRun(now);
}

function releasePetFx(now = performance.now()) {
  const result = actionController.endPet(now);
  if (result.accepted) applyActionResult(result, now);
  if (catStateController.snapshot().petting) catStateApply('PET_END', {}, now);
  if (!petFx.active) return;
  petFx.active = false;
  petFx.demo = false;
  petFx.releaseAt = now;
  petFx.releaseZone = petFx.zone;
  petFx.lastMoveAt = now;
}

function petReactionForLevel(level) {
  if (level >= PET_CROUCH_AT) return 'crouch';
  if (level >= PET_TURNBACK_AT) return 'turnback';
  if (level >= PET_ANNOYED_AT) return 'annoyed';
  return '';
}

function applyPetReaction(level, now, announce) {
  const result = actionController.setPetPatience(level, now, { announce: !!announce });
  applyActionResult(result, now);
  return result;
}

function bumpPetPatience(now) {
  const result = actionController.bumpPetPatience(now, 1, { announce: true });
  applyActionResult(result, now);
  if (result.accepted) {
    catStateApply('PET_TICK', {
      amount: 1,
      patience: result.patience,
    }, now);
  }
  return result;
}

// 耐心衰减和反应复位由控制器 TICK 统一推进，旧函数只保留兼容。
function settlePetReaction() {
  return false;
}

function decayPetPatience() {
  return false;
}

function startManualPet(zone, sourceKind) {
  const now = performance.now();
  const result = actionController.beginPet(now, { zone, source: 'manual' });
  applyActionResult(result, now);
  if (!result.accepted) return false;
  catStateApply('PET_START', {}, now);
  if (cat.pose === 'sleep') setPose('sit', 160);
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
  return true;
}

function startPointerPet(zone, px, py) {
  const now = performance.now();
  if (giftRun.active) cancelGiftRun(now);
  const result = actionController.beginPet(now, { zone, source: 'pointer' });
  applyActionResult(result, now);
  if (!result.accepted) {
    if (result.blocker === 'feed') say('先让我把饭吃完嘛', 1400);
    else if (result.blocker === 'wand') say('先等我把这根抓住嘛', 1200);
    return false;
  }
  catStateApply('PET_START', {}, now);
  if (cat.pose === 'sleep') setPose('sit', 160);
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
  lastPetTickAt = now;
  applyPetReaction(petPatience, now, false);
  cat.reactKind = zone;
  cat.reactStart = now;
  cat.reactEnd = now + 1800;
  const pulse = catZoneAnchor(zone);
  spawnParticle(pulse.x, pulse.y - 10, '✦');
  return true;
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

  if (now - lastPetTickAt >= 240) {
    lastPetTickAt = now;
    bumpPetPatience(now);
  }

  if (stats.hunger >= 12 && now - petFx.lastGainAt > 240) {
    petFx.lastGainAt = now;
    petMoves++;
    if (petPatience < PET_ANNOYED_AT) {
      // 边际递减：前 20 下正常给，之后只剩两成，避免靠狂撸刷级。
      stats.mood = Math.min(100, stats.mood + (petMoves <= 20 ? 0.9 : 0.2));
      addBond(petMoves <= 20 ? 0.018 : 0.0036);
      if (petMoves === 21) say('（被摸得有点腻了…）', 2200);
      cat.happy = 900;
      if (petMoves >= 2 && onboardingStep === 1) advanceOnboarding();
    } else {
      cat.happy = 0;
      if (petPatience >= PET_CROUCH_AT) stats.mood = Math.max(5, stats.mood - 0.22);
    }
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
  const result = actionController.endWand(now);
  applyActionResult(result, now);
  catStateApply('WAND_FINISHED', {}, now);
  wandPlay.active = false;
  wandPlay.endAt = 0;
  petFx.active = false;
  petFx.demo = false;
  setPose('sit');
  cat.happy = 1800;
  cat.dir = (lastMouse.x >= cat.x) ? 1 : -1;
  noteFunInteraction(5.2, 0.55 + dailyMoment('Wand'));
  markGiftContext('play');
  say(pick(['抓够了…舔舔爪子', '呼…这根归我了', '玩累了，靠你一会儿喵']), 2400);
  spawnParticle(cat.x - 22, cat.y - 104 * sizeScale, '♥');
  spawnParticle(cat.x + 24, cat.y - 118 * sizeScale, '✨');
  saveNow();
}

function startWandPlay(now) {
  if (wandPlay.active) return;
  if (giftRun.active) cancelGiftRun(now);
  if (feedPhase) { say('先让我把饭吃完嘛', 1500); return; }
  if (petFx.active) releasePetFx(now);
  resetCatActions(now, { reason: 'wand-started' });
  const result = actionController.beginWand(now, { duration: WAND_PLAY_MS });
  applyActionResult(result, now);
  if (!result.accepted) return;
  catStateApply('WAND_STARTED', {}, now);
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
const PET_ACTION_KINDS = new Set(['pet', 'head', 'chin', 'brush', 'paw']);
const PET_FEEDBACK_BY_ZONE = {
  head: 'head',
  chin: 'chin',
  back: 'brush',
  belly: 'belly',
  paw: 'paw',
};

function playCatAction(kind) {
  const now = performance.now();
  if (giftRun.active) cancelGiftRun(now);
  if ((PET_ACTION_KINDS.has(kind) ||
       kind === 'wand' || kind === 'highfive' || kind === 'stretch' || kind === 'spin') && feedPhase) {
    say('先让我把饭吃完嘛', 1500);
    return;
  }

  if (wandPlay.active) {
    if (kind !== 'wand') say('先等我把这根抓住嘛', 1200);
    return;
  }

  cancelMicroAction(now);
  if (PET_ACTION_KINDS.has(kind)) {
    const zone = kind === 'pet'
      ? (catMenuPetZone || 'head')
      : (kind === 'brush' ? 'back' : kind);
    const feedbackKind = PET_FEEDBACK_BY_ZONE[zone] || zone;
    if (startManualPet(zone, feedbackKind)) markGiftContext('pet');
    noteFunInteraction(3.2, 0.3);
    const p = catZoneAnchor(zone);
    spawnParticle(p.x - 10, p.y - 8, '♥');
    spawnParticle(p.x + 16, p.y - 20, feedbackKind === 'brush' ? '✨' : '♥');
    say(weightedLine(ACTION_LINES[feedbackKind]).line, 1500);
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
  dragLastPoint = { x: e.clientX, y: e.clientY, at: performance.now() };
  petStartedAt = performance.now();
  petLastPoint = { x: e.clientX, y: e.clientY };
  dragStart = { x: e.clientX, y: e.clientY, catX: cat.x, catY: cat.y };
  if (!startPointerPet(zone, e.clientX, e.clientY)) {
    petting = false;
    dragStart = null;
    petLastPoint = null;
    refreshPointerState(e.clientX, e.clientY);
    return;
  }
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
    const dragAt = performance.now();
    const dragMs = dragAt - dragLastPoint.at;
    if (dragMs > 0) {
      const dragSpeed = Math.hypot(e.clientX - dragLastPoint.x, e.clientY - dragLastPoint.y) / (dragMs / 1000);
      if (!quickDragSent && dragSpeed > 1400) {
        quickDragSent = true;
        catStateApply('QUICK_DRAG', { speed: dragSpeed }, dragAt);
      }
      dragLastPoint = { x: e.clientX, y: e.clientY, at: dragAt };
    }
    cat.x = clampX(dragStart.catX + (e.clientX - dragStart.x));
    cat.y = clampDragY(dragStart.catY + (e.clientY - dragStart.y));
    refreshPointerState(e.clientX, e.clientY);
    return;
  }
  trackPetMove(e);
  refreshPointerState(e.clientX, e.clientY);
});

function finishPointerPet(e, cancelled) {
  quickDragSent = false;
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
    markGiftContext('pet');
    if (petPatience < PET_ANNOYED_AT) {
      addBond(0.045 + Math.min(0.08, movedCat * 0.006) + dailyMoment('Pet'));
      cat.happy = Math.max(cat.happy, 1000);
      if (onboardingStep === 1) advanceOnboarding();
    } else {
      cat.happy = 0;
      if (petPatience >= PET_CROUCH_AT) {
        stats.mood = Math.max(5, stats.mood - 1.2);
        say('（再摸就真的不理你了喵）', 1800);
      }
    }
    saveNow();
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

// 右键「撸一下」：只保留五个核心动作，“摸摸”按右键位置决定反馈。
const CAT_MENU_ACTIONS = [
  { id: 'pet', label: '摸摸', tone: 'warm' },
  { id: 'feed', label: '投喂', tone: 'play' },
  { id: 'wand', label: '逗猫棒', tone: 'play' },
  { id: 'dance', label: '跳舞', tone: 'play' },
  { id: 'sleep', label: '睡觉', tone: 'play' },
];
const TYPING_MENU_ACTIONS = [
  { id: 'reset', label: '乖巧喵', tone: 'warm' },
  { id: 'motion:0', label: '雷霆喵', tone: 'warm' },
  { id: 'motion:1', label: '摇摆喵', tone: 'play' },
  { id: 'expression:1', label: '社会喵', tone: 'play' },
  { id: 'expression:2', label: '天使喵', tone: 'play' },
];

const catMenu = document.createElement('div');
catMenu.id = 'catmenu';
catMenu.setAttribute('role', 'menu');
document.body.appendChild(catMenu);

function renderCatMenu() {
  const typing = catFormMode === 'typing';
  const actions = typing ? TYPING_MENU_ACTIONS : CAT_MENU_ACTIONS;
  const keys = actions.map((action) =>
    '<button type="button" class="cm-key ' + action.tone + '" role="menuitem" data-action="' + action.id + '">' +
      '<span>' + action.label + '</span>' +
    '</button>'
  ).join('');
  catMenu.innerHTML =
    '<div class="cm-head"><div><span class="cm-kicker">FISHCAT</span><b>' + (typing ? '换个花样' : '撸一下') + '</b></div><span class="cm-count">' + actions.length + ' 个动作</span></div>' +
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
  if (catFormMode === 'typing') {
    if (overTypingStage(e.clientX, e.clientY)) e.preventDefault();
    return;
  }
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
  } else if (action === 'reset') {
    typingCatApi()?.setAction?.({ reset: true });
    closeCatMenu();
  } else if (action.includes(':')) {
    const [kind, index] = action.split(':');
    typingCatApi()?.setAction?.({ [kind]: Number(index) });
    closeCatMenu();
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
  if (christmasOverlay && christmasOverlay.style.display === 'flex') {
    e.preventDefault();
    closeChristmasCampaign();
    return;
  }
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

function drawEars(hy, lower, relax, perk, spread, hx, hw) {
  const dy = lower ? 1.5 : 0;
  const fold = Math.max(0, Math.min(1, relax || 0));
  const lift = Math.max(-0.2, Math.min(0.8, perk || 0));
  const flare = Math.max(0, Math.min(1.2, spread || 0));
  const headX = hx == null ? 1 : hx;
  const headW = hw == null ? 8 : hw;
  const leftX = headX + fold * 0.55 - flare;
  const rightX = headX + headW - 1.5 - fold * 0.55 + flare;
  const earH = 3 - fold * 0.85;
  r(leftX, hy - 2.5 + dy - lift + fold * 0.55, 2.5, earH, C.body);
  r(rightX, hy - 2.5 + dy - lift + fold * 0.55, 2.5, earH, C.body);
  if (!lower) {
    r(leftX + 0.5, hy - 2 + dy - lift + fold * 0.6, 1, Math.max(0.7, 1.5 - fold * 0.55), C.pink);
    r(rightX + 0.5, hy - 2 + dy - lift + fold * 0.6, 1, Math.max(0.7, 1.5 - fold * 0.55), C.pink);
  }
}

function drawPetEyes(hy, mode, gazeX, gazeY, hx, hw) {
  const gx = Math.max(-0.35, Math.min(0.35, gazeX || 0));
  const gy = Math.max(-0.2, Math.min(0.25, gazeY || 0));
  const headX = hx == null ? 1 : hx;
  const headW = hw == null ? 8 : hw;
  const left = headX + headW * 0.25;
  const right = headX + headW * 0.65;
  if (mode === 'closed' || mode === 'content' || mode === 'blink') {
    r(left - 0.5, hy + 2.55, Math.max(1.7, headW * 0.27), 0.72, C.eye);
    r(right - 0.15, hy + 2.55, Math.max(1.7, headW * 0.27), 0.72, C.eye);
    if (mode === 'content') {
      r(left - 0.7, hy + 2.35, 0.45, 0.5, C.eye);
      r(right + headW * 0.2, hy + 2.35, 0.45, 0.5, C.eye);
    }
  } else if (mode === 'squint') {
    r(left - 0.35, hy + 2.1, Math.max(1.5, headW * 0.23), 1.2, C.eye);
    r(right - 0.1, hy + 2.1, Math.max(1.5, headW * 0.23), 1.2, C.eye);
    r(left + 0.3, hy + 2.15, Math.max(0.8, headW * 0.14), 0.45, C.white);
    r(right + 0.55, hy + 2.15, Math.max(0.8, headW * 0.14), 0.45, C.white);
  } else if (mode === 'wide') {
    r(left - 0.3, hy + 1.1, Math.max(1.7, headW * 0.25), 2.7, C.eye);
    r(right - 0.05, hy + 1.1, Math.max(1.7, headW * 0.25), 2.7, C.eye);
    r(left + 0.2, hy + 1.45, 0.75, 0.9, C.white);
    r(right + 0.45, hy + 1.45, 0.75, 0.9, C.white);
  } else {
    const ew = Math.max(1.4, headW * 0.2);
    const eh = Math.max(2.1, headW * 0.3);
    r(left + gx, hy + 1.5 + gy, ew, eh, C.eye);
    r(right + gx, hy + 1.5 + gy, ew, eh, C.eye);
    r(left + 0.5 + gx, hy + 1.8 + gy, 0.6, 0.8, C.white);
    r(right + 0.5 + gx, hy + 1.8 + gy, 0.6, 0.8, C.white);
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

// 位图骨架使用 1024px 画布，脚底锚点为 (512, 938)。20.4 个旧本地单位约等于整图宽。
function rasterCatUnit() {
  return (20.4 / 1024) * S * sizeScale;
}

function rasterCatImageReady(frame) {
  return !!frame && frame.image.complete && frame.image.naturalWidth > 0;
}

function rasterCatIsBlocked() {
  // 此版本仅橘猫位图，像素猫已下线
  return false;
}

// ===== 动作切换交叉淡化：位图动作之间用短淡入衔接，避免硬切跳变 =====
const RASTER_FADE_MS = 380;
let rasterFade = null;
let rasterFadeStart = 0;
let rasterLastKey = '';
let rasterLastFrame = null;
let rasterLastDrawAt = 0;

function rasterImageGroup(frame) {
  const img = frame.image;
  if (RASTER_WALK_SEQ.some((f) => f.image === img)) return 'walk-seq';
  if (RASTER_TAIL_SEQ.some((f) => f.image === img)) return 'tail-seq';
  if (RASTER_TURN_SEQ.some((f) => f.image === img)) return 'turn-seq';
  if (RASTER_GROOM_SEQ.some((f) => f.image === img)) return 'groom-seq';
  if (RASTER_W2S_SEQ.some((f) => f.image === img)) return 'w2s-seq';
  return 'static';
}

function getRasterCatFrame(now) {
  if (rasterCatIsBlocked(now) || !rasterCatImageReady(RASTER_CAT_A.sit)) return null;
  const makeFrame = (kind, rasterFrame, rootDx = 0, rootDy = 0) => {
    if (!rasterCatImageReady(rasterFrame)) return null;
    return { kind, image: rasterFrame.image, overlay: null, rootDx, rootDy };
  };

  // 坐 ⇄ 走转场序列：w2s 正放 / 倒放，播完落入常规姿态渲染
  if (poseTransition) {
    const expect = poseTransition.kind === 's2w' ? 'walk' : 'sit';
    preloadRasterSeq(RASTER_W2S_SEQ);
    if (!rasterCatImageReady(RASTER_W2S_SEQ[0]) || cat.pose !== expect) {
      poseTransition = null;
    } else {
      const cur = poseTransitionFrame(now);
      if (!cur) {
        poseTransition = null;
      } else {
        const f = RASTER_W2S_SEQ[cur.fi];
        // w2s 素材的脚底在 y≈353（正坐/走路帧为 469），绘制时向下补偿，避免转场漂浮跳变。
        if (rasterCatImageReady(f)) return makeFrame('walk', f, 0, 232 * rasterCatUnit());
      }
    }
  }

  if (cat.pose === 'sleep') return makeFrame('sleep', RASTER_CAT_A.sleep);
  if (cat.pose === 'turnback') {
    preloadRasterSeq(RASTER_TURN_SEQ);
    if (rasterCatImageReady(RASTER_TURN_SEQ[0])) {
      return makeFrame('turnBack', rasterSeqFrame(RASTER_TURN_SEQ, now, 83));
    }
    return makeFrame('turnBack', RASTER_CAT_A.turnBack);
  }
  if (wandPlay.active) {
    const wf = getWandPlayFrame(now);
    return makeFrame('wandPlay', RASTER_CAT_A.wandPlay, wf.rootDx, wf.rootDy);
  }
  if (cat.pose === 'eat' || feedPhase === 2) return makeFrame('eat', RASTER_CAT_A.eat);
  if (cat.reactKind === 'surprised') return makeFrame('surprised', RASTER_CAT_A.surprised);
  if (cat.puffUntil > now) return makeFrame('puff', RASTER_CAT_A.puff);
  if (microAction.id === 'yawn' || microAction.id === 'wake-yawn') return makeFrame('yawn', RASTER_CAT_A.yawn);
  if (cat.kneadUntil > now) return makeFrame('knead', RASTER_CAT_A.knead);
  if (microAction.id === 'groom') {
    preloadRasterSeq(RASTER_GROOM_SEQ);
    if (rasterCatImageReady(RASTER_GROOM_SEQ[0])) {
      return makeFrame('groom', rasterSeqFrame(RASTER_GROOM_SEQ, now, 83));
    }
    return makeFrame('groom', RASTER_CAT_A.groom);
  }
  if (cat.pose === 'stretch' || microAction.id === 'wake-stretch') {
    return makeFrame('stretch', RASTER_CAT_A.stretch);
  }
  if (cat.pose === 'walk') {
    preloadRasterSeq(RASTER_W2S_SEQ);
    if (rasterCatImageReady(RASTER_WALK_SEQ[0])) {
      // 跑酷冲刺时加快步频（58ms → 36ms），配合高速位移
      const gaitMs = cat.zoomiesUntil > now ? 36 : 58;
      return makeFrame('walk', RASTER_WALK_SEQ[Math.floor(now / gaitMs) % RASTER_WALK_SEQ.length]);
    }
    const walkFrame = Math.floor(now / 190) % 2 === 0
      ? RASTER_CAT_A.walkA
      : RASTER_CAT_A.walkB;
    return makeFrame('walk', walkFrame);
  }
  if (cat.pose === 'peek') return makeFrame('peek', RASTER_CAT_A.peek);
  if (cat.pose === 'dance') return makeFrame('dance', RASTER_CAT_A.dance);

  const pettingPose = PET_VISUAL_POSES.has(cat.pose) && petPatience < PET_ANNOYED_AT;
  const petVisual = getPetVisual(now, pettingPose);
  if (petVisual.strength > 0.02) {
    const petFrame = Math.floor(now / 480) % 2 === 0
      ? RASTER_CAT_A.petLeft
      : RASTER_CAT_A.petRight;
    return makeFrame('pet', petFrame);
  }
  if (cat.pose === 'annoyed') return makeFrame('annoyed', RASTER_CAT_A.annoyed);
  if (cat.reactKind === 'scratch') return makeFrame('scratch', RASTER_CAT_A.scratch);
  if (cat.pose !== 'sit' && cat.pose !== 'peek') return null;

  // 待机完全静止：所有 AI 变体帧（摆尾序列 / tailLeft / tailRight）相互不对齐，
  // 轮播或轮换都会造成身体抖动，统一固定使用正坐母版帧。
  const base = RASTER_CAT_A.sit;
  // 眨眼图只与 a-sit 对齐；叠在摆尾变体帧上会让整只猫跳一下，所以只在正坐底图上叠加。
  const overlay = cat.blink && base.image === RASTER_CAT_A.sit.image && rasterCatImageReady(RASTER_CAT_A.blink)
    ? RASTER_CAT_A.blink.image
    : null;
  return { kind: 'sit', image: base.image, overlay, rootDx: 0, rootDy: 0 };
}

function rasterCatImagePoint(px, py, frame = null) {
  const unit = Math.max(0.001, rasterCatUnit());
  const rootDx = frame ? frame.rootDx || 0 : 0;
  const rootDy = frame ? frame.rootDy || 0 : 0;
  return {
    x: 512 + cat.dir * (px - cat.x - rootDx) / unit,
    y: 938 + (py - cat.y - rootDy) / unit,
  };
}

function rasterCatAlphaAt(frame, x, y) {
  if (!rasterCatImageReady(frame) || x < 0 || y < 0 || x >= 1024 || y >= 1024) return null;
  let grid = RASTER_CAT_ALPHA.get(frame.image);
  if (typeof grid === 'undefined') {
    try {
      // 256x256 降采样 alpha 网格：命中检测足够精确，且大量序列帧不会撑爆内存。
      const cache = document.createElement('canvas');
      cache.width = 256;
      cache.height = 256;
      const cacheCtx = cache.getContext('2d', { willReadFrequently: true });
      cacheCtx.drawImage(frame.image, 0, 0, 256, 256);
      const data = cacheCtx.getImageData(0, 0, 256, 256).data;
      grid = new Uint8Array(256 * 256);
      for (let i = 0; i < 256 * 256; i++) grid[i] = data[i * 4 + 3];
    } catch (error) {
      grid = null;
    }
    RASTER_CAT_ALPHA.set(frame.image, grid);
  }
  if (!grid) return null;
  return grid[Math.floor(y / 4) * 256 + Math.floor(x / 4)];
}

function classifyRasterCatZone(kind, x, y) {
  if (kind === 'sleep') {
    if (y <= 805) {
      if (y >= 610 && x >= 145 && x <= 525) return 'chin';
      if (x <= 535) return 'head';
    }
    if (y >= 760 && x >= 175 && x <= 525) return 'paw';
    if (y >= 600 && x >= 290 && x <= 640) return 'belly';
    return 'back';
  }
  if (y <= 455) {
    if (y >= 340 && x >= 330 && x <= 575) return 'chin';
    return 'head';
  }
  if (y >= 820 && x >= 260 && x <= 555) return 'paw';
  if (y >= 470 && x >= 350 && x <= 590) return 'belly';
  return 'back';
}

function rasterCatPetZone(px, py) {
  // 分区判定必须用稳定的静态帧：动画帧（AI 变体 + 各序列）每帧轮廓都不同，
  // 用当前帧判定会让同一光标位置的分区随动画跳变，摸猫时动作乱切、悬停时穿透闪烁。
  const frame = RASTER_CAT_A.sit;
  if (!rasterCatImageReady(frame)) return null;
  const imagePoint = rasterCatImagePoint(px, py, frame);
  const alpha = rasterCatAlphaAt(frame, imagePoint.x, imagePoint.y);
  if (alpha === null) return null;
  if (alpha <= 12) return '';
  return classifyRasterCatZone(frame.kind, imagePoint.x, imagePoint.y);
}

function rasterCatZoneAnchor(zone) {
  const frame = getRasterCatFrame(performance.now());
  if (!frame) return null;
  const points = frame.kind === 'sleep'
    ? { head: [340, 650], chin: [330, 750], back: [720, 700], belly: [520, 820], paw: [310, 870] }
    : { head: [430, 300], chin: [445, 410], back: [610, 700], belly: [455, 710], paw: [420, 860] };
  const point = points[zone] || points.back;
  const unit = Math.max(0.001, rasterCatUnit());
  return {
    x: cat.x + frame.rootDx + cat.dir * (point[0] - 512) * unit,
    y: cat.y + frame.rootDy + (point[1] - 938) * unit,
  };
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

// 逗猫棒的手：优先使用握拳素材；素材未加载时回退到纯像素小手。
function drawWandPixelHand(wf, now) {
  const u = wf.scale;
  const dx = wf.tipX - wf.handX, dy = wf.tipY - wf.handY;
  const ang = Math.atan2(dy, dx);
  const bob = Math.sin(now / 126 + wf.side * 0.8) * 0.03 * wf.handMotion;
  if (pixelHandImageReady(PIXEL_HAND.grip)) {
    const mirrored = dx > 0;
    const gripSc = PIXEL_HAND.gripScale * u;
    // 素材原始杆朝左、手腕在右；右向握杆时水平翻转，再按局部杆角度旋转。
    const gripAng = ang - (mirrored ? 0 : Math.PI);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(wf.handX, wf.handY);
    ctx.rotate(gripAng + bob);
    ctx.scale(mirrored ? -1 : 1, 1);
    ctx.drawImage(
      PIXEL_HAND.grip,
      -PIXEL_HAND.gripAnchorX * gripSc,
      -PIXEL_HAND.gripAnchorY * gripSc,
      PIXEL_HAND.grip.width * gripSc,
      PIXEL_HAND.grip.height * gripSc
    );
    ctx.restore();
    return;
  }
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
  const rasterFrame = currentSkinId === 'orange' ? getRasterCatFrame(now) : null;
  const hasRasterWand = !!rasterFrame && rasterFrame.kind === 'wandPlay';
  ctx.save();
  ctx.globalAlpha = wpClamp01(wf.propAlpha);
  drawWandRod(wf, now);
  drawWandPixelHand(wf, now);
  drawWandString(wf, now);
  drawWandLure(wf, now);
  if (!hasRasterWand) drawWandGripPaws(now, wf);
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

function rasterCatMotion(now, kind) {
  const t = now / 1000;
  const breath = Math.sin(t * 1.35);
  const sway = Math.sin(t * 0.45);
  const lean = Math.sin(t * 0.73);
  const micro = Math.sin(t * 1.18);

  if (kind === 'sit') {
    // 去除待机抖动：坐姿完全静止
    return { dx: 0, dy: 0, rot: 0 };
  }
  if (kind === 'walk') {
    // 走路序列帧自带完整的身体起伏，这里不再叠加合成晃动，避免双重抖动。
    return { dx: 0, dy: 0, rot: 0 };
  }
  if (kind === 'eat') {
    const phase = t * 3.2;
    return {
      dx: Math.sin(phase) * 1.6,
      dy: Math.sin(phase * 2) * 3.4,
      rot: Math.sin(phase) * 0.03,
    };
  }
  if (kind === 'dance') {
    const beat = t * 4.5;
    return {
      dx: Math.sin(beat) * 5.0,
      dy: -Math.abs(Math.sin(beat)) * 13.0,
      rot: Math.sin(beat) * 0.07,
    };
  }
  if (kind === 'sleep') {
    return { dx: Math.sin(t * 0.35) * 0.8, dy: breath * 2.4, rot: Math.sin(t * 0.5) * 0.005 };
  }
  if (kind === 'peek') {
    return { dx: 0, dy: 0, rot: 0 };
  }
  if (kind === 'knead') {
    const phase = t * 3.6;
    return {
      dx: Math.sin(phase) * 2.0,
      dy: Math.sin(phase * 2) * 3.2,
      rot: Math.sin(phase) * 0.016,
    };
  }
  if (kind === 'groom') {
    const phase = t * 3.4;
    return {
      dx: Math.sin(phase) * 2.4,
      dy: Math.sin(phase * 2) * 3.4,
      rot: Math.sin(phase) * 0.028,
    };
  }
  if (kind === 'puff') {
    return { dx: 0, dy: 0, rot: 0 };
  }
  if (kind === 'surprised') {
    return { dx: 0, dy: 0, rot: 0 };
  }
  if (kind === 'pet') {
    return { dx: 0, dy: 0, rot: 0 };
  }
  return { dx: 0, dy: 0, rot: 0 };
}

function drawRasterCat(now) {
  const frame = getRasterCatFrame(now);
  if (!frame) return false;

  const groupKey = frame.kind + '|' + rasterImageGroup(frame);
  if (groupKey !== rasterLastKey) {
    if (rasterLastKey && rasterLastFrame && now - rasterLastDrawAt < 120) {
      rasterFade = {
        image: rasterLastFrame.image,
        kind: rasterLastFrame.kind,
        rootDx: rasterLastFrame.rootDx,
        rootDy: rasterLastFrame.rootDy,
      };
      rasterFadeStart = now;
    }
    rasterLastKey = groupKey;
  }
  rasterLastFrame = frame;
  rasterLastDrawAt = now;

  const unit = Math.max(0.001, rasterCatUnit());
  const typingBob = 0; // 去除高频点动特效
  const rootX = cat.x + frame.rootDx;
  const rootY = cat.y + frame.rootDy + typingBob;
  const shadowRadius = frame.kind === 'sleep' ? 50 * sizeScale : 34 * sizeScale;

  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.22)';
  ctx.beginPath();
  ctx.ellipse(rootX, cat.y + frame.rootDy - 1 * sizeScale, shadowRadius, 6.5 * sizeScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const easeOutBack = (t) => {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  };

  let fadeK = 1;
  let settleSx = 1, settleSy = 1, settleLean = 0;
  if (rasterFade) {
    const rawT = Math.min(1, (now - rasterFadeStart) / RASTER_FADE_MS);
    fadeK = easeInOut(rawT);
    if (rawT >= 1) {
      rasterFade = null;
    } else {
      // 去除落位挤压回弹与滑出/下沉特效，只保留交叉淡化
      settleSy = 1;
      settleSx = 1;
      settleLean = 0;
      const prevMotion = rasterCatMotion(now, rasterFade.kind);
      const slide = 0;
      const sink = 0;
      ctx.save();
      ctx.translate(cat.x + rasterFade.rootDx + slide, cat.y + rasterFade.rootDy + sink + typingBob);
      ctx.rotate(prevMotion.rot);
      ctx.scale(cat.dir * unit, unit);
      ctx.translate(prevMotion.dx * cat.dir / unit, prevMotion.dy / unit);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(rasterFade.image, -512, -938, 1024, 1024);
      ctx.restore();
    }
  }

  const motion = rasterCatMotion(now, frame.kind);
  ctx.save();
  ctx.globalAlpha = fadeK;
  ctx.translate(rootX, rootY);
  ctx.rotate(motion.rot + settleLean * cat.dir);
  ctx.scale(cat.dir * unit * settleSx, unit * settleSy);
  ctx.translate(motion.dx * cat.dir / unit, motion.dy / unit);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  // 新形象试用只接管正坐和被摸；其余动作仍用位图
  const usedLive2d = (frame.kind === 'sit' || frame.kind === 'pet') && window.FishCatLive2D?.draw(ctx, now, {
    petting: frame.kind === 'pet',
    blink: !!cat.blink,
    gazeX: Math.max(-1, Math.min(1, (lastMouse.x - cat.x) / 400)) * cat.dir,
    gazeY: Math.max(-1, Math.min(1, (cat.y - lastMouse.y) / 400)),
  });
  if (!usedLive2d) {
    ctx.drawImage(frame.image, -512, -938, 1024, 1024);
    if (frame.overlay) ctx.drawImage(frame.overlay, -512, -938, 1024, 1024);
  }
  drawChristmasHatLocal(frame.kind, now);
  ctx.restore();

  if (frame.kind === 'sleep') {
    const drift = (now / 900) % 1;
    ctx.save();
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = '#8f7258';
    ctx.font = `bold ${Math.max(11, 13 * sizeScale)}px "Microsoft YaHei"`;
    ctx.textAlign = 'center';
    ctx.fillText('z', rootX + cat.dir * 28 * sizeScale,
      rootY - (52 + drift * 18) * sizeScale);
    ctx.fillText('Z', rootX + cat.dir * 37 * sizeScale,
      rootY - (72 + drift * 20) * sizeScale);
    ctx.restore();
  }
  return true;
}

function drawCat(now) {
  if (drawRasterCat(now)) return;
  // 此版本仅橘猫位图：像素猫已下线，素材未就绪时短暂空白
}

function drawCanvasCat(now) {
  const t = now / 1000;
  const sc = S * sizeScale;
  const pose = resolveCatPose(now);
  const pettingPose = PET_VISUAL_POSES.has(cat.pose) && petPatience < PET_ANNOYED_AT;
  const pv = getPetVisual(now, pettingPose);
  const bob = pose.walkCycle > 0.3 ? Math.round(Math.sin(t * 6)) : 0;
  const danceJump = pose.danceJump > 0.01 ? Math.abs(Math.sin(t * 4)) * 10 * pose.danceJump : 0;
  const dodgeHop = cat.dodgeT > 0 && cat.pose !== 'crouch'
    ? -Math.sin((cat.dodgeT / 350) * Math.PI) * 8
    : 0;
  const reactActive = cat.reactEnd > now;
  const reactProgress = reactActive
    ? Math.max(0, Math.min(1, (now - cat.reactStart) / Math.max(1, cat.reactEnd - cat.reactStart)))
    : 0;
  const reactHop = reactActive && cat.reactKind === 'highfive'
    ? -Math.sin(reactProgress * Math.PI) * 7
    : 0;
  const spinFlip = cat.spinEnd > now && Math.floor((cat.spinEnd - now) / 140) % 2 === 0 ? -1 : 1;
  const wandFrame = cat.pose === 'wand' && wandPlay.active ? getWandPlayFrame(now) : null;
  const shadowX = cat.x + (wandFrame ? wandFrame.rootDx : 0);
  const shadowY = cat.y + (wandFrame ? wandFrame.rootDy : 0);
  const shadowScale = pose.shadowScale || 1;
  const shadowW = 46 * sizeScale * shadowScale * (wandFrame ? 0.86 + wandFrame.lieK * 0.55 : 1);

  if (pose.hitY < 6 && cat.pose !== 'peek') {
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.beginPath();
    ctx.ellipse(shadowX, shadowY + 6, shadowW, 9 * sizeScale * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(
    cat.x + (wandFrame ? wandFrame.rootDx : 0),
    cat.y + (wandFrame ? wandFrame.rootDy : 0) - bob - danceJump + dodgeHop + reactHop
  );
  ctx.scale(cat.dir * spinFlip * sc, sc);
  ctx.translate(-7 + pv.bodyX, -1 + pose.hitY + pv.bodyY);

  if (wandFrame) {
    ctx.restore();
    drawWandCatWorld(now, wandFrame);
    return;
  }

  const blink = cat.blink;
  const typingBob = (bondLevel() >= 4 && curMode === 'typing' &&
    (cat.pose === 'sit' || cat.pose === 'peek')) ? Math.sin(now / 160) * 0.6 : 0;
  const whining = now < whineUntil;
  const backTurned = pose.backTurned > 0.55 || now < turnedUntil;

  // 尾巴：所有姿势共用一条参数化曲线，tailSlap 负责不耐烦时的拍地感。
  const tailSpeed = pose.tailSpeed + pv.tailSpeed;
  const tailWave = pose.tailWave + pv.tailAmp;
  const tailSlap = pose.tailSlap > 0.01
    ? Math.pow(Math.max(0, Math.sin(t * tailSpeed * 1.65)), 4) * 10.8 * pose.tailSlap
    : 0;
  for (let i = 0; i < 6; i++) {
    const p = i / 5;
    const tailX = pose.tailX - p * 3.2 + Math.sin(t * tailSpeed * 0.9 + p * 1.8) * tailWave * (0.15 + p * 0.55);
    const tailY = pose.tailY - pose.tailLift - p * 5.4 + pose.tailDroop * 1.8 * (1 - p * 0.35) + tailSlap * p * p;
    r(tailX, tailY, 2, 2, i >= 3 ? C.stripe : C.body);
  }

  // 后腿先画，身体压住腿部连接处。
  const backW = Math.max(0, pose.backLegW);
  const backH = Math.max(0, pose.backLegH);
  const legSwing = pose.walkCycle > 0.25 ? Math.sin(t * 7) * 0.9 * pose.walkCycle : 0;
  if (backW > 0 && backH > 0) {
    if (pose.walkCycle > 0.25) {
      r(pose.backLegX - 1.2 + legSwing, pose.backLegY, backW, backH, C.body);
      r(pose.backLegX + 2.0 - legSwing, pose.backLegY, backW, backH, C.body);
    } else {
      r(pose.bodyX + 1.0, pose.backLegY, backW, backH, C.body);
    }
  }

  const breath = Math.sin(t * (1.1 + pose.breath * 0.55)) * 0.08 * pose.breath;
  const bodyW = Math.max(1, pose.bodyW);
  const bodyH = Math.max(1, pose.bodyH + breath);
  const bodyX = pose.bodyX;
  const bodyY = pose.bodyY;
  const arch = Math.max(0, pose.bodyArch);

  if (arch > 0.015) {
    r(bodyX + bodyW * 0.12, bodyY - arch * 2.2, bodyW * 0.7, Math.min(2, arch * 3.4), C.body);
    r(bodyX + bodyW * 0.42, bodyY - arch * 3.2, bodyW * 0.34, Math.min(1.8, arch * 2.6), C.body);
  }
  r(bodyX, bodyY, bodyW, bodyH, C.body);

  if (pose.bodyLight > 0.28) {
    r(bodyX, bodyY, bodyW * 0.36, Math.max(0.7, bodyH * 0.15), C.light);
  }
  if (pose.bodyStripe > 0.12) {
    r(bodyX + bodyW * 0.12, bodyY + bodyH - 1.25, bodyW * 0.2, 0.78, C.stripe);
    r(bodyX + bodyW * 0.54, bodyY + bodyH - 1.25, bodyW * 0.18, 0.78, C.stripe);
    if (bodyH > 4.2) r(bodyX + bodyW * 0.38, bodyY + bodyH * 0.36, bodyW * 0.18, 0.72, C.stripe);
  }

  const puff = pose.furPuff;
  if (puff > 0.02) {
    r(bodyX - 0.45 - puff * 1.2, bodyY + 1.2, 0.8 + puff, 0.8, C.body);
    r(bodyX - 0.35 - puff * 0.8, bodyY + 3.0, 0.8 + puff, 0.8, C.body);
    r(bodyX + 1.4, bodyY - 0.55 - puff * 1.1, 0.9, 0.9, C.body);
    r(bodyX + bodyW * 0.48, bodyY - 0.7 - puff * 1.25, 0.9, 0.9, C.body);
    r(bodyX + bodyW - 1.1, bodyY - 0.55 - puff * 0.9, 0.9, 0.9, C.body);
    r(bodyX + bodyW - 0.25, bodyY + 1.6, 0.8 + puff, 0.8, C.body);
    r(bodyX + bodyW - 0.15, bodyY + 3.35, 0.8 + puff * 0.8, 0.8, C.body);
  }

  // 前腿和抬爪共用参数；摸头反馈仍然作为额外偏移叠加。
  const frontW = Math.max(0, pose.frontLegW);
  const frontH = Math.max(0, pose.frontLegH);
  if (frontW > 0 && frontH > 0) {
    if (pose.walkCycle > 0.25) {
      r(pose.frontLegX - 3.4 - legSwing, pose.frontLegY, frontW, frontH, C.body);
      r(pose.frontLegX + legSwing, pose.frontLegY, frontW, frontH, C.stripe);
    } else {
      r(pose.frontLegX, pose.frontLegY, frontW, frontH, C.body);
      r(pose.frontLegX - 3.2, pose.frontLegY, frontW, frontH, C.body);
    }
  }

  const posePawRise = pose.pawRaise > 0.04 ? pose.pawRaise * 2.0 : 0;
  const pawRise = Math.max(posePawRise, pv.pawLift);
  if (!backTurned && pawRise > 0.04) {
    r(6.3 + pv.pawX, -2.7 - pawRise, 2.3, 2.2, C.body);
    r(7.05 + pv.pawX, -2.25 - pawRise, 0.8, 0.8, C.pink);
    if (pv.zone === 'belly') r(-4.3, -1 - pawRise * 0.65, 2.2, 2, C.body);
  }

  if (pose.danceArm > 0.04) {
    const arm = Math.sin(t * 5) * 1.5 * pose.danceArm;
    r(0, -18 + arm, 2, 3, C.body);
    r(9, -18 - arm, 2, 3, C.body);
  }
  if (reactActive && cat.reactKind === 'highfive') {
    r(8, -17, 2.5, 7, C.body);
    r(9, -18, 1.5, 1.5, C.pink);
  }

  // 头部：尺寸、耳朵、旋转和表情全部从姿势参数读取。
  const headW = Math.max(1, pose.headW);
  const headH = Math.max(1, pose.headH);
  const headShake = Math.sin(now / 42) * 0.24 * pose.headShake;
  const headX = pose.headX + pv.headX + headShake;
  const headY = pose.headY + typingBob + pv.headY;
  const headCx = headX + headW * 0.5;
  const headCy = headY + headH * 0.46;

  ctx.save();
  ctx.translate(headCx, headCy);
  ctx.rotate(pose.headRot + pv.headRot);
  ctx.translate(-headCx, -headCy);
  r(headX, headY, headW, headH, C.body);
  drawEars(
    headY,
    whining,
    pose.earFold + pv.earRelax,
    pose.earLift + pv.earPerk,
    pose.earSpread,
    headX,
    headW
  );

  if (!backTurned) {
    r(headX + headW * 0.22, headY - 0.5, headW * 0.34, 0.9, C.stripe);
    let eyeMode = pose.eyeMode;
    if (!pose.eyeLock && pv.eyeMode && pv.eyeMode !== 'normal') eyeMode = pv.eyeMode;
    if (!eyeMode || eyeMode === 'normal') {
      eyeMode = cat.happy > 0 ? 'content' : (blink ? 'blink' : 'normal');
    }
    drawPetEyes(headY, eyeMode, pv.gazeX, pv.gazeY, headX, headW);

    const cheek = Math.max(0, pose.cheek);
    if (cheek > 0.1) {
      r(headX + 0.35, headY + headH * 0.43, 1.0 * cheek, 0.8, C.pink);
      r(headX + headW - 1.35, headY + headH * 0.43, 1.0 * cheek, 0.8, C.pink);
    }

    const noseX = headX + headW * 0.43;
    const noseY = headY + headH * 0.56;
    const mouth = pose.mouth || 'normal';
    if (mouth !== 'none') {
      r(noseX, noseY, Math.max(1.1, headW * 0.15), 0.8, C.pink);
      if (mouth === 'open') {
        const openH = 0.85 + pose.mouthOpen * 0.95;
        r(noseX - 0.15, noseY + 0.9, 1.7, openH, C.eye);
        r(noseX + 0.12, noseY + 1.1, 1.05, Math.max(0.45, openH * 0.55), C.pink);
      } else if (mouth === 'flat') {
        r(noseX - 0.15, noseY + 0.95, 1.65, 0.38, C.eye);
      } else if (mouth === 'smile') {
        r(noseX - 0.6, noseY + 0.95, 0.65, 0.42, C.eye);
        r(noseX + 1.05, noseY + 0.95, 0.65, 0.42, C.eye);
      } else {
        r(noseX - 0.15, noseY + 0.9, 1.65, 0.35, C.eye);
      }
    }

    if (bondLevel() >= 4 && curMode === 'typing' && Math.floor(t * 6) % 2 === 0) {
      r(headX + 1, bodyY + bodyH - 1.5, 2.5, 2, C.stripe);
    }
  } else {
    // 背对时只露出后脑勺和一圈条纹。
    r(headX + headW * 0.2, headY + headH * 0.28, headW * 0.62, headH * 0.48, C.stripe);
    r(headX + headW * 0.32, headY + headH * 0.14, headW * 0.18, headH * 0.68, C.body);
  }
  ctx.restore();

  // 舔爪时把前爪画在脸侧，避免被头部盖住。
  const groomPaw = Math.max(0, Math.min(1, pose.groomPaw || 0));
  if (!backTurned && groomPaw > 0.04) {
    const pawWobble = Math.sin(now / 155) * 0.2 * groomPaw;
    const pawY = -2.9 - groomPaw * 3.55 + pawWobble;
    ctx.save();
    if (cat.groomSide < 0) {
      ctx.translate(headX + headW / 2, 0);
      ctx.scale(-1, 1);
      ctx.translate(-(headX + headW / 2), 0);
    }
    r(6.9, -3.15, 2.0, 1.5, C.body);
    r(7.45 + pawWobble * 0.3, pawY + 1.45, 1.9, 2.1, C.body);
    r(7.85 + pawWobble, pawY, 2.2, 2.0, C.body);
    r(8.65 + pawWobble, pawY + 0.95, 0.8, 0.7, C.pink);
    ctx.restore();
  }

  if (pose.sleepZ > 0.5 && Math.floor(t * 1.2) % 2 === 0) {
    ctxText('Z', headX + headW + 2, headY - 1.5, C.dark, 10 / sc);
  }
  if (whining && Math.random() < 0.05) {
    spawnParticle(cat.x - 20 * sizeScale, cat.y - 100 * sizeScale, '💧');
  }
  if (pose.danceJump > 0.01 && Math.random() < 0.06) {
    spawnParticle(cat.x + (Math.random() * 80 - 40) * sizeScale, cat.y - 100 * sizeScale, pick(['♪', '✨', '🎶']));
  }
  if (cat.dodgeT > 0 && now > cat.dodgeFxAt) {
    cat.dodgeFxAt = now + 210;
    spawnParticle(cat.x - cat.dir * 22 * sizeScale, cat.y - 96 * sizeScale, Math.random() < 0.6 ? '💨' : '！');
  }

  // 叼物品：宝贝从嘴边垂下来并轻轻摆动，不同物件保留各自的辨识动作
  if (cat.carryUntil > now && cat.carryKind) {
    const mouthX = headX + headW * 0.48;
    const mouthY = headY + headH * 0.64;
    const swaySpeed = cat.carryKind === 'mouse' ? 205 : cat.carryKind === 'sock' ? 235 : 270;
    const swayAmount = cat.carryKind === 'mouse' ? 0.07 : cat.carryKind === 'sock' ? 0.11 : 0.06;
    const swayPhase = cat.carryKind === 'sock' ? 1.1 : cat.carryKind === 'mouse' ? 0.35 : 0;
    ctx.save();
    ctx.translate(mouthX + 0.58, mouthY - 0.08);
    ctx.rotate(pose.headRot + Math.sin(now / swaySpeed + swayPhase) * swayAmount);
    const visual = CARRY_VISUALS[cat.carryKind];
    const assetReady = visual && visual.image.complete && visual.image.naturalWidth > 0;
    if (assetReady) {
      ctx.imageSmoothingEnabled = false;
      if (cat.carryKind === 'mouse') {
        // 尾巴主体从身体末端垂直垂下，以根部为支点钟摆式摆动，尾梢稍滞后。
        const tailSwing = Math.sin(now / 205 - 0.55);
        for (let i = 0; i <= 13; i++) {
          const p = i / 13;
          const tailX = 0.34 + tailSwing * p * p * 0.95 + Math.sin(now / 170 + p * 2.6) * 0.1 * p;
          const tailY = 2.92 + p * 2.9;
          r(tailX, tailY, i === 13 ? 0.38 : 0.34, 0.34, i >= 12 ? '#d5a0a7' : '#4d4845');
        }
      }
      ctx.drawImage(
        visual.image,
        -visual.size / 2,
        visual.top,
        visual.size,
        visual.size
      );
    } else if (cat.carryKind === 'fish') {
      const fishLine = '#8d5a2b';
      const fishBody = '#e8b96d';
      const fishLight = '#ffe0a0';
      const fishFin = '#d49343';
      // 小鱼干垂在嘴边，暖金色身体和分叉尾鳍保持清楚的轮廓
      ctx.fillStyle = fishLine;
      ctx.beginPath();
      ctx.moveTo(-0.64, 0.16);
      ctx.quadraticCurveTo(-0.94, 1.22, -0.78, 2.72);
      ctx.lineTo(-0.46, 3.92);
      ctx.lineTo(-1.34, 3.9);
      ctx.lineTo(-0.92, 4.55);
      ctx.lineTo(0, 4.2);
      ctx.lineTo(0.92, 4.55);
      ctx.lineTo(1.34, 3.9);
      ctx.lineTo(0.46, 3.92);
      ctx.quadraticCurveTo(0.82, 2.78, 0.68, 1.2);
      ctx.quadraticCurveTo(0.54, 0.3, 0, 0.12);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = fishFin;
      ctx.beginPath();
      ctx.moveTo(-0.36, 3.82);
      ctx.lineTo(-1.02, 3.94);
      ctx.lineTo(-0.76, 4.29);
      ctx.lineTo(0, 4.08);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0.36, 3.82);
      ctx.lineTo(1.02, 3.94);
      ctx.lineTo(0.76, 4.29);
      ctx.lineTo(0, 4.08);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = fishBody;
      ctx.beginPath();
      ctx.moveTo(-0.5, 0.48);
      ctx.quadraticCurveTo(-0.68, 1.34, -0.56, 2.66);
      ctx.lineTo(-0.32, 3.72);
      ctx.lineTo(0.32, 3.72);
      ctx.quadraticCurveTo(0.58, 2.72, 0.55, 1.32);
      ctx.quadraticCurveTo(0.44, 0.52, 0, 0.36);
      ctx.closePath();
      ctx.fill();

      r(-0.46, 1.02, 0.26, 1.82, fishLight);
      r(-0.56, 3.42, 0.22, 0.24, fishFin);
      r(0.34, 3.42, 0.22, 0.24, fishFin);
      ctx.fillStyle = fishFin;
      ctx.beginPath();
      ctx.moveTo(0.54, 1.72);
      ctx.lineTo(1.18, 1.96);
      ctx.lineTo(0.58, 2.28);
      ctx.closePath();
      ctx.fill();
      r(-0.35, 1.18, 0.7, 0.15, fishLine);
      r(-0.25, 0.74, 0.46, 0.46, C.white);
      r(-0.08, 0.9, 0.2, 0.2, C.eye);
    } else if (cat.carryKind === 'mouse') {
      const mouseLine = '#4b4540';
      const mouseBody = '#a8a29c';
      const mouseLight = '#c9c3bd';
      const mousePink = '#d19aa0';
      // 长尾巴从身体末端垂直垂下，并围绕根部做钟摆式摆动
      for (let i = 0; i < 12; i++) {
        const p = i / 11;
        const tailX = 0.3 + Math.sin(now / 205 - 0.55) * p * p * 0.92;
        const tailY = 3.1 + p * 3.15;
        r(tailX, tailY, 0.46, 0.32, i >= 10 ? mousePink : mouseLine);
      }
      r(-0.82, 0.08, 1.64, 2.4, mouseLine);
      r(-0.58, 0.32, 1.16, 1.94, mouseBody);
      r(-0.36, 0.72, 0.68, 1.34, mouseLight);
      r(-1.02, 2.02, 2.04, 1.74, mouseLine);
      r(-0.78, 2.26, 1.56, 1.28, mouseBody);
      r(-1.25, 2.42, 0.76, 0.88, mouseLine);
      r(-1.05, 2.64, 0.4, 0.48, mousePink);
      r(0.49, 2.42, 0.76, 0.88, mouseLine);
      r(0.65, 2.64, 0.4, 0.48, mousePink);
      r(-0.52, 2.98, 0.34, 0.34, C.eye);
      r(0.18, 2.98, 0.34, 0.34, C.eye);
      r(-0.16, 3.46, 0.34, 0.24, mousePink);
      r(-0.72, 3.34, 0.3, 0.08, mouseLine);
      r(-0.42, 3.56, 0.3, 0.08, mouseLine);
      r(0.12, 3.56, 0.3, 0.08, mouseLine);
      r(-0.72, 1.88, 0.34, 0.54, mouseLine);
      r(0.38, 1.88, 0.34, 0.54, mouseLine);
    } else if (cat.carryKind === 'sock') {
      const sockLine = '#4f5e59';
      const sockBody = '#9dafA6';
      const sockCuff = '#72887f';
      const sockShade = '#879a91';
      // 袜口被叼住，袜身下垂，袜尖朝外折出
      ctx.fillStyle = sockLine;
      ctx.beginPath();
      ctx.moveTo(-1.16, 0);
      ctx.lineTo(1.16, 0);
      ctx.lineTo(1.06, 0.74);
      ctx.lineTo(0.8, 0.74);
      ctx.lineTo(0.8, 3.62);
      ctx.quadraticCurveTo(1.32, 3.5, 1.88, 3.62);
      ctx.quadraticCurveTo(2.66, 3.68, 2.7, 4.25);
      ctx.lineTo(2.52, 4.76);
      ctx.lineTo(1.62, 4.86);
      ctx.lineTo(0.12, 4.72);
      ctx.lineTo(-0.62, 4.25);
      ctx.lineTo(-0.76, 3.55);
      ctx.lineTo(-0.7, 0.74);
      ctx.lineTo(-1.06, 0.74);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = sockBody;
      ctx.beginPath();
      ctx.moveTo(-0.92, 0.22);
      ctx.lineTo(0.92, 0.22);
      ctx.lineTo(0.86, 0.52);
      ctx.lineTo(0.58, 0.52);
      ctx.lineTo(0.58, 3.55);
      ctx.quadraticCurveTo(1.22, 3.36, 1.9, 3.52);
      ctx.quadraticCurveTo(2.43, 3.56, 2.44, 4.2);
      ctx.lineTo(2.3, 4.54);
      ctx.lineTo(1.55, 4.6);
      ctx.lineTo(0.2, 4.48);
      ctx.lineTo(-0.4, 4.08);
      ctx.lineTo(-0.5, 3.5);
      ctx.lineTo(-0.45, 0.52);
      ctx.lineTo(-0.86, 0.52);
      ctx.closePath();
      ctx.fill();

      r(-0.9, 0.22, 1.8, 0.48, sockCuff);
      r(-0.9, 0.7, 1.8, 0.12, sockLine);
      r(-0.44, 3.88, 0.76, 0.54, sockShade);
      r(1.82, 4.1, 0.5, 0.36, sockShade);
    } else {
      const paperLine = '#bdb3a3';
      r(-0.7, 0.05, 1.4, 3.1, paperLine);
      r(-0.46, 0.3, 0.92, 2.6, C.white);
      r(-0.2, 0.64, 0.5, 0.45, '#e8e2d8');
      r(-0.3, 1.28, 0.38, 0.32, '#d9d2c5');
      r(0.08, 1.72, 0.32, 0.28, '#e8e2d8');
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawGiftDrop(now) {
  if (!giftDrop) return;
  const d = giftDrop;
  const age = now - d.startAt;
  const landAt = 520;
  const p = Math.max(0, Math.min(1, age / landAt));
  const eased = 1 - Math.pow(1 - p, 3);
  const fade = now > d.until - 520 ? Math.max(0, (d.until - now) / 520) : 1;
  const mouthX = cat.x + cat.dir * 27 * sizeScale;
  const mouthY = cat.y - 62 * sizeScale;
  const restingY = d.y - 20 * sizeScale + Math.sin(now / 260) * 1.2 * sizeScale;
  const x = mouthX + (d.x - mouthX) * eased;
  const y = mouthY + (restingY - mouthY) * eased - Math.sin(p * Math.PI) * 24 * sizeScale;
  const visual = CARRY_VISUALS[d.kind];
  const sc = S * sizeScale;
  const size = visual ? visual.size * sc : 40 * sizeScale;
  const endRotation = d.kind === 'sock' ? cat.dir * 0.28 : cat.dir * 1.18;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(x, y);
  ctx.rotate(endRotation * eased);
  ctx.imageSmoothingEnabled = false;
  if (visual && visual.image.complete && visual.image.naturalWidth > 0) {
    ctx.drawImage(visual.image, -size / 2, -size / 2, size, size);
  } else {
    ctx.fillStyle = d.kind === 'fish' ? '#e8b96d' : d.kind === 'mouse' ? '#a8a29c' : '#9dafa6';
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.34, size * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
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

// 手部动作素材：张开手、食指、顺毛两帧、握拳，只调整运行时缩放与落点。
const PIXEL_HAND = {
  img: new Image(),
  mirror: new Image(),
  finger: new Image(),
  stroke1: new Image(),
  stroke2: new Image(),
  grip: new Image(),
  ready: false,
  failed: false,
  scale: 0.0648,
  anchorX: 900,
  anchorY: 610,
  mirrorAnchorX: 635,
  fingerScale: 0.066,
  fingerAnchorX: 1105,
  fingerAnchorY: 810,
  strokeScale: 0.077,
  strokeAnchorX: [560, 550],
  strokeAnchorY: 390,
  gripScale: 0.08,
  gripAnchorX: 655,
  gripAnchorY: 260,
  // 单张张开手在运行时完成按压/回弹，不再依赖抓握或按压姿态图片。
  press: 0,
  sway: 0,
  tilt: 0,
  lastAt: 0,
};
function pixelHandImageReady(img) {
  return !!img && img.complete && img.naturalWidth > 0;
}
function refreshPixelHandReady() {
  PIXEL_HAND.ready = !PIXEL_HAND.failed && pixelHandImageReady(PIXEL_HAND.img) && pixelHandImageReady(PIXEL_HAND.mirror);
  setPetCursor();
}
PIXEL_HAND.img.decoding = 'sync';
PIXEL_HAND.mirror.decoding = 'sync';
PIXEL_HAND.finger.decoding = 'sync';
PIXEL_HAND.stroke1.decoding = 'sync';
PIXEL_HAND.stroke2.decoding = 'sync';
PIXEL_HAND.grip.decoding = 'sync';
PIXEL_HAND.img.onload = refreshPixelHandReady;
PIXEL_HAND.mirror.onload = refreshPixelHandReady;
PIXEL_HAND.finger.onload = refreshPixelHandReady;
PIXEL_HAND.stroke1.onload = refreshPixelHandReady;
PIXEL_HAND.stroke2.onload = refreshPixelHandReady;
PIXEL_HAND.grip.onload = refreshPixelHandReady;
PIXEL_HAND.img.onerror = () => {
  PIXEL_HAND.failed = true;
  refreshPixelHandReady();
};
PIXEL_HAND.mirror.onerror = PIXEL_HAND.img.onerror;
PIXEL_HAND.finger.onerror = refreshPixelHandReady;
PIXEL_HAND.stroke1.onerror = refreshPixelHandReady;
PIXEL_HAND.stroke2.onerror = refreshPixelHandReady;
PIXEL_HAND.grip.onerror = refreshPixelHandReady;
PIXEL_HAND.img.src = 'assets/pixel-hand-open.png?v=20261209-approved1';
PIXEL_HAND.mirror.src = 'assets/pixel-hand-open-mirror.png?v=20261209-approved1';
PIXEL_HAND.finger.src = 'assets/pixel-hand-finger.png?v=20261213-handset1';
PIXEL_HAND.stroke1.src = 'assets/pixel-hand-stroke-1.png?v=20261213-handset1';
PIXEL_HAND.stroke2.src = 'assets/pixel-hand-stroke-2.png?v=20261213-handset1';
PIXEL_HAND.grip.src = 'assets/pixel-hand-grip.png?v=20261213-handset2';

function selectPetHandVariant(zone, now, touching, energy) {
  if (zone === 'back' && pixelHandImageReady(PIXEL_HAND.stroke1)) {
    const frameMs = touching ? Math.max(110, 220 - energy * 100) : 430;
    const frameIndex = Math.floor(now / frameMs) % 2;
    const useSecond = frameIndex === 1 && pixelHandImageReady(PIXEL_HAND.stroke2);
    const stroke = useSecond ? PIXEL_HAND.stroke2 : PIXEL_HAND.stroke1;
    return {
      img: stroke,
      scale: PIXEL_HAND.strokeScale,
      anchorX: PIXEL_HAND.strokeAnchorX[useSecond ? 1 : 0],
      anchorY: PIXEL_HAND.strokeAnchorY,
    };
  }
  if ((zone === 'chin' || zone === 'paw') && pixelHandImageReady(PIXEL_HAND.finger)) {
    return {
      img: PIXEL_HAND.finger,
      scale: PIXEL_HAND.fingerScale,
      anchorX: PIXEL_HAND.fingerAnchorX,
      anchorY: PIXEL_HAND.fingerAnchorY,
    };
  }
  return {
    img: PIXEL_HAND.img,
    mirror: PIXEL_HAND.mirror,
    scale: PIXEL_HAND.scale,
    anchorX: PIXEL_HAND.anchorX,
    anchorY: PIXEL_HAND.anchorY,
    mirrorAnchorX: PIXEL_HAND.mirrorAnchorX,
  };
}
function drawPixelHand(now) {
  const demo = petFx.active && petFx.demo;
  const rasterFrame = currentSkinId === 'orange' ? getRasterCatFrame(now) : null;
  if ((!rasterFrame && currentSkinId === 'orange') || rasterFrame || wandPlay.active || !PIXEL_HAND.ready || (!demo && (!overCatNow || uiPinned))) {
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

  const zone = petFx.active ? petFx.zone : catPetZone(x, y);
  const variant = selectPetHandVariant(zone, now, touching, energy);
  const mirrored = x > W - 118 || (x >= 118 && x < cat.x);
  const img = mirrored && variant.mirror ? variant.mirror : variant.img;
  const anchorX = mirrored && variant.mirror ? variant.mirrorAnchorX : variant.anchorX;
  const flipX = mirrored && !variant.mirror ? -1 : 1;
  const handBaseScale = variant.scale * (sizeScale || 1);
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
    ctx.scale(flipX * sx, sy);
    ctx.drawImage(img, -anchorX * handBaseScale, -variant.anchorY * handBaseScale, drawW, drawH);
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
  const txt = catStateController.snapshot().statusText;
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
  const rasterEat = currentSkinId === 'orange' && feedPhase === 2
    ? getRasterCatFrame(now)
    : null;
  if (!bowl || (rasterEat && rasterEat.kind === 'eat')) return;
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
  const modeResult = actionController.setMode(next, now);
  applyActionResult(modeResult, now);
  if (next === 'away' || (next === 'quiet' && microAction.id === 'groom')) {
    cancelMicroAction(now, false);
  }
  if ((next === 'quiet' || next === 'away') && giftRun.active) cancelGiftRun(now);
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
    markGiftContext('return', false);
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
  if (!giftRun.active) companion.giftActiveMs += dt;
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
  const feedResult = actionController.endFeed(now);
  if (feedResult.accepted) applyActionResult(feedResult, now);
  stats.hunger = Math.min(100, stats.hunger + 40);
  stats.mood = Math.min(100, stats.mood + 8);
  companion.interactions++;
  addBond(0.3 + dailyMoment('Feed'));
  markGiftContext('feed');
  catStateApply('MEAL_FINISHED', {}, now);
  bowl = null;
  feedStandX = null;
  feedPhase = 3;
  feedPhaseStartedAt = now;
  feedCooldownUntil = now + 6000;
  cat.target = null;
  setPose('sit');
  cat.happy = 1200;
  if (curMode !== 'quiet') say(weightedLine(T.eatDone).line);
  saveNow();
}

function updateFeed(now) {
  if (pendingFeed && !feedPhase && !hasMicroAction() && cat.pose !== 'sleep' && cat.pose !== 'stretch') {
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
  if (cat.dodgeT > 0) { cat.dodgeT -= dt; if (cat.dodgeT <= 0 && !petReaction) setPose('sit'); }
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
  const stateResult = catStateController.tick(now, {
    userActive: now - lastUserActivity < 120000,
    busy: actionController.isBusy() ||
      !!feedPhase ||
      pendingFeed ||
      wandPlay.active ||
      giftRun.active,
    mode: curMode,
    paused: !!globalThis.__FISH_CAT_STATE_PAUSED__,
  });
  handleCatStateEvents(stateResult.events, now);

  const actionResult = actionController.tick(now);
  applyActionResult(actionResult, now);
  updateMicroAction(now);
  updateCompanion(dt, now);
  if (updateGiftRun(now, dt)) {
    for (let i = hearts.length - 1; i >= 0; i--) {
      const p = hearts[i];
      p.y += p.vy * dt / 16;
      p.life -= dt / 1400;
      if (p.life <= 0) hearts.splice(i, 1);
    }
    return;
  }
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
  if (cat.pose === 'puff' && now > cat.puffUntil) setPose('sit', 240);
  if (cat.pose === 'peek' && now > cat.peekUntil) {
    setPose('sit');
    if (catStateIntent && catStateIntent.state === 'observing') {
      catStateIntent = null;
      catStateApply('OBSERVE_FINISHED', {}, now);
    }
  }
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
  if (cat.pose === 'walk' && cat.target !== null) {
    const dx = cat.target - cat.x;
    if (Math.abs(dx) < 6) {
      if (cat.zoomiesUntil > now && cat.zoomiesDashes > 0) {
        // 跑酷中：到边急转，甩几条速度线，继续冲
        cat.zoomiesDashes--;
        cat.dir = -cat.dir;
        cat.happy = Math.max(cat.happy, 300);
        spawnParticle(cat.x - cat.dir * 34, cat.y - 26, '—');
        spawnParticle(cat.x - cat.dir * 46, cat.y - 44, '～');
        walkTo(clampX(cat.x + cat.dir * (170 + Math.random() * 170)));
      } else {
        if (cat.zoomiesUntil > 0) cat.walkSpeed = 0.075;
        setPose('sit'); cat.target = null;
      }
    }
    else {
      cat.dir = dx > 0 ? 1 : -1;
      const moveK = poseTransitionMoveK(now);
      cat.x += Math.sign(dx) * Math.min(Math.abs(dx), (cat.walkSpeed || 0.075) * dt * moveK);
    }
  }
  // 兜底：走路姿态却没有任何目标（无献宝/转场）→ 立即坐下，绝不允许原地冻结走路
  if (cat.pose === 'walk' && cat.target === null && !giftRun.active && !poseTransition) {
    setPose('sit', 200);
  }
  finishStateMotion(now);

  if (cat.rubUntil > now && now > cat.nextRubHeart) {
    cat.nextRubHeart = now + 380;
    spawnParticle(cat.x + cat.rubSide * 4, cat.y - 118 * sizeScale, Math.random() < 0.72 ? '♥' : '✨');
  }
  if (cat.kneadAt && now >= cat.kneadAt) {
    cat.kneadAt = 0;
    cat.kneadUntil = now + 2400;
    if (curMode !== 'quiet' && curMode !== 'away') say('（呼噜…踩踩…）', 2000);
  }

  updateFeed(now);
  maybeStartIdleGroom(now);

  if (pendingGreetingAt && now >= pendingGreetingAt && curMode !== 'quiet' && curMode !== 'away' && catStateController.snapshot().state === 'idle' && !hasMicroAction()) {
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

  if (curMode === 'quiet' && !quietSettled && !feedPhase && !hasMicroAction() && (cat.pose === 'sit' || cat.pose === 'stretch')) {
    quietSettled = true;
    walkTo(cat.x < W / 2 ? 70 : W - 70);
  }

  // 随机小睡：空闲坐姿累计 6~15 分钟后打个小盹（3~8 分钟），点它就会醒
  if ((curMode === 'normal' || curMode === 'fish' || curMode === 'rest') &&
      cat.pose === 'sit' && !feedPhase &&
      catStateController.snapshot().state === 'idle' && !hasMicroAction()) {
    if (cat.napTimer == null) cat.napTimer = (1500000 + Math.random() * 1200000) * freqMult;
    cat.napTimer -= dt;
    if (cat.napTimer <= 0) {
      cat.napTimer = (1500000 + Math.random() * 1200000) * freqMult;
      const napResult = actionController.beginSleep(now, {
        manual: false,
        force: true,
        napMs: 300000 + Math.random() * 300000,
      });
      applyActionResult(napResult, now);
    }
  }
  if ((curMode === 'normal' || curMode === 'fish') && cat.pose === 'sit' && !feedPhase && catStateController.snapshot().state === 'idle' && !hasMicroAction()) {
    cat.walkTimer -= dt;
    if (cat.walkTimer <= 0) {
      cat.walkTimer = (180000 + Math.random() * 120000) * freqMult;
      // 稀有彩蛋：突然发疯跑酷，冲向屏幕另一端
      if (stats.mood >= 50 && Math.random() < 0.05) {
        startZoomies(now);
      } else {
        const followCursor = bondLevel() >= 3 && Math.random() < 0.22;
        walkTo(followCursor ? lastMouse.x + (Math.random() * 80 - 40) : cat.x + (Math.random() * 300 - 150));
      }
    }
  }

  if (curMode === 'rest' && cat.pose === 'sit' && !feedPhase && catStateController.snapshot().state === 'idle' && !hasMicroAction()) {
    if (now >= attentionNext) {
      attentionNext = now + (240000 + Math.random() * 180000) * freqMult;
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

  maybeStartGiftRun(now);

  if (curMode === 'fish' && cat.pose === 'sit' && !feedPhase && catStateController.snapshot().state === 'idle' && !hasMicroAction()) {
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
      catStateController.snapshot().state === 'idle' && !hasMicroAction() && (curMode === 'normal' || curMode === 'fish') && cat.bubbleT <= 0 && Math.random() < 0.001) {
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
  drawGiftDrop(now);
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

// ============ 版本更新检查 ============
const UPDATE_CHECK_URL = 'https://api.github.com/repos/yanmingzhang2000/fishcat/releases/latest';
const UPDATE_LS_LAST_CHECK = 'fishcat.update.lastCheckAt';
const UPDATE_LS_LATEST = 'fishcat.update.latestVersion';
const UPDATE_CHECK_INTERVAL_MS = 20 * 3600 * 1000;
let updateToast = null;
let updateToastTimer = 0;
let updateCheckInFlight = false;

function versionParts(v) {
  return String(v || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
}
function isNewerVersion(latest, current) {
  const a = versionParts(latest);
  const b = versionParts(current);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] || 0) - (b[i] || 0);
    if (d !== 0) return d > 0;
  }
  return false;
}

function hideUpdateToast() {
  if (!updateToast) return;
  clearTimeout(updateToastTimer);
  updateToast.style.display = 'none';
  restorePointerState();
}

function showUpdateToast(message, opts = {}) {
  if (!updateToast) {
    updateToast = document.createElement('div');
    updateToast.id = 'updatetoast';
    updateToast.innerHTML = '<span class="ut-msg"></span>';
    document.body.appendChild(updateToast);
  }
  updateToast.querySelector('.ut-msg').textContent = message;
  updateToast.style.display = 'flex';
  // 提示条跟随猫的位置弹出，避免落到多屏虚拟桌面的角落里看不见。
  {
    const tw = updateToast.offsetWidth || 320;
    const th = updateToast.offsetHeight || 44;
    const left = Math.max(12, Math.min(innerWidth - tw - 12, cat.x - tw / 2));
    const top = Math.max(12, Math.min(innerHeight - th - 12, cat.y + 40));
    updateToast.style.left = left + 'px';
    updateToast.style.top = top + 'px';
    updateToast.style.right = 'auto';
    updateToast.style.bottom = 'auto';
  }
  clearTimeout(updateToastTimer);
  updateToastTimer = setTimeout(hideUpdateToast, opts.sticky ? 60000 : 12000);
}

async function checkForUpdate(mode = 'auto') {
  if (!invoke || updateCheckInFlight) return;
  updateCheckInFlight = true;
  try {
    const current = await invoke('get_app_version');
    const known = localStorage.getItem(UPDATE_LS_LATEST);
    const lastAt = Number(localStorage.getItem(UPDATE_LS_LAST_CHECK) || 0);
    const due = mode === 'manual' || !lastAt || Date.now() - lastAt > UPDATE_CHECK_INTERVAL_MS;
    if (mode === 'auto' && !due && !(known && isNewerVersion(known, current))) return;
    let latest = known;
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 8000);
      const res = await fetch(UPDATE_CHECK_URL, {
        headers: { Accept: 'application/vnd.github+json' },
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        const data = await res.json();
        latest = String(data.tag_name || '').replace(/^v/i, '') || null;
        localStorage.setItem(UPDATE_LS_LAST_CHECK, String(Date.now()));
        if (latest) localStorage.setItem(UPDATE_LS_LATEST, latest);
      }
    } catch (e) { /* 网络不通时保持安静，不打扰桌宠氛围 */ }
    if (latest && isNewerVersion(latest, current)) {
      const firstNotice = known !== latest;
      showUpdateToast('发现新版本 v' + latest + '，点猫猫卡片的“去下载”更新', { sticky: firstNotice });
      const btn = catCard && catCard.style.display === 'block' ? catCard.querySelector('#checkUpdateBtn') : null;
      if (btn) { btn.textContent = '去下载 v' + latest; btn.dataset.action = 'download'; }
      if (firstNotice) say('有新版本啦，叼给你看', 2400);
    } else if (mode === 'manual') {
      showUpdateToast('当前已是最新版本 v' + current, { downloadable: false });
    }
  } catch (e) {
    if (mode === 'manual') showUpdateToast('检查更新失败，请稍后再试', { downloadable: false });
  } finally {
    updateCheckInFlight = false;
  }
}

// 诊断钩子：远程排查用（只读内部状态与手动触发，无网络副作用）。
window.__fcDebug = { checkForUpdate, openCatCard, overCat, cardOpenClick, get version() { return typeof APP_VERSION !== 'undefined' ? APP_VERSION : null; } };

// ============ 启动：存档 + 皮肤列表 ============
async function init() {
  if (!invoke) {
    setCatForm(catFormMode, { announce: false });
    return;
  }
  await syncScreenLayout(false);
  await syncPrimaryMonitor();
  let hadSave = false;
  let positionMigrationPending = false;
  let loadedForm = null;
  let loadedModel = null;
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
      if (s.companion && typeof s.companion === 'object') {
        Object.assign(companion, s.companion);
        companion.catName = typeof companion.catName === 'string' ? companion.catName.replace(/[\r\n\t]/g, '').trim().slice(0, 12) : '';
        if (s.companion.displayMigrated !== true) positionMigrationPending = true;
        const lastSeen = Number(companion.lastSeen || (s.t ? s.t * 1000 : Date.now()));
        companionGapMs = Math.max(0, Date.now() - lastSeen);
        if (companionGapMs > 2 * 3600000) {
          pendingGreetingAt = performance.now() + 2800;
          companion.lastReturnAt = Date.now();
        }
      }
      companion.firstSeen = Number(companion.firstSeen) || Date.now();
      companion.bond = Math.max(0, Math.min(450, Number(companion.bond) || 0));
      companion.totalActiveMs = Math.max(0, Number(companion.totalActiveMs) || 0);
      companion.todayActiveMs = Math.max(0, Number(companion.todayActiveMs) || 0);
      companion.interactions = Math.max(0, Number(companion.interactions) || 0);
      companion.giftActiveMs = Math.max(0, Number(companion.giftActiveMs) || 0);
      companion.giftInteractions = Math.max(0, Number(companion.giftInteractions) || 0);
      companion.giftTargetMs = Math.max(GIFT_TARGET_MIN_MS,
        Math.min(GIFT_TARGET_MAX_MS, Number(companion.giftTargetMs) || randomGiftTargetMs()));
      companion.giftCooldownUntil = Math.max(0, Number(companion.giftCooldownUntil) || 0);
      companion.lastGiftAt = Math.max(0, Number(companion.lastGiftAt) || 0);
      companion.lastFeedAt = Math.max(0, Number(companion.lastFeedAt) || 0);
      companion.lastPlayAt = Math.max(0, Number(companion.lastPlayAt) || 0);
      companion.lastPetAt = Math.max(0, Number(companion.lastPetAt) || 0);
      companion.lastReturnAt = Math.max(0, Number(companion.lastReturnAt) || 0);
      companion.giftDate = typeof companion.giftDate === 'string' ? companion.giftDate : '';
      companion.quietUntil = Number(companion.quietUntil) || 0;
      if (typeof companion.onboardingDone !== 'boolean') companion.onboardingDone = true;
      syncCompanionDate();
      if (s.form === 'typing' || s.form === 'classic') loadedForm = s.form;
      if (TYPING_MODELS.has(s.typingModel)) loadedModel = s.typingModel;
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

  if (loadedForm) catFormMode = loadedForm;
  else if (hadSave) {
    // 旧存档没有形态字段且本地也没有明确偏好时保留经典模式，避免升级后被默认切换。
    let hasFormPreference = false;
    try {
      const storedForm = localStorage.getItem(CAT_FORM_KEY);
      hasFormPreference = storedForm === 'typing' || storedForm === 'classic';
    } catch (e) { /* ignore */ }
    if (!hasFormPreference) catFormMode = 'classic';
  }
  if (loadedModel) typingCatModel = loadedModel;

  normalizeCompanionState();
  syncThemeVars();
  setCatForm(catFormMode, { announce: false });
  if (!companion.onboardingDone) startOnboarding();
  christmasQueueEnabled = true;

  setInterval(() => saveNow(), 5000);
}
globalThis.__FISH_CAT_GIFT__ = {
  start(kind = '', consume = false) {
    return startGiftRun(performance.now(), { force: true, kind, consume });
  },
  cancel() {
    return cancelGiftRun(performance.now());
  },
  weights() {
    return giftKindWeights(Date.now());
  },
  snapshot() {
    return {
      active: giftRun.active,
      phase: giftRun.phase,
      kind: giftRun.kind,
      carrying: giftRun.carrying,
      catX: cat.x,
      drop: giftDrop ? { kind: giftDrop.kind, x: giftDrop.x, until: giftDrop.until } : null,
    };
  },
};
async function boot() {
  try {
    await init();
  } catch (e) {
    setDbg('INIT ERR: ' + e.message);
    console.error('[FishCat] init failed', e);
    return;
  }
  if (!invoke) return;
  try {
    await invoke('frontend_ready');
    checkForUpdate('auto');
  } catch (e) {
    setDbg('READY ERR: ' + e.message);
    console.error('[FishCat] frontend_ready failed', e);
  }
}
boot();

let lastDrawAt = 0;
function loop(now) {
  updateChristmasCampaignQueue(now);
  if (catFormMode === 'typing') {
    lastFrame = now;
    requestAnimationFrame(loop);
    return;
  }
  update(now);
  const interval = (curMode === 'quiet' || curMode === 'away') ? 66 : 33;
  if (now - lastDrawAt >= interval) {
    lastDrawAt = now;
    draw();
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
