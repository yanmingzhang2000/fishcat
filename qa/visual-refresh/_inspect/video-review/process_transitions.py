from pathlib import Path
import numpy as np
from PIL import Image

SRC = Path('qa/visual-refresh/_inspect/video-review/frames')
OUT = Path('desktop/src/assets/fishcat-a')
ASSETS = OUT

ANCHOR_X = 512.0
ANCHOR_Y = 937.0

# 帧区间为逐帧核对后的动作区间；s2w 尾帧接走路循环相位 23（轮廓 IoU 全局最优配对）。
PLAN = {
    's2w': {
        'folder': 'sit2walk', 'start': 34, 'end': 82,
        'sit_ref': ASSETS / 'a-sit.png', 'walk_ref': ASSETS / 'a-walk-seq-23.webp',
    },
    'w2s': {
        'folder': 'walk2sit', 'start': 44, 'end': 100,
        'sit_ref': ASSETS / 'a-sit.png', 'walk_ref': ASSETS / 'a-walk-seq-23.webp',
        'start_kind': 'walk', 'end_kind': 'sit',
    },
}


def bg_alpha(rgb):
    dist = np.abs(rgb.astype(np.float32) - np.array([250.0, 250.0, 252.0])).max(axis=2)
    chroma = rgb.astype(np.float32).max(axis=2) - rgb.astype(np.float32).min(axis=2)
    lum = rgb.astype(np.float32).mean(axis=2)
    near = (dist < 48) | ((chroma < 30) & (lum > 120) & (lum < 215))
    reach = np.zeros(near.shape, dtype=bool)
    reach[0, :] = near[0, :]
    reach[-1, :] = near[-1, :]
    reach[:, 0] = near[:, 0]
    reach[:, -1] = near[:, -1]
    while True:
        grow = reach.copy()
        grow[1:, :] |= reach[:-1, :]
        grow[:-1, :] |= reach[1:, :]
        grow[:, 1:] |= reach[:, :-1]
        grow[:, :-1] |= reach[:, 1:]
        grow &= near
        if (grow == reach).all():
            return ~grow
        reach = grow


def masked_mean(p):
    im = Image.open(p).convert('RGBA')
    a = np.asarray(im).astype(np.float32)
    if p.suffix == '.webp' or a[..., 3].min() < 250:
        m = a[..., 3] > 128
    else:
        m = bg_alpha(np.asarray(im.convert('RGB')))
    return a[m][:, :3].mean(axis=0)


def smooth(vals, win=3):
    n = len(vals)
    out = []
    for i in range(n):
        lo, hi = max(0, i - win), min(n, i + win + 1)
        out.append(float(np.mean(vals[lo:hi])))
    return out


def process(name, cfg):
    files = sorted((SRC / cfg['folder']).glob('f-*.png'))
    idxs = list(range(cfg['start'], cfg['end'] + 1))
    frames = []
    for i in idxs:
        rgb = np.asarray(Image.open(files[i]).convert('RGB'))
        m = bg_alpha(rgb)
        ys, xs = np.where(m)
        frames.append({'rgb': rgb, 'm': m, 'cx': (xs.min() + xs.max()) / 2,
                       'by': ys.max(), 'h': ys.max() - ys.min() + 1})

    # 接缝基准：首帧对齐坐姿母版（852 高、锚点 512/937），尾帧对齐走路循环帧的实际画布尺寸
    sit_h, sit_by, sit_cx = 852.0, 937.0, 511.0
    ref = np.asarray(Image.open(cfg['walk_ref']).convert('RGBA'))
    rys, rxs = np.where(ref[..., 3] > 8)
    walk_h = float(rys.max() - rys.min() + 1)
    walk_by = 937.0
    walk_cx = (rxs.min() + rxs.max()) / 2

    n = len(frames)
    start_scale = (sit_h if cfg.get('start_kind', 'sit') == 'sit' else walk_h) / frames[0]['h']
    end_scale = (walk_h if cfg.get('end_kind', 'walk') == 'walk' else sit_h) / frames[-1]['h']
    # 逐帧插值缩放：过渡首帧严格对齐对应母版尺寸，尾帧严格对齐走路循环尺寸
    scales = [start_scale + (end_scale - start_scale) * (i / (n - 1)) for i in range(n)]
    # 源锚点：平滑后的逐帧脚底中心（保留真实起伏，滤掉抖动噪声）
    cxs = smooth([f['cx'] for f in frames])
    bys = smooth([f['by'] for f in frames])

    # 调色增益：两端分别对齐坐姿母版与走路循环的实测色调，中间线性过渡
    def ref_mean(p):
        arr = np.asarray(Image.open(p).convert('RGBA')).astype(np.float32)
        m = arr[..., 3] > 128
        return arr[m][:, :3].mean(axis=0)
    start_gain = ref_mean(cfg['sit_ref'] if cfg.get('start_kind', 'sit') == 'sit' else cfg['walk_ref']) / frames[0]['rgb'][frames[0]['m']].astype(np.float32).mean(axis=0)
    end_gain = ref_mean(cfg['walk_ref'] if cfg.get('end_kind', 'walk') == 'walk' else cfg['sit_ref']) / frames[-1]['rgb'][frames[-1]['m']].astype(np.float32).mean(axis=0)

    out_dir = OUT / f'{name}-seq'
    out_dir.mkdir(exist_ok=True)
    for f in out_dir.glob('*.webp'):
        f.unlink()
    tmp = out_dir / '_png'
    tmp.mkdir(exist_ok=True)

    for k, fr in enumerate(frames):
        t = k / (n - 1)
        gain = start_gain + (end_gain - start_gain) * t
        rgb = np.clip(fr['rgb'].astype(np.float32) * gain, 0, 255).astype(np.uint8)
        a = fr['m'].astype(np.float32)
        a[1:, :] = np.minimum(a[1:, :], a[:-1, :])
        a[:-1, :] = np.minimum(a[:-1, :], a[1:, :])
        a[:, 1:] = np.minimum(a[:, 1:], a[:, :-1])
        a[:, :-1] = np.minimum(a[:, :-1], a[:, 1:])
        soft = (a + np.roll(a, 1, 0) + np.roll(a, -1, 0) + np.roll(a, 1, 1) + np.roll(a, -1, 1)) / 5.0
        soft = np.clip(soft * 1.35, 0, 1)

        comp = np.zeros((*fr['m'].shape, 4), dtype=np.uint8)
        comp[..., :3] = rgb
        comp[..., 3] = (soft * 255).astype(np.uint8)

        # 源锚点(平滑脚底中心) -> 画布锚点(512, 937)
        scale = scales[k]
        sw = int(round(comp.shape[1] * scale))
        sh = int(round(comp.shape[0] * scale))
        scaled = Image.fromarray(comp, 'RGBA').resize((sw, sh), Image.Resampling.LANCZOS)
        ox = ANCHOR_X - cxs[k] * scale
        oy = ANCHOR_Y - bys[k] * scale
        layer = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
        layer.paste(scaled, (int(round(ox)), int(round(oy))))
        layer.save(tmp / f'{name}-seq-{k:02d}.png')
    print(name, 'frames:', n, 'gain_start=', np.round(start_gain, 3), 'gain_end=', np.round(end_gain, 3),
          'scale %.3f -> %.3f' % (scales[0], scales[-1]))
    return n


counts = {}
for name, cfg in PLAN.items():
    counts[name] = process(name, cfg)

# PNG -> WebP
total = 0
for name, cnt in counts.items():
    d = OUT / f'{name}-seq'
    for f in sorted((d / '_png').glob('*.png')):
        im = Image.open(f)
        out = d / f.name.replace('.png', '.webp')
        im.save(out, 'WEBP', quality=82, method=6, alpha_quality=90)
        total += out.stat().st_size
        f.unlink()
    (d / '_png').rmdir()
print('webp total KB:', total // 1024)


