"""Paint the typing cat's flat fur with the sitting orange cat's stripes.

The BongoCat mesh and its feature atlas stay. texture_00 is one flat
orange fill plus black outlines; eyes, nose and mouth live on texture_01.
This only replaces the orange fill, so those features keep their UVs.
"""
from pathlib import Path
import math
import shutil

import numpy as np
from PIL import Image

ROOT = Path("prototypes/adopt-preview/fur")
SIT = Path("desktop/src/live2d-cat/model/fishcat_v5_recut.1024/texture_00.png")
TYPE_DIR = Path("desktop/src/typing-cat/models/orange")

LIGHT = np.array([252, 230, 197], dtype=np.float32)
MID = np.array([237, 170, 91], dtype=np.float32)
DEEP = np.array([218, 139, 70], dtype=np.float32)
DARK = np.array([176, 96, 42], dtype=np.float32)


def is_fur(px):
    r, g, b, a = px[..., 0], px[..., 1], px[..., 2], px[..., 3]
    orange = (a > 200) & (r > 170) & (g > 70) & (g < 190) & (b < 120) & (r > b + 40)
    return orange


def paint(face):
    src = np.asarray(face).astype(np.float32)
    fur = is_fur(src)
    height, width = fur.shape
    yy, xx = np.mgrid[0:height, 0:width]
    # Three separate pieces on the sheet: left paw, head, right paw.
    # Body is the wide block under them. Stripes follow each piece's
    # own height so they don't smear across a gap.
    head = (xx > 490) & (xx < 830) & (yy < 290)
    left_paw = (xx < 470) & (yy < 330)
    right_paw = (xx > 850) & (yy < 290)
    body = yy >= 330

    def bands(mask, y0, y1, freq, phase=0.0):
        across = (yy - y0) / (y1 - y0)
        wave = 0.5 + 0.5 * np.sin(across * freq + phase)
        return mask, across, wave

    masks = [
        bands(head, 30, 270, 16.5, 0.8),
        bands(left_paw, 30, 310, 9.5, 1.2),
        bands(right_paw, 60, 240, 8.0, 0.4),
        bands(body, 320, 520, 14.0, 0.3),
    ]
    stripe = np.zeros((height, width), dtype=np.float32)
    across = np.zeros((height, width), dtype=np.float32)
    for mask, local, wave in masks:
        stripe = np.where(mask, wave, stripe)
        across = np.where(mask, local, across)

    shade = np.clip(across * 0.28, 0, 0.4)
    base = MID * (1 - shade)[..., None] + DEEP * shade[..., None]
    tone = np.where((stripe > 0.78)[..., None], DARK, base)
    cheek = head & (across > 0.62) & (stripe < 0.55)
    tone = np.where(cheek[..., None], tone * 0.4 + LIGHT * 0.6, tone)
    # Keep a little of the original shading so the flat fill is not flatter.
    mix = 0.86
    out = src[..., :3] * (1 - mix) + tone * mix
    painted = src.copy()
    painted[..., :3] = np.where(fur[..., None], out, src[..., :3])
    return Image.fromarray(np.clip(painted, 0, 255).astype(np.uint8), "RGBA")


def main():
    (ROOT / "demomodel.1024").mkdir(parents=True, exist_ok=True)
    face = Image.open(TYPE_DIR / "demomodel.1024" / "texture_00.png").convert("RGBA")
    paint(face).save(ROOT / "demomodel.1024" / "texture_00.png")
    for name in ("texture_01.png", "texture_02.png"):
        shutil.copy(TYPE_DIR / "demomodel.1024" / name, ROOT / "demomodel.1024" / name)
    shutil.copy(TYPE_DIR / "demomodel.moc3", ROOT / "demomodel.moc3")
    Image.open(ROOT / "demomodel.1024" / "texture_00.png").resize((512, 256)).save("qa/fur-type-face.png")
    print("wrote", ROOT)


if __name__ == "__main__":
    main()
