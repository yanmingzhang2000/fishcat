from PIL import Image
import numpy as np
from pathlib import Path

OUT = Path('desktop/src/assets/fishcat-a')

def clean(arr):
    alpha = arr[..., 3].astype(np.int32)
    body_m = alpha > 8
    if not body_m.any():
        return arr, 0
    ys, xs = np.where(body_m)
    cy, cx = int(ys.mean()), int(xs.mean())
    comp = np.zeros_like(body_m)
    comp[cy, cx] = True
    while True:
        g = comp.copy()
        g[1:] |= comp[:-1]; g[:-1] |= comp[1:]
        g[:,1:] |= comp[:,:-1]; g[:,:-1] |= comp[:,1:]
        g &= body_m
        if (g == comp).all():
            break
        comp = g
    # candidate residue: any visible alpha not in main component
    faint_m = alpha > 2
    rest = faint_m & ~comp
    if not rest.any():
        return arr, 0
    # dilate main component to catch residue touching the body edge
    dil = comp.copy()
    for _ in range(3):
        g = dil.copy()
        g[1:] |= dil[:-1]; g[:-1] |= dil[1:]
        g[:,1:] |= dil[:,:-1]; g[:,:-1] |= dil[:,1:]
        dil = g
    rest &= ~dil
    n = int(rest.sum())
    if n:
        arr = arr.copy()
        arr[rest, 3] = 0
    return arr, n

total = 0
for name, cnt in [('s2w', 49), ('w2s', 57)]:
    for k in range(cnt):
        p = OUT / f'{name}-seq/{name}-seq-{k:02d}.webp'
        im = Image.open(p).convert('RGBA')
        arr = np.asarray(im).copy()
        arr2, n = clean(arr)
        if n:
            Image.fromarray(arr2, 'RGBA').save(p)
            print(name, k, 'removed', n, 'px')
            total += 1
print('frames cleaned:', total)
