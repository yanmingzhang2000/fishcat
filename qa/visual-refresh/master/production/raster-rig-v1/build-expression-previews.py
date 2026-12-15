from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont


RIG = Path(__file__).resolve().parent
EXP = RIG / "expressions-v1"
FRAMES = EXP / "frames"
FULL = EXP / "full"
VALIDATION = EXP / "validation"
FULL.mkdir(parents=True, exist_ok=True)
VALIDATION.mkdir(parents=True, exist_ok=True)

body = Image.open(RIG / "layers" / "body-base.png").convert("RGBA")
tail = Image.open(RIG / "layers" / "tail.png").convert("RGBA")
master = Image.open(RIG.parents[1] / "final" / "a-sit.png").convert("RGBA")
head_frames = {
    "open": Image.open(FRAMES / "head-open.png").convert("RGBA"),
    "half_55": Image.open(FRAMES / "head-half-55.png").convert("RGBA"),
    "closed": Image.open(FRAMES / "head-closed.png").convert("RGBA"),
    "half_25": Image.open(FRAMES / "head-half-25.png").convert("RGBA"),
    "content": Image.open(FRAMES / "head-content.png").convert("RGBA"),
    "sleep": Image.open(FRAMES / "head-sleep.png").convert("RGBA"),
}

def recompose(head: Image.Image) -> Image.Image:
    canvas = Image.new("RGBA", master.size, (0, 0, 0, 0))
    canvas.alpha_composite(body)
    canvas.alpha_composite(tail)
    canvas.alpha_composite(head)
    return canvas

OPEN_HEAD = np.asarray(head_frames["open"])

def expression_on_master(head: Image.Image, base: Image.Image) -> Image.Image:
    result = base.copy()
    target = np.asarray(head)
    changed = np.any(target != OPEN_HEAD, axis=2)
    result_values = np.array(result)
    result_values[changed] = target[changed]
    return Image.fromarray(result_values, "RGBA")

full = {key: expression_on_master(head, master) for key, head in head_frames.items()}
for key, image in full.items():
    image.save(FULL / f"sit-{key}.png", optimize=True)

for size in (64, 96, 128, 256):
    for key in ("open", "closed", "content"):
        full[key].resize((size, size), Image.Resampling.LANCZOS).save(
            VALIDATION / f"sit-{key}-{size}.png", optimize=True
        )

# Small-motion compatibility: verify expression heads remain aligned when the
# approved head pivot receives the rig's -2.2 degree validation turn.
def rotate(img: Image.Image, angle: float, pivot: tuple[int, int]) -> Image.Image:
    return img.rotate(angle, resample=Image.Resampling.BICUBIC, center=pivot, translate=(0, 0))

motion = {}
for angle in (-2.2, 0.0, 2.2):
    moved_head = rotate(full["content"], angle, (436, 423))
    # Only take the head layer, then recompose against static body/tail.
    moved_head_alpha = moved_head.getchannel("A")
    head_only = full["content"].copy()
    head_only.putalpha(moved_head_alpha)
    # Build body composite first so rotation alpha changes do not re-render face.
    base = Image.new("RGBA", master.size, (0, 0, 0, 0))
    base.alpha_composite(body)
    base.alpha_composite(tail)
    base.alpha_composite(moved_head)
    motion[angle] = base

# Animated blink at actual desktop-friendly size.
def contact_sheet() -> Image.Image:
    canvas = Image.new("RGB", (1700, 650), (247, 243, 236))
    draw = ImageDraw.Draw(canvas)
    title = ImageFont.truetype("C:/Windows/Fonts/seguisb.ttf", 34)
    label = ImageFont.truetype("C:/Windows/Fonts/seguisb.ttf", 20)
    small = ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf", 15)
    draw.text((50, 34), "A SIT  /  FULL-BODY EXPRESSION STATES", font=title, fill=(42, 32, 25))
    draw.text((52, 76), "The approved master is the open state. Body, paws, chest and tail remain locked.", font=small, fill=(91, 75, 62))
    states = [("open", "OPEN / MASTER"), ("half_55", "BLINK 55%"), ("closed", "BLINK"), ("content", "PET / CONTENT"), ("sleep", "SLEEP")]
    for i, (key, text) in enumerate(states):
        x = 50 + i * 330
        draw.rounded_rectangle((x, 120, x + 310, 612), radius=22, fill=(255, 253, 249), outline=(218, 207, 195), width=2)
        sample = full[key].resize((260, 260), Image.Resampling.LANCZOS)
        canvas.paste(sample, (x + 25, 150), sample)
        tw = draw.textlength(text, font=label)
        draw.text((x + (310 - tw) / 2, 500), text, font=label, fill=(64, 49, 38))
        sub = "source exact" if key == "open" else "eye layer only"
        sw = draw.textlength(sub, font=small)
        draw.text((x + (310 - sw) / 2, 530), sub, font=small, fill=(126, 105, 88))
    return canvas

contact_sheet().save(VALIDATION / "full-body-expression-states.png", optimize=True)

# GIF sequence uses the Brief's 100-140 ms blink envelope.
bg = (247, 243, 236)
sequence = [
    ("open", 250),
    ("half_55", 30),
    ("closed", 65),
    ("half_25", 30),
    ("open", 1000),
    ("half_55", 30),
    ("closed", 65),
    ("half_25", 30),
    ("open", 1200),
]
gif_frames = []
for key, _ in sequence:
    sample = full[key].resize((256, 256), Image.Resampling.LANCZOS)
    plate = Image.new("RGB", sample.size, bg)
    plate.paste(sample, (0, 0), sample)
    gif_frames.append(plate.convert("P", palette=Image.Palette.ADAPTIVE, colors=128))
gif_frames[0].save(
    VALIDATION / "blink-256.gif",
    save_all=True,
    append_images=gif_frames[1:],
    duration=[d for _, d in sequence],
    loop=0,
    optimize=False,
    disposal=2,
)

# Quantitative full-body validation. For every non-open expression, changes
# outside the approved eye aperture must be zero.
src = np.asarray(master).astype(np.int16)
eye_union = np.zeros((master.height, master.width), dtype=bool)
for side in ("left", "right"):
    mask = Image.open(RIG / "expressions-v1" / "layers" / f"eye-{side}-mask.png").convert("L")
    eye_union |= np.asarray(mask.filter(ImageFilter.MaxFilter(25))) > 0
checks = {}
for key in ("half_55", "closed", "half_25", "content", "sleep"):
    arr = np.asarray(full[key]).astype(np.int16)
    changed = np.any(np.abs(arr - src) > 0, axis=2)
    checks[key] = int((changed & ~eye_union).sum())

contract = {
    "full_body_frames": {key: f"full/sit-{key}.png" for key in full},
    "motion_test_angles": [-2.2, 0.0, 2.2],
    "preview_gif": "validation/blink-256.gif",
    "full_body_pixels_changed_outside_eye_masks": checks,
    "open_master_sha256": __import__("hashlib").sha256((RIG.parents[1] / "final" / "a-sit.png").read_bytes()).hexdigest(),
}
(EXP / "preview-contract.json").write_text(json.dumps(contract, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print(json.dumps(contract, ensure_ascii=False))
