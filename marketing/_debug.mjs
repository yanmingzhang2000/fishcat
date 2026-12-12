import fs from "node:fs";
const src = fs.readFileSync("marketing/xhs-video.html", "utf-8").replace(/\r\n/g, "\n");
const script = fs.readFileSync("marketing/make_ep1_video.mjs", "utf-8");
const anchor = script.indexOf("// 6. \u624b\n    if (mm >= 300");
console.log("anchor:", anchor);
// 提取 old 模板：从 anchor 所在的反引号开始
const bt1 = script.lastIndexOf("`", anchor);
const bt2 = script.indexOf("`", anchor);
const oldStr = script.slice(bt1 + 1, bt2);
console.log("len:", oldStr.length);
const idx = src.indexOf(oldStr.slice(0, 40));
console.log("src idx:", idx);
for (let k = 0; k < oldStr.length; k++) {
  if (src[idx + k] !== oldStr[k]) {
    console.log("mismatch @", k);
    console.log("old:", JSON.stringify(oldStr.slice(Math.max(0, k - 45), k + 25)));
    console.log("src:", JSON.stringify(src.slice(idx + k - 45, idx + k + 25)));
    break;
  }
  if (k === oldStr.length - 1) console.log("FULL MATCH");
}
