# -*- coding: utf-8 -*-
"""生成《打工猫日记》第 1 集（周日晚八点）视频。

用法:
  python marketing/make_ep1_video.py            # 生成动画页 + 渲染出 xhs/diary-ep1.mp4
  python marketing/make_ep1_video.py --html-only # 只生成 marketing/dy-ep1.html（手动录屏用）
"""
import re
import sys
import threading
import time
import urllib.request
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "marketing" / "xhs-video.html"
OUT_HTML = ROOT / "marketing" / "dy-ep1.html"
RENDER_HTML = ROOT / "marketing" / "_render-ep1.html"
OUT_MP4 = ROOT / "xhs" / "diary-ep1.mp4"
FPS = 30
END_MS = 15000
LEAD_MS = 3000

# ---------------------------------------------------------------- 改造动画页
EDITS = [
    # 页面标题
    ("<title>FishCat 小红书视频 · 16s 竖屏</title>",
     "<title>打工猫日记 · 第 1 集 周日晚八点 · 15s 竖屏</title>"),
    # 总时长 16.5s -> 15s
    ("const LEAD = 3000, END = 16500;",
     "const LEAD = 3000, END = 15000;"),
    # 字幕时间轴（第 1 集脚本）
    ("""const SUBS = [
  [0, 2000, '我在工位养了一只猫'],
  [2000, 3500, '我一打字'],
  [3500, 5000, '它就凑过来看我'],
  [5000, 7000, '我一停手'],
  [7000, 9000, '摸摸还会脸红'],
  [9000, 11000, '投喂、跳舞、睡觉，它都会'],
  [11000, 13400, '今天的班就上到这里，下班咯！'],
  [13400, 16500, '你也想养一只吗？\\n评论区扣「想摸鱼」，试玩在主页']
];""",
     """const SUBS = [
  [0, 2000, '周日晚 21:00，我的铲屎官开始叹气'],
  [2000, 5000, '我知道，他明天不想上班'],
  [5000, 9000, '没关系，摸摸我会脸红\\n专治周一焦虑'],
  [9000, 13000, '它先睡了，你也早点睡'],
  [13000, 15000, '想养一只的，看主页👀']
];"""),
    # 打字段只到 1.6s（0-2s 钩子：边打字边叹气）
    ("const typing = mm >= 0 && mm < 5000;",
     "const typing = mm >= 0 && mm < 1600;"),
    # 探头提前：0.3-1.6s
    ("""    if (mm >= 650 && mm < 2100) {
      const riseK = easeIO(Math.min(1, (mm - 650) / 750));""",
     """    if (mm >= 300 && mm < 1600) {
      const riseK = easeIO(Math.min(1, (mm - 300) / 750));"""),
    # 2s 停手 -> 猫从键盘右侧走出
    ("""    if (mm >= 2100 && mm < 2700) walkX = CX + KB_W / 2 + 46 * S2;
    else if (mm >= 2700 && mm < 4200) {
      const walkK = easeIO((mm - 2700) / 1500);""",
     """    if (mm >= 1600 && mm < 2200) walkX = CX + KB_W / 2 + 46 * S2;
    else if (mm >= 2200 && mm < 3600) {
      const walkK = easeIO((mm - 2200) / 1400);"""),
    # 趴下时间改为 9.2-9.8s（摸完就睡），删掉起身阶段
    ("""    if (mm >= 5700 && mm < 6300) {
      const k = easeIO((mm - 5700) / 600);
      sitAlpha = 1 - k; lieAlpha = k; lieY = BASE_Y - 5 + 10 * k;
    } else if (mm >= 6300 && mm < 6900) {
      sitAlpha = 0; lieAlpha = 1; lieY = BASE_Y + 5;
    } else if (mm >= 6900 && mm < 7500) {
      const k = easeIO((mm - 6900) / 600);
      sitAlpha = k; lieAlpha = 1 - k; lieY = BASE_Y + 5 - 10 * k;
    }
    if (mm >= 7500) { sitAlpha = 1; lieAlpha = 0; }""",
     """    if (mm >= 9200 && mm < 9800) {
      const k = easeIO((mm - 9200) / 600);
      sitAlpha = 1 - k; lieAlpha = k; lieY = BASE_Y - 5 + 10 * k;
    } else if (mm >= 9800) {
      sitAlpha = 0; lieAlpha = 1; lieY = BASE_Y + 5;
    }"""),
    # 摸摸脸红改为 5.3-9.0s
    ("    if (mm >= 7700 && mm < 9100) { blush = true; happyEyes = true; }",
     "    if (mm >= 5300 && mm < 9000) { blush = true; happyEyes = true; }"),
    # 删除互动小合集（第 1 集不用）
    ("""    // --- 互动小合集（9-11s）：投喂 → 跳舞 → 睡觉 ---
    if (mm >= 9000 && mm < 9660) { vignette = 'eat'; chipText = '投喂'; }
    else if (mm >= 9660 && mm < 10330) { vignette = 'dance'; chipText = '跳舞'; }
    else if (mm >= 10330 && mm < 11000) { vignette = 'sleep'; chipText = '睡觉'; }""",
     "    // （第 1 集无互动小合集）"),
    # CTA 提前到 12.8s
    ("    // --- CTA ---\n    if (mm >= 11000) {",
     "    // --- CTA ---\n    if (mm >= 12800) {"),
    # 前排的猫：跳出来 / 摸摸 / 趴下 + Zzz
    ("""    // 5. 前排的猫：跳出来坐下 / 趴下 / 互动 / CTA
    if (mm >= 4200) {
      if (vignette === 'eat') {
        drawEatCat({ x: CX - 30, y: BASE_Y - 5, skin: MAIN_SKIN });
        drawBowl(CX + 92, BASE_Y - 2, MAIN_SKIN);
      } else if (vignette === 'dance') {
        drawDanceCat({ x: CX, y: BASE_Y - 5, skin: MAIN_SKIN });
      } else if (vignette === 'sleep') {
        drawLieCat({ x: CX, y: BASE_Y - 5, skin: MAIN_SKIN });
        ctx.fillStyle = 'rgba(255,255,255,.85)';
        ctx.font = 'bold 44px "Microsoft YaHei"'; ctx.textAlign = 'center';
        ctx.fillText('Z z z', CX + 120, BASE_Y - 170 - (now / 300 % 20));
      } else {
        if (mm >= 13400) {
          // 下班彩蛋：猫挥挥手走出画面
          const wk = easeIO(Math.min(1, (mm - 13400) / 2600));
          const wx = CX + (W + 320 - CX) * wk;
          const step = Math.abs(Math.sin(mm / 140)) * 5 * S2;
          drawSitCat({ x: wx, y: BASE_Y - 5 - step, skin: MAIN_SKIN, eyes: 'happy', pawLift: Math.abs(Math.sin(now / 260)) * 2.4 });
        } else if (lieAlpha > 0) {
          ctx.globalAlpha = lieAlpha;
          drawLieCat({ x: CX, y: lieY, skin: MAIN_SKIN, blush });
          ctx.globalAlpha = 1;
        }
        if (mm < 13400 && sitAlpha > 0) {
          ctx.globalAlpha = sitAlpha;
          const hop = (mm >= 4200 && mm < 4500) ? Math.sin((mm - 4200) / 300 * Math.PI) * 14 * S2 : 0;
          drawSitCat({
            x: CX, y: BASE_Y - 5 - hop, skin: MAIN_SKIN,
            blink, eyes: happyEyes ? 'happy' : 'normal', blush, pawLift
          });
          ctx.globalAlpha = 1;
        }
      }
    }""",
     """    // 5. 前排的猫：跳出来坐下 / 摸摸 / 趴下睡觉
    if (mm >= 3900) {
      if (lieAlpha > 0) {
        ctx.globalAlpha = lieAlpha;
        drawLieCat({ x: CX, y: lieY, skin: MAIN_SKIN, blush });
        ctx.globalAlpha = 1;
      }
      if (sitAlpha > 0) {
        ctx.globalAlpha = sitAlpha;
        const hop = (mm >= 3900 && mm < 4200) ? Math.sin((mm - 3900) / 300 * Math.PI) * 14 * S2 : 0;
        drawSitCat({
          x: CX, y: BASE_Y - 5 - hop, skin: MAIN_SKIN,
          blink, eyes: happyEyes ? 'happy' : 'normal', blush, pawLift
        });
        ctx.globalAlpha = 1;
      }
      // Zzz：入睡后缓缓上升
      if (mm >= 10200) {
        ctx.font = 'bold 42px "Microsoft YaHei"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(255,255,255,.9)';
        for (let k = 0; k < 3; k++) {
          const ph = ((mm - 10200) / 1500 + k * .34) % 1;
          ctx.globalAlpha = .85 * (1 - ph);
          ctx.fillText('Z', CX + 120 + k * 30, BASE_Y - 200 - ph * 100);
        }
        ctx.globalAlpha = 1;
      }
    }"""),
    # 手：打字到 1.6s 后停住，5s 起换摸头手
    ("""    // 6. 手
    if (mm >= 300 && mm < 9200) {
      const ha = Math.min(1, (mm - 300) / 400);
      if (mm < 5000) {
        const bobL = Math.sin(now / 130) * 3.2 * S2;
        const bobR = Math.sin(now / 130 + Math.PI) * 3.2 * S2;
        drawHandImg(HAND.typingM, CX - 74 * S2, BASE_Y - 40 * S2 + 19 * S2 + bobL, -0.70, .075 * S2, ha, 1086, 810);
        drawHandImg(HAND.typing, CX + 74 * S2, BASE_Y - 40 * S2 + 19 * S2 + bobR, 0.35, .075 * S2, ha, 450, 810);
      } else if (mm >= 7400 && mm < 9300) {
        drawHandImg(HAND.typingM, CX - 74 * S2, BASE_Y - 40 * S2 + 19 * S2, -0.70, .075 * S2, ha, 1086, 810);
        petHandFrame(mm);
      } else {
        drawHandImg(HAND.typingM, CX - 74 * S2, BASE_Y - 40 * S2 + 19 * S2, -0.70, .075 * S2, ha, 1086, 810);
        drawHandImg(HAND.typing, CX + 74 * S2, BASE_Y - 40 * S2 + 19 * S2, 0.35, .075 * S2, ha, 450, 810);
      }
    }""",
     """    // 6. 手
    if (mm >= 300 && mm < 9300) {
      const ha = Math.min(1, (mm - 300) / 400);
      if (mm < 5000) {
        const bobL = typing ? Math.sin(now / 130) * 3.2 * S2 : 0;
        const bobR = typing ? Math.sin(now / 130 + Math.PI) * 3.2 * S2 : 0;
        drawHandImg(HAND.typingM, CX - 74 * S2, BASE_Y - 40 * S2 + 19 * S2 + bobL, -0.70, .075 * S2, ha, 1086, 810);
        drawHandImg(HAND.typing, CX + 74 * S2, BASE_Y - 40 * S2 + 19 * S2 + bobR, 0.35, .075 * S2, ha, 450, 810);
      } else {
        drawHandImg(HAND.typingM, CX - 74 * S2, BASE_Y - 40 * S2 + 19 * S2, -0.70, .075 * S2, ha, 1086, 810);
        petHandFrame(mm);
      }
    }"""),
    # 求摸摸气泡 5.4-6.6s
    ("    if (mm >= 7600 && mm < 8800) {",
     "    if (mm >= 5400 && mm < 6600) {"),
    # 叹气：从屏幕后飘出一缕"呼……"（插在显示器绘制之后）
    ("""    // 2. 显示器
    drawMonitor();""",
     """    // 2. 显示器
    drawMonitor();

    // 2.5 叹气：从屏幕后飘出一缕呼……
    if (mm >= 600 && mm < 2400) {
      const ph = (mm - 600) / 1800;
      ctx.globalAlpha = .85 * (1 - ph);
      ctx.fillStyle = 'rgba(255,255,255,.92)';
      ctx.font = 'bold 44px "Microsoft YaHei"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('呼……', CX + 200, monTop - 26 - ph * 80);
      ctx.globalAlpha = 1;
    }"""),
    # 摸头手时间轴 5.0-9.2s
    ("""  if (mm < 7800) {
    const p = easeIO((mm - 7400) / 400);""",
     """  if (mm < 5400) {
    const p = easeIO((mm - 5000) / 400);"""),
    ("""  } else if (mm < 8900) {
    const petT = mm - 7800;""",
     """  } else if (mm < 8800) {
    const petT = mm - 5400;"""),
    ("""  } else {
    const q = easeIO((mm - 8900) / 400);""",
     """  } else {
    const q = easeIO((mm - 8800) / 400);"""),
    # 角标 / CTA 副标
    ("ctx.fillText('摸鱼喵 FishCat', W - 44, 120);",
     "ctx.fillText('摸鱼喵 FishCat · 打工猫日记', W - 44, 120);"),
    ("ctx.fillText('6 套皮肤 · 3 档尺寸 · 便携版双击即用', CX, 1880);",
     "ctx.fillText('打工猫日记 · 每天 1 集 · 周日晚八点更新', CX, 1880);"),
]


def build_ep1_html() -> str:
    text = SRC.read_text(encoding="utf-8")
    for old, new in EDITS:
        if text.count(old) != 1:
            raise SystemExit(f"[FAIL] 替换目标出现 {text.count(old)} 次（应为 1）: {old[:60]!r}")
        text = text.replace(old, new)
    OUT_HTML.write_text(text, encoding="utf-8")
    print(f"[OK] {OUT_HTML.relative_to(ROOT)}")
    return text


# ---------------------------------------------------------------- 渲染页
SHIM = """<script>
(function () {
  if (location.search.indexOf('render=1') === -1) return;
  const realNow = performance.now.bind(performance);
  const t0 = realNow();
  let virt = 0;
  performance.now = function () { return t0 + virt; };
  window.__setVirtNow = function (t) { virt = t; };
  window.requestAnimationFrame = function () { return 0; };
})();
</script>
<script>
"use strict";"""

ENCODER = """<script type="module">
// ---- 内联 mp4-muxer（本地依赖，无网络请求） ----
__MUXER_SOURCE__
// ---- 逐帧确定性渲染 + H.264 编码 ----
const params = new URLSearchParams(location.search);
if (params.get('render') !== '1') throw new Error('not in render mode');

const FPS = __FPS__, END_MS = __END_MS__, LEAD_MS = __LEAD_MS__;
const totalFrames = Math.round(END_MS / 1000 * FPS);
const cv = document.getElementById('scene');

const target = new ArrayBufferTarget();
const muxer = new Muxer({
  target,
  video: { codec: 'avc', width: cv.width, height: cv.height, frameRate: FPS }
});
const encoder = new VideoEncoder({
  output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
  error: e => console.error('[encoder]', e)
});
encoder.configure({
  codec: 'avc1.640028', width: cv.width, height: cv.height,
  bitrate: 5_000_000, framerate: FPS
});

// 等像素手素材加载完成（最多 10s）
for (let i = 0; i < 200 && HAND.ready < 3; i++) await new Promise(r => setTimeout(r, 50));

const step = 1000 / FPS;
for (let i = 0; i < totalFrames; i++) {
  window.__setVirtNow(LEAD_MS + i * step);
  frame();
  const vf = new VideoFrame(cv, {
    timestamp: Math.round(i * 1e6 / FPS),
    duration: Math.round(1e6 / FPS)
  });
  encoder.encode(vf, { keyFrame: i % 90 === 0 });
  vf.close();
  if (i % 10 === 0) await new Promise(r => setTimeout(r, 0));
}
await encoder.flush();
muxer.finalize();
await fetch(params.get('save'), { method: 'POST', body: target.buffer });
console.log('[done]');
</script>
</body>"""


def strip_exports(src: str) -> str:
    src = re.sub(r"export\s*\{[^}]*\}\s*;", "", src)
    src = re.sub(r"^export\s+default\s+.*$", "", src, flags=re.M)
    return src


def build_render_html(ep1_html: str) -> None:
    muxer_src = strip_exports(
        (ROOT / "node_modules" / "mp4-muxer" / "build" / "mp4-muxer.mjs").read_text(encoding="utf-8")
    )
    main_script = '<script>\n"use strict";'
    assert ep1_html.count(main_script) == 1
    out = ep1_html.replace(main_script, SHIM, 1)
    assert out.count("</body>") == 1
    out = out.replace(
        "</body>",
        ENCODER.replace("__MUXER_SOURCE__", muxer_src)
               .replace("__FPS__", str(FPS))
               .replace("__END_MS__", str(END_MS))
               .replace("__LEAD_MS__", str(LEAD_MS)),
        1,
    )
    RENDER_HTML.write_text(out, encoding="utf-8")
    print(f"[OK] {RENDER_HTML.relative_to(ROOT)}")


# ---------------------------------------------------------------- 本地接收服务器
class SaveHandler(BaseHTTPRequestHandler):
    def do_POST(self):
        length = int(self.headers.get("Content-Length", 0))
        data = self.rfile.read(length)
        OUT_MP4.write_bytes(data)
        print(f"[OK] 收到视频 {len(data) / 1e6:.1f} MB -> {OUT_MP4.relative_to(ROOT)}")
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b"ok")
        threading.Thread(target=self.server.shutdown, daemon=True).start()

    def log_message(self, *args):
        pass


def find_edge() -> str:
    for p in (
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    ):
        if Path(p).exists():
            return p
    raise SystemExit("[FAIL] 找不到 Edge/Chrome")


def render() -> None:
    import subprocess
    import tempfile

    server = HTTPServer(("127.0.0.1", 0), SaveHandler)
    port = server.server_address[1]
    threading.Thread(target=server.serve_forever, daemon=True).start()

    url = (
        RENDER_HTML.as_uri()
        + f"?render=1&save=http%3A%2F%2F127.0.0.1%3A{port}%2Fsave"
    )
    browser = find_edge()
    profile = tempfile.mkdtemp(prefix="fishcat-render-")
    print(f"[..] 启动无头浏览器渲染 {total_frames()} 帧 @ {FPS}fps ...")
    proc = subprocess.run(
        [browser,
         "--headless=new",
         "--allow-file-access-from-files",
         "--disable-extensions",
         "--no-first-run",
         "--disable-crash-reporter",
         f"--user-data-dir={profile}",
         "--virtual-time-budget=600000",
         url],
        capture_output=True, text=True, timeout=300,
    )
    (Path(profile) / "log.txt").write_text(proc.stdout + proc.stderr, encoding="utf-8")
    if OUT_MP4.exists() and OUT_MP4.stat().st_size > 100_000:
        size = OUT_MP4.stat().st_size / 1e6
        print(f"[OK] 渲染完成: {OUT_MP4} ({size:.1f} MB, {END_MS/1000:.1f}s @ {FPS}fps)")
    else:
        print("[FAIL] 未收到视频，浏览器输出见 profile log:", profile)
        print(proc.stdout[-2000:])
        print(proc.stderr[-2000:])
        sys.exit(1)


def total_frames() -> int:
    return round(END_MS / 1000 * FPS)


def main() -> None:
    ep1 = build_ep1_html()
    if "--html-only" in sys.argv:
        return
    build_render_html(ep1)
    render()


if __name__ == "__main__":
    main()
