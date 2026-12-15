from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import hashlib
import json
import math

ROOT = Path(__file__).resolve().parent
MASTER = ROOT / "final" / "a-sit.png"
OUT_DIR = ROOT / "production"
LOCK_PNG = OUT_DIR / "a-sit-rig-lock.png"
LOCK_JSON = OUT_DIR / "a-sit-rig-contract.json"

OUT_DIR.mkdir(parents=True, exist_ok=True)

if not MASTER.exists():
    raise SystemExit(f"Missing sitting master: {MASTER}")

master = Image.open(MASTER).convert("RGBA")
alpha_bbox = master.getchannel("A").getbbox()
if alpha_bbox is None:
    raise SystemExit("Sitting master has no opaque foreground")

font_regular = Path(r"C:\Windows\Fonts\segoeui.ttf")
font_bold = Path(r"C:\Windows\Fonts\segoeuib.ttf")
font_title = ImageFont.truetype(str(font_bold), 30)
font_section = ImageFont.truetype(str(font_bold), 18)
font_label = ImageFont.truetype(str(font_regular), 15)
font_small = ImageFont.truetype(str(font_regular), 13)

PAPER = (247, 244, 238, 255)
INK = (51, 39, 29, 255)
MUTED = (105, 91, 78, 255)
ORANGE = (225, 112, 44, 255)
TEAL = (39, 131, 132, 255)
PURPLE = (125, 81, 163, 255)
BLUE = (56, 107, 171, 255)
PINK = (218, 83, 124, 255)
GOLD = (184, 137, 28, 255)

landmarks = {
    "ear_left_tip": [318, 87],
    "ear_left_pivot": [353, 201],
    "ear_right_tip": [608, 159],
    "ear_right_pivot": [551, 225],
    "eye_left": [391, 301],
    "eye_right": [520, 313],
    "nose": [445, 345],
    "muzzle": [444, 376],
    "chin": [444, 422],
    "neck_pivot": [436, 423],
    "shoulder_left": [389, 432],
    "shoulder_right": [493, 432],
    "hip": [464, 716],
    "paw_left_hind": [293, 832],
    "paw_left_front": [328, 838],
    "paw_right_front": [417, 842],
    "paw_right_hind": [524, 835],
    "tail_root": [648, 779],
}
tail_chain = [[648, 779], [695, 790], [744, 804], [760, 832], [747, 862], [716, 885], [649, 902], [554, 913]]

head_top = landmarks["ear_left_tip"][1]
chin_y = landmarks["chin"][1]
paw_ground_y = round(sum(landmarks[f"paw_{name}"][1] for name in ("left_hind", "left_front", "right_front", "right_hind")) / 4)
head_with_ears_height = chin_y - head_top
paw_supported_height = paw_ground_y - head_top
head_ratio = round(head_with_ears_height / paw_supported_height, 4)
eye_distance = round(math.dist(landmarks["eye_left"], landmarks["eye_right"]), 1)
eye_rise = landmarks["eye_left"][1] - landmarks["eye_right"][1]
safe_margin_min = min(alpha_bbox[0], alpha_bbox[1], master.width - alpha_bbox[2], master.height - alpha_bbox[3])

contract = {
    "schema_version": 1,
    "character": "FishCat A",
    "pose": "sit",
    "status": "visual identity locked; animation layers pending production redraw",
    "coordinate_space": {
        "canvas": [1024, 1024],
        "origin": "top-left",
        "units": "pixels",
    },
    "source": {
        "master": "final/a-sit.png",
        "alpha_bbox": list(alpha_bbox),
        "sha256": hashlib.sha256(MASTER.read_bytes()).hexdigest(),
    },
    "measurements": {
        "alpha_width": alpha_bbox[2] - alpha_bbox[0],
        "alpha_height": alpha_bbox[3] - alpha_bbox[1],
        "safe_margin_min": safe_margin_min,
        "head_top": head_top,
        "chin_y": chin_y,
        "head_with_ears_height": head_with_ears_height,
        "paw_ground_y": paw_ground_y,
        "paw_supported_height": paw_supported_height,
        "head_to_paw_supported_height": head_ratio,
        "eye_distance": eye_distance,
        "eye_vertical_offset": eye_rise,
    },
    "landmarks": {key: {"x": value[0], "y": value[1]} for key, value in landmarks.items()},
    "tail_spline": [{"x": point[0], "y": point[1]} for point in tail_chain],
    "motion_groups": [
        {"id": "rig_root", "z": 0, "pivot": [430, 824], "purpose": "whole-character placement and breathing origin"},
        {"id": "tail_back", "z": 10, "pivot": landmarks["tail_root"], "purpose": "tail root and section hidden behind the torso"},
        {"id": "hind_legs", "z": 20, "pivot": landmarks["hip"], "purpose": "rear haunches and two hind paws"},
        {"id": "torso", "z": 30, "pivot": landmarks["neck_pivot"], "purpose": "adult sitting body and chest fur"},
        {"id": "tail_front", "z": 35, "pivot": landmarks["tail_root"], "purpose": "visible tail wrap and slow wag"},
        {"id": "front_legs", "z": 40, "pivot": [441, 612], "purpose": "vertical forelegs and independent paw lifts"},
        {"id": "ears", "z": 50, "pivot": [353, 201, 551, 225], "purpose": "two ear rotation groups with separate pivots"},
        {"id": "head", "z": 60, "pivot": landmarks["neck_pivot"], "purpose": "head tilt, nod and turn-back transitions"},
        {"id": "muzzle", "z": 70, "pivot": landmarks["muzzle"], "purpose": "short cat muzzle and whisker pads"},
        {"id": "eyes", "z": 80, "pivot": [391, 301, 520, 313], "purpose": "iris and highlight motion with independent pivots"},
        {"id": "eyelids", "z": 90, "pivot": landmarks["muzzle"], "purpose": "open, blink, squint, content and sleep states"},
    ],
    "motion_notes": {
        "head_rotation_degrees": [-6, 6],
        "ear_rotation_degrees": [-12, 12],
        "tail_wag_hz": [0.6, 1.6],
        "tail_wag_px_at_96": [2, 4],
        "preserve": ["eye distance", "nose height", "chin-to-neck gap", "paw footprint", "tail root"],
    },
}
LOCK_JSON.write_text(json.dumps(contract, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

sheet = Image.new("RGBA", (1440, 1024), PAPER)
cat_bg = Image.new("RGBA", (1024, 1024), PAPER)
cat_bg.alpha_composite(master)
sheet.alpha_composite(cat_bg, (0, 0))
draw = ImageDraw.Draw(sheet, "RGBA")

def dashed(draw, start, end, fill, width=2, dash=9, gap=7):
    x1, y1 = start
    x2, y2 = end
    distance = math.hypot(x2 - x1, y2 - y1)
    if distance == 0:
        return
    dx = (x2 - x1) / distance
    dy = (y2 - y1) / distance
    offset = 0.0
    while offset < distance:
        finish = min(offset + dash, distance)
        draw.line((x1 + dx * offset, y1 + dy * offset, x1 + dx * finish, y1 + dy * finish), fill=fill, width=width)
        offset += dash + gap

def marker(draw, point, color, radius=7):
    x, y = point
    draw.ellipse((x - radius - 3, y - radius - 3, x + radius + 3, y + radius + 3), fill=(255, 255, 255, 220), outline=color, width=2)
    draw.ellipse((x - radius, y - radius, x + radius, y + radius), fill=color)

def label(draw, point, text, color, offset=(12, -24)):
    x, y = point
    tx, ty = x + offset[0], y + offset[1]
    box = draw.textbbox((tx, ty), text, font=font_small)
    pad = 4
    draw.rounded_rectangle((box[0] - pad, box[1] - pad, box[2] + pad, box[3] + pad), radius=4, fill=(255, 255, 255, 225))
    draw.text((tx, ty), text, font=font_small, fill=color)

def pivot(draw, point, color, radius=11):
    x, y = point
    draw.ellipse((x - radius, y - radius, x + radius, y + radius), fill=(255, 255, 255, 235), outline=color, width=3)
    draw.line((x - 6, y, x + 6, y), fill=color, width=2)
    draw.line((x, y - 6, x, y + 6), fill=color, width=2)

# Structural boxes and bands.
draw.rounded_rectangle((263, 86, 611, 423), radius=12, outline=ORANGE, width=3)
draw.rounded_rectangle((253, 423, 652, 846), radius=12, outline=TEAL, width=3)
draw.rounded_rectangle((548, 747, 772, 939), radius=12, outline=PURPLE, width=3)
draw.text((268, 94), "HEAD + EARS", font=font_section, fill=ORANGE)
draw.text((258, 430), "ADULT SIT BODY", font=font_section, fill=TEAL)
draw.text((555, 756), "TAIL GROUP", font=font_section, fill=PURPLE)
dashed(draw, (430, 180), (430, 850), (102, 82, 63, 165), width=2, dash=12, gap=8)
dashed(draw, (250, paw_ground_y), (770, paw_ground_y), (39, 131, 132, 170), width=2)
label(draw, (612, paw_ground_y), "PAW GROUND", TEAL, offset=(12, -10))

# Key widths.
dashed(draw, (263, 335), (573, 335), GOLD, width=2, dash=7, gap=5)
label(draw, (285, 335), "FACE WIDTH", GOLD, offset=(-8, 10))
dashed(draw, (294, 470), (607, 470), BLUE, width=2, dash=7, gap=5)
label(draw, (300, 470), "SHOULDER WIDTH", BLUE, offset=(0, 8))

# Tail guide.
draw.line([tuple(point) for point in tail_chain], fill=(255, 255, 255, 230), width=8, joint="curve")
draw.line([tuple(point) for point in tail_chain], fill=PURPLE, width=3, joint="curve")
for point in tail_chain[1:-1]:
    draw.ellipse((point[0] - 4, point[1] - 4, point[0] + 4, point[1] + 4), fill=(255, 255, 255, 255), outline=PURPLE, width=2)

# Facial landmarks.
for key in ("eye_left", "eye_right"):
    marker(draw, landmarks[key], (36, 112, 73, 255), radius=7)
marker(draw, landmarks["nose"], PINK, radius=6)
marker(draw, landmarks["muzzle"], GOLD, radius=5)
marker(draw, landmarks["chin"], ORANGE, radius=5)
label(draw, landmarks["eye_left"], "EYE L", (36, 112, 73, 255), offset=(-33, -34))
label(draw, landmarks["eye_right"], "EYE R", (36, 112, 73, 255), offset=(9, -34))
label(draw, landmarks["nose"], "NOSE", PINK, offset=(10, 5))
label(draw, landmarks["chin"], "CHIN", ORANGE, offset=(11, 6))

# Motion pivots.
for key, color, text in (
    ("ear_left_pivot", ORANGE, "EAR L"),
    ("ear_right_pivot", ORANGE, "EAR R"),
    ("neck_pivot", ORANGE, "HEAD PIVOT"),
    ("shoulder_left", BLUE, "FORELEG L"),
    ("shoulder_right", BLUE, "FORELEG R"),
    ("hip", TEAL, "HIP"),
    ("tail_root", PURPLE, "TAIL ROOT"),
):
    pivot(draw, landmarks[key], color)
    label(draw, landmarks[key], text, color)

# Four paw contacts.
for index, key in enumerate(("paw_left_hind", "paw_left_front", "paw_right_front", "paw_right_hind"), start=1):
    marker(draw, landmarks[key], TEAL, radius=5)
    label(draw, landmarks[key], f"P{index}", TEAL, offset=(-8, 9))

# Right-side production panel.
panel_x = 1024
draw.rectangle((panel_x, 0, 1439, 1023), fill=(252, 250, 246, 255))
draw.line((panel_x, 0, panel_x, 1023), fill=(218, 209, 198, 255), width=2)
draw.text((1054, 42), "SIT RIG LOCK v1", font=font_title, fill=INK)
draw.text((1054, 84), "Identity and proportions from the selected master", font=font_label, fill=MUTED)
draw.line((1054, 116, 1408, 116), fill=(222, 213, 202, 255), width=1)

metrics = [
    ("Canvas", "1024 x 1024 RGBA"),
    ("Alpha bounds", "(253, 86, 771, 938)"),
    ("Safe margin", f"{safe_margin_min} px minimum"),
    ("Head + ears", f"{head_with_ears_height} px high"),
    ("Eye distance", f"{eye_distance} px"),
    ("Paw ground", f"y = {paw_ground_y}"),
    ("Head / body", f"{head_ratio * 100:.1f}%"),
]
y = 140
for key, value in metrics:
    draw.text((1054, y), key.upper(), font=font_small, fill=MUTED)
    draw.text((1190, y - 2), value, font=font_label, fill=INK)
    y += 32

draw.text((1054, 398), "MOTION GROUPS", font=font_section, fill=INK)
groups = [
    ("01", "rig_root", "Canvas placement + whole-body breath"),
    ("02", "tail_back", "Root segment behind the torso"),
    ("03", "hind_legs", "Rear haunches + hind paws"),
    ("04", "torso", "Sitting body + chest fur"),
    ("05", "tail_front", "Visible tail wrap + slow wag"),
    ("06", "front_legs", "Vertical forelegs + paw lifts"),
    ("07", "ears", "Independent ear rotations"),
    ("08", "head", "Tilt, nod and turn-back"),
    ("09", "muzzle", "Muzzle + whisker pads"),
    ("10", "eyes", "Irises + highlights"),
    ("11", "eyelids", "Blink, squint, content, sleep"),
]
y = 432
for number, name, purpose in groups:
    draw.rounded_rectangle((1054, y - 3, 1080, y + 18), radius=5, fill=(242, 234, 224, 255))
    draw.text((1059, y - 1), number, font=font_small, fill=MUTED)
    draw.text((1092, y - 2), name, font=font_label, fill=INK)
    draw.text((1092, y + 16), purpose, font=font_small, fill=MUTED)
    y += 47

draw.line((1054, 958, 1408, 958), fill=(222, 213, 202, 255), width=1)
draw.text((1054, 972), "LOCK: eyes, nose, chin, paw footprint and tail root", font=font_small, fill=TEAL)
draw.text((1054, 992), "Redraw must preserve the selected face before adding poses.", font=font_small, fill=MUTED)

sheet.convert("RGB").save(LOCK_PNG, optimize=True)
print("lock", LOCK_PNG)
print("contract", LOCK_JSON)
print("alpha_bbox", alpha_bbox)
print("head_ratio", head_ratio)
print("safe_margin_min", safe_margin_min)
print("sha256_lock", hashlib.sha256(LOCK_PNG.read_bytes()).hexdigest())
print("sha256_contract", hashlib.sha256(LOCK_JSON.read_bytes()).hexdigest())