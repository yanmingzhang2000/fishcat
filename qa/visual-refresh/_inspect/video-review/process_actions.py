from pathlib import Path
import numpy as np
from PIL import Image, ImageEnhance

SRC = Path('qa/visual-refresh/_inspect/video-review/frames')
OUT = Path('desktop/src/assets/fishcat-a')

# (folder, cycle start, cycle length, subsample)
PLAN = {
    'turn': ('turn', 64, 32, 2),
    'tail': ('tail', 25, 32, 2),
    'groom': ('groom', 32, 64, 2),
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


def main():
    for name, (folder, start, length, step) in PLAN.items():
        files = sorted((SRC / folder).glob('f-*.png'))
        picks = list(range(start, start + length, step))
        cut = []
        for i in picks:
            rgb = np.asarray(Image.open(files[i]).convert('RGB'), dtype=np.uint8)
            a = bg_alpha(rgb)
            cut.append((rgb, a))
        minx, miny, maxx, maxy = 10**9, 10**9, -1, -1
        for _, a in cut:
            ys, xs = np.where(a)
            minx = min(minx, xs.min()); maxx = max(maxx, xs.max())
            miny = min(miny, ys.min()); maxy = max(maxy, ys.max())
        scale = 852.0 / (maxy - miny + 1)
        ox = 512 - (minx + maxx) / 2 * scale
        oy = 938 - maxy * scale
        out_dir = OUT / f'{name}-seq'
        out_dir.mkdir(exist_ok=True)
        for f in out_dir.glob('*.png'):
            f.unlink()
        for idx, (rgb, a) in enumerate(cut):
            comp = np.zeros((rgb.shape[0], rgb.shape[1], 4), dtype=np.uint8)
            comp[..., :3] = rgb
            comp[..., 3] = (a * 255).astype(np.uint8)
            sw, sh = int(round(rgb.shape[1] * scale)), int(round(rgb.shape[0] * scale))
            scaled = Image.fromarray(comp).resize((sw, sh), Image.Resampling.LANCZOS)
            canvas = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
            canvas.paste(scaled, (int(round(ox)), int(round(oy))))
            r, g, b, al = canvas.split()
            sat = ImageEnhance.Color(Image.merge('RGB', (r, g, b))).enhance(1.15)
            Image.merge('RGBA', (*sat.split(), al)).save(out_dir / f'{name}-seq-{idx:02d}.png')
        total_kb = sum(f.stat().st_size for f in out_dir.glob('*.png')) // 1024
        print(name, 'saved', len(cut), 'frames,', total_kb, 'KB total')


main()
