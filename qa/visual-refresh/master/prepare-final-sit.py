from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import hashlib
import shutil
import sys
import numpy as np

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "candidates" / "a-sit-beauty-04.png"
FINAL_DIR = ROOT / "final"
SOURCE_DIR = ROOT / "selected"
FINAL_PNG = FINAL_DIR / "a-sit.png"
PREVIEW_PNG = FINAL_DIR / "a-sit-preview-sizes.png"
SOURCE_COPY = SOURCE_DIR / "a-sit-beauty-04-source.png"

FINAL_DIR.mkdir(parents=True, exist_ok=True)
SOURCE_DIR.mkdir(parents=True, exist_ok=True)

outputs = [FINAL_PNG, PREVIEW_PNG, SOURCE_COPY]
if any(path.exists() for path in outputs) and "--force" not in sys.argv:
    raise SystemExit("Existing final assets found. Re-run with --force to regenerate them.")

shutil.copy2(SOURCE, SOURCE_COPY)

source = Image.open(SOURCE).convert("RGB")
pixels = np.asarray(source)
border = np.concatenate([
    pixels[:16, :, :].reshape(-1, 3),
    pixels[-16:, :, :].reshape(-1, 3),
    pixels[:, :16, :].reshape(-1, 3),
    pixels[:, -16:, :].reshape(-1, 3),
])
background = np.median(border, axis=0)
distance = np.linalg.norm(pixels.astype(np.float32) - background, axis=2)
mask_bytes = np.where(distance < 22, 255, 0).astype(np.uint8).tobytes()
possible_background = Image.frombytes("L", source.size, mask_bytes)
for corner in [(0, 0), (source.width - 1, 0), (0, source.height - 1), (source.width - 1, source.height - 1)]:
    ImageDraw.floodfill(possible_background, corner, 128, thresh=0)

background_mask = np.asarray(possible_background) == 128
alpha = np.where(background_mask, 0, 255).astype(np.uint8)
rgba = source.convert("RGBA")
rgba.putalpha(Image.fromarray(alpha, "L"))
bbox = rgba.getchannel("A").getbbox()
if bbox is None:
    raise SystemExit("No foreground found after background removal")
foreground = rgba.crop(bbox)

canvas = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
safe_margin = 86
available = 1024 - safe_margin * 2
scale = min(available / foreground.width, available / foreground.height)
target_size = (round(foreground.width * scale), round(foreground.height * scale))
foreground = foreground.resize(target_size, Image.Resampling.LANCZOS)
x = (1024 - target_size[0]) // 2
y = (1024 - target_size[1]) // 2
canvas.alpha_composite(foreground, (x, y))
canvas.save(FINAL_PNG, optimize=True)

font_path = Path(r"C:\Windows\Fonts\segoeui.ttf")
if not font_path.exists():
    font_path = Path(r"C:\Windows\Fonts\arial.ttf")
font_title = ImageFont.truetype(str(font_path), 30)
font_label = ImageFont.truetype(str(font_path), 18)
font_small = ImageFont.truetype(str(font_path), 14)

def checkerboard(size, tile=8):
    board = Image.new("RGBA", (size, size), (236, 238, 237, 255))
    board_draw = ImageDraw.Draw(board)
    for y0 in range(0, size, tile):
        for x0 in range(0, size, tile):
            if (x0 // tile + y0 // tile) % 2:
                board_draw.rectangle(
                    (x0, y0, min(x0 + tile - 1, size - 1), min(y0 + tile - 1, size - 1)),
                    fill=(209, 214, 213, 255),
                )
    return board

preview = Image.new("RGBA", (1280, 840), (243, 243, 241, 255))
draw = ImageDraw.Draw(preview)
draw.text((40, 30), "FishCat A - selected sitting master", fill=(43, 28, 16, 255), font=font_title)
draw.text((40, 75), "Transparent RGBA, 1024 square, 86 px minimum safe margin", fill=(90, 74, 57, 255), font=font_label)

large_sample = canvas.resize((512, 512), Image.Resampling.LANCZOS)
large_preview = checkerboard(512, 16)
large_preview.alpha_composite(large_sample)
preview.alpha_composite(large_preview, (40, 150))
draw.rectangle((40, 150, 551, 661), outline=(210, 202, 191, 255), width=1)
draw.text((40, 676), "512 px on transparency checkerboard", fill=(90, 74, 57, 255), font=font_label)

sizes = [(256, 625, 155), (128, 625, 470), (96, 800, 502), (64, 930, 534)]
for size, px, py in sizes:
    sample = canvas.resize((size, size), Image.Resampling.LANCZOS)
    sample_preview = checkerboard(size, 8)
    sample_preview.alpha_composite(sample)
    preview.alpha_composite(sample_preview, (px, py))
    draw.rectangle((px, py, px + size - 1, py + size - 1), outline=(160, 166, 164, 255), width=1)
    draw.text((px, py - 27), f"{size} px", fill=(90, 74, 57, 255), font=font_label)

draw.text((625, 780), "64 px acceptance: ears, eyes, muzzle, paws and tail remain readable", fill=(90, 74, 57, 255), font=font_small)
preview.convert("RGB").save(PREVIEW_PNG, optimize=True)

for size in (64, 96, 128, 256):
    canvas.resize((size, size), Image.Resampling.LANCZOS).save(FINAL_DIR / f"a-sit-{size}.png", optimize=True)

def sha256(path):
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()

print("source", SOURCE)
print("background_rgb", tuple(round(float(v)) for v in background))
print("source_foreground_bbox", bbox)
print("final_foreground_bbox", canvas.getchannel("A").getbbox())
print("sha256_source", sha256(SOURCE))
print("sha256_final", sha256(FINAL_PNG))
print("sha256_preview", sha256(PREVIEW_PNG))