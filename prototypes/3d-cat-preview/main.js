import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// ---------- renderer / scene / camera ----------
const canvas = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 0.85, 3.4);
camera.lookAt(0, 0.6, 0);

const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(1.6, 2.6, 2.2);
const fill = new THREE.DirectionalLight(0xbfd4ff, 0.7); fill.position.set(-2, 1.2, 1);
scene.add(key, fill, new THREE.AmbientLight(0xffffff, 0.55));

// 3-step toon gradient
function makeGradient() {
  const data = new Uint8Array([90, 170, 255]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter; tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}
const gradient = makeGradient();

// ---------- materials ----------
const palette = { fur: '#f5a54a', cream: '#ffe9c9', dark: '#33281f', nose: '#e88aa0' };
let useToon = true;
function makeMats() {
  const base = (c) => useToon
    ? new THREE.MeshToonMaterial({ color: c, gradientMap: gradient })
    : new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0 });
  return {
    fur: base(palette.fur),
    cream: base(palette.cream),
    dark: base(palette.dark),
    nose: base(palette.nose),
  };
}
let mats = makeMats();

// ---------- procedural cat ----------
const cat = new THREE.Group();
scene.add(cat);
const catParts = { head: null, eyes: [], tail: null, body: null, ears: [] };

function buildCat() {
  mats = makeMats();

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 26, 18), mats.fur);
  body.scale.set(0.82, 0.95, 0.75); body.position.y = 0.42;
  cat.add(body);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 14), mats.cream);
  chest.scale.set(0.72, 0.9, 0.5); chest.position.set(0, 0.52, 0.26);
  cat.add(chest);

  // haunches
  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 14), mats.fur);
    h.scale.set(1, 0.9, 1.1); h.position.set(0.34 * s, 0.28, -0.12);
    cat.add(h);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), mats.cream);
    paw.position.set(0.3 * s, 0.1, 0.28);
    cat.add(paw);
  }

  // head group
  const head = new THREE.Group(); head.position.set(0, 1.02, 0.08);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.42, 30, 22), mats.fur);
  skull.scale.set(1, 0.92, 0.94);
  head.add(skull);

  // ears
  const earGeo = new THREE.ConeGeometry(0.13, 0.28, 4);
  for (const s of [-1, 1]) {
    const ear = new THREE.Group();
    const outer = new THREE.Mesh(earGeo, mats.fur);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.18, 4), mats.cream);
    inner.position.z = 0.02; inner.position.y = -0.01;
    ear.add(outer, inner);
    ear.position.set(0.26 * s, 0.34, 0);
    ear.rotation.z = -0.32 * s;
    head.add(ear);
    catParts.ears.push(ear);
  }

  // muzzle + nose
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 12), mats.cream);
  muzzle.scale.set(1.2, 0.78, 0.8); muzzle.position.set(0, -0.1, 0.33);
  head.add(muzzle);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), mats.nose);
  nose.scale.set(1.3, 0.8, 0.8); nose.position.set(0, -0.045, 0.47);
  head.add(nose);

  // eyes: big shiny dark + glint; blink via scaleY
  const eyeGeo = new THREE.SphereGeometry(0.082, 18, 14);
  for (const s of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    const eye = new THREE.Mesh(eyeGeo, mats.dark);
    eye.material = new THREE.MeshStandardMaterial({ color: 0x2a2118, roughness: 0.25 });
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

  // tail: tube along a curve, pivot at base
  const tailPivot = new THREE.Group(); tailPivot.position.set(0.28, 0.34, -0.3);
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.3, 0.16, -0.2),
    new THREE.Vector3(0.46, 0.44, -0.08),
  ]);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.05, 8), mats.fur);
  const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), mats.cream);
  tailTip.position.set(0.46, 0.44, -0.08);
  tailPivot.add(tail, tailTip);
  cat.add(tailPivot);
  catParts.tail = tailPivot;
  catParts.body = body;

  // contact shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 24),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28 })
  );
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.002;
  cat.add(shadow);
}
buildCat();

// ---------- glb replace ----------
const loader = new GLTFLoader();
function applyToon(root) {
  root.traverse((o) => {
    if (o.isMesh) {
      const c = o.material && o.material.color ? o.material.color.getHex() : 0xf5a54a;
      o.material = useToon
        ? new THREE.MeshToonMaterial({ color: c, gradientMap: gradient })
        : new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 });
      o.castShadow = false; o.receiveShadow = false;
    }
  });
}
function swapCat(root) {
  scene.remove(cat);
  // normalize: fit into ~1.5 units height, stand on ground
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3(); box.getSize(size);
  const s = 1.5 / Math.max(size.y, 0.0001);
  root.scale.setScalar(s);
  const box2 = new THREE.Box3().setFromObject(root);
  const center = new THREE.Vector3(); box2.getCenter(center);
  root.position.x -= center.x; root.position.z -= center.z;
  root.position.y -= box2.min.y;
  applyToon(root);
  scene.add(root);
  swapCat.current = root;
  // map guess: find head-ish bone
  let headBone = null;
  root.traverse((o) => {
    const n = (o.name || '').toLowerCase();
    if (!headBone && (n.includes('head') || n.includes('neck'))) headBone = o;
  });
  swapCat.headBone = headBone;
}
swapCat.current = null;

document.body.addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('dragging'); });
document.body.addEventListener('dragleave', () => document.body.classList.remove('dragging'));
document.body.addEventListener('drop', (e) => {
  e.preventDefault(); document.body.classList.remove('dragging');
  const f = e.dataTransfer.files && e.dataTransfer.files[0];
  if (!f || !/\.glb$/i.test(f.name)) return;
  const url = URL.createObjectURL(f);
  loader.load(url, (g) => swapCat(g.scene));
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
let lookStrength = 0.6, breathRate = 1.4;
document.getElementById('fur').addEventListener('input', (e) => {
  palette.fur = e.target.value;
  if (mats.fur) mats.fur.color.set(palette.fur);
});
document.getElementById('look').addEventListener('input', (e) => { lookStrength = +e.target.value; });
document.getElementById('breath').addEventListener('input', (e) => { breathRate = +e.target.value; });
document.getElementById('toon').addEventListener('change', (e) => {
  useToon = e.target.checked;
  if (swapCat.current) applyToon(swapCat.current);
  else { scene.remove(cat); buildCat(); scene.add(cat); }
});

// ---------- animation ----------
const clock = new THREE.Clock();
let nextBlink = 1.5, blinkT = -1;

function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();
  const t = clock.elapsedTime;
  reaction = Math.max(0, reaction - dt * 2.2);

  // breathing
  const breath = Math.sin(t * breathRate) * 0.02 + reaction * 0.03;
  if (catParts.body) catParts.body.scale.y = 0.95 + breath;

  // head look
  const headObj = swapCat.headBone || catParts.head;
  if (headObj) {
    const targetY = pointer.x * 0.55 * lookStrength;
    const targetX = -pointer.y * 0.3 * lookStrength;
    headObj.rotation.y += (targetY - headObj.rotation.y) * Math.min(1, dt * 8);
    headObj.rotation.x += (targetX - headObj.rotation.x) * Math.min(1, dt * 8);
  }

  // blink
  if (blinkT < 0 && t >= nextBlink) blinkT = 0;
  if (blinkT >= 0) {
    blinkT += dt;
    const p = blinkT / 0.15;
    const s = p < 0.5 ? 1 - p * 2 : (p - 0.5) * 2;
    for (const e of catParts.eyes) e.scale.y = Math.max(0.08, s);
    if (blinkT >= 0.15) { blinkT = -1; nextBlink = t + 1.8 + Math.random() * 3.5; for (const e of catParts.eyes) e.scale.y = 1; }
  }

  // tail wag
  if (catParts.tail) {
    catParts.tail.rotation.z = Math.sin(t * (2.2 + reaction * 6)) * (0.18 + reaction * 0.35);
  }

  // ear / body startle on click
  const startle = Math.sin(reaction * Math.PI);
  cat.position.y = startle * 0.12;
  catParts.ears.forEach((ear, i) => { ear.rotation.x = -startle * 0.25; });

  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
