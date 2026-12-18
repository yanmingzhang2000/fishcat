from pathlib import Path
import numpy as np
from PIL import Image

SRC = Path('qa/visual-refresh/_inspect/video-review/frames/walk-v2')
OUT_DIR = Path('desktop/src/assets/fishcat-a')
K = 937.0 / 681.0  # scale up ~48%: feet stay at anchor, cat fills the canvas


def bg_alpha(rgb):
    """Flood fill from borders over near-white/grey pixels; returns True where background."""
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
    files = [SRC / f'f-{i:03d}.png' for i in range(38, 66)]  # 28-frame walk cycle
    frames = []
    for f in files:
        rgb = np.asarray(Image.open(f).convert('RGB'), dtype=np.uint8)
        alpha = bg_alpha(rgb).astype(np.float32)
        a = alpha.copy()
        a[1:, :] = np.minimum(a[1:, :], alpha[:-1, :])
        a[:-1, :] = np.minimum(a[:-1, :], alpha[1:, :])
        a[:, 1:] = np.minimum(a[:, 1:], alpha[:, :-1])
        a[:, :-1] = np.minimum(a[:, :-1], alpha[:, 1:])
        soft = (a + np.roll(a, 1, 0) + np.roll(a, -1, 0) + np.roll(a, 1, 1) + np.roll(a, -1, 1)) / 5.0
        soft = np.clip(soft * 1.35, 0, 1)

        comp = np.zeros((720, 720, 4), dtype=np.uint8)
        comp[..., :3] = rgb
        comp[..., 3] = (soft * 255).astype(np.uint8)
        # match the +15% saturation applied to the other assets
        layer = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
        ox = 512 - 368.5 * K
        oy = 937 - 704.0 * K
        layer.paste(Image.fromarray(comp, 'RGBA'), (int(round(ox)), int(round(oy))))
        frames.append(layer)

    for i, arr in enumerate(frames):
        arr.save(OUT_DIR / f'a-walk-seq-{i:02d}.png')
    print('saved', len(frames), 'frames')


main()

