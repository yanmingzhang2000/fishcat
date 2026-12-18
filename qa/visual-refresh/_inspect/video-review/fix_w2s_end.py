from PIL import Image
import numpy as np
from pathlib import Path

OUT = Path('desktop/src/assets/fishcat-a')
K0, K1 = 48, 56

def foot_center(a):
    m = a[..., 3] > 8
    ys, xs = np.where(m)
    ymax = ys.max()
    sel = ys >= ymax - 10
    return float(xs[sel].mean()), float(ymax)

def body_h(a):
    ys, xs = np.where(a[..., 3] > 8)
    return float(ys.max() - ys.min() + 1)

ref = np.asarray(Image.open(OUT / 'a-sit.png').convert('RGBA'))
TGT = foot_center(ref)
S = body_h(ref) / body_h(np.asarray(Image.open(OUT / 'w2s-seq/w2s-seq-56.webp').convert('RGBA')))
print('target foot', TGT, 'scale', round(S, 4))

for k in range(K0, K1 + 1):
    t = (k - K0) / (K1 - K0)
    p = OUT / f'w2s-seq/w2s-seq-{k:02d}.webp'
    im = Image.open(p).convert('RGBA')
    a = np.asarray(im)
    cx, by = foot_center(a)
    s = 1.0 + t * (S - 1.0)
    dx, dy = t * (TGT[0] - cx), t * (TGT[1] - by)
    # inverse mapping (output -> input): p_in = (p_out - c - d)/s + c
    data = (1.0/s, 0.0, cx - (cx + dx)/s,
            0.0, 1.0/s, by - (by + dy)/s)
    out = im.transform(im.size, Image.Transform.AFFINE, data,
                       resample=Image.Resampling.BICUBIC)
    out.save(p)
    a2 = np.asarray(out)
    cx2, by2 = foot_center(a2)
    print(k, 't=%.2f s=%.4f foot(%.0f,%.0f)->(%.0f,%.0f) target(%.0f,%.0f) h=%d' % (
        t, s, cx, by, cx2, by2, TGT[0], TGT[1], int(body_h(a2))))
