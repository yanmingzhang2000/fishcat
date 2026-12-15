from __future__ import annotations

import hashlib
import json
import math
import shutil
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont


RIG_DIR = Path(__file__).resolve().parent
PRODUCTION_DIR = RIG_DIR.parent
MASTER_DIR = PRODUCTION_DIR.parent
MASTER_PATH = MASTER_DIR / "final" / "a-sit.png"
SOURCE_EXPRESSIONS = PRODUCTION_DIR / "raster-rig-v1" / "expressions-v1" / "frames"

LAYERS_DIR = RIG_DIR / "layers"
FRAMES_DIR = RIG_DIR / "frames"
STATES_DIR = RIG_DIR / "states"
VALIDATION_DIR = RIG_DIR / "validation"

HEAD_PIVOT = (436, 423)
TAIL_ROOT = (648, 779)
HEAD_UNDERLAP_PX = 10
HEAD_NECK_Y = 380
TAIL_ROOT_RADIUS = (42, 48)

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

# The source tail and the right paw overlap in the approved illustration. The
# polygon bounds the tail area and the orange-color seed removes the paw from
# the moving layer.
TAIL_REGION_POINTS = [
    (603, 744),
    (655, 746),
    (705, 761),
    (748, 785),
    (776, 816),
    (786, 851),
    (776, 886),
    (746, 921),
    (704, 941),
    (653, 949),
    (596, 947),
    (544, 936),
    (515, 920),
    (508, 900),
    (529, 874),
    (563, 855),
    (606, 844),
    (649, 841),
    (682, 827),
    (701, 806),
    (682, 786),
    (638, 780),
]

EXPRESSION_FILES = [
    "head-open.png",
    "head-half-55.png",
    "head-half-25.png",
    "head-closed.png",
    "head-content.png",
    "head-sleep.png",
]


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def polygon_mask(size: tuple[int, int], points: list[tuple[int, int]]) -> Image.Image:
    mask = Image.new("L", size, 0)
    ImageDraw.Draw(mask).polygon(points, fill=255)
    return mask


def expand_with_source(seed: np.ndarray, allowed: np.ndarray, radius: int) -> np.ndarray:
    seed_image = Image.fromarray((seed * 255).astype(np.uint8), "L")
    expanded = seed_image.filter(ImageFilter.MaxFilter(radius * 2 + 1))
    return (np.array(expanded) > 0) & allowed


def erode(values: np.ndarray, radius: int) -> np.ndarray:
    image = Image.fromarray((values * 255).astype(np.uint8), "L")
    return np.array(image.filter(ImageFilter.MinFilter(radius * 2 + 1))) > 127


def dilate(values: np.ndarray, radius: int) -> np.ndarray:
    image = Image.fromarray((values * 255).astype(np.uint8), "L")
    return np.array(image.filter(ImageFilter.MaxFilter(radius * 2 + 1))) > 0


def build_head_mask(source_alpha: np.ndarray) -> np.ndarray:
    shape = polygon_mask((source_alpha.shape[1], source_alpha.shape[0]), HEAD_MASK_POINTS)
    return (np.array(shape) > 0) & (source_alpha > 0)


def build_tail_mask(source: Image.Image, source_alpha: np.ndarray) -> np.ndarray:
    arr = np.array(source)
    region = np.array(polygon_mask(source.size, TAIL_REGION_POINTS)) > 0
    r = arr[:, :, 0].astype(np.int16)
    g = arr[:, :, 1].astype(np.int16)
    b = arr[:, :, 2].astype(np.int16)
    orange_seed = (
        (r > 165)
        & (g > 75)
        & (g < 222)
        & (b < 165)
        & ((r - g) > 26)
        & ((r - b) > 54)
        & region
        & (source_alpha > 0)
    )
    cream = (
        (r > 195)
        & (g > 175)
        & (b > 135)
        & ((r - b) < 95)
        & ((g - b) < 80)
    )
    nearby_warm_edge = expand_with_source(orange_seed, region & (source_alpha > 0), radius=3)
    yy, xx = np.mgrid[:source.height, :source.width]
    # The right rear paw sits behind the lower tail loop. Remove its cream toe,
    # dark outline, and the few anti-aliased pixels that touch the tail silhouette.
    paw_outer_edge = (yy >= 871) & (yy <= 888) & (xx < 551 - (yy - 871))
    paw_specks = (yy >= 889) & (yy <= 893) & (xx < 533)
    return (orange_seed | nearby_warm_edge) & ~cream & ~paw_outer_edge & ~paw_specks


def set_alpha(image: Image.Image, alpha: np.ndarray) -> Image.Image:
    result = image.copy()
    result.putalpha(Image.fromarray(np.clip(alpha, 0, 255).astype(np.uint8), "L"))
    return result


def extract(image: Image.Image, mask: np.ndarray) -> Image.Image:
    return set_alpha(image, np.where(mask, np.array(image.getchannel("A")), 0))


def build_body(source: Image.Image, head_mask: np.ndarray, tail_mask: np.ndarray) -> Image.Image:
    """Static body plate with clean holes for both movable layers."""
    alpha = np.array(source.getchannel("A")).copy()
    alpha[head_mask | tail_mask] = 0
    return set_alpha(source, alpha)


def build_head_underlay(source: Image.Image, head_mask: np.ndarray) -> Image.Image:
    """Neck rim shown only during head motion to close small transform gaps."""
    h, w = head_mask.shape
    yy, _ = np.mgrid[:h, :w]
    ring = head_mask & ~erode(head_mask, 14) & (yy >= 410)
    return extract(source, ring)


def build_tail_underlay(source: Image.Image, tail_mask: np.ndarray) -> Image.Image:
    """Fill the tail root from adjacent body pixels, never from the paw."""
    arr = np.array(source)
    h, w = tail_mask.shape
    yy, xx = np.mgrid[:h, :w]
    root_zone = (
        (((xx - TAIL_ROOT[0]) / (TAIL_ROOT_RADIUS[0] + 8)) ** 2
         + ((yy - TAIL_ROOT[1]) / (TAIL_ROOT_RADIUS[1] + 8)) ** 2)
        <= 1.0
    )
    underlay_mask = root_zone & tail_mask
    result = np.zeros_like(arr)
    r = arr[:, :, 0].astype(np.int16)
    g = arr[:, :, 1].astype(np.int16)
    b = arr[:, :, 2].astype(np.int16)
    cream = (
        (r > 195)
        & (g > 175)
        & (b > 135)
        & ((r - b) < 95)
        & ((g - b) < 80)
    )
    offsets = [
        (0, -14), (-14, 0), (-10, -10), (0, -24), (-24, 0),
        (-18, -12), (12, -14), (-12, -18), (0, -36), (-36, 0),
        (18, -8), (-27, -8), (8, -25), (-8, -30), (0, 14), (-20, 14),
    ]
    for y, x in np.argwhere(underlay_mask):
        for dx, dy in offsets:
            sx, sy = x + dx, y + dy
            if not (0 <= sx < w and 0 <= sy < h):
                continue
            if tail_mask[sy, sx] or arr[sy, sx, 3] == 0 or cream[sy, sx]:
                continue
            result[y, x] = arr[sy, sx]
            break
    return Image.fromarray(result, "RGBA")


def recompose(
    body: Image.Image,
    tail: Image.Image,
    head: Image.Image,
    tail_underlay: Image.Image | None = None,
    head_underlay: Image.Image | None = None,
) -> Image.Image:
    canvas = Image.new("RGBA", body.size, (0, 0, 0, 0))
    canvas.alpha_composite(body)
    if tail_underlay is not None:
        canvas.alpha_composite(tail_underlay)
    canvas.alpha_composite(tail)
    if head_underlay is not None:
        canvas.alpha_composite(head_underlay)
    canvas.alpha_composite(head)
    return canvas


def transform(layer: Image.Image, angle: float, pivot: tuple[int, int], dx: float, dy: float) -> Image.Image:
    return layer.rotate(
        angle,
        resample=Image.Resampling.BICUBIC,
        center=pivot,
        translate=(dx, dy),
    )


def checkerboard(size: tuple[int, int], cell: int = 14) -> Image.Image:
    board = Image.new("RGBA", size, (250, 247, 241, 255))
    draw = ImageDraw.Draw(board)
    for y in range(0, size[1], cell):
        for x in range(0, size[0], cell):
            if (x // cell + y // cell) % 2:
                draw.rectangle((x, y, x + cell - 1, y + cell - 1), fill=(238, 232, 222, 255))
    return board


def paste_on_board(layer: Image.Image, box: tuple[int, int, int, int], scale: int = 1) -> Image.Image:
    crop = layer.crop(box)
    if scale != 1:
        crop = crop.resize((crop.width * scale, crop.height * scale), Image.Resampling.NEAREST)
    board = checkerboard(crop.size, cell=10)
    board.alpha_composite(crop)
    return board.convert("RGB")


def load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont:
    name = "seguisb.ttf" if bold else "segoeui.ttf"
    return ImageFont.truetype(str(Path("C:/Windows/Fonts") / name), size)


def save_animation(frames: list[Image.Image], path: Path) -> None:
    prepared = []
    for frame in frames:
        thumb = frame.resize((240, 240), Image.Resampling.LANCZOS)
        board = checkerboard(thumb.size, cell=12)
        board.alpha_composite(thumb)
        prepared.append(board.convert("P", palette=Image.Palette.ADAPTIVE, colors=256))
    prepared[0].save(
        path,
        save_all=True,
        append_images=prepared[1:],
        duration=80,
        loop=0,
        disposal=2,
        optimize=True,
    )


def make_validation_sheet(states: dict[str, Image.Image]) -> Image.Image:
    sheet = Image.new("RGB", (1560, 820), (247, 243, 236))
    draw = ImageDraw.Draw(sheet)
    title = load_font(30, bold=True)
    label = load_font(18, bold=True)
    small = load_font(14)
    draw.text((44, 28), "A SIT / RASTER MOTION RIG V2", font=title, fill=(43, 32, 24))
    draw.text((46, 70), "Approved fourth master pixels. Clean body underlay, paw-safe tail layer, real eye states.", font=small, fill=(94, 77, 63))

    order = [
        ("idle", "IDLE"),
        ("tail-left", "TAIL / LEFT"),
        ("tail-right", "TAIL / RIGHT"),
        ("pet-left", "PET / LEFT"),
        ("pet-right", "PET / RIGHT"),
        ("sleep-sit", "DOZING"),
    ]
    for index, (key, text) in enumerate(order):
        column = index % 3
        row = index // 3
        x = 44 + column * 502
        y = 116 + row * 332
        draw.rounded_rectangle((x, y, x + 472, y + 300), radius=20, fill=(255, 253, 249), outline=(220, 208, 196), width=2)
        sample = states[key].resize((264, 264), Image.Resampling.LANCZOS)
        sheet.paste(sample, (x + 22, y + 18), sample)
        draw.text((x + 310, y + 112), text, font=label, fill=(62, 47, 36))
        note = {
            "idle": "open eye / relaxed tail",
            "tail-left": "open eye / safe paw separation",
            "tail-right": "open eye / safe paw separation",
            "pet-left": "content eyes / 2.0 deg",
            "pet-right": "content eyes / 2.0 deg",
            "sleep-sit": "closed eyes / small slump",
        }[key]
        note_y = y + 142
        for line in note.split(" / "):
            draw.text((x + 310, note_y), line, font=small, fill=(116, 94, 76))
            note_y += 22
    return sheet


def main() -> None:
    for directory in (LAYERS_DIR, FRAMES_DIR, STATES_DIR, VALIDATION_DIR):
        directory.mkdir(parents=True, exist_ok=True)

    source = Image.open(MASTER_PATH).convert("RGBA")
    source_arr = np.array(source)
    source_alpha = source_arr[:, :, 3]
    head_mask = build_head_mask(source_alpha)
    tail_mask = build_tail_mask(source, source_alpha)

    head = extract(source, head_mask)
    tail = extract(source, tail_mask)
    body = build_body(source, head_mask, tail_mask)
    head_underlay = build_head_underlay(source, head_mask)
    tail_underlay = build_tail_underlay(source, tail_mask)

    body.save(LAYERS_DIR / "body-base.png", optimize=True)
    head.save(LAYERS_DIR / "head.png", optimize=True)
    tail.save(LAYERS_DIR / "tail.png", optimize=True)
    head_underlay.save(LAYERS_DIR / "head-underlay.png", optimize=True)
    tail_underlay.save(LAYERS_DIR / "tail-underlay.png", optimize=True)

    for filename in EXPRESSION_FILES:
        shutil.copy2(SOURCE_EXPRESSIONS / filename, FRAMES_DIR / filename)

    heads = {
        "open": Image.open(FRAMES_DIR / "head-open.png").convert("RGBA"),
        "closed": Image.open(FRAMES_DIR / "head-closed.png").convert("RGBA"),
        "content": Image.open(FRAMES_DIR / "head-content.png").convert("RGBA"),
        "sleep": Image.open(FRAMES_DIR / "head-sleep.png").convert("RGBA"),
    }

    motion_groups: dict[str, dict[str, tuple[float, float, float]]] = {
        "tail-left": {"tail": (-2.4, 0, 0)},
        "tail-right": {"tail": (2.4, 0, 0)},
        "head-left": {"head": (-2.0, -2.0, 1.5)},
        "head-right": {"head": (2.0, 2.0, 1.5)},
        "pet-left": {"head": (-2.0, -2.0, 1.5), "tail": (1.6, 0, 0)},
        "pet-right": {"head": (2.0, 2.0, 1.5), "tail": (-1.6, 0, 0)},
        "sleep-sit": {"head": (-1.0, 0, 3.0)},
    }

    states: dict[str, Image.Image] = {}
    states["idle"] = recompose(body, tail, heads["open"])
    for key, motion in motion_groups.items():
        active_head = heads["open"]
        if key.startswith("pet"):
            active_head = heads["content"]
        elif key == "sleep-sit":
            active_head = heads["sleep"]
        moving_head = active_head
        moving_tail = tail
        if "head" in motion:
            angle, dx, dy = motion["head"]
            moving_head = transform(active_head, angle, HEAD_PIVOT, dx, dy)
        if "tail" in motion:
            angle, dx, dy = motion["tail"]
            moving_tail = transform(tail, angle, TAIL_ROOT, dx, dy)
        states[key] = recompose(
            body,
            moving_tail,
            moving_head,
            tail_underlay=tail_underlay,
            head_underlay=head_underlay,
        )

    for key, image in states.items():
        image.save(STATES_DIR / f"{key}.png", optimize=True)
        for size in (64, 96, 128, 256):
            small = Image.new("RGBA", (size, size), (247, 243, 236, 255))
            resized = image.resize((size, size), Image.Resampling.LANCZOS)
            small.alpha_composite(resized)
            small.convert("RGB").save(VALIDATION_DIR / f"{key}-{size}.png", optimize=True)

    validation_sheet = make_validation_sheet(states)
    validation_sheet.save(VALIDATION_DIR / "motion-validation.png", optimize=True)

    underlay = paste_on_board(body, (205, 45, 825, 970))
    underlay.save(VALIDATION_DIR / "body-underlay-checker.png", optimize=True)
    head_layer = paste_on_board(head, (225, 45, 645, 555))
    head_layer.save(VALIDATION_DIR / "head-layer-checker.png", optimize=True)
    tail_layer = paste_on_board(tail, (480, 720, 805, 970))
    tail_layer.save(VALIDATION_DIR / "tail-layer-checker.png", optimize=True)

    neck_crops = []
    for key in ("head-left", "head-right", "pet-left", "pet-right"):
        crop = paste_on_board(states[key], (250, 340, 690, 720), scale=1)
        panel = Image.new("RGB", (440, 430), (247, 243, 236))
        panel.paste(crop, (0, 50))
        ImageDraw.Draw(panel).text((14, 16), key.upper(), font=load_font(16, True), fill=(54, 42, 31))
        neck_crops.append(panel)
    neck_sheet = Image.new("RGB", (1800, 430), (247, 243, 236))
    for index, panel in enumerate(neck_crops):
        neck_sheet.paste(panel, (index * 450, 0))
    neck_sheet.save(VALIDATION_DIR / "neck-seam-closeups.png", optimize=True)

    tail_crops = []
    for key in ("tail-left", "tail-right", "pet-left", "pet-right"):
        crop = paste_on_board(states[key], (470, 700, 815, 970), scale=1)
        panel = Image.new("RGB", (345, 330), (247, 243, 236))
        panel.paste(crop, (0, 40))
        ImageDraw.Draw(panel).text((12, 12), key.upper(), font=load_font(15, True), fill=(54, 42, 31))
        tail_crops.append(panel)
    tail_sheet = Image.new("RGB", (1420, 330), (247, 243, 236))
    for index, panel in enumerate(tail_crops):
        tail_sheet.paste(panel, (index * 355, 0))
    tail_sheet.save(VALIDATION_DIR / "tail-paw-separation.png", optimize=True)

    pet_frames = []
    for index in range(12):
        phase = index / 12 * math.tau
        angle = 2.0 * math.sin(phase)
        dx = 2.0 * math.sin(phase)
        dy = 1.2 + 0.8 * math.cos(phase)
        tail_angle = -1.5 * math.sin(phase)
        pet_frames.append(
            recompose(
                body,
                transform(tail, tail_angle, TAIL_ROOT, 0, 0),
                transform(heads["content"], angle, HEAD_PIVOT, dx, dy),
                tail_underlay=tail_underlay,
                head_underlay=head_underlay,
            )
        )
    save_animation(pet_frames, VALIDATION_DIR / "pet-loop.gif")

    static_recompose = recompose(body, tail, head)
    static_exact = bool(np.array_equal(source_arr, np.array(static_recompose)))
    face_layer = np.array(head)
    face_exact = bool(np.array_equal(source_arr[head_mask], face_layer[head_mask]))

    body_arr = np.array(body)
    yy, xx = np.mgrid[:source.height, :source.width]
    deep_face = erode(head_mask, HEAD_UNDERLAP_PX) & (yy >= HEAD_NECK_Y)
    clean_face_underlay = int(np.count_nonzero(body_arr[:, :, 3][deep_face]))

    tail_paw_zone = (xx >= 480) & (xx <= 630) & (yy >= 800) & (yy <= 910)
    cream = (
        (source_arr[:, :, 0] > 205)
        & (source_arr[:, :, 1] > 185)
        & (source_arr[:, :, 2] > 145)
        & ((source_arr[:, :, 0] - source_arr[:, :, 2]) < 95)
    )
    tail_layer_on_cream = int(np.count_nonzero(np.array(tail)[:, :, 3][tail_paw_zone & cream]))

    contract = {
        "schema_version": 2,
        "character": "FishCat A",
        "pose": "sit",
        "status": "production raster motion rig proof",
        "source": {
            "master": str(MASTER_PATH.relative_to(MASTER_DIR)).replace(chr(92), "/"),
            "sha256": sha256(MASTER_PATH),
            "canvas": list(source.size),
        },
        "pivots": {
            "head": list(HEAD_PIVOT),
            "tail": list(TAIL_ROOT),
            "eye_left": [391, 301],
            "eye_right": [520, 313],
        },
        "layers": {
            "body": "layers/body-base.png",
            "head": "layers/head.png",
            "tail": "layers/tail.png",
            "head_underlay_motion_only": "layers/head-underlay.png",
            "tail_underlay_motion_only": "layers/tail-underlay.png",
        },
        "frames": {name.removesuffix(".png"): f"frames/{name}" for name in EXPRESSION_FILES},
        "states": {name: f"states/{name}.png" for name in states},
        "underlap": {
            "head_neck_px": HEAD_UNDERLAP_PX,
            "tail_root_radius_px": list(TAIL_ROOT_RADIUS),
        },
        "motion": {
            "head_angle_deg": [-2.0, 2.0],
            "head_shift_px": 2.0,
            "head_drop_px": [1.5, 3.0],
            "tail_angle_deg": [-2.4, 2.4],
            "pet_loop_ms": 960,
        },
        "validation": {
            "static_full_pixel_exact": static_exact,
            "head_layer_pixel_exact": face_exact,
            "deep_face_pixels_in_body": clean_face_underlay,
            "tail_layer_pixels_on_cream_paw_zone": tail_layer_on_cream,
            "sizes": [64, 96, 128, 256],
            "pet_loop_frames": 12,
        },
        "policy": {
            "identity_source": "approved fourth candidate only",
            "facial_redraw": False,
            "paw_in_tail_layer": False,
            "sample_underlay": "original adjacent master pixels only",
            "sleep_pose": "seated dozing only; side-lying pose remains separate work",
        },
    }
    (RIG_DIR / "rig-contract.json").write_text(
        json.dumps(contract, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    print(json.dumps(contract["validation"], ensure_ascii=False))


if __name__ == "__main__":
    main()
