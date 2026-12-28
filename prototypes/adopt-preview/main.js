const MODEL = '../../desktop/src/live2d-cat/model/fishcat_v5_recut.model3.json';
const TYPING_MODEL = '../../desktop/src/typing-cat/models/orange/cat.model3.json';
const TYPING_KEYS = '../../desktop/src/typing-cat/models/background.png';
const SPOT_MODEL = './spot/fishcat_v5_recut.model3.json';
const SPOT_TYPING = './spot/cat.model3.json';
const FUR_TYPING = './fur/cat.model3.json';
const WAIT_MS = 120000;
const OPEN_MS = 1790;
const STEPS = { upload: '01 放入', hatch: '02 孵化', name: '03 相认', home: '04 到家' };

const state = {
  photos: [],
  name: '',
  bio: '',
  trait: '',
  bornAt: null,
  cats: [],
  spot: new URLSearchParams(location.search).has('spot'),
};
window.state = state;

const stepEl = document.getElementById('step');
const views = [...document.querySelectorAll('.view')];

function show(id) {
  document.body.dataset.view = id;
  views.forEach((view) => view.classList.toggle('on', view.id === id));
  stepEl.textContent = STEPS[id];
  // 等这一页真正露出来再画。藏着的 WebGL 画布一显示，上一帧会被清掉。
  requestAnimationFrame(() => paintCats());
}

function renderThumbs() {
  const box = document.getElementById('thumbs');
  box.innerHTML = '';
  state.photos.forEach((file) => {
    const img = document.createElement('img');
    img.src = URL.createObjectURL(file);
    img.alt = '';
    box.appendChild(img);
  });
  document.getElementById('toHatch').disabled = state.photos.length === 0;
}

function take(list) {
  const images = [...list].filter((file) => file.type.startsWith('image/'));
  state.photos = [...state.photos, ...images].slice(0, 3);
  renderThumbs();
}

const drop = document.getElementById('drop');
const files = document.getElementById('files');
drop.addEventListener('click', () => files.click());
drop.addEventListener('dragover', (event) => { event.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', (event) => {
  event.preventDefault();
  drop.classList.remove('over');
  take(event.dataTransfer.files);
});
files.addEventListener('change', () => take(files.files));

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const stage = document.getElementById('stage');
const arrival = document.getElementById('arrival');
const hatchTitle = document.getElementById('hatchTitle');
const hatchNote = document.getElementById('hatchNote');
const meter = document.getElementById('meter');
const meterWrap = document.getElementById('meterWrap');
const previewOpen = document.getElementById('previewOpen');
const replay = document.getElementById('replay');
const toName = document.getElementById('toName');

let waitToken = 0;
let opened = false;

function beginWait() {
  opened = false;
  const token = ++waitToken;
  delete stage.dataset.play;
  stage.dataset.phase = 'waiting';
  arrival.style.opacity = '';
  hatchTitle.textContent = '等待孵化';
  hatchNote.textContent = '预计约 2 分钟';
  previewOpen.hidden = false;
  previewOpen.disabled = false;
  replay.hidden = true;
  toName.hidden = true;
  meterWrap.hidden = false;
  meter.style.width = '0%';
  const started = performance.now();
  function frame(now) {
    if (token !== waitToken || opened) return;
    const progress = Math.min(1, (now - started) / WAIT_MS);
    meter.style.width = `${progress * 100}%`;
    if (progress >= 1) {
      openEgg(false);
      return;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function markReady() {
  stage.dataset.phase = 'ready';
  hatchTitle.textContent = '你的小猫到了';
  hatchNote.textContent = '互动猫 · 同一套外观也会趴到键盘上';
  previewOpen.hidden = true;
  replay.hidden = false;
  replay.disabled = false;
  toName.hidden = false;
  meterWrap.hidden = true;
  state.bornAt = state.bornAt || new Date();
  state.cats.forEach((cat) => { cat.mode = 'idle'; });
}

function openEgg(fromButton) {
  if (opened) return;
  opened = true;
  waitToken += 1;
  if (reduced.matches) {
    markReady();
    return;
  }
  stage.dataset.phase = 'opening';
  stage.dataset.play = '';
  hatchTitle.textContent = '正在开壳';
  hatchNote.textContent = '';
  previewOpen.disabled = true;
  replay.disabled = true;
  toName.hidden = true;
  meterWrap.hidden = true;
  state.cats.forEach((cat) => { cat.mode = 'arrive'; cat.modeAt = performance.now(); });
  setTimeout(markReady, OPEN_MS);
  if (fromButton) toName.focus({ preventScroll: true });
}

document.getElementById('toHatch').addEventListener('click', () => {
  show('hatch');
  beginWait();
  bootCats();
});
previewOpen.addEventListener('click', () => openEgg(true));
replay.addEventListener('click', () => {
  opened = false;
  delete stage.dataset.play;
  stage.dataset.phase = 'waiting';
  setTimeout(() => openEgg(false), 280);
});
toName.addEventListener('click', () => show('name'));

const nameInput = document.getElementById('nameInput');
const bioInput = document.getElementById('bioInput');
const traitInput = document.getElementById('traitInput');
const toCard = document.getElementById('toCard');
nameInput.addEventListener('input', () => {
  state.name = nameInput.value.trim();
  toCard.disabled = state.name.length === 0;
  document.getElementById('nameTitle').textContent = state.name ? `${state.name}，看着你。` : '还没有名字。';
});
bioInput.addEventListener('input', () => { state.bio = bioInput.value.trim(); });
traitInput.addEventListener('change', () => { state.trait = traitInput.value; });

function dateLabel(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}.${m}.${d}`;
}

toCard.addEventListener('click', () => {
  document.getElementById('homeTitle').textContent = `${state.name} 到家了。`;
  document.getElementById('certName').textContent = state.name;
  document.getElementById('certBio').textContent = state.bio;
  document.getElementById('certDate').textContent = dateLabel(state.bornAt || new Date());
  document.getElementById('certTrait').textContent = state.trait || '未写';
  show('home');
});

document.getElementById('bring').addEventListener('click', () => {
  document.getElementById('homeFine').textContent = '预览到这里为止。生成接口和桌面导入还没接，不会写入皮肤，也不占用 3 套名额。';
});

document.getElementById('saveCard').addEventListener('click', async () => {
  const node = document.getElementById('certificate');
  const canvas = await drawCertificate(node);
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = `${state.name || 'fishcat'}-领养证.png`;
  link.click();
});

function smooth(t) {
  const k = Math.max(0, Math.min(1, t));
  return k * k * (3 - 2 * k);
}

function poseAt(cat, now) {
  const s = now / 1000;
  const pose = {
    eye: 1,
    gazeX: 0.15 * Math.sin(s * 0.35),
    gazeY: 0,
    angleX: 6 * Math.sin(s * 0.35),
    angleZ: 0,
    earL: 0,
    earR: 0,
    tail: 0.18 + 0.22 * Math.sin(s * 1.3),
  };
  const elapsed = now - cat.modeAt;
  if (cat.mode === 'arrive') {
    const emerge = smooth(elapsed / 700);
    pose.eye = emerge > 0.45 ? (elapsed % 900 < 140 ? 0.05 : 1) : 0.2;
    pose.angleX = 18 * (1 - smooth(elapsed / 1400));
    pose.tail = 0.7 * smooth((elapsed - 400) / 900);
    pose.gazeX = 0.8 * smooth((elapsed - 500) / 800);
  } else {
    const blinkAt = (now % 4200);
    if (blinkAt < 140) pose.eye = 0.05;
    if (cat.canvas.id === 'canvasCert') {
      pose.gazeX = 0.65;
      pose.angleX = 16;
      pose.tail = 0.25;
      pose.eye = 1;
    }
  }
  return pose;
}

function setParam(core, id, value) {
  if (core.getParameterIndex(id) >= 0) core.setParameterValueById(id, value);
}

function applyPose(model, pose) {
  const core = model.internalModel.coreModel;
  setParam(core, 'ParamBreath', 0);
  setParam(core, 'ParamTailSwing', pose.tail);
  setParam(core, 'ParamEyeLOpen', pose.eye);
  setParam(core, 'ParamEyeROpen', pose.eye);
  setParam(core, 'ParamEyeBallX', pose.gazeX);
  setParam(core, 'ParamEyeBallY', pose.gazeY);
  setParam(core, 'ParamAngleX', pose.angleX);
  setParam(core, 'ParamAngleZ', pose.angleZ);
  setParam(core, 'Param', pose.earL);
  setParam(core, 'Param2', pose.earR);
  setParam(core, 'ParamMouseX', 0);
  setParam(core, 'ParamMouseY', 0);
  setParam(core, 'CatParamLeftHandDown', 0);
  setParam(core, 'CatParamRightHandDown', 0);
}

// The Cubism runtime keeps one shader singleton for the whole page. A model
// only rebinds it when it first renders in a context, so whichever canvas
// set it up last wins and the others draw nothing. Force a rebind whenever
// the context changes.
let lastGL = null;
function drawCat(model, app) {
  if (lastGL !== app.renderer.gl) {
    model.glContextID = -1;
    lastGL = app.renderer.gl;
  }
  app.renderer.render(app.stage);
}

function copyModel(cat) {
  const shot = document.createElement('canvas');
  shot.width = cat.canvas.width;
  shot.height = cat.canvas.height;
  const app = new PIXI.Application({
    view: shot,
    width: shot.width,
    height: shot.height,
    backgroundAlpha: 0,
    autoStart: false,
    preserveDrawingBuffer: true,
  });
  const model = cat.model;
  const parent = model.parent;
  parent.removeChild(model);
  app.stage.addChild(model);
  model.update(16);
  drawCat(model, app);
  const page = document.createElement('canvas');
  page.width = shot.width;
  page.height = shot.height;
  page.getContext('2d').drawImage(shot, 0, 0);
  app.stage.removeChild(model);
  parent.addChild(model);
  app.destroy(true);
  return page;
}

function showSitStill() {
  const cat = state.cats.find((item) => item.canvas.id === 'canvasSit');
  const box = document.querySelector('#canvasSit').parentElement;
  if (!cat || box.querySelector('img')) return;
  const page = copyModel(cat);
  const img = document.createElement('img');
  img.alt = '';
  img.src = page.toDataURL('image/png');
  img.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;object-position:center bottom;';
  box.style.position = 'relative';
  cat.canvas.style.visibility = 'hidden';
  box.appendChild(img);
}

function paintCats() {
  const active = document.body.dataset.view;
  state.cats.forEach((cat) => {
    const visible = (cat.canvas.id === 'stageCanvas' && active === 'hatch')
      || ((cat.canvas.id === 'canvasSit' || cat.canvas.id === 'canvasType') && active === 'name')
      || (cat.canvas.id === 'canvasCert' && active === 'home');
    if (!visible || cat.canvas.offsetWidth === 0) return;
    cat.model.update(16);
    drawCat(cat.model, cat.app);
  });
  if (active === 'name') showSitStill();
}

let booted = false;
let loopOn = false;
const bootErrors = [];
window.bootErrors = bootErrors;

async function bootCats() {
  if (booted) return;
  booted = true;
  if (!window.PIXI?.live2d) throw new Error('Live2D 运行时没加载');
  const specs = [
    ['stageCanvas', 720, 900, state.spot ? SPOT_MODEL : MODEL],
    ['canvasSit', 640, 560, state.spot ? SPOT_MODEL : MODEL],
    ['canvasType', 920, 532, state.spot ? SPOT_TYPING : FUR_TYPING],
    ['canvasCert', 640, 780, state.spot ? SPOT_MODEL : MODEL],
  ];
  for (const [id, width, height, url] of specs) {
    try {
      const canvas = document.getElementById(id);
      const app = new PIXI.Application({
        view: canvas,
        width,
        height,
        backgroundAlpha: 0,
        antialias: true,
        autoStart: false,
        preserveDrawingBuffer: true,
      });
      if (id === 'canvasType') {
        const keys = PIXI.Sprite.from(TYPING_KEYS);
        keys.width = width;
        keys.height = height;
        keys.visible = false;
        app.stage.addChild(keys);
      }
      const model = await PIXI.live2d.Live2DModel.from(url, { autoInteract: false, autoUpdate: false });
      if (id === 'canvasType') {
        const fit = Math.min(width / 612, height / 354);
        model.scale.set(fit);
        model.position.set((width - 612 * fit) / 2, (height - 354 * fit) / 2);
      } else {
        const scale = (height * 0.92) / model.internalModel.height;
        model.scale.set(scale);
        model.anchor.set(0.5, 1);
        const lift = id === 'stageCanvas' ? 0.9 : id === 'canvasCert' ? 0.94 : 0.98;
        model.position.set(width / 2, height * lift);
      }
      model.internalModel.breath = undefined;
      const cat = { canvas, app, model, mode: 'idle', modeAt: performance.now() };
      model.internalModel.on('beforeModelUpdate', () => applyPose(model, poseAt(cat, performance.now())));
      app.stage.addChild(model);
      state.cats.push(cat);
    } catch (error) {
      const message = `${id}: ${error && error.message ? error.message : error}`;
      bootErrors.push(message);
      console.error(id, error);
      if (id === 'canvasSit') {
        const note = document.getElementById('sitError');
        note.hidden = false;
        note.textContent = '坐姿猫没画出来。刷新后再放一次照片。';
      }
    }
  }
  if (!loopOn) {
    loopOn = true;
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(50, now - last);
      last = now;
      const active = document.body.dataset.view;
      state.cats.forEach((cat) => {
        const visible = (cat.canvas.id === 'stageCanvas' && active === 'hatch')
          || ((cat.canvas.id === 'canvasSit' || cat.canvas.id === 'canvasType') && active === 'name')
          || (cat.canvas.id === 'canvasCert' && active === 'home');
        if (!visible || cat.canvas.offsetWidth === 0) return;
        if (cat.canvas.style.visibility === 'hidden') return;
        cat.model.update(dt);
        drawCat(cat.model, cat.app);
      });
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

async function drawCertificate(node) {
  const width = 900;
  const height = 1200;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  g.fillStyle = '#fff6e7';
  g.fillRect(0, 0, width, height);
  g.strokeStyle = '#17192f';
  g.lineWidth = 8;
  g.strokeRect(16, 16, width - 32, height - 32);
  g.fillStyle = '#17192f';
  g.font = '700 28px "Microsoft YaHei", sans-serif';
  g.fillText('摸鱼喵 FishCat', 64, 92);
  g.fillStyle = '#665d52';
  g.font = '26px "Microsoft YaHei", sans-serif';
  g.textAlign = 'right';
  g.fillText('领养证', width - 64, 92);
  g.textAlign = 'left';
  const shot = document.getElementById('canvasCert');
  g.fillStyle = '#ecd59c';
  roundRect(g, 64, 130, width - 128, 620, 24);
  g.fill();
  g.drawImage(shot, 64, 180, width - 128, 540);
  g.fillStyle = '#17192f';
  g.font = '700 84px SimSun, serif';
  g.fillText(state.name || '未命名', 64, 860);
  g.fillStyle = '#665d52';
  g.font = '28px "Microsoft YaHei", sans-serif';
  g.fillText(state.bio || '', 64, 910);
  g.fillText(`桌面生日  ${dateLabel(state.bornAt || new Date())}`, 64, 1000);
  g.fillText(`性格  ${state.trait || '未写'}`, 480, 1000);
  g.font = '24px "Microsoft YaHei", sans-serif';
  g.fillText('yanmingzhang2000.github.io/fishcat', 64, 1100);
  return canvas;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
