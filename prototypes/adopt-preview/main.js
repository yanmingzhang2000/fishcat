const views = [...document.querySelectorAll('.view')];
const stepLabel = document.getElementById('stepLabel');
const steps = {
  meet: '01 遇见',
  upload: '02 放入',
  shape: '03 像它',
  hatch: '04 孵化',
  born: '05 相认',
  home: '06 到家'
};

const state = {
  photos: [],
  color: 'orange',
  pattern: 28,
  eye: '#c9a227',
  name: ''
};

const FUR = {
  orange: '#ff9f4a',
  black: '#3a3a42',
  gray: '#9aa0aa',
  white: '#f4eee4',
  calico: '#e5b868'
};

const PATTERN = [
  [0, '几乎没有'],
  [25, '一点点'],
  [55, '很明显'],
  [80, '满身都是']
];

const LINES = [
  [0, '毛还没长出来。'],
  [18, '耳朵先探出来了。'],
  [42, '眼睛睁开一条缝。'],
  [68, '尾巴在蛋壳里碰了一下。'],
  [88, '它想出来了。'],
  [100, '出来了。']
];

function show(id) {
  views.forEach((view) => view.classList.toggle('on', view.id === id));
  stepLabel.textContent = steps[id];
}

function paint(node) {
  if (!node) return;
  node.style.setProperty('--fur', FUR[state.color]);
  node.style.setProperty('--eye', state.eye);
  if (!node.querySelector('.eye-mark')) {
    const mark = document.createElement('i');
    mark.className = 'eye-mark';
    node.appendChild(mark);
  }
}

function renderPhotos() {
  const box = document.getElementById('eggPhotos');
  const whisper = document.getElementById('whisper');
  box.innerHTML = '';
  state.photos.forEach((file, index) => {
    const img = document.createElement('img');
    img.src = URL.createObjectURL(file);
    img.alt = '';
    img.style.setProperty('--r', `${(index - 1) * 8}deg`);
    box.appendChild(img);
  });
  whisper.textContent = state.photos.length ? `${state.photos.length} 张，在蛋里` : '蛋还是空的';
  document.getElementById('toShape').disabled = state.photos.length === 0;
}

document.getElementById('toUpload').addEventListener('click', () => show('upload'));

const drop = document.getElementById('drop');
const files = document.getElementById('files');
drop.addEventListener('click', () => files.click());
drop.addEventListener('dragover', (event) => {
  event.preventDefault();
  drop.classList.add('over');
});
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', (event) => {
  event.preventDefault();
  drop.classList.remove('over');
  take(event.dataTransfer.files);
});
files.addEventListener('change', () => take(files.files));

function take(list) {
  const images = [...list].filter((file) => file.type.startsWith('image/'));
  state.photos = [...state.photos, ...images].slice(0, 3);
  renderPhotos();
}

document.getElementById('toShape').addEventListener('click', () => {
  paint(document.getElementById('ghost'));
  show('shape');
});

document.getElementById('colors').addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  state.color = button.dataset.color;
  document.querySelectorAll('#colors button').forEach((el) => el.classList.toggle('on', el === button));
  paint(document.getElementById('ghost'));
});

document.getElementById('pattern').addEventListener('input', (event) => {
  state.pattern = Number(event.target.value);
  const label = [...PATTERN].reverse().find((item) => state.pattern >= item[0]);
  document.getElementById('patternValue').textContent = label[1];
});

document.getElementById('eyes').addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  state.eye = button.dataset.eye;
  document.querySelectorAll('#eyes button').forEach((el) => el.classList.toggle('on', el === button));
  paint(document.getElementById('ghost'));
});

document.getElementById('toHatch').addEventListener('click', () => {
  show('hatch');
  hatch(false);
});
document.getElementById('skip').addEventListener('click', () => hatch(true));

let hatchToken = 0;
function hatch(skip) {
  const token = ++hatchToken;
  const meter = document.getElementById('meter');
  const line = document.getElementById('hatchLine');
  const motes = document.getElementById('motes');
  motes.innerHTML = '';
  for (let i = 0; i < 10; i++) {
    const mote = document.createElement('i');
    mote.className = 'mote';
    mote.style.left = `${18 + Math.random() * 64}%`;
    mote.style.animationDelay = `${Math.random()}s`;
    motes.appendChild(mote);
  }
  const duration = skip ? 1600 : 120000;
  const started = performance.now();
  function frame(now) {
    if (token !== hatchToken) return;
    const progress = Math.min(100, ((now - started) / duration) * 100);
    meter.style.width = `${progress}%`;
    const current = [...LINES].reverse().find((item) => progress >= item[0]);
    line.textContent = current[1];
    if (progress < 100) {
      requestAnimationFrame(frame);
      return;
    }
    born();
  }
  requestAnimationFrame(frame);
}

function born() {
  ['portraitA', 'portraitB', 'portraitHome'].forEach((id) => paint(document.getElementById(id)));
  show('born');
  document.getElementById('name').focus();
}

const nameInput = document.getElementById('name');
const finish = document.getElementById('finish');
nameInput.addEventListener('input', () => {
  state.name = nameInput.value.trim();
  finish.disabled = state.name.length === 0;
  document.getElementById('bornTitle').textContent = state.name ? `${state.name}，看着你。` : '还没有名字。';
});

document.getElementById('nameForm').addEventListener('submit', (event) => {
  event.preventDefault();
  if (!state.name) return;
  document.getElementById('homeTitle').textContent = `${state.name} 到家了。`;
  document.getElementById('homeLead').textContent = `${state.name} 会坐在桌面上，也会趴到键盘上。是同一只。`;
  show('home');
});

document.getElementById('save').addEventListener('click', () => {
  const payload = {
    name: state.name,
    color: state.color,
    pattern: state.pattern,
    eye: state.eye,
    preview: true
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${state.name}.fishcat.json`;
  link.click();
  URL.revokeObjectURL(link.href);
});

document.getElementById('again').addEventListener('click', () => {
  state.photos = [];
  state.name = '';
  nameInput.value = '';
  finish.disabled = true;
  renderPhotos();
  show('meet');
});
