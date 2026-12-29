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

// ---------- fur length control (shorthair experiment) ----------
const furCut = { value: 0 }; // inward offset along normal, in model units
function patchFurMaterial(mat) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFurCut = furCut;
    shader.vertexShader = 'uniform float uFurCut;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n transformed -= normal * uFurCut;'
    );
  };
  mat.customProgramCacheKey = () => 'furcut';
}

// ---------- model loading ----------
const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

const state = {
  current: null,      // loaded model root (or null = procedural)
  headBone: null,
  mixer: null,
  clips: [],
  baseY: 0,
  bones: {},          // named bones for procedural layer
  skinMesh: null,     // morph target (blink)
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

function collectRig(root, existingRest) {
  state.bones = {}; state.skinMesh = null;
  let headBone = null;
  root.traverse((o) => {
    const n = o.name || '';
    const nl = n.toLowerCase();
    if (!headBone && (nl === 'head' || nl.includes('head') || nl.includes('neck'))) headBone = o;
    if (/^(head|neck|earL|earR|tail[1-6]|chest_skin)$/.test(n)) state.bones[n] = o;
    if (o.isMesh && o.morphTargetInfluences && o.morphTargetDictionary && o.morphTargetDictionary.blink !== undefined) {
      state.skinMesh = o;
    }
  });
  state.headBone = headBone;
  if (existingRest) return existingRest;
  const rest = new Map();
  for (const [name, bone] of Object.entries(state.bones)) rest.set(name, bone.quaternion.clone());
  return rest;
}

function showModelRoot(root, animations, { toon = false, rest: restIn = null } = {}) {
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

  // patch fur material for length control
  root.traverse((o) => {
    if (o.isMesh && o.material && /fur/i.test(o.material.name || '')) patchFurMaterial(o.material);
  });

  const rest = restIn ? collectRig(root, restIn) : collectRig(root);
  restQuats.clear();
  for (const [name, q] of rest) restQuats.set(name, q.clone());

  if (animations && animations.length) {
    state.clips = animations;
    state.mixer = new THREE.AnimationMixer(root);
    sanitizeClips(animations);
    playClip(pickIdle(animations));
    fillAnimSelect(animations);
  } else {
    fillAnimSelect([]);
  }
  fitCamera(root);
}

function sanitizeClips(animations) {
  // adjacent quaternion keyframes with opposite signs make the mixer lerp the
  // long way around; flip them so every step takes the short arc
  const q = new THREE.Quaternion(), p = new THREE.Quaternion();
  for (const clip of animations) {
    for (const track of clip.tracks) {
      if (!track.name.endsWith('.quaternion')) continue;
      const v = track.values;
      p.fromArray(v, 0);
      for (let i = 4; i < v.length; i += 4) {
        q.fromArray(v, i);
        if (p.dot(q) < 0) { v[i] = -v[i]; v[i + 1] = -v[i + 1]; v[i + 2] = -v[i + 2]; v[i + 3] = -v[i + 3]; q.fromArray(v, i); }
        p.copy(q);
      }
    }
  }
}
function pickIdle(clips) {
  return clips.find(c => /idle|stand/i.test(c.name)) || clips[0];
}

let activeAction = null;
let fadingActions = [], fadingUntil = 0;
function playClip(clip) {
  if (!state.mixer || !clip) return;
  if (activeAction) { activeAction.fadeOut(0.25); fadingActions.push(activeAction); }
  activeAction = state.mixer.clipAction(clip);
  activeAction.reset().setLoop(THREE.LoopRepeat).fadeIn(0.25).play();
  fadingActions.push(activeAction);
  fadingUntil = clock.elapsedTime + 0.4;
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
    showModelRoot(c.root, c.clips, { ...opts, rest: c.rest });
    return;
  }
  loader.load(path, (g) => {
    const rest = collectRig(g.scene);
    modelCache[path] = { root: g.scene, clips: g.animations || [], rest };
    showModelRoot(g.scene, g.animations || [], { ...opts, rest });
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
const btnLight = document.getElementById('btn-light');
btnLight.addEventListener('click', () => { setActive(btnLight); showBuiltIn('models/ragdoll-cat-light.glb', { toon: false }); });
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
  loader.load(url, (g) => { setActive(null); sanitizeClips(g.animations || []); const rest = collectRig(g.scene); showModelRoot(g.scene, g.animations || [], { toon: useToon, rest }); });
});

// ---------- interaction state ----------
const pointer = new THREE.Vector2(0, 0);
const raycaster = new THREE.Raycaster();
let reaction = 0;

// event-driven gaze: the head holds still and only turns on a stimulus
const gaze = { yaw: 0, pitch: 0, holdUntil: 0, nextIdleLook: 6 };
const GAZE_YAW_MAX = THREE.MathUtils.degToRad(40);
const GAZE_PITCH_MAX = THREE.MathUtils.degToRad(25);
let prevPointerX = null;
let gazeCooldownUntil = 0;

function clampGaze(yaw, pitch) {
  const s = Math.max(0.15, lookStrength);
  return {
    yaw: THREE.MathUtils.clamp(yaw, -GAZE_YAW_MAX * s, GAZE_YAW_MAX * s),
    pitch: THREE.MathUtils.clamp(pitch, -GAZE_PITCH_MAX * s, GAZE_PITCH_MAX * s),
  };
}
// a glance: turn toward a point and hold, then drift home
function lookAt(yaw, pitch, hold) {
  const g = clampGaze(yaw, pitch);
  gaze.yaw = g.yaw; gaze.pitch = g.pitch;
  gaze.holdUntil = clock.elapsedTime + hold;
}
window.addEventListener('pointermove', (e) => {
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
  const t = clock.elapsedTime;
  // only a big, fast sweep earns a look; hovering and small moves are ignored
  if (prevPointerX !== null && t >= gazeCooldownUntil && Math.abs(pointer.x - prevPointerX) > 0.55) {
    lookAt(pointer.x * 0.5, -pointer.y * 0.25, 0.7 + Math.random() * 1.1);
    gazeCooldownUntil = t + 2.5 + Math.random() * 1.5;
  }
  prevPointerX = pointer.x;
});
window.addEventListener('pointerdown', (e) => {
  reaction = 1;
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
  let side = Math.sign(pointer.x) || 1;
  // side relative to the cat, not the screen: raycast the click onto the model
  if (state.current) {
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObject(state.current, true);
    if (hits.length) {
      const local = state.current.worldToLocal(hits[0].point.clone());
      if (Math.abs(local.x) > 0.02) side = Math.sign(local.x);
    }
  }
  lookAt(side * (0.3 + Math.abs(pointer.x) * 0.35) * (0.85 + Math.random() * 0.3), -0.05 + Math.random() * 0.1, 1.6 + Math.random() * 1.4);
  gazeCooldownUntil = clock.elapsedTime + 1.2;
});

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
document.getElementById('furcut').addEventListener('input', (e) => { furCut.value = +e.target.value; });
document.getElementById('toon').addEventListener('change', (e) => {
  useToon = e.target.checked;
  if (state.current) applyToon(state.current);
  else { buildCat(); }
});

// ---------- procedural action layer (additive, applied after mixer) ----------
const tmpEuler = new THREE.Euler();
const tmpQuat = new THREE.Quaternion();
const baseQuats = new Map(); // bone name -> quaternion WITHOUT procedural offset
// each frame: bones animated by the active clip are freshly written by the mixer
// (their current value IS the base); non-animated bones keep their snapshot.
function refreshBaseQuats(t) {
  const animated = new Set();
  const actions = [activeAction, ...(t < fadingUntil ? fadingActions : [])];
  for (const a of actions) {
    if (!a) continue;
    for (const tr of a.getClip().tracks) animated.add(tr.name.split('.')[0]);
  }
  for (const [name, bone] of Object.entries(state.bones)) {
    if (animated.has(name) || !baseQuats.has(name)) {
      baseQuats.set(name, bone.quaternion.clone());
    }
  }
}
function addBoneRot(name, x, y, z) {
  const bone = state.bones[name];
  const base = baseQuats.get(name);
  if (!bone || !base) return;
  tmpEuler.set(x, y, z, 'YXZ');
  tmpQuat.setFromEuler(tmpEuler);
  bone.quaternion.copy(base).multiply(tmpQuat);
}
const gazeCur = { yaw: 0, pitch: 0 };
// ease toward the target: fast at first, slowing as it arrives, with a little
// unevenness so repeated turns never share the same rhythm
function stepGaze(dt, wantYaw, wantPitch) {
  const k = 1 - Math.exp(-dt * (2.4 + Math.random() * 1.2));
  gazeCur.yaw += (wantYaw - gazeCur.yaw) * k;
  gazeCur.pitch += (wantPitch - gazeCur.pitch) * k;
}
const procState = {
  nextBlink: 2, blinkT: -1,
  nextEarTwitch: 4, earTwitchT: -1, earSide: 1,
};
// ---- joint cone clamps: neck is a stalk, not a ball joint ----
const restQuats = new Map(); // bone name -> bind-pose local quaternion
const _rr = new THREE.Quaternion();
function clampJoint(name, maxAngle) {
  const bone = state.bones[name];
  const rest = restQuats.get(name);
  if (!bone || !rest) return;
  _rr.copy(rest).invert().multiply(bone.quaternion); // deviation from bind pose
  const w = THREE.MathUtils.clamp(_rr.w, -1, 1);
  const angle = 2 * Math.acos(w);
  if (angle <= maxAngle) return;
  const half = maxAngle / 2;
  let ax = _rr.x, ay = _rr.y, az = _rr.z;
  if (w < 0) { ax = -ax; ay = -ay; az = -az; }
  const len = Math.sqrt(ax * ax + ay * ay + az * az) || 1;
  _rr.set(ax / len * Math.sin(half), ay / len * Math.sin(half), az / len * Math.sin(half), Math.cos(half));
  bone.quaternion.copy(rest).multiply(_rr);
}

// ---- hard head-yaw clamp: head never twists more than 120 deg vs body ----
const MAX_HEAD_YAW = THREE.MathUtils.degToRad(120);
const _hq = new THREE.Quaternion(), _bq = new THREE.Quaternion(), _rel = new THREE.Quaternion(),
      _twist = new THREE.Quaternion(), _swing = new THREE.Quaternion(), _pw = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);

function clampHeadYaw() {
  const head = state.bones.head;
  const root = state.current;
  if (!head || !root) return;
  head.getWorldQuaternion(_hq);
  root.getWorldQuaternion(_bq);
  // head orientation relative to the body
  _rel.copy(_bq).invert().multiply(_hq);
  // swing-twist decomposition around the body's up axis
  const d = _rel.x * _up.x + _rel.y * _up.y + _rel.z * _up.z;
  _twist.set(_up.x * d, _up.y * d, _up.z * d, _rel.w);
  if (_twist.lengthSq() < 1e-8) return;
  _twist.normalize();
  const sinHalf = Math.sqrt(Math.max(0, 1 - _twist.w * _twist.w));
  const angle = 2 * Math.acos(THREE.MathUtils.clamp(_twist.w, -1, 1));
  if (angle <= MAX_HEAD_YAW || sinHalf < 1e-6) return;
  // rescale the twist component to the max angle, keep the swing untouched
  const s = Math.sin(MAX_HEAD_YAW / 2) / sinHalf;
  _twist.set(_twist.x * s, _twist.y * s, _twist.z * s, Math.cos(MAX_HEAD_YAW / 2));
  _swing.copy(_rel).multiply(_twist.clone().invert());
  _rel.copy(_swing).multiply(_twist);
  // back into head-bone local space
  head.parent.getWorldQuaternion(_pw).invert();
  _hq.copy(_bq).multiply(_rel);
  head.quaternion.copy(_pw).multiply(_hq);
}

// per-clip attention profile: busy actions get zero cursor tracking & micro-actions
function attentionLevel(clipName) {
  if (/groom|paw|stretch/i.test(clipName)) return { look: 0, micro: 0 };
  if (/sleep/i.test(clipName)) return { look: 0.1, micro: 0.2 };
  if (/walk|run/i.test(clipName)) return { look: 0.2, micro: 0.4 };
  if (/lie/i.test(clipName)) return { look: 0.4, micro: 0.6 };
  return { look: 1, micro: 1 };
}

function applyProceduralLayer(dt, t) {
  const clipName = activeAction ? activeAction.getClip().name : '';
  const attn = attentionLevel(clipName);
  // -- blink (morph target): quick close-open --
  if (state.skinMesh) {
    let close = 0;
    if (procState.blinkT < 0 && t >= procState.nextBlink) procState.blinkT = 0;
    if (procState.blinkT >= 0) {
      procState.blinkT += dt;
      const p = procState.blinkT / 0.18;
      close = Math.sin(Math.min(1, p) * Math.PI);
      if (procState.blinkT >= 0.18) {
        procState.blinkT = -1;
        procState.nextBlink = t + 1.5 + Math.random() * 4;
      }
    }
    // double-blink occasionally
    if (procState.blinkT < 0 && Math.random() < dt * 0.08) { procState.blinkT = 0; }
    state.skinMesh.morphTargetInfluences[0] = close;
  }

  // -- ear twitch: quick rotate pulse --
  if (procState.earTwitchT < 0 && t >= procState.nextEarTwitch) {
    procState.earTwitchT = 0;
    procState.earSide = Math.random() < 0.5 ? -1 : 1;
  }
  if (procState.earTwitchT >= 0) {
    procState.earTwitchT += dt;
    const p = procState.earTwitchT / 0.3;
    const a = Math.sin(Math.min(1, p) * Math.PI) * 0.28 * procState.earSide * attn.micro;
    addBoneRot(procState.earSide < 0 ? "earL" : "earR", 0, 0, a);
    if (procState.earTwitchT >= 0.3) {
      procState.earTwitchT = -1;
      procState.nextEarTwitch = t + 3 + Math.random() * 6;
    }
  }

  // -- gaze: event-driven, moves along the shortest arc, holds, then returns home --
  if (attn.look <= 0) { gaze.holdUntil = 0; }
  if (t >= gaze.holdUntil && (gaze.yaw !== 0 || gaze.pitch !== 0)) {
    gaze.yaw = 0; gaze.pitch = 0;
  }
  if (attn.look > 0.5 && t >= gaze.nextIdleLook && t >= gaze.holdUntil) {
    const yaw = (Math.random() < 0.5 ? -1 : 1) * (0.18 + Math.random() * 0.34);
    const pitch = (Math.random() - 0.5) * 0.16;
    lookAt(yaw, pitch, 0.8 + Math.random() * 1.6);
    gaze.nextIdleLook = t + 9 + Math.random() * 13;
  } else if (t >= gaze.nextIdleLook) {
    gaze.nextIdleLook = t + 9 + Math.random() * 13;
  }
  const gazeScale = attn.look;
  const wantYaw = gaze.yaw * gazeScale;
  const wantPitch = gaze.pitch * gazeScale;
  stepGaze(dt, wantYaw, wantPitch);
  addBoneRot("neck", gazeCur.pitch * 0.34, gazeCur.yaw * 0.34, 0);
  addBoneRot("head", gazeCur.pitch * 0.66, gazeCur.yaw * 0.66, 0);

  // -- tail wag: phase-offset sine along the chain --
  const tailClip = activeAction ? activeAction.getClip().name : '';
  const locomotion = /walk|run/.test(tailClip);
  const wagAmp = locomotion ? 0.05 : 0.16 + reaction * 0.3;
  const wagSpeed = locomotion ? 6 : 2.4 + reaction * 7;
  for (let i = 1; i <= 6; i++) {
    const bone = state.bones["tail" + i];
    if (!bone) continue;
    const phase = (i - 1) * 0.55;
    addBoneRot("tail" + i, 0, Math.sin(t * wagSpeed + phase) * wagAmp * (0.6 + i * 0.08) * Math.max(0.3, attn.micro), 0);
  }

  // -- ears back when startled --
  const startle = Math.sin(reaction * Math.PI);
  if (startle > 0.01) {
    addBoneRot("earL", -startle * 0.3, 0, startle * 0.2);
    addBoneRot("earR", -startle * 0.3, 0, -startle * 0.2);
  }

  // -- breathing: subtle chest scale --
  if (state.bones.chest_skin) {
    const s = 1 + Math.sin(t * breathRate) * 0.012;
    state.bones.chest_skin.scale.setScalar(s);
  }

  // -- hard clamps, applied last: yaw vs body, then per-joint cones --
  clampHeadYaw();
  clampJoint('head', THREE.MathUtils.degToRad(75));
  clampJoint('neck', THREE.MathUtils.degToRad(60));
}

// ---------- autonomous behavior state machine ----------
const auto = {
  enabled: true,
  behavior: null,
  behaviorEndsAt: 0,
  moveTargetX: null,
  faceY: 0,
  moveSpeed: 0,
  afterBehavior: null, // forced next (wake chain: sleep -> stretch -> walk)
  sleepAllowedAt: 0,   // cooldown: no sleeping again right away
};
const BEHAVIORS = [
  { clip: 'idle',    weight: 2,   dur: [3, 6] },
  { clip: 'walk',    weight: 2,   dur: [3, 6] },
  { clip: 'sit',     weight: 2,   dur: [5, 10] },
  { clip: 'lie',     weight: 1.5, dur: [5, 10] },
  { clip: 'sleep',   weight: 0.5, dur: [6, 10] },
  { clip: 'stretch', weight: 1,   dur: [3, 4.5] },
  { clip: 'groom',   weight: 1.5, dur: [4, 7] },
  { clip: 'paw',     weight: 0.8, dur: [2, 3] },
  { clip: 'run',     weight: 0.5, dur: [2, 3] },
];
function pickBehavior(t) {
  const pool = BEHAVIORS.filter(b => b.clip !== 'sleep' || t >= auto.sleepAllowedAt);
  const total = pool.reduce((s, b) => s + b.weight, 0);
  let r = Math.random() * total;
  for (const b of pool) { r -= b.weight; if (r <= 0) return b; }
  return pool[0];
}
function findClip(name) { return state.clips.find(c => c.name === name); }
function chain2(...defs) {
  for (let i = 0; i < defs.length - 1; i++) defs[i].next = defs[i + 1];
  defs[defs.length - 1].next = null;
  return defs[0];
}
function startBehavior(def, t) {
  auto.behavior = def;
  const d = def.dur[0] + Math.random() * (def.dur[1] - def.dur[0]);
  auto.behaviorEndsAt = t + d;
  const clip = findClip(def.clip);
  if (clip) {
    playClip(clip);
    const i = state.clips.indexOf(clip);
    if (i >= 0) animSelect.value = String(i);
  }
  if (def.clip === 'walk' || def.clip === 'run') {
    auto.moveTargetX = (Math.random() * 2 - 1) * 1.1;
    auto.faceY = (auto.moveTargetX > state.current.position.x ? 1 : -1) * Math.PI / 2;
    auto.moveSpeed = def.clip === 'run' ? 1.3 : 0.55;
  } else {
    auto.moveTargetX = null;
    auto.faceY = 0;
  }
  // wake chain: lie -> sleep -> stretch -> walk; never fold straight from sit
  if (def.clip === 'sleep') {
    auto.sleepAllowedAt = t + 45;
    const lie = BEHAVIORS.find(b => b.clip === 'lie');
    const stretch = BEHAVIORS.find(b => b.clip === 'stretch');
    const walk = BEHAVIORS.find(b => b.clip === 'walk');
    if (def.chained) {
      auto.afterBehavior = chain2(stretch, walk);
    } else {
      const currentClip = activeAction ? activeAction.getClip().name : '';
      auto.afterBehavior = currentClip === 'lie'
        ? chain2(stretch, walk)
        : chain2({ ...lie, dur: [2.5, 4] }, { ...def, chained: true }, stretch, walk);
    }
  } else {
    auto.afterBehavior = def.next || null;
    if (auto.afterBehavior) auto.afterBehavior.next = null;
  }
}
function updateAutonomy(dt, t) {
  if (!state.current || !state.mixer) return;
  const root = state.current;
  if (auto.behavior && auto.moveTargetX !== null) {
    // walking / running across the scene
    const dx = auto.moveTargetX - root.position.x;
    const step = auto.moveSpeed * dt;
    if (Math.abs(dx) <= step) root.position.x = auto.moveTargetX;
    else root.position.x += Math.sign(dx) * step;
    const targetY = Math.abs(dx) > 0.02 ? auto.faceY : 0;
    root.rotation.y += (targetY - root.rotation.y) * Math.min(1, dt * 6);
    if (Math.abs(auto.moveTargetX - root.position.x) < 0.02 && t < auto.behaviorEndsAt - 0.5) {
      auto.behaviorEndsAt = Math.min(auto.behaviorEndsAt, t + 0.8);
    }
  } else if (auto.behavior) {
    // drift back to face the camera
    root.rotation.y += (0 - root.rotation.y) * Math.min(1, dt * 4);
  }
  if (t >= auto.behaviorEndsAt) {
    if (auto.afterBehavior) {
      startBehavior(auto.afterBehavior, t);
    } else {
      let next = pickBehavior(t);
      if (auto.behavior && next.clip === auto.behavior.clip && next.clip !== 'idle') next = BEHAVIORS[0];
      startBehavior(next, t);
    }
  }
}

// UI: auto toggle + manual override
const autoChk = document.getElementById('autobehave');
autoChk.addEventListener('change', () => { auto.enabled = autoChk.checked; });
animSelect.addEventListener('change', () => {
  auto.enabled = false; autoChk.checked = false;
});

// QA helper: ?model=ragdoll|light|tabby&anim=sit pins model+pose for screenshots
const qaParams = new URLSearchParams(location.search);
const qaModel = qaParams.get('model');
if (qaModel === 'ragdoll') btnReal.click();
else if (qaModel === 'light') btnLight.click();
else if (qaModel === 'tabby') btnTabby.click();
const qaAnim = qaParams.get('anim');
if (qaAnim) {
  const iv = setInterval(() => {
    const opt = Array.from(animSelect.options).find(o => o.textContent.trim().toLowerCase() === qaAnim.toLowerCase());
    if (!opt) return;
    clearInterval(iv);
    animSelect.value = opt.value;
    animSelect.dispatchEvent(new Event('change'));
  }, 200);
}

const BUILD = 14;
document.getElementById('build').textContent = 'build ' + BUILD;
console.log('[3d-cat-preview] build', BUILD);

// debug hook: head yaw/pitch relative to body (degrees)
window.__headDebug = function () {
  const head = state.bones.head;
  if (!head || !state.current) return { clip: null };
  const hq = new THREE.Quaternion(), bq = new THREE.Quaternion(), rel = new THREE.Quaternion(),
        twist = new THREE.Quaternion(), swing = new THREE.Quaternion();
  head.getWorldQuaternion(hq);
  state.current.getWorldQuaternion(bq);
  rel.copy(bq).invert().multiply(hq);
  const d = rel.y; // twist axis = body up
  twist.set(0, d, 0, rel.w);
  if (twist.lengthSq() > 1e-8) {
    twist.normalize();
    swing.copy(rel).multiply(twist.clone().invert());
    const yaw = 2 * Math.acos(THREE.MathUtils.clamp(twist.w, -1, 1)) * (twist.y < 0 ? -1 : 1);
    const e = new THREE.Euler().setFromQuaternion(swing, 'YXZ');
    return {
      clip: activeAction ? activeAction.getClip().name : null,
      yawDeg: THREE.MathUtils.radToDeg(yaw).toFixed(0),
      pitchDeg: THREE.MathUtils.radToDeg(e.x).toFixed(0),
      rollDeg: THREE.MathUtils.radToDeg(e.z).toFixed(0),
    };
  }
  return { clip: activeAction ? activeAction.getClip().name : null };
};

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
    refreshBaseQuats(t);
    if (auto.enabled) updateAutonomy(dt, t);
    applyProceduralLayer(dt, t);
    // gaze is handled by the procedural layer; only models without a mixer fall back to direct tracking
    if (!state.mixer) {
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
    stepGaze(dt, gaze.yaw, gaze.pitch);
    headObj.rotation.y = gazeCur.yaw;
    headObj.rotation.x = gazeCur.pitch;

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