from __future__ import annotations

import hashlib
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont


RIG_DIR = Path(__file__).resolve().parent
MASTER_DIR = RIG_DIR.parents[1]
MASTER_PATH = MASTER_DIR / "final" / "a-sit.png"
OUTPUT_DIR = RIG_DIR

HEAD_PIVOT = (436, 423)
TAIL_ROOT = (648, 779)

# The upper contour comes from the source alpha. This inner boundary keeps the
# chin and neck with the head while leaving both shoulders on the body plate.
HEAD_MASK_POINTS = [
    (244, 68),
    (614, 68),
    (621, 210),
    (620, 386),
    (604, 424),
    (571, 452),
    (548, 486),
    (523, 507),
    (486, 522),
    (442, 524),
    (402, 519),
    (364, 502),
    (333, 478),
    (307, 443),
    (282, 407),
    (259, 360),
    (246, 262),
]

# Includes the complete visible tail and a narrow shoulder overlap at the root.
TAIL_MASK_POINTS = [
    (605, 752),
    (663, 751),
    (708, 770),
    (752, 796),
    (777, 829),
    (779, 865),
    (759, 901),
    (722, 928),
    (669, 941),
    (587, 941),
    (529, 929),
    (506, 905),
    (510, 875),
    (542, 852),
    (597, 844),
    (648, 845),
    (687, 829),
    (705, 807),
    (684, 786),
    (638, 783),
]


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def supersampled_polygon(size: tuple[int, int], points: list[tuple[int, int]], scale: int = 4) -> Image.Image:
    mask = Image.new("L", (size[0] * scale, size[1] * scale), 0)
    draw = ImageDraw.Draw(mask)
    draw.polygon([(x * scale, y * scale) for x, y in points], fill=255)
    return mask.resize(size, Image.Resampling.LANCZOS).point(lambda value: 255 if value >= 128 else 0)


def mask_and(mask: Image.Image, source_alpha: Image.Image) -> Image.Image:
    values = np.minimum(np.asarray(mask, dtype=np.uint8), np.asarray(source_alpha, dtype=np.uint8))
    return Image.fromarray(values, "L")


def extract_layer(source: Image.Image, mask: Image.Image) -> Image.Image:
    layer = source.copy()
    alpha = np.array(layer.getchannel("A"))
    alpha[:] = np.minimum(alpha, np.array(mask))
    layer.putalpha(Image.fromarray(alpha, "L"))
    return layer


def vertical_backfill(source: Image.Image, mask: Image.Image, offset_y: int = 150, minimum_y: int = 360) -> Image.Image:
    """Keep a plausible body surface under a removable layer for brief motion exposure."""
    src = np.array(source)
    under = source.copy()
    dst = np.array(under)
    mask_values = np.array(mask)
    h, w = mask_values.shape
    for y, x in np.argwhere(mask_values > 0):
        if y < minimum_y:
            dst[y, x, 3] = 0
            continue
        sample_y = min(h - 1, y + offset_y)
        if src[sample_y, x, 3] > 0:
            dst[y, x] = src[sample_y, x]
        else:
            dst[y, x, 3] = 0
    under.putdata([tuple(pixel) for row in dst for pixel in row])
    return under


def directional_backfill(source: Image.Image, mask: Image.Image) -> Image.Image:
    """Fill exposed skin behind the tail using nearby original body pixels."""
    src = np.array(source)
    under = source.copy()
    dst = np.array(under)
    mask_values = np.array(mask) > 0
    h, w = mask_values.shape
    offsets = [(-86, 0), (-58, -28), (0, -112), (-118, 0), (0, -82), (-42, 34)]
    for y, x in np.argwhere(mask_values):
        dst[y, x, 3] = 0
        for dx, dy in offsets:
            sx = x + dx
            sy = y + dy
            if not (0 <= sx < w and 0 <= sy < h):
                continue
            if mask_values[sy, sx] or src[sy, sx, 3] == 0:
                continue
            dst[y, x] = src[sy, sx]
            break
    under.putdata([tuple(pixel) for row in dst for pixel in row])
    return under


def recompose(body: Image.Image, tail: Image.Image, head: Image.Image) -> Image.Image:
    canvas = Image.new("RGBA", body.size, (0, 0, 0, 0))
    canvas.alpha_composite(body)
    canvas.alpha_composite(tail)
    canvas.alpha_composite(head)
    return canvas


def rotate_full_canvas(layer: Image.Image, angle: float, pivot: tuple[int, int]) -> Image.Image:
    return layer.rotate(
        angle,
        resample=Image.Resampling.BICUBIC,
        center=pivot,
        translate=(0, 0),
    )


def checkerboard(size: int, cell: int = 16) -> Image.Image:
    tile = Image.new("RGBA", (size, size), (249, 246, 240, 255))
    draw = ImageDraw.Draw(tile)
    for y in range(0, size, cell):
        for x in range(0, size, cell):
            if ((x // cell) + (y // cell)) % 2:
                draw.rectangle((x, y, x + cell - 1, y + cell - 1), fill=(239, 233, 224, 255))
    return tile


def load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    name = "seguisb.ttf" if bold else "segoeui.ttf"
    path = Path("C:/Windows/Fonts") / name
    try:
        return ImageFont.truetype(str(path), size)
    except OSError:
        return ImageFont.load_default()


def put_centered(draw: ImageDraw.ImageDraw, box: tuple[int, int, int, int], text: str, font, fill) -> None:
    left, top, right, bottom = box
    bounds = draw.textbbox((0, 0), text, font=font)
    tw = bounds[2] - bounds[0]
    th = bounds[3] - bounds[1]
    draw.text((left + (right - left - tw) / 2, top + (bottom - top - th) / 2 - 3), text, font=font, fill=fill)


def make_validation_sheet(source: Image.Image, composite: Image.Image, head: Image.Image, tail: Image.Image) -> Image.Image:
    sheet = Image.new("RGB", (1800, 1120), (245, 242, 236))
    draw = ImageDraw.Draw(sheet)
    title_font = load_font(34, True)
    body_font = load_font(20)
    small_font = load_font(16)
    label_font = load_font(18, True)

    draw.text((52, 36), "A SIT  /  REAL-RASTER RIG VALIDATION", font=title_font, fill=(55, 42, 32))
    draw.text((54, 84), "Same source face, extracted from the approved fourth image.", font=body_font, fill=(107, 91, 76))

    panels = [
        ("MASTER", source, (50, 135, 405, 625)),
        ("STATIC RECOMPOSE", composite, (435, 135, 790, 625)),
        ("HEAD -2.2 DEG", recompose(source.copy(), tail, rotate_full_canvas(head, -2.2, HEAD_PIVOT)), (820, 135, 1175, 625)),
        ("TAIL +4 DEG", recompose(source.copy(), rotate_full_canvas(tail, 4.0, TAIL_ROOT), head), (1205, 135, 1560, 625)),
    ]

    for label, image, box in panels:
        left, top, right, bottom = box
        draw.rounded_rectangle(box, radius=24, fill=(255, 253, 249), outline=(218, 207, 195), width=2)
        panel_size = min(right - left - 28, bottom - top - 74)
        panel_image = image.resize((panel_size, panel_size), Image.Resampling.LANCZOS)
        px = left + (right - left - panel_size) // 2
        py = top + 20
        sheet.paste(panel_image, (px, py), panel_image)
        put_centered(draw, (left + 12, bottom - 49, right - 12, bottom - 12), label, label_font, (67, 52, 40))

    draw.text((50, 682), "SMALL-SIZE IDENTITY CHECK", font=title_font, fill=(55, 42, 32))
    sizes = [64, 96, 128, 256]
    x_cursor = 76
    for size in sizes:
        card = (x_cursor, 760, x_cursor + 300, 1040)
        draw.rounded_rectangle(card, radius=22, fill=(255, 253, 249), outline=(218, 207, 195), width=2)
        sample = composite.resize((size, size), Image.Resampling.LANCZOS)
        sample_x = x_cursor + (300 - size) // 2
        sample_y = 790 + (160 - size) // 2
        sheet.paste(sample, (sample_x, sample_y), sample)
        put_centered(draw, (x_cursor + 20, 960, x_cursor + 280, 1005), f"{size} PX", font=label_font, fill=(72, 57, 44))
        x_cursor += 324

    draw.text((1540, 760), "PASS CRITERIA", font=label_font, fill=(62, 48, 38))
    criteria = ["face pixels unchanged", "static pixels restored", "pivots preserved", "64 px still readable"]
    for index, text in enumerate(criteria):
        draw.ellipse((1542, 808 + index * 42, 1554, 820 + index * 42), fill=(207, 126, 55))
        draw.text((1568, 797 + index * 42), text, font=small_font, fill=(92, 76, 63))

    return sheet


def main() -> None:
    source = Image.open(MASTER_PATH).convert("RGBA")
    alpha = source.getchannel("A")
    size = source.size

    head_polygon = supersampled_polygon(size, HEAD_MASK_POINTS)
    head_mask = mask_and(head_polygon, alpha)
    tail_polygon = supersampled_polygon(size, TAIL_MASK_POINTS)
    tail_mask = mask_and(tail_polygon, alpha)

    head = extract_layer(source, head_mask)
    tail = extract_layer(source, tail_mask)

    body_with_head_cut = vertical_backfill(source, head_mask, offset_y=150, minimum_y=360)
    body_values = np.array(body_with_head_cut)
    body_alpha = body_values[:, :, 3].copy()
    body_alpha[np.array(head_mask) > 0] = body_values[:, :, 3][np.array(head_mask) > 0]
    body_with_head_cut.putalpha(Image.fromarray(body_alpha, "L"))

    body = directional_backfill(body_with_head_cut, tail_mask)
    composite = recompose(body, tail, head)

    layers_dir = OUTPUT_DIR / "layers"
    layers_dir.mkdir(parents=True, exist_ok=True)
    body.save(layers_dir / "body-base.png", optimize=True)
    tail.save(layers_dir / "tail.png", optimize=True)
    head.save(layers_dir / "head.png", optimize=True)

    eye_boxes = {
        "eye-left-reference.png": (328, 252, 459, 355),
        "eye-right-reference.png": (476, 264, 576, 368),
    }
    for filename, box in eye_boxes.items():
        source.crop(box).save(layers_dir / filename, optimize=True)

    validation_dir = OUTPUT_DIR / "validation"
    validation_dir.mkdir(parents=True, exist_ok=True)
    composite.save(validation_dir / "static-recompose.png", optimize=True)
    for size_px in (64, 96, 128, 256):
        composite.resize((size_px, size_px), Image.Resampling.LANCZOS).save(
            validation_dir / f"rig-{size_px}.png", optimize=True
        )
    sheet = make_validation_sheet(source, composite, head, tail)
    sheet.save(validation_dir / "raster-rig-validation.png", optimize=True)

    src = np.array(source).astype(np.int16)
    rec = np.array(composite).astype(np.int16)
    face_mask = (np.array(head_mask) > 0) & (src[:, :, 3] > 0)
    opaque_mask = src[:, :, 3] == 255
    static_delta = np.abs(src - rec)
    face_source = np.array(source)[face_mask]
    face_layer = np.array(head)[face_mask]
    face_exact = bool(np.array_equal(face_source, face_layer))
    opaque_delta = static_delta[opaque_mask]
    opaque_difference_pixels = int(np.any(opaque_delta != 0, axis=1).sum())

    contract = {
        "schema_version": 1,
        "character": "FishCat A",
        "pose": "sit",
        "status": "real raster layer proof v1",
        "source": {
            "master": str(MASTER_PATH.relative_to(MASTER_DIR)).replace("\\", "/"),
            "sha256": sha256(MASTER_PATH),
            "canvas": list(size),
        },
        "pivots": {
            "head": list(HEAD_PIVOT),
            "tail": list(TAIL_ROOT),
            "eye_left": [391, 301],
            "eye_right": [520, 313],
        },
        "layers": {
            "body": "layers/body-base.png",
            "tail": "layers/tail.png",
            "head": "layers/head.png",
            "eye_left_reference": "layers/eye-left-reference.png",
            "eye_right_reference": "layers/eye-right-reference.png",
        },
        "validation": {
            "face_pixels_exact": face_exact,
            "opaque_pixels_exact": opaque_difference_pixels == 0,
            "opaque_difference_pixels": opaque_difference_pixels,
            "static_mean_abs_delta_all_canvas": round(float(static_delta.mean()), 8),
            "sizes": [64, 96, 128, 256],
        },
        "policy": {
            "identity_source": "approved fourth candidate only",
            "vector_redraw_allowed": False,
            "eyelids": "pending real-image expression source",
        },
    }
    (OUTPUT_DIR / "rig-contract.json").write_text(json.dumps(contract, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps(contract["validation"], ensure_ascii=False))


if __name__ == "__main__":
    main()
