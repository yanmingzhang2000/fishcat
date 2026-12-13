import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { spawn } from "node:child_process";

const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const SRC = path.join(HERE, "dy-ep1-sunday-v7.html");
const RENDER_HTML = path.join(HERE, "_render-sunday-v7.html");
const OUT_MP4 = path.join(HERE, "dy-ep1-sunday-v7.mp4");
const FPS = 30;
const DURATION_MS = 20000;
const SAMPLE_RATE = 48000;

const browserCandidates = [
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
];
const browser = browserCandidates.find((p) => fs.existsSync(p));
if (!browser) throw new Error("Edge/Chrome not found");

const original = fs.readFileSync(SRC, "utf-8").replace(/\r\n/g, "\n");
const mainScript = '<script>\n"use strict";';
if (!original.includes(mainScript)) throw new Error("main script marker not found");

const renderPreamble = `<script>
(function () {
  let virt = 0;
  performance.now = function () { return virt; };
  window.__setVirtNow = function (t) { virt = t; };
  window.requestAnimationFrame = function () { return 0; };
})();
</script>
`;

const muxerSrc = fs.readFileSync(
  path.join(HERE, "..", "..", "..", "node_modules", "mp4-muxer", "build", "mp4-muxer.mjs"),
  "utf-8"
).replace(/export\s*\{[^}]*\}\s*;/gs, "");

let renderHtml = original.replace(
  mainScript,
  renderPreamble + mainScript + '\n// render mode: virtual clock and manual frame stepping'
);

renderHtml = renderHtml.replace("</body>", `<script type="module">
const params = new URLSearchParams(location.search);
if (params.get("render") !== "1") throw new Error("not render mode");
console.log("[boot] render module");

const FPS = 30;
const DURATION_MS = 20000;
const SAMPLE_RATE = 48000;

${muxerSrc}

const cv = document.getElementById("scene");
const target = new ArrayBufferTarget();
const muxer = new Muxer({
  target,
  fastStart: "in-memory",
  video: { codec: "avc", width: cv.width, height: cv.height, frameRate: FPS },
  audio: { codec: "aac", numberOfChannels: 1, sampleRate: SAMPLE_RATE },
  firstTimestampBehavior: "offset",
});

window.onerror = (message, source, line, col, error) => {
  console.error("[render-error]", message, error && error.stack || "");
};
window.onunhandledrejection = (event) => {
  console.error("[render-rejection]", event.reason && event.reason.stack || event.reason);
};

function mulberry32(seed) {
  return function () {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function synthAudio() {
  const n = Math.floor(DURATION_MS / 1000 * SAMPLE_RATE);
  const out = new Float32Array(n);
  const rng = mulberry32(20261213);

  function addTone(at, dur, fromHz, toHz, gain, type = "sine", attack = 0.012) {
    const start = Math.max(0, Math.floor(at * SAMPLE_RATE));
    const end = Math.min(n, start + Math.floor(dur * SAMPLE_RATE));
    let phase = 0;
    for (let i = start; i < end; i++) {
      const t = (i - start) / SAMPLE_RATE;
      const p = (i - start) / Math.max(1, end - start);
      const hz = fromHz * Math.pow(toHz / fromHz, p);
      phase += 2 * Math.PI * hz / SAMPLE_RATE;
      let wave;
      if (type === "triangle") wave = 2 / Math.PI * Math.asin(Math.sin(phase));
      else wave = Math.sin(phase);
      const env = Math.min(1, t / attack) * Math.pow(1 - p, 1.35);
      out[i] += wave * gain * env;
    }
  }

  function addSoftNoise(at, dur, gain, cutoff = 900) {
    const start = Math.max(0, Math.floor(at * SAMPLE_RATE));
    const end = Math.min(n, start + Math.floor(dur * SAMPLE_RATE));
    let lp = 0;
    const alpha = Math.min(0.95, 2 * Math.PI * cutoff / SAMPLE_RATE);
    for (let i = start; i < end; i++) {
      const p = (i - start) / Math.max(1, end - start);
      const white = rng() * 2 - 1;
      lp += (white - lp) * alpha;
      const env = Math.sin(Math.PI * Math.min(1, p * 1.08)) * Math.pow(1 - p, 0.45);
      out[i] += lp * gain * env;
    }
  }

  // Very quiet room tone, then the same six cues used by the HTML player.
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    const fade = Math.min(1, t / 0.8) * Math.min(1, (20 - t) / 0.8);
    out[i] += (Math.sin(2 * Math.PI * 55 * t) * 0.0017 + Math.sin(2 * Math.PI * 110 * t) * 0.0008) * fade;
  }
  addSoftNoise(0.45, 0.08, 0.030, 2200);
  addTone(2.60, 0.14, 660, 980, 0.060);
  addTone(2.69, 0.18, 880, 1120, 0.038);
  addSoftNoise(3.01, 0.45, 0.055, 620);
  addTone(4.42, 0.22, 420, 720, 0.047, "triangle", 0.018);
  addTone(4.57, 0.28, 610, 390, 0.036, "triangle", 0.018);
  addTone(8.35, 0.80, 72, 72, 0.012, "sine", 0.04);
  addTone(17.90, 0.22, 520, 880, 0.046, "sine", 0.012);

  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  if (peak > 0.82) {
    const scale = 0.82 / peak;
    for (let i = 0; i < n; i++) out[i] *= scale;
  }
  return out;
}

console.log("[boot] fonts waiting");
await document.fonts.ready;
console.log("[boot] fonts ready");

const audioEncoder = new AudioEncoder({
  output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
  error: (e) => console.error("[audio-encoder]", e),
});
const audioConfig = {
  codec: "mp4a.40.2",
  sampleRate: SAMPLE_RATE,
  numberOfChannels: 1,
  bitrate: 128000,
};
console.log("[boot] checking audio");
const audioSupport = await AudioEncoder.isConfigSupported(audioConfig);
console.log("[boot] audio support", audioSupport.supported);
if (!audioSupport.supported) throw new Error("AAC audio encoding is not supported");
audioEncoder.configure(audioConfig);

const pcm = synthAudio();
const audioBlock = 1024;
for (let offset = 0; offset < pcm.length; offset += audioBlock) {
  const chunk = pcm.slice(offset, Math.min(pcm.length, offset + audioBlock));
  const data = new AudioData({
    format: "f32-planar",
    sampleRate: SAMPLE_RATE,
    numberOfFrames: chunk.length,
    numberOfChannels: 1,
    timestamp: Math.round(offset * 1e6 / SAMPLE_RATE),
    data: chunk,
  });
  audioEncoder.encode(data);
  data.close();
  if (audioEncoder.encodeQueueSize > 16) await new Promise((r) => setTimeout(r, 0));
}
await audioEncoder.flush();
audioEncoder.close();

const videoEncoder = new VideoEncoder({
  output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
  error: (e) => console.error("[video-encoder]", e),
});
const videoConfig = {
  codec: "avc1.640028",
  width: cv.width,
  height: cv.height,
  bitrate: 7000000,
  framerate: FPS,
};
console.log("[boot] checking video");
const videoSupport = await VideoEncoder.isConfigSupported(videoConfig);
console.log("[boot] video support", videoSupport.supported);
if (!videoSupport.supported) throw new Error("H.264 video encoding is not supported");
videoEncoder.configure(videoConfig);

const frameCount = Math.round(DURATION_MS / 1000 * FPS);
const step = 1000 / FPS;
for (let i = 0; i < frameCount; i++) {
  window.__setVirtNow(i * step);
  frame();
  const vf = new VideoFrame(cv, {
    timestamp: Math.round(i * 1e6 / FPS),
    duration: Math.round(1e6 / FPS),
  });
  videoEncoder.encode(vf, { keyFrame: i % 60 === 0 });
  vf.close();
  if (i % 12 === 0) {
    console.log("[render]", i + "/" + frameCount);
    await new Promise((r) => setTimeout(r, 0));
  }
}
await videoEncoder.flush();
videoEncoder.close();
muxer.finalize();

const response = await fetch(params.get("save"), { method: "POST", body: target.buffer });
if (!response.ok) throw new Error("save failed: " + response.status);
console.log("[done]", target.buffer.byteLength);
</script>
</body>`);

fs.writeFileSync(RENDER_HTML, renderHtml, "utf-8");

let child;
let finished = false;
const server = http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "*");
  res.setHeader("Access-Control-Allow-Private-Network", "true");
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }
  if (req.method === "GET") {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(fs.readFileSync(RENDER_HTML));
    return;
  }
  if (req.method !== "POST") {
    res.statusCode = 405;
    res.end("GET or POST only");
    return;
  }
  const chunks = [];
  req.on("data", (chunk) => chunks.push(chunk));
  req.on("end", () => {
    const data = Buffer.concat(chunks);
    if (data.length < 100000) {
      res.statusCode = 400;
      res.end("file too small");
      return;
    }
    fs.writeFileSync(OUT_MP4 + ".part", data);
    fs.renameSync(OUT_MP4 + ".part", OUT_MP4);
    finished = true;
    res.end("ok");
    console.log("[saved]", OUT_MP4, (data.length / 1e6).toFixed(1) + " MB");
    setTimeout(() => {
      if (child) child.kill();
      server.close(() => process.exit(0));
    }, 500);
  });
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;
const url = "http://127.0.0.1:" + port
  + "/?render=1&clean=1&save=" + encodeURIComponent("http://127.0.0.1:" + port + "/save");
const profile = path.join(HERE, ".edge-sunday-v7-export-" + Date.now());

console.log("[..] exporting", DURATION_MS / 1000 + "s", FPS + "fps", "1080x1920");
child = spawn(browser, [
  "--headless=new",
  "--no-first-run",
  "--disable-extensions",
  "--disable-crash-reporter",
  "--disable-background-timer-throttling",
  "--disable-backgrounding-occluded-windows",
  "--disable-renderer-backgrounding",
  "--allow-file-access-from-files",
  "--enable-logging=stderr",
  "--v=0",
  "--user-data-dir=" + profile,
  url,
], { stdio: ["ignore", "pipe", "pipe"] });

child.stdout.on("data", (data) => process.stdout.write("[browser] " + data));
child.stderr.on("data", (data) => {
  for (const line of data.toString().split(/\r?\n/)) {
    if (/CONSOLE|boot|render|encoder|audio|video|error|unsupported|done|saved/i.test(line)) {
      console.log("[browser]", line);
    }
  }
});
child.on("exit", (code) => {
  if (!finished) {
    console.error("[browser-exit]", code);
    server.close(() => process.exit(2));
  }
});
setTimeout(() => {
  if (!finished) {
    console.error("[timeout] no video saved");
    child?.kill();
    server.close(() => process.exit(3));
  }
}, 180000);