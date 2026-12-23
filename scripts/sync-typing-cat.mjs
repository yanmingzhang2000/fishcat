import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const prototype = path.join(root, "prototypes", "typing-cat");
const dist = path.join(prototype, "dist");
const distAssets = path.join(dist, "assets");
const targets = [
  path.join(root, "website", "typing-cat"),
  path.join(root, "desktop", "src", "typing-cat"),
];

const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const build = spawnSync(npm, ["run", "build"], {
  cwd: prototype,
  stdio: "inherit",
  shell: true,
});
if (build.status !== 0) process.exit(build.status ?? 1);

const distIndex = fs.readFileSync(path.join(dist, "index.html"), "utf8").replace(/\r\n/g, "\n");
const scriptMatch = distIndex.match(/\/assets\/(index-[A-Za-z0-9_-]+\.js)/);
const styleMatch = distIndex.match(/\/assets\/(index-[A-Za-z0-9_-]+\.css)/);
if (!scriptMatch || !styleMatch) {
  throw new Error("Could not find built script/style names in dist/index.html");
}
const scriptName = scriptMatch[1];
const styleName = styleMatch[1];

const generated = new Set([scriptName, styleName]);
const searchable = [
  distIndex,
  fs.readFileSync(path.join(distAssets, scriptName), "utf8"),
  fs.readFileSync(path.join(distAssets, styleName), "utf8"),
].join("\n");

for (const name of fs.readdirSync(distAssets)) {
  if (generated.has(name)) continue;
  if (searchable.includes(name)) generated.add(name);
}

if (!generated.has("christmas-hat-angled.png")) {
  throw new Error("Expected Christmas hat asset was not referenced by the build");
}

for (const target of targets) {
  const targetAssets = path.join(target, "assets");
  const bridgePath = path.join(target, "embed-bridge.js");
  if (!fs.existsSync(bridgePath)) {
    throw new Error(`Missing embed bridge: ${path.relative(root, bridgePath)}`);
  }
  fs.mkdirSync(targetAssets, { recursive: true });

  for (const name of generated) {
    fs.copyFileSync(path.join(distAssets, name), path.join(targetAssets, name));
  }

  for (const name of fs.readdirSync(targetAssets)) {
    const isGeneratedHash = /^index-[A-Za-z0-9_-]+\.(?:js|css)$/.test(name);
    if (isGeneratedHash && !generated.has(name)) {
      fs.rmSync(path.join(targetAssets, name));
    }
  }

  const coreScript = '  <script src="./vendor/live2dcubismcore.min.js"></script>';
  if (!distIndex.includes(coreScript)) {
    throw new Error("Could not find Live2D core script in built index");
  }
  const syncedIndex = distIndex
    .replace(coreScript, `${coreScript}\n  <script src="./embed-bridge.js"></script>`)
    .trimEnd() + "\n";
  fs.writeFileSync(path.join(target, "index.html"), syncedIndex);

  console.log(`synced ${path.relative(root, target)} -> ${scriptName}, ${styleName}`);
}
