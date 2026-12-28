import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// ---------- renderer / scene / camera ----------
const canvas = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.01, 100);
camera.position.set(0, 0.85, 3.4);
camera.lookAt(0, 0.6, 0);

const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(1.6, 2.6, 2.2);
const fill = new THREE.DirectionalLight(0xbfd4ff, 0.7); fill.position.set(-2, 1.2, 1);
scene.add(key, fill, new THREE.AmbientLight(0xffffff, 0.55));

// 3-step toon gradient (for procedural cat & optional toon override)
function makeGradient() {
  const data = new Uint8Array([90, 170, 255]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter; tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}
const gradient = makeGradient();

// ---------- procedural cat ----------
const palette = { fur: '#f5a54a', cream: '#ffe9c9', dark: '#33281f', nose: '#e88aa0' };
const cat = new THREE.Group();
scene.add(cat);
const catParts = { head: null, eyes: [], tail: null, body: null, ears: [] };

function buildCat() {
  cat.clear();
  const base = (c) => new THREE.MeshToonMaterial({ color: c, gradientMap: gradient });
  const fur = base(palette.fur), cream = base(palette.cream), dark = base(palette.dark), noseM = base(palette.nose);

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 26, 18), fur);
  body.scale.set(0.82, 0.95, 0.75); body.position.y = 0.42;
  cat.add(body);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 14), cream);
  chest.scale.set(0.72, 0.9, 0.5); chest.position.set(0, 0.52, 0.26);
  cat.add(chest);

  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 14), fur);
    h.scale.set(1, 0.9, 1.1); h.position.set(0.34 * s, 0.28, -0.12);
    cat.add(h);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), cream);
    paw.position.set(0.3 * s, 0.1, 0.28);
    cat.add(paw);
  }

  const head = new THREE.Group(); head.position.set(0, 1.02, 0.08);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.42, 30, 22), fur);
  skull.scale.set(1, 0.92, 0.94);
  head.add(skull);

  const earGeo = new THREE.ConeGeometry(0.13, 0.28, 4);
  for (const s of [-1, 1]) {
    const ear = new THREE.Group();
    const outer = new THREE.Mesh(earGeo, fur);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.18, 4), cream);
    inner.position.set(0, -0.01, 0.02);
    ear.add(outer, inner);
    ear.position.set(0.26 * s, 0.34, 0);
    ear.rotation.z = -0.32 * s;
    head.add(ear);
    catParts.ears.push(ear);
  }

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 12), cream);
  muzzle.scale.set(1.2, 0.78, 0.8); muzzle.position.set(0, -0.1, 0.33);
  head.add(muzzle);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), noseM);
  nose.scale.set(1.3, 0.8, 0.8); nose.position.set(0, -0.045, 0.47);
  head.add(nose);

  for (const s of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.082, 18, 14),
      new THREE.MeshStandardMaterial({ color: 0x2a2118, roughness: 0.25 })
    );
    const glint = new THREE.Mesh(
      new THREE.SphereGeometry(0.024, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    glint.position.set(0.03 * s, 0.035, 0.06);
    eyeGroup.add(eye, glint);
    eyeGroup.position.set(0.17 * s, 0.05, 0.33);
    head.add(eyeGroup);
    catParts.eyes.push(eyeGroup);
  }
  cat.add(head);
  catParts.head = head;

  const tailPivot = new THREE.Group(); tailPivot.position.set(0.28, 0.34, -0.3);
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.3, 0.16, -0.2),
    new THREE.Vector3(0.46, 0.44, -0.08),
  ]);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.05, 8), fur);
  const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), cream);
  tailTip.position.set(0.46, 0.44, -0.08);
  tailPivot.add(tail, tailTip);
  cat.add(tailPivot);
  catParts.tail = tailPivot;
  catParts.body = body;

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 24),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28 })
  );
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.002;
  cat.add(shadow);
}
buildCat();

// ---------- model loading ----------
const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

const state = {
  current: null,      // loaded model root (or null = procedural)
  headBone: null,
  mixer: null,
  clips: [],
  baseY: 0,
};

function fitCamera(root) {
  const sphere = new THREE.Box3().setFromObject(root).getBoundingSphere(new THREE.Sphere());
  const dist = sphere.radius / Math.tan((camera.fov * Math.PI / 180) / 2) * 1.45;
  camera.position.set(0, sphere.center.y + sphere.radius * 0.25, dist);
  camera.lookAt(sphere.center);
}

function applyToon(root) {
  root.traverse((o) => {
    if (o.isMesh) {
      const c = o.material && o.material.color ? o.material.color.getHex() : 0xf5a54a;
      o.material = new THREE.MeshToonMaterial({ color: c, gradientMap: gradient });
    }
  });
}

function showModelRoot(root, animations, { toon = false } = {}) {
  if (state.current) { scene.remove(state.current); }
  scene.remove(cat);
  state.current = root; state.headBone = null; state.mixer = null; state.clips = [];

  // normalize: fit into ~1.6 units height, stand on ground
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3(); box.getSize(size);
  const s = 1.6 / Math.max(size.y, 0.0001);
  root.scale.setScalar(s);
  const box2 = new THREE.Box3().setFromObject(root);
  const center = new THREE.Vector3(); box2.getCenter(center);
  root.position.x -= center.x; root.position.z -= center.z;
  root.position.y -= box2.min.y;
  state.baseY = root.position.y;
  if (toon) applyToon(root);
  scene.add(root);

  let headBone = null;
  root.traverse((o) => {
    const n = (o.name || '').toLowerCase();
    if (!headBone && (n === 'head' || n.includes('head') || n.includes('neck'))) headBone = o;
  });
  state.headBone = headBone;

  if (animations && animations.length) {
    state.clips = animations;
    state.mixer = new THREE.AnimationMixer(root);
    playClip(pickIdle(animations));
    fillAnimSelect(animations);
  } else {
    fillAnimSelect([]);
  }
  fitCamera(root);
}

function pickIdle(clips) {
  return clips.find(c => /idle|stand/i.test(c.name)) || clips[0];
}

let activeAction = null;
function playClip(clip) {
  if (!state.mixer || !clip) return;
  if (activeAction) activeAction.fadeOut(0.25);
  activeAction = state.mixer.clipAction(clip);
  activeAction.reset().setLoop(THREE.LoopRepeat).fadeIn(0.25).play();
}

// built-in models
const modelCache = {};
function showProcedural() {
  if (state.current) { scene.remove(state.current); state.current = null; state.headBone = null; state.mixer = null; fillAnimSelect([]); }
  scene.add(cat);
  camera.position.set(0, 0.85, 3.4);
  camera.lookAt(0, 0.6, 0);
}
function showBuiltIn(path, opts) {
  if (modelCache[path]) {
    const c = modelCache[path];
    showModelRoot(c.root, c.clips, opts);
    return;
  }
  loader.load(path, (g) => {
    modelCache[path] = { root: g.scene, clips: g.animations || [] };
    showModelRoot(g.scene, g.animations || [], opts);
  });
}

// animation select UI
const animSelect = document.getElementById('anim');
function fillAnimSelect(clips) {
  animSelect.innerHTML = '';
  animSelect.style.display = clips.length ? '' : 'none';
  clips.forEach((c, i) => {
    const o = document.createElement('option');
    o.value = i; o.textContent = c.name || ('clip ' + i);
    animSelect.appendChild(o);
  });
}
animSelect.addEventListener('change', () => playClip(state.clips[+animSelect.value]));

// panel buttons
const btnProc = document.getElementById('btn-proc');
const btnTabby = document.getElementById('btn-glb');
const btnReal = document.getElementById('btn-real');
const btns = [btnProc, btnTabby, btnReal];
function setActive(btn) { btns.forEach(b => b.classList.toggle('active', b === btn)); }
btnProc.addEventListener('click', () => { setActive(btnProc); showProcedural(); });
btnTabby.addEventListener('click', () => { setActive(btnTabby); showBuiltIn('models/tabby-cat.glb', { toon: true }); });
btnReal.addEventListener('click', () => { setActive(btnReal); showBuiltIn('models/ragdoll-cat.glb', { toon: false }); });
const btnTest = document.getElementById('btn-test');
if (new URLSearchParams(location.search).has('test')) btnTest.style.display = '';
if (btnTest) btnTest.addEventListener('click', () => { setActive(btnTest); showBuiltIn('models/test-cat.glb', { toon: false }); });
setActive(btnProc);

// drag & drop any glb
document.body.addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('dragging'); });
document.body.addEventListener('dragleave', () => document.body.classList.remove('dragging'));
document.body.addEventListener('drop', (e) => {
  e.preventDefault(); document.body.classList.remove('dragging');
  const f = e.dataTransfer.files && e.dataTransfer.files[0];
  if (!f || !/\.glb$/i.test(f.name)) return;
  const url = URL.createObjectURL(f);
  loader.load(url, (g) => { setActive(null); showModelRoot(g.scene, g.animations || [], { toon: useToon }); });
});

// ---------- interaction state ----------
const pointer = new THREE.Vector2(0, 0);
window.addEventListener('pointermove', (e) => {
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
});
let reaction = 0;
window.addEventListener('pointerdown', () => { reaction = 1; });

// panel controls
let lookStrength = 0.6, breathRate = 1.4, useToon = true;
document.getElementById('fur').addEventListener('input', (e) => {
  palette.fur = e.target.value;
  const mats = [];
  cat.traverse((o) => { if (o.isMesh && o.material.color && o.material.color.getHexString() !== 'ffe9c9' && o.material.type === 'MeshToonMaterial') mats.push(o.material); });
  // only recolor the fur material instance (first non-cream toon material)
  if (catParts.head) {
    const skull = catParts.head.children[0];
    if (skull && skull.material.color) skull.material.color.set(palette.fur);
  }
});
document.getElementById('look').addEventListener('input', (e) => { lookStrength = +e.target.value; });
document.getElementById('breath').addEventListener('input', (e) => { breathRate = +e.target.value; });
document.getElementById('toon').addEventListener('change', (e) => {
  useToon = e.target.checked;
  if (state.current) applyToon(state.current);
  else { buildCat(); }
});

// ---------- animation loop ----------
const clock = new THREE.Clock();
let nextBlink = 1.5, blinkT = -1;

function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();
  const t = clock.elapsedTime;
  reaction = Math.max(0, reaction - dt * 2.2);

  if (state.current) {
    // animation mixer
    if (state.mixer) state.mixer.update(dt);
    // look: rotate head bone (if not animated) or gently turn whole body
    if (state.headBone && !state.mixer) {
      const targetY = pointer.x * 0.55 * lookStrength;
      const targetX = -pointer.y * 0.3 * lookStrength;
      state.headBone.rotation.y += (targetY - state.headBone.rotation.y) * Math.min(1, dt * 8);
      state.headBone.rotation.x += (targetX - state.headBone.rotation.x) * Math.min(1, dt * 8);
    } else {
      const targetRot = pointer.x * 0.22 * lookStrength;
      state.current.rotation.y += (targetRot - state.current.rotation.y) * Math.min(1, dt * 5);
    }
    // click reaction: small hop
    const startle = Math.sin(reaction * Math.PI);
    state.current.position.y = state.baseY + startle * 0.1;
  } else {
    // procedural cat
    const breath = Math.sin(t * breathRate) * 0.02 + reaction * 0.03;
    if (catParts.body) catParts.body.scale.y = 0.95 + breath;

    const headObj = catParts.head;
    const targetY = pointer.x * 0.55 * lookStrength;
    const targetX = -pointer.y * 0.3 * lookStrength;
    headObj.rotation.y += (targetY - headObj.rotation.y) * Math.min(1, dt * 8);
    headObj.rotation.x += (targetX - headObj.rotation.x) * Math.min(1, dt * 8);

    if (blinkT < 0 && t >= nextBlink) blinkT = 0;
    if (blinkT >= 0) {
      blinkT += dt;
      const p = blinkT / 0.15;
      const s = p < 0.5 ? 1 - p * 2 : (p - 0.5) * 2;
      for (const e of catParts.eyes) e.scale.y = Math.max(0.08, s);
      if (blinkT >= 0.15) {
        blinkT = -1; nextBlink = t + 1.8 + Math.random() * 3.5;
        for (const e of catParts.eyes) e.scale.y = 1;
      }
    }

    if (catParts.tail) catParts.tail.rotation.z = Math.sin(t * (2.2 + reaction * 6)) * (0.18 + reaction * 0.35);
    const startle = Math.sin(reaction * Math.PI);
    cat.position.y = startle * 0.12;
    catParts.ears.forEach((ear) => { ear.rotation.x = -startle * 0.25; });
  }

  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});