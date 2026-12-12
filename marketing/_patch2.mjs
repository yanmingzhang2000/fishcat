import fs from "node:fs";
const p = "marketing/make_ep1_video.mjs";
let t = fs.readFileSync(p, "utf-8");
if (!t.includes("const FPS = 30")) {
  t = t.replace("const htmlOnly", "const FPS = 30, END_MS = 15000, LEAD_MS = 3000;\n\nconst htmlOnly");
  fs.writeFileSync(p, t);
}
console.log("patched consts");
