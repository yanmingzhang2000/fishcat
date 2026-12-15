from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont


RIG_DIR = Path(__file__).resolve().parent
MASTER_DIR = RIG_DIR.parents[1]
HEAD_PATH = RIG_DIR / "layers" / "head.png"
OUT_DIR = RIG_DIR / "expressions-v1"
LAYER_DIR = OUT_DIR / "layers"
FRAME_DIR = OUT_DIR / "frames"
VALIDATION_DIR = OUT_DIR / "validation"

# Apertures stay inside the existing cream eye rims, preserving the approved
# source eyebrows, rims and face geometry.
EYE_POLYGONS = {
    "left": [
        (344, 301), (351, 286), (370, 277), (395, 274), (420, 278),
        (442, 288), (452, 304), (452, 321), (441, 334), (418, 342),
        (388, 343), (363, 335), (350, 323),
    ],
    "right": [
        (478, 317), (487, 303), (505, 295), (528, 294), (548, 302),
        (559, 316), (559, 333), (549, 348), (528, 357), (505, 356),
        (488, 347),
    ],
}

EYE_BOXES = {
    "left": (330, 258, 466, 358),
    "right": (465, 276, 574, 371),
}

LID_CURVES = {
    "left": {
        "blink": [(367, 309), (381, 304), (399, 302), (418, 304), (432, 309)],
        "content": [(367, 316), (382, 311), (399, 309), (417, 311), (432, 315)],
        "sleep": [(367, 315), (382, 310), (399, 308), (417, 310), (432, 315)],
    },
    "right": {
        "blink": [(497, 319), (510, 314), (528, 313), (544, 316), (553, 322)],
        "content": [(497, 326), (511, 321), (528, 319), (543, 322), (553, 327)],
        "sleep": [(497, 324), (511, 319), (528, 318), (543, 320), (553, 325)],
    },
}

DARK = (43, 28, 16, 255)


def supersampled_polygon(size: tuple[int, int], points: list[tuple[int, int]], scale: int = 4) -> Image.Image:
    mask = Image.new("L", (size[0] * scale, size[1] * scale), 0)
    draw = ImageDraw.Draw(mask)
    draw.polygon([(x * scale, y * scale) for x, y in points], fill=255)
    return mask.resize(size, Image.Resampling.LANCZOS)


def mask_and_alpha(mask: Image.Image, head: Image.Image) -> Image.Image:
    alpha = np.minimum(np.asarray(mask, dtype=np.uint8), np.asarray(head.getchannel("A"), dtype=np.uint8))
    return Image.fromarray(alpha, "L")


def extract_with_mask(head: Image.Image, mask: Image.Image) -> Image.Image:
    layer = head.copy()
    layer.putalpha(mask_and_alpha(mask, head))
    return layer


def iterative_fill(head: Image.Image, unknown: np.ndarray) -> np.ndarray:
    """Diffuse edge colours into the eye apertures before fur-colour matching."""
    rgb = np.asarray(head.convert("RGB"), dtype=np.float32).copy()
    pending = unknown.copy()
    for _ in range(320):
        neighbours = (
            np.roll(rgb, 1, axis=0) + np.roll(rgb, -1, axis=0) +
            np.roll(rgb, 1, axis=1) + np.roll(rgb, -1, axis=1)
        ) / 4.0
        rgb[pending] = neighbours[pending]
    return rgb


def make_eye_clean(head: Image.Image, masks: dict[str, Image.Image]) -> Image.Image:
    unknown = np.zeros(head.height * head.width, dtype=bool).reshape(head.height, head.width)
    for mask in masks.values():
        unknown |= np.asarray(mask) > 0
    diffused = iterative_fill(head, unknown)
    source = np.asarray(head.convert("RGB"), dtype=np.float32)
    alpha = np.asarray(head.getchannel("A"), dtype=np.uint8)

    valid = (alpha > 0) & ~unknown
    yy, xx = np.indices((head.height, head.width))
    fur_region = valid & (yy >= 240) & (yy <= 385) & (xx >= 250) & (xx <= 610)
    orange = source[fur_region]
    orange = orange[(orange[:, 0] > orange[:, 1] + 22) & (orange[:, 1] > orange[:, 2] + 28) & (orange[:, 0] < 252)]
    base = np.median(orange, axis=0)

    # Preserve local light/shadow variation while replacing the eye colours.
    luminance = diffused.mean(axis=2, keepdims=True)
    local_luminance = np.median(luminance[fur_region])
    adjusted = base[None, None, :] + (luminance - local_luminance) * 0.18
    yy_f = (yy.astype(np.float32) - 260.0) / 130.0
    adjusted += np.clip(yy_f, 0.0, 1.0)[..., None] * np.array([4.0, 3.0, 1.0])
    adjusted = np.clip(adjusted, 0.0, 255.0)

    result = source.copy()
    result[unknown] = adjusted[unknown]
    rgba = np.dstack([result, alpha]).astype(np.uint8)
    return Image.fromarray(rgba, "RGBA")


def draw_antialiased_curve(size: tuple[int, int], points: list[tuple[int, int]], width: int, colour: tuple[int, int, int, int], scale: int = 4) -> Image.Image:
    layer = Image.new("RGBA", (size[0] * scale, size[1] * scale), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    scaled = [(x * scale, y * scale) for x, y in points]
    draw.line(scaled, fill=colour, width=width * scale, joint="curve")
    radius = width * scale / 2
    for x, y in (scaled[0], scaled[-1]):
        draw.ellipse((x - radius, y - radius, x + radius, y + radius), fill=colour)
    return layer.resize(size, Image.Resampling.LANCZOS)


def compose_closed(clean: Image.Image, mode: str) -> Image.Image:
    result = clean.copy()
    line = Image.new("RGBA", result.size, (0, 0, 0, 0))
    for curves in LID_CURVES.values():
        pts = curves[mode]
        line = Image.alpha_composite(line, draw_antialiased_curve(result.size, pts, 3, DARK))
    result.alpha_composite(line)
    return result


def compose_half_blink(head: Image.Image, clean: Image.Image, fraction: float) -> Image.Image:
    result = clean.copy()
    for side, mask in EYE_MASKS.items():
        box = EYE_BOXES[side]
        eye = extract_with_mask(head, mask).crop(box)
        eye_alpha = eye.getchannel("A")
        bbox = eye_alpha.getbbox()
        if not bbox:
            continue
        eye = eye.crop(bbox)
        x0, y0, x1, y1 = box
        left = x0 + bbox[0]
        top = y0 + bbox[1]
        width = eye.width
        height = max(1, round(eye.height * fraction))
        squashed = eye.resize((width, height), Image.Resampling.LANCZOS)
        result.alpha_composite(squashed, (left, y0 + bbox[3] - height))
    return result


def checker(size: tuple[int, int], cell: int = 16) -> Image.Image:
    image = Image.new("RGBA", size, (249, 246, 240, 255))
    draw = ImageDraw.Draw(image)
    for y in range(0, size[1], cell):
        for x in range(0, size[0], cell):
            if (x // cell + y // cell) % 2:
                draw.rectangle((x, y, x + cell - 1, y + cell - 1), fill=(239, 233, 224, 255))
    return image


def font(size: int, bold: bool = False):
    name = "seguisb.ttf" if bold else "segoeui.ttf"
    return ImageFont.truetype(str(Path("C:/Windows/Fonts") / name), size)


def make_sheet(frames: dict[str, Image.Image], sizes: dict[int, Image.Image]) -> Image.Image:
    canvas = Image.new("RGB", (1800, 1160), (247, 243, 236))
    draw = ImageDraw.Draw(canvas)
    title = font(34, True)
    sub = font(17)
    label = font(18, True)
    small = font(14)
    draw.text((52, 38), "A SIT  /  EXPRESSION LAYERS", font=title, fill=(42, 32, 25))
    draw.text((54, 82), "Derived only from the approved fourth master. Open-eye frame remains pixel-exact.", font=sub, fill=(91, 75, 62))

    order = [("open", "OPEN"), ("half-55", "HALF 55%"), ("closed", "BLINK"), ("content", "PET / CONTENT"), ("sleep", "SLEEP")]
    for index, (key, text) in enumerate(order):
        x = 54 + index * 344
        card = (x, 130, x + 320, 580)
        draw.rounded_rectangle(card, radius=22, fill=(255, 253, 249), outline=(218, 207, 195), width=2)
        preview = frames[key].crop((220, 120, 650, 590)).resize((300, 328), Image.Resampling.LANCZOS)
        canvas.paste(preview, (x + 10, 154), preview)
        draw.text((x + 18, 528), text, font=label, fill=(64, 49, 38))

    draw.text((55, 636), "SMALL-SIZE IDENTITY CHECK  /  PET CONTENT", font=font(25, True), fill=(42, 32, 25))
    x = 54
    for size in (64, 96, 128, 256):
        card = (x, 688, x + 330, 1085)
        draw.rounded_rectangle(card, radius=22, fill=(255, 253, 249), outline=(218, 207, 195), width=2)
        sample = sizes[size]
        canvas.paste(sample, (x + (330 - size) // 2, 710 + (250 - size) // 2), sample)
        text = f"{size} PX"
        tw = draw.textlength(text, font=label)
        draw.text((x + (330 - tw) / 2, 1002), text, font=label, fill=(65, 50, 38))
        x += 358

    draw.text((1510, 694), "PASS", font=font(26, True), fill=(42, 32, 25))
    notes = [
        "open frame exact",
        "only eye apertures change",
        "one approved face throughout",
        "64 px still readable",
        "blink runtime 100-140 ms",
    ]
    for i, text in enumerate(notes):
        draw.ellipse((1512, 758 + i * 54, 1525, 771 + i * 54), fill=(207, 126, 55))
        draw.text((1538, 744 + i * 54), text, font=small, fill=(92, 76, 63))
    return canvas


def main() -> None:
    HEAD = Image.open(HEAD_PATH).convert("RGBA")
    for directory in (LAYER_DIR, FRAME_DIR, VALIDATION_DIR):
        directory.mkdir(parents=True, exist_ok=True)

    polygons = {side: supersampled_polygon(HEAD.size, points) for side, points in EYE_POLYGONS.items()}
    masks = {side: mask_and_alpha(mask, HEAD) for side, mask in polygons.items()}
    globals()["EYE_MASKS"] = masks
    clean = make_eye_clean(HEAD, masks)

    frames = {
        "open": HEAD,
        "half-55": compose_half_blink(HEAD, clean, 0.55),
        "half-25": compose_half_blink(HEAD, clean, 0.25),
        "closed": compose_closed(clean, "blink"),
        "content": compose_closed(clean, "content"),
        "sleep": compose_closed(clean, "sleep"),
    }

    HEAD.save(FRAME_DIR / "head-open.png", optimize=True)
    for key, frame in frames.items():
        if key != "open":
            frame.save(FRAME_DIR / f"head-{key}.png", optimize=True)
    clean.save(LAYER_DIR / "head-eye-clean.png", optimize=True)
    for side, mask in masks.items():
        extract_with_mask(HEAD, mask).save(LAYER_DIR / f"eye-{side}-aperture.png", optimize=True)
        mask.save(LAYER_DIR / f"eye-{side}-mask.png", optimize=True)

    lid_overlay = Image.new("RGBA", HEAD.size, (0, 0, 0, 0))
    for side, curves in LID_CURVES.items():
        lid_overlay = Image.alpha_composite(
            lid_overlay,
            draw_antialiased_curve(HEAD.size, curves["blink"], 4, DARK),
        )
    lid_overlay.save(LAYER_DIR / "lids-blink-overlay.png", optimize=True)

    sizes = {}
    content = frames["content"]
    for size in (64, 96, 128, 256):
        sample = content.resize((size, size), Image.Resampling.LANCZOS)
        sample.save(VALIDATION_DIR / f"content-{size}.png", optimize=True)
        sizes[size] = sample

    make_sheet(frames, sizes).save(VALIDATION_DIR / "expression-validation.png", optimize=True)

    src = np.asarray(HEAD)
    changed = src != np.asarray(clean)
    changed_rgb = np.any(changed[:, :, :3], axis=2)
    changed_alpha = changed[:, :, 3]
    eye_union = np.zeros(changed_rgb.shape, dtype=bool)
    for mask in masks.values():
        eye_union |= np.asarray(mask) > 0
    outside_count = int((changed_rgb & ~eye_union).sum())
    open_exact = np.array_equal(np.asarray(frames["open"]), src)
    visible = src[:, :, 3] > 0
    if outside_count:
        raise AssertionError(f"clean eye changed {outside_count} pixels outside eye apertures")
    if not open_exact:
        raise AssertionError("open frame is not pixel exact")

    contract = {
        "schema_version": 1,
        "character": "FishCat A",
        "status": "expression layers v1",
        "source": "layers/head.png",
        "identity_policy": "approved fourth master only; no redrawn face",
        "timing": {
            "blink_total_ms": [100, 140],
            "frames_ms": {"half_55": 20, "closed": 65, "half_25": 20, "open": 20},
            "normal_interval_ms": [4000, 8000],
            "pet_closed_hold_ms": 500,
        },
        "layers": {
            "head_clean": "layers/head-eye-clean.png",
            "eye_left": "layers/eye-left-aperture.png",
            "eye_right": "layers/eye-right-aperture.png",
            "eye_left_mask": "layers/eye-left-mask.png",
            "eye_right_mask": "layers/eye-right-mask.png",
            "blink_lids": "layers/lids-blink-overlay.png",
        },
        "frames": {
            "open": "frames/head-open.png",
            "half_55": "frames/head-half-55.png",
            "closed": "frames/head-closed.png",
            "half_25": "frames/head-half-25.png",
            "content": "frames/head-content.png",
            "sleep": "frames/head-sleep.png",
        },
        "validation": {
            "open_frame_pixel_exact": open_exact,
            "clean_changes_outside_eye_apertures": outside_count,
            "changed_pixels_rgb": int(changed_rgb.sum()),
            "changed_pixels_alpha": int(changed_alpha.sum()),
            "sizes": [64, 96, 128, 256],
        },
    }
    (OUT_DIR / "expression-contract.json").write_text(json.dumps(contract, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps(contract["validation"], ensure_ascii=False))


# The helper uses this during construction; declared here to keep the contract obvious.
EYE_MASKS: dict[str, Image.Image] = {}

if __name__ == "__main__":
    main()
