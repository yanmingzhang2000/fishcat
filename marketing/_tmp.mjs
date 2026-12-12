// 生成《打工猫日记》第 1 集（周日晚八点）并渲染 mp4
import fs from "node:fs";
import http from "node:http";
import { spawn } from "node:child_process";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const SRC = new URL("xhs-video.html", new URL(".", import.meta.url)).pathname.replace(/^\/([A-Za-z]:)/, "$1");
console.log("root:", ROOT);

const FPS = 30, END_MS = 15000, LEAD_MS = 3000;

const EDITS = [
  ["<title>FishCat 小红书视频 · 16s 竖屏</title>",
   "<title>打工猫日记 · 第 1 集 周日晚八点 · 15s 竖屏</title>"],
  ["const LEAD = 3000, END = 16500;", "const LEAD = 3000, END = 15000;"],
  [`const SUBS = [
  [0, 2000, '我在工位养了一只猫'],
  [2000, 3500, '我一打字'],
  [3500, 5000, '它就凑过来看我'],
  [5000, 7000, '我一停手'],
  [7000, 9000, '摸摸还会脸红'],
  [9000, 11000, '投喂、跳舞、睡觉，它都会'],
  [11000, 13400, '今天的班就上到这里，下班咯！'],
  [13400, 16500, '你也想养一只吗？\n评论区扣「想摸鱼」，试玩在主页']
];`,
   `const SUBS = [
  [0, 2000, '周日晚 21:00，我的铲屎官开始叹气'],
  [2000, 5000, '我知道，他明天不想上班'],
  [5000, 9000, '没关系，摸摸我会脸红\n专治周一焦虑'],
  [9000, 13000, '它先睡了，你也早点睡'],
  [13000, 15000, '想养一只的，看主页👀']
];`],
  [`    // --- 互动小合集（9-11s）：投喂 → 跳舞 → 睡觉 ---
    if (mm >= 9000 && mm < 9660) { vignette = 'eat'; chipText = '投喂'; }
    else if (mm >= 9660 && mm < 10330) { vignette = 'dance'; chipText = '跳舞'; }
    else if (mm >= 10330 && mm < 11000) { vignette = 'sleep'; chipText = '睡觉'; }`,
   "    // （第 1 集无互动小合集）"],
  [`    if (mm >= 5700 && mm < 6300) {
      const k = easeIO((mm - 5700) / 600);
      sitAlpha = 1 - k; lieAlpha = k; lieY = BASE_Y - 5 + 10 * k;
    } else if (mm >= 6300 && mm < 6900) {
      sitAlpha = 0; lieAlpha = 1; lieY = BASE_Y + 5;
    } else if (mm >= 6900 && mm < 7500) {
      const k = easeIO((mm - 6900) / 600);
      sitAlpha = k; lieAlpha = 1 - k; lieY = BASE_Y + 5 - 10 * k;
    }
    if (mm >= 7500) { sitAlpha = 1; lieAlpha = 0; }`,
   `    if (mm >= 9200 && mm < 9800) {
      const k = easeIO((mm - 9200) / 600);
      sitAlpha = 1 - k; lieAlpha = k; lieY = BASE_Y + 10 * k - 5;
    } else if (mm >= 9800) {
      sitAlpha = 0; lieAlpha = 1; lieY = BASE_Y + 5;
    }`],
  ["    if (mm >= 7700 && mm < 9100) { blush = true; happyEyes = true; }",
   "    if (mm >= 5300 && mm < 9000) { blush = true; happyEyes = true; }"],
  ["    // --- CTA ---\n    if (mm >= 11000) {",
   "    // --- CTA ---\n    if (mm >= 12800) {"],
  ["ctx.fillText('摸鱼喵 FishCat', W - 44, 120);",
   "ctx.fillText('摸鱼喵 FishCat · 打工猫日记', W - 44, 120);"],
  ["ctx.fillText('6 套皮肤 · 3 档尺寸 · 便携版双击即用', CX, 1880);",
   "ctx.fillText('打工猫日记 · 每天 1 集 · 周日晚八点更新', CX, 1880);"],
];

function buildEp1Html() {
  let text = fs.readFileSync(SRC, "utf-8");
  const srcSubs = text.match(/const SUBS = \[[\s\S]*?\];/)[0];
  text = text.replace(srcSubs, `const SUBS = [
  [0, 2000, '周日晚 21:00，我的铲屎官开始叹气'],
  [2000, 5000, '我知道，他明天不想上班'],
  [5000, 9000, '没关系，摸摸我会脸红\n专治周一焦虑'],
  [9000, 13000, '它先睡了，你也早点睡'],
  [13000, 15000, '想养一只的，看主页👀']
];`);
  // 趴下时间 9.2s 起，之后一直睡（不再起身）
  const lieOld = `    if (mm >= 5700 && mm < 6300) {
      const k = easeIO((mm - 5700) / 600);
      sitAlpha = 1 - k; lieAlpha = k; lieY = BASE_Y - 5 + 10 * k;
    } else if (mm >= 6300 && mm < 6900) {
      sitAlpha = 0; lieAlpha = 1; lieY = BASE_Y + 5;
    } else if (mm >= 6900 && mm < 7500) {
      const k = easeIO((mm - 6900) / 600);
      sitAlpha = k; lieAlpha = 1 - k; lieY = BASE_Y + 5 - 10 * k;
    }
    if (mm >= 7500) { sitAlpha = 1; lieAlpha = 0; }`;
  const lieNew = `    if (mm >= 9200 && mm < 9800) {
      const k = easeIO((mm - 9200) / 600);
      sitAlpha = 1 - k; lieAlpha = k; lieY = BASE_Y + 10 * k - 5;
    } else if (mm >= 9800) {
      sitAlpha = 0; lieAlpha = 1; lieY = BASE_Y + 5;
    }`;
  if (text.count(lieOld) !== 1) throw new Error("lie block not found");
  text = text.replace(lieOld, lieNew);
  return text;
}
