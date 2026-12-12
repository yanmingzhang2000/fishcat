import fs from "node:fs";
const p = "marketing/make_ep1_video.mjs";
let t = fs.readFileSync(p, "utf-8");
if (!t.includes("const htmlOnly")) {
  t = t.replace("function findBrowser()", 'const htmlOnly = process.argv.includes("--html-only");\n\nfunction findBrowser()');
  fs.writeFileSync(p, t);
}
console.log("patched");
