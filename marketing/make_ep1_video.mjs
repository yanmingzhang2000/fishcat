// 生成《打工猫日记》第 1 集：改编动画页 -> 无头浏览器逐帧渲染 -> mp4
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { spawn } from "node:child_process";

const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const ROOT = path.join(HERE, "..");
const SRC = path.join(HERE, "xhs-video.html");
const OUT_HTML = path.join(HERE, "dy-ep1.html");
const RENDER_HTML = path.join(HERE, "_render-ep1.html");
const OUT_MP4 = path.join(ROOT, "xhs", "diary-ep1.mp4");

const EDITS = [
  ["<title>FishCat 小红书视频 · 16s 竖屏</title>",
   "<title>打工猫日记 · 第 1 集 周日晚九点 · 15s 竖屏</title>"],
  ["const LEAD = 3000, END = 16500;", "const LEAD = 3000, END = 15000;"],
  [`const SUBS = [
  [0, 2000, '周日晚 21:00，我的铲屎官开始叹气'],
  [2000, 5000, '我识趣地凑过去，没劝他辞职'],
  [5000, 9000, '他只摸了摸我，什么也没说'],
  [9000, 12200, '它先睡了，你也早点睡'],
  [12200, 13800, '明天，我再陪他摸鱼'],
  [13800, 15000, '想养一只的，看主页👀']
];`,
   `const SUBS = [
  [0, 2000, '周日晚 21:00，我的铲屎官开始叹气'],
  [2000, 5000, '我识趣地凑过去，没劝他辞职'],
  [5000, 9000, '他只摸了摸我，什么也没说'],
  [9000, 12200, '它先睡了，你也早点睡'],
  [12200, 13800, '明天，我再陪他摸鱼'],
  [13800, 15000, '想养一只的，看主页👀']
];`],
  [`    // --- 互动小合集（9-11s）：投喂 → 跳舞 → 睡觉 ---
    if (mm >= 9000 && mm < 9660) { vignette = 'eat'; chipText = '投喂'; }
    else if (mm >= 9660 && mm < 10330) { vignette = 'dance'; chipText = '跳舞'; }
    else if (mm >= 10330 && mm < 11000) { vignette = 'sleep'; chipText = '睡觉'; }`,
   "    // （第 1 集无互动小合集）"],
  [`    // 5. 前排的猫：跳出来坐下 / 趴下 / 互动 / CTA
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
    }`,
   `    // 5. 前排的猫：跳出来坐下 / 摸摸 / 趴下睡觉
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
    }`],
  ["const typing = mm >= 0 && mm < 5000;", "const typing = mm >= 0 && mm < 1600;"],
  [`    if (mm >= 650 && mm < 2100) {
      const riseK = easeIO(Math.min(1, (mm - 650) / 750));`,
   `    if (mm >= 300 && mm < 1600) {
      const riseK = easeIO(Math.min(1, (mm - 300) / 750));`],
  [`    if (mm >= 2100 && mm < 2700) walkX = CX + KB_W / 2 + 46 * S2;
    else if (mm >= 2700 && mm < 4200) {
      const walkK = easeIO((mm - 2700) / 1500);`,
   `    if (mm >= 1600 && mm < 2200) walkX = CX + KB_W / 2 + 46 * S2;
    else if (mm >= 2200 && mm < 3600) {
      const walkK = easeIO((mm - 2200) / 1400);`],
  [`    if (mm >= 5700 && mm < 6300) {
      const k = easeIO((mm - 5700) / 600);
      sitAlpha = 1 - k; lieAlpha = k; lieY = BASE_Y - 5 + 10 * k;
    } else if (mm >= 6300 && mm < 6900) {
      sitAlpha = 0; lieAlpha = 1; lieY = BASE_Y + 5;
    } else if (mm >= 6900 && mm < 7500) {
      const k = easeIO((mm - 6900) / 600);
      sitAlpha = k; lieAlpha = 1 - k; lieY = BASE_Y + 5 - 10 * k;
    }`,
   `    if (mm >= 9200 && mm < 9800) {
      const k = easeIO((mm - 9200) / 600);
      sitAlpha = 1 - k; lieAlpha = k; lieY = BASE_Y - 5 + 10 * k;
    }`],
  ["    if (mm >= 7700 && mm < 9100) { blush = true; happyEyes = true; }",
   "    if (mm >= 5300 && mm < 9000) { blush = true; happyEyes = true; }"],
  [`    // 6. 手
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
    }`,
   `    // 6. 手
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
    }`],
  [`  if (mm < 7800) {
    const p = easeIO((mm - 7400) / 400);`,
   `  if (mm < 5400) {
    const p = easeIO((mm - 5000) / 400);`],
  [`  } else if (mm < 8900) {
    const petT = mm - 7800;`,
   `  } else if (mm < 8800) {
    const petT = mm - 5400;`],
  [`  } else {
    const q = easeIO((mm - 8900) / 400);`,
   `  } else {
    const q = easeIO((mm - 8800) / 400);`],
  ["    if (mm >= 7600 && mm < 8800) {", "    if (mm >= 5400 && mm < 6600) {"],
  [`    // 2. 显示器
    drawMonitor();`,
   `    // 2. 显示器
    drawMonitor();

    // 2.5 叹气：从屏幕后飘出一缕呼……
    if (mm >= 600 && mm < 2400) {
      const ph = (mm - 600) / 1800;
      ctx.globalAlpha = .85 * (1 - ph);
      ctx.fillStyle = 'rgba(255,255,255,.92)';
      ctx.font = 'bold 44px "Microsoft YaHei"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('呼……', CX + 200, monTop - 26 - ph * 80);
      ctx.globalAlpha = 1;
    }`],
  ["ctx.fillText('摸鱼喵 FishCat', W - 44, 120);",
   "ctx.fillText('摸鱼喵 FishCat · 打工猫日记', W - 44, 120);"],
  ["ctx.fillText('6 套皮肤 · 3 档尺寸 · 便携版双击即用', CX, 1880);",
   "ctx.fillText('打工猫日记 · 每天 1 集 · 周日晚 21:00 更新', CX, 1880);"],
];

function applyEdits(text) {
  for (const [oldStr, newStr] of EDITS) {
    const n = text.split(oldStr).length - 1;
    if (n !== 1) {
      const idx = text.indexOf(oldStr.slice(0, 40));
      let detail = idx >= 0 ? ` idx=${idx}` : " (prefix not found)";
      throw new Error(`edit target found ${n} times.${detail} old=${JSON.stringify(oldStr.slice(0, 80))}`);
    }
    text = text.replace(oldStr, newStr);
  }
  return text;
}

function buildEp1Html() {
  return applyEdits(fs.readFileSync(SRC, "utf-8").replace(/\r\n/g, "\n"));
}

// ---------- 渲染页 ----------
function buildRenderHtml(ep1) {
  const muxerSrc = fs.readFileSync(path.join(ROOT, "node_modules", "mp4-muxer", "build", "mp4-muxer.mjs"), "utf-8")
    .replace(/export\s*\{[^}]*\}\s*;/gs, "");
  const mainScript = '<script>\n"use strict";';
  let out = ep1.replace(mainScript, `<${"script"}>
(function () {
  if (location.search.indexOf('render=1') === -1) return;
  const realNow = performance.now.bind(performance);
  const t0 = realNow();
  let virt = 0;
  performance.now = function () { return t0 + virt; };
  window.__setVirtNow = function (t) { virt = t; };
  window.requestAnimationFrame = function () { return 0; };
})();
</${"script"}>
` + mainScript);
  const encoder = `<${"script"} type="module">
const params = new URLSearchParams(location.search);
if (params.get('render') !== '1') throw new Error('not render mode');
${muxerSrc}
const FPS = ${FPS}, END_MS = ${END_MS}, LEAD_MS = ${LEAD_MS};
const cv = document.getElementById('scene');
const target = new ArrayBufferTarget();
const muxer = new Muxer({ target, fastStart: 'in-memory', video: { codec: 'avc', width: cv.width, height: cv.height, frameRate: FPS } });
const encoder = new VideoEncoder({
  output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
  error: e => console.error('[encoder]', e)
});
encoder.configure({ codec: 'avc1.640028', width: cv.width, height: cv.height, bitrate: 5000000, framerate: FPS });
for (let i = 0; i < 200 && HAND.ready < 3; i++) await new Promise(r => setTimeout(r, 50));
if (HAND.ready < 3) throw new Error('hand images failed to load');
const step = 1000 / FPS;
for (let i = 0; i < END_MS / 1000 * FPS; i++) {
  window.__setVirtNow(LEAD_MS + i * step);
  frame();
  const vf = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
  encoder.encode(vf, { keyFrame: i % 90 === 0 });
  vf.close();
  if (i % 10 === 0) await new Promise(r => setTimeout(r, 0));
}
await encoder.flush();
muxer.finalize();
await fetch(params.get('save'), { method: 'POST', body: target.buffer });
console.log('[done]');
</${"script"}>
</body>`;
  out = out.replace("</body>", encoder);
  fs.writeFileSync(RENDER_HTML, out, "utf-8");
  console.log("[OK] _render-ep1.html");
}

// ---------- 无头浏览器渲染 ----------
async function render() {
  const browser = findBrowser();
  let resolveDone;
  const done = new Promise(r => { resolveDone = r; });
  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on("data", c => chunks.push(c));
    req.on("end", () => {
      fs.writeFileSync(OUT_MP4, Buffer.concat(chunks));
      res.end("ok");
      resolveDone();
    });
  });
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const port = server.address().port;
  const fileUrl = "file:///" + path.resolve(RENDER_HTML).replace(/\\/g, "/")
    + "?render=1&save=" + encodeURIComponent("http://127.0.0.1:" + port + "/save");
  console.log("[..] headless render 450 frames @", FPS, "fps");
  const proc = spawn(browser, [
    "--headless=new",
    "--allow-file-access-from-files",
    "--no-first-run",
    "--disable-extensions",
    "--disable-crash-reporter",
    fileUrl,
  ]);
  proc.on("exit", async code => {
    if (fs.existsSync(OUT_MP4) && fs.statSync(OUT_MP4).size > 100000) {
      console.log("[OK] rendered:", OUT_MP4, (fs.statSync(OUT_MP4).size / 1e6).toFixed(1), "MB");
      process.exit(0);
    } else {
      console.error("[FAIL] browser exit code:", code);
      process.exit(1);
    }
  });
}

const FPS = 30, END_MS = 15000, LEAD_MS = 3000;

const htmlOnly = process.argv.includes("--html-only");

function findBrowser() {
  for (const p of [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  ]) if (fs.existsSync(p)) return p;
  throw new Error("Edge/Chrome not found");
}

const ep1 = buildEp1Html();
fs.writeFileSync(OUT_HTML, ep1, "utf-8");
buildRenderHtml(ep1);
if (!htmlOnly) await render();
