from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import numpy as np
import shutil
import json

ROOT = Path(__file__).resolve().parent
SOURCE_DIR = ROOT / "source"
OUT_DIR = ROOT / "processed"
PREVIEW_DIR = ROOT / "previews"
SOURCE_DIR.mkdir(parents=True, exist_ok=True)
OUT_DIR.mkdir(parents=True, exist_ok=True)
PREVIEW_DIR.mkdir(parents=True, exist_ok=True)

# Accepted Gemini images. The source is copied into the branch before processing
# so the final assets do not depend on the OS clipboard temp directory.
SOURCES = {
    "a-walk-a": Path(r"C:\Users\maggie.zhang\Desktop\code\fishcat\qa\visual-refresh\svg-rig-walk\accepted\gemini-walk-v1.png"),
    "a-walk-b": Path(r"C:\Users\maggie.zhang\AppData\Local\Temp\codex-clipboard-d794dc14-5335-4f4a-9e01-f96b4f561816.png"),
    "a-peek": Path(r"C:\Users\maggie.zhang\AppData\Local\Temp\codex-clipboard-3bf86a5d-1063-4776-823d-8cf42d2c3ae6.png"),
    "a-eat": Path(r"C:\Users\maggie.zhang\AppData\Local\Temp\codex-clipboard-12507599-d4cd-4e07-9841-a0ec86cbcc28.png"),
    "a-dance": Path(r"C:\Users\maggie.zhang\AppData\Local\Temp\codex-clipboard-59f7c182-ab7d-4e39-994a-408bb02f57b5.png"),
    "a-surprised": Path(r"C:\Users\maggie.zhang\AppData\Local\Temp\codex-clipboard-cb124767-56d7-445c-8407-61e2b88f6173.png"),
    "a-stretch": Path(r"C:\Users\maggie.zhang\AppData\Local\Temp\codex-clipboard-d9d023e6-d9a8-4484-8e36-8cb89d7b94c9.png"),
    "a-wand-play": Path(r"C:\Users\maggie.zhang\AppData\Local\Temp\codex-clipboard-1ca7cd89-bd62-4b50-96a0-1d76273fed96.png"),
    "a-groom": Path(r"C:\Users\maggie.zhang\AppData\Local\Temp\codex-clipboard-0720617a-8e0a-4720-a1b3-5e0251c94493.png"),
    "a-scratch": Path(r"C:\Users\maggie.zhang\AppData\Local\Temp\codex-clipboard-8455fdb5-8b50-4b06-bf1c-992d0d58f8b3.png"),
    "a-annoyed": Path(r"C:\Users\maggie.zhang\AppData\Local\Temp\codex-clipboard-af04b2d0-c0ba-441d-9865-ddb257ae4ed5.png"),
    "a-turn-back": Path(r"C:\Users\maggie.zhang\AppData\Local\Temp\codex-clipboard-0491f259-ec72-442a-a81a-8d47171052ca.png"),
}

BACKGROUND_TOLERANCE = 48
SAFE_MARGIN = 86
ANCHOR_BOTTOM = 938


def edge_connected_background(rgb: np.ndarray) -> np.ndarray:
    """Only remove near-white pixels connected to the canvas edge."""
    edge = np.concatenate([
        rgb[:12].reshape(-1, 3),
        rgb[-12:].reshape(-1, 3),
        rgb[:, :12].reshape(-1, 3),
        rgb[:, -12:].reshape(-1, 3),
    ])
    bg = np.median(edge, axis=0).astype(np.float32)
    distance = np.linalg.norm(rgb.astype(np.float32) - bg, axis=2)
    candidate = np.where(distance < BACKGROUND_TOLERANCE, 255, 0).astype(np.uint8)
    mask = Image.fromarray(candidate, "L").copy()
    # Image.fromarray() can return a read-only view on newer Pillow versions;
    # copy before flood-filling so the background mask is actually mutated.
    # The subject has breathing room from every edge, so a corner seed reaches
    # the entire white field. Enclosed cream/white areas inside the cat stay.
    for point in ((0, 0), (rgb.shape[1] - 1, 0), (0, rgb.shape[0] - 1), (rgb.shape[1] - 1, rgb.shape[0] - 1)):
        if candidate[point[1], point[0]] == 255:
            ImageDraw.floodfill(mask, point, 128, thresh=0)
    return np.asarray(mask) == 128


def checkerboard(size: int, tile: int = 12) -> Image.Image:
    board = Image.new("RGB", (size, size), (239, 241, 240))
    draw = ImageDraw.Draw(board)
    for y in range(0, size, tile):
        for x in range(0, size, tile):
            if (x // tile + y // tile) % 2:
                draw.rectangle((x, y, min(x + tile - 1, size - 1), min(y + tile - 1, size - 1)), fill=(211, 216, 214))
    return board


def process_one(name: str, source: Path) -> dict:
    source_copy = SOURCE_DIR / f"{name}-source.png"
    shutil.copy2(source, source_copy)
    image = Image.open(source_copy).convert("RGB")
    rgb = np.asarray(image)
    background = edge_connected_background(rgb)
    alpha = np.where(background, 0, 255).astype(np.uint8)
    rgba = np.dstack((rgb, alpha))
    extracted = Image.fromarray(rgba, "RGBA")
    bbox = extracted.getchannel("A").getbbox()
    if bbox is None:
        raise RuntimeError(f"No foreground found for {name}")
    foreground = extracted.crop(bbox)

    available = 1024 - SAFE_MARGIN * 2
    scale = min(available / foreground.width, available / foreground.height)
    target = (max(1, round(foreground.width * scale)), max(1, round(foreground.height * scale)))
    foreground = foreground.resize(target, Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    x = (1024 - target[0]) // 2
    y = ANCHOR_BOTTOM - target[1]
    canvas.alpha_composite(foreground, (x, y))
    output = OUT_DIR / f"{name}.png"
    canvas.save(output, optimize=True)

    preview = checkerboard(512)
    sample = canvas.resize((512, 512), Image.Resampling.LANCZOS)
    preview = Image.alpha_composite(preview.convert("RGBA"), sample)
    preview.save(PREVIEW_DIR / f"{name}-preview.png")
    return {
        "name": name,
        "source": str(source_copy.relative_to(ROOT)),
        "output": str(output.relative_to(ROOT)),
        "source_bbox": bbox,
        "processed_bbox": canvas.getchannel("A").getbbox(),
        "output_size": list(canvas.size),
    }

results = []
for name, source in SOURCES.items():
    if not source.exists():
        raise FileNotFoundError(source)
    result = process_one(name, source)
    results.append(result)
    print(f"{name}: source_bbox={result['source_bbox']} processed_bbox={result['processed_bbox']}")

# Build a contact sheet of the processed transparent assets.
font_path = Path(r"C:\Windows\Fonts\segoeui.ttf")
font = ImageFont.truetype(str(font_path), 22) if font_path.exists() else ImageFont.load_default()
thumb = 300
label_h = 34
cols = 4
rows = (len(results) + cols - 1) // cols
sheet = Image.new("RGB", (cols * thumb, rows * (thumb + label_h)), (245, 245, 243))
draw = ImageDraw.Draw(sheet)
for index, result in enumerate(results):
    name = result["name"]
    x = (index % cols) * thumb
    y = (index // cols) * (thumb + label_h)
    tile = checkerboard(thumb, 10)
    asset = Image.open(OUT_DIR / f"{name}.png").resize((thumb, thumb), Image.Resampling.LANCZOS)
    tile = Image.alpha_composite(tile.convert("RGBA"), asset)
    sheet.paste(tile.convert("RGB"), (x, y + label_h))
    draw.text((x + 8, y + 7), name, fill=(30, 25, 20), font=font)
sheet_path = ROOT / "processed-contact-sheet.png"
sheet.save(sheet_path, optimize=True)
report = {
    "background_tolerance": BACKGROUND_TOLERANCE,
    "safe_margin": SAFE_MARGIN,
    "anchor_bottom": ANCHOR_BOTTOM,
    "assets": results,
    "contact_sheet": str(sheet_path.relative_to(ROOT)),
}
(ROOT / "processing-report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print("wrote", sheet_path)
