from pathlib import Path
import shutil
from PIL import Image, ImageDraw

root = Path("prototypes/adopt-preview/spot")
(root / "fishcat_v5_recut.1024").mkdir(parents=True, exist_ok=True)
(root / "demomodel.1024").mkdir(parents=True, exist_ok=True)

im = Image.open("desktop/src/live2d-cat/model/fishcat_v5_recut.1024/texture_00.png").convert("RGBA")
draw = ImageDraw.Draw(im)
draw.ellipse((585, 235, 640, 300), fill=(12, 10, 14, 255))
im.save(root / "fishcat_v5_recut.1024" / "texture_00.png")
shutil.copy("desktop/src/live2d-cat/model/fishcat_v5_recut.moc3", root / "fishcat_v5_recut.moc3")
(root / "fishcat_v5_recut.model3.json").write_text(
    """{
  "Version": 3,
  "FileReferences": {
    "Moc": "fishcat_v5_recut.moc3",
    "Textures": ["fishcat_v5_recut.1024/texture_00.png"]
  }
}
""",
    encoding="utf-8",
)

face = Image.open("desktop/src/typing-cat/models/orange/demomodel.1024/texture_00.png").convert("RGBA")
draw = ImageDraw.Draw(face)
draw.ellipse((300, 95, 355, 150), fill=(12, 10, 14, 255))
face.save(root / "demomodel.1024" / "texture_00.png")
src = Path("desktop/src/typing-cat/models/orange/demomodel.1024")
for name in ("texture_01.png", "texture_02.png"):
    shutil.copy(src / name, root / "demomodel.1024" / name)
shutil.copy("desktop/src/typing-cat/models/orange/demomodel.moc3", root / "demomodel.moc3")
(root / "cat.model3.json").write_text(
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
print("spot ready")
