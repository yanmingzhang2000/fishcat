from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont


RIG = Path(__file__).resolve().parent
BASE = RIG / "layers"
EXPR = RIG / "expressions-v1" / "frames"
OUT = RIG / "poses-v1"
VAL = OUT / "validation"
OUT.mkdir(parents=True, exist_ok=True)
VAL.mkdir(parents=True, exist_ok=True)

body = Image.open(BASE / "body-base.png").convert("RGBA")
tail = Image.open(BASE / "tail.png").convert("RGBA")
heads = {
    "open": Image.open(EXPR / "head-open.png").convert("RGBA"),
    "content": Image.open(EXPR / "head-content.png").convert("RGBA"),
    "sleep": Image.open(EXPR / "head-sleep.png").convert("RGBA"),
}
HEAD_PIVOT = (436, 423)
TAIL_ROOT = (648, 779)


def rotate(layer: Image.Image, angle: float, pivot: tuple[int, int], dx: int = 0, dy: int = 0) -> Image.Image:
    return layer.rotate(
        angle,
        resample=Image.Resampling.BICUBIC,
        center=pivot,
        translate=(dx, dy),
    )


def compose(head: Image.Image, tail_angle: float = 0.0) -> Image.Image:
    canvas = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    canvas.alpha_composite(body)
    canvas.alpha_composite(tail if tail_angle == 0 else rotate(tail, tail_angle, TAIL_ROOT))
    canvas.alpha_composite(head)
    return canvas


states = {
    "idle": compose(heads["open"], -2.5),
    "pet-left": compose(rotate(heads["content"], -2.4, HEAD_PIVOT, dx=-2, dy=2), 2.5),
    "pet-right": compose(rotate(heads["content"], 2.4, HEAD_PIVOT, dx=2, dy=2), -2.5),
    "sleep-sit": compose(rotate(heads["sleep"], -1.2, HEAD_PIVOT, dy=3), 0.0),
}
for key, image in states.items():
    image.save(OUT / f"{key}.png", optimize=True)
    white = Image.new("RGB", image.size, (247, 243, 236))
    white.paste(image, (0, 0), image)
    white.save(VAL / f"{key}-white.png", optimize=True)
    for size in (64, 96, 128):
        image.resize((size, size), Image.Resampling.LANCZOS).save(VAL / f"{key}-{size}.png", optimize=True)

font_title = ImageFont.truetype("C:/Windows/Fonts/seguisb.ttf", 32)
font_label = ImageFont.truetype("C:/Windows/Fonts/seguisb.ttf", 19)
font_small = ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf", 15)
sheet = Image.new("RGB", (1500, 690), (247, 243, 236))
draw = ImageDraw.Draw(sheet)
draw.text((50, 34), "A SIT  /  HEAD + TAIL MOTION CHECK", font=font_title, fill=(42, 32, 25))
draw.text((52, 78), "Same approved head bitmap. Small pivot motion only; no facial redraw.", font=font_small, fill=(91, 75, 62))
order = [("idle", "TAIL SWING"), ("pet-left", "PET / LEFT"), ("pet-right", "PET / RIGHT"), ("sleep-sit", "DOZING")]
for i, (key, label) in enumerate(order):
    x = 50 + i * 360
    draw.rounded_rectangle((x, 124, x + 335, 650), radius=22, fill=(255, 253, 249), outline=(218, 207, 195), width=2)
    sample = states[key].resize((290, 290), Image.Resampling.LANCZOS)
    sheet.paste(sample, (x + 22, 148), sample)
    tw = draw.textlength(label, font=font_label)
    draw.text((x + (335 - tw) / 2, 505), label, font=font_label, fill=(64, 49, 38))
    note = "open eye" if key == "idle" else ("content eyes" if key.startswith("pet") else "sleep eyes")
    nw = draw.textlength(note, font=font_small)
    draw.text((x + (335 - nw) / 2, 532), note, font=font_small, fill=(126, 105, 88))
sheet.save(VAL / "head-tail-motion.png", optimize=True)

# Store a neck-safe crop as part of review evidence.
crop = states["pet-left"].crop((230, 360, 650, 930)).resize((420, 570), Image.Resampling.LANCZOS)
crop.save(VAL / "pet-left-neck-closeup.png", optimize=True)

contract = {
    "poses": {key: f"{key}.png" for key in states},
    "head_pivot": HEAD_PIVOT,
    "tail_root": TAIL_ROOT,
    "pet_head_angle_deg": [-2.4, 2.4],
    "head_shift_px": [2, 2],
    "tail_angle_deg": [-2.5, 2.5],
    "face_source": "approved fourth master only",
    "facial_redraw": False,
    "small_sizes": [64, 96, 128],
}
(OUT / "pose-contract.json").write_text(json.dumps(contract, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print("built", len(states), "poses")
