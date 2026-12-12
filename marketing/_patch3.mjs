import fs from "node:fs";
const p = "marketing/make_ep1_video.mjs";
let t = fs.readFileSync(p, "utf-8");
t = t.replace('"C:\\\\Program Files (x86)\\\\Microsoft\\\\Edge\\\\Application\\\\msedge.exe",\n    "C:\\\\Program Files\\\\Microsoft\\\\Edge\\\\Application\\\\msedge.exe",\n    "C:\\\\Program Files\\\\Google\\\\Chrome\\\\Application\\\\chrome.exe",', '"C:\\\\Program Files\\\\Google\\\\Chrome\\\\Application\\\\chrome.exe",\n    "C:\\\\Program Files (x86)\\\\Google\\\\Chrome\\\\Application\\\\chrome.exe",\n    "C:\\\\Program Files (x86)\\\\Microsoft\\\\Edge\\\\Application\\\\msedge.exe",');
fs.writeFileSync(p, t);
console.log("browser order switched to Chrome first");
