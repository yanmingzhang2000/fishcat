"""Recolor the typing-cat face with the sitting orange cat's fur.

The BongoCat mesh stays. Only fur pixels change, so eyes, nose and ears
keep their places. Stripe colors are sampled from fishcat_v5_recut.
"""
from pathlib import Path
import math
import shutil
from PIL import Image

ROOT = Path("prototypes/adopt-preview/fur")
SIT = Path("desktop/src/live2d-cat/model/fishcat_v5_recut.1024/texture_00.png")
TYPE_DIR = Path("desktop/src/typing-cat/models/orange")


def sample_stripe(src):
    """Return (light, mid, dark) RGB from the sitting cat's striped body."""
    pixels = []
    for y in range(560, 980, 2):
        for x in range(40, 470, 2):
            r, g, b, a = src.getpixel((x, y))
            if a < 200:
                continue
            if r < 140 or g < 60:
                continue
            pixels.append((r, g, b))
    pixels.sort(key=lambda p: p[0] + p[1])
    n = len(pixels)
    dark = pixels[n // 8]
    mid = pixels[n // 2]
    light = pixels[(n * 6) // 7]
    return light, mid, dark


def recolor(image, light, mid, dark):
    out = image.copy()
    px = out.load()
    width, height = out.size
    for y in range(height):
        for x in range(width):
            r, g, b, a = px[x, y]
            if a < 16:
                continue
            # Pink paw pads and the blue inner-ear marks are not fur.
            if r > 180 and g < 140 and b > 120 and r > b:
                continue
            if b > r + 15 and b > g and g > 80:
                continue
            warmth = (r - b) / 255
            if warmth < 0.12 or r < 90:
                continue
            brightness = (0.45 * r + 0.4 * g + 0.15 * b) / 255
            phase = 0.5 + 0.5 * math.sin(x * 0.085 + y * 0.16)
            if brightness > 0.78:
                tone = light
                mix = 0.35
            elif phase > 0.62 and brightness < 0.7:
                tone = dark
                mix = 0.72
            else:
                tone = mid
                mix = 0.8
            nr = int(r * (1 - mix) + tone[0] * mix)
            ng = int(g * (1 - mix) + tone[1] * mix)
            nb = int(b * (1 - mix) + tone[2] * mix)
            px[x, y] = (nr, ng, nb, a)
    return out


def main():
    src = Image.open(SIT).convert("RGBA")
    light, mid, dark = sample_stripe(src)
    print("fur", light, mid, dark)
    (ROOT / "demomodel.1024").mkdir(parents=True, exist_ok=True)
    face = Image.open(TYPE_DIR / "demomodel.1024" / "texture_00.png").convert("RGBA")
    recolor(face, light, mid, dark).save(ROOT / "demomodel.1024" / "texture_00.png")
    for name in ("texture_01.png", "texture_02.png"):
        shutil.copy(TYPE_DIR / "demomodel.1024" / name, ROOT / "demomodel.1024" / name)
    shutil.copy(TYPE_DIR / "demomodel.moc3", ROOT / "demomodel.moc3")
    (ROOT / "cat.model3.json").write_text(
        """{
  "Version": 3,
  "FileReferences": {
    "Moc": "demomodel.moc3",
    "Textures": [
      "demomodel.1024/texture_00.png",
      "demomodel.1024/texture_01.png",
      "demomodel.1024/texture_02.png"
    ]
  }
}
""",
        encoding="utf-8",
    )
    preview = Image.open(ROOT / "demomodel.1024" / "texture_00.png")
    preview.resize((512, 256)).save("qa/fur-type-face.png")
    print("wrote", ROOT)


if __name__ == "__main__":
    main()
