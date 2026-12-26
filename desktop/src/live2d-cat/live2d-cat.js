/* 新形象试用：把 Live2D 猫渲染到离屏画布，再由 main.js 画到正坐猫的位置。
 * 模型画布与 a-sit 母版对齐，所以缩放、镜像、命中区域沿用原逻辑。默认关闭。 */
(() => {
  const KEY = 'fishcat.live2dTrial.v1';
  const ART = 1024;       // 模型与母版画布边长
  const FRAME_MS = 1000 / 30;
  let size = 512;         // 离屏画布边长，按屏幕上的实际大小调整
  let enabled = false;
  let loading = null;
  let app = null;
  let model = null;
  let lastAt = 0;
  let input = { petting: false, blink: false, gazeX: 0, gazeY: 0 };
  let clock = 0;          // 只在新猫被绘制时前进，走路等位图动作期间暂停
  let action = null;      // { name, start }
  let nextActionAt = 4000;
  const pose = { eye: 1, gazeX: 0, gazeY: 0, angleX: 0, angleZ: 0, earL: 0, earR: 0, tail: 0 };

  // 在 0→1→0 之间缓动：in 进入，out 退出
  const envelope = (t, total, fadeIn, fadeOut) => {
    const k = Math.max(0, Math.min(1, t / fadeIn, (total - t) / fadeOut));
    return k * k * (3 - 2 * k);
  };

  // 待机小动作：每个返回要叠加到基础姿态上的目标值
  const ACTIONS = {
    slowBlink: { ms: 2200, weight: 3, apply: (t, p) => { p.eye = 1 - envelope(t, 2200, 700, 900); } },
    doubleBlink: { ms: 520, weight: 2, apply: (t, p) => { p.eye = 1 - envelope(t % 260, 260, 90, 120); } },
    lookLeft: { ms: 3200, weight: 2, apply: (t, p) => look(t, p, -1) },
    lookRight: { ms: 3200, weight: 2, apply: (t, p) => look(t, p, 1) },
    tailFlick: { ms: 1100, weight: 3, apply: (t, p) => {
      p.tail = Math.abs(Math.sin(t / 1100 * Math.PI * 3)) * envelope(t, 1100, 150, 250);
    } },
    drowsy: { ms: 4500, weight: 1, apply: (t, p) => { p.eye = 1 - 0.55 * envelope(t, 4500, 1400, 700); } },
    tiltLeft: { ms: 2600, weight: 2, apply: (t, p) => tilt(t, p, -1) },
    tiltRight: { ms: 2600, weight: 2, apply: (t, p) => tilt(t, p, 1) },
    earTwitchL: { ms: 560, weight: 2, apply: (t, p) => { p.earL = twitch(t); } },
    earTwitchR: { ms: 560, weight: 2, apply: (t, p) => { p.earR = twitch(t); } },
  };
  // 耳朵快速抖两下
  const twitch = (t) => envelope(t % 280, 280, 90, 110);
  function tilt(t, p, side) {
    p.angleZ = side * 30 * envelope(t, 2600, 600, 800);
  }

  function look(t, p, side) {
    const eyes = envelope(t, 3200, 180, 500);
    const head = envelope(t - 150, 3050, 500, 700); // 眼睛先动，头随后
    p.gazeX = p.gazeX * (1 - eyes) + side * eyes;
    p.angleX = p.angleX * (1 - head) + side * 30 * head;
  }

  function pickAction() {
    const names = Object.keys(ACTIONS);
    let r = Math.random() * names.reduce((sum, n) => sum + ACTIONS[n].weight, 0);
    return names.find((n) => (r -= ACTIONS[n].weight) < 0) || names[0];
  }

  function play(name) {
    if (ACTIONS[name]) action = { name, start: clock };
  }

  function step(dt) {
    clock += dt;
    const s = clock / 1000;
    const target = {
      eye: 1,
      gazeX: input.gazeX,
      gazeY: input.gazeY,
      angleX: input.gazeX * 30,
      angleZ: 0,
      earL: 0,
      earR: 0,
      tail: 0.12 + 0.12 * Math.sin(s * 1.1),
    };
    if (input.petting) {
      // 被摸：眯眼、头歪着来回蹭、耳朵放松、尾巴慢摆
      action = null;
      nextActionAt = clock + 2500;
      Object.assign(target, { eye: 0, gazeX: 0, gazeY: 0, angleX: 18 * Math.sin(s * 2.4), angleZ: 16 * Math.sin(s * 2.4), earL: 0.45, earR: 0.45, tail: 0.5 + 0.4 * Math.sin(s * 2) });
    } else {
      if (!action && clock >= nextActionAt) play(pickAction());
      if (action) {
        const def = ACTIONS[action.name];
        const t = clock - action.start;
        if (t >= def.ms) {
          action = null;
          nextActionAt = clock + 3500 + Math.random() * 5000;
        } else {
          def.apply(t, target);
        }
      }
    }
    if (input.blink) target.eye = 0;
    for (const key of Object.keys(pose)) {
      const tau = key === 'eye' || key === 'earL' || key === 'earR' ? 40 : 110;
      pose[key] += (target[key] - pose[key]) * Math.min(1, dt / tau);
    }
  }

  try { enabled = localStorage.getItem(KEY) === '1'; } catch (e) { /* ignore */ }

  const script = (src) => new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = src;
    el.onload = resolve;
    el.onerror = () => reject(new Error('加载失败: ' + src));
    document.head.appendChild(el);
  });

  /** 对齐位图正坐猫的颜色：加载时给纹理调一次饱和度，避免每帧跑滤镜。 */
  function saturate(texture) {
    const source = texture.baseTexture.resource.source;
    const canvas = document.createElement('canvas');
    canvas.width = source.width;
    canvas.height = source.height;
    const g = canvas.getContext('2d');
    g.filter = 'saturate(1.14)';
    g.drawImage(source, 0, 0);
    texture.destroy(true);
    // mipmap：缩小渲染时描边不闪
    return PIXI.Texture.from(canvas, { mipmap: PIXI.MIPMAP_MODES.ON });
  }

  async function load() {
    // 依赖只在开启试用时加载，默认用户不受影响
    await script('live2d-cat/vendor/live2dcubismcore.min.js');
    await script('live2d-cat/vendor/pixi.min.js');
    await script('live2d-cat/vendor/cubism4.min.js');
    // preserveDrawingBuffer：两次渲染之间 main.js 仍能拷到上一帧
    app = new PIXI.Application({ width: size, height: size, backgroundAlpha: 0, preserveDrawingBuffer: true, autoStart: false });
    const loaded = await PIXI.live2d.Live2DModel.from('live2d-cat/model/fishcat_v5_recut.model3.json', {
      autoInteract: false,
      autoUpdate: false,
    });
    loaded.scale.set(size / loaded.internalModel.height);
    loaded.textures = loaded.textures.map(saturate);
    loaded.internalModel.breath = undefined;
    loaded.internalModel.on('beforeModelUpdate', () => {
      const core = loaded.internalModel.coreModel;
      // 模型的呼吸参数会顶掉左眼闭合（呼吸为 1 时左眼闭不上），固定为 0，起伏改在 draw 里做
      core.setParameterValueById('ParamBreath', 0);
      core.setParameterValueById('ParamTailSwing', pose.tail);
      core.setParameterValueById('ParamEyeLOpen', pose.eye);
      core.setParameterValueById('ParamEyeROpen', pose.eye);
      core.setParameterValueById('ParamEyeBallX', pose.gazeX);
      core.setParameterValueById('ParamEyeBallY', pose.gazeY);
      core.setParameterValueById('ParamAngleX', pose.angleX);
      core.setParameterValueById('ParamAngleZ', pose.angleZ);
      core.setParameterValueById('Param', pose.earL); // 左耳（Cubism 默认参数 ID）
      core.setParameterValueById('Param2', pose.earR); // 右耳
    });
    app.stage.addChild(loaded);
    model = loaded;
  }

  function ensure() {
    if (!enabled || loading) return;
    loading = load().catch((e) => console.error('[live2d-cat]', e));
  }

  /** 画到当前 ctx 的 (-512,-938) 处；未开启或未就绪时返回 false，由原位图兜底。 */
  function draw(ctx, now, next) {
    if (!enabled) return false;
    ensure();
    if (!model) return false;
    input = next;
    // 画布够屏幕上那么大就行（按 64 像素取整，避免缩放动画时反复重建）
    const m = ctx.getTransform();
    const wanted = Math.max(256, Math.min(ART, Math.ceil((Math.hypot(m.a, m.b) * ART) / 64) * 64));
    const resized = wanted > size || wanted < size - 64;
    if (resized) {
      size = wanted;
      app.renderer.resize(size, size);
      model.scale.set(size / model.internalModel.height);
    }
    // main.js 是 60 帧，模型 30 帧就够；留 2ms 容差吸收帧间抖动
    if (resized || now - lastAt >= FRAME_MS - 2) {
      const dt = Math.min(100, Math.max(0, now - lastAt));
      lastAt = now;
      step(dt);
      model.update(dt);
      app.renderer.render(app.stage);
    }
    ctx.save();
    const breath = (Math.sin((clock / 1000) * 1.8) + 1) / 2;
    ctx.scale(1 + 0.004 * breath, 1 + 0.012 * breath); // 原点在脚底，脚不离地
    ctx.drawImage(app.view, -512, -938, ART, ART);
    ctx.restore();
    return true;
  }
  function setEnabled(value) {
    enabled = !!value;
    try { localStorage.setItem(KEY, enabled ? '1' : '0'); } catch (e) { /* ignore */ }
    ensure();
  }

  window.FishCatLive2D = { draw, setEnabled, play, isEnabled: () => enabled };
  ensure();
})();
