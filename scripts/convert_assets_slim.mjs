// 资产瘦身正式转换（2026-12-19 demo-asset-slim.html 预览页验收定稿）· 断点续跑版
//   静态姿势 22 张：1024px PNG → 512px webp q80（desktop 与 website 两棵资产树同步）
//   walk 序列：1024px → 512px q74；groom/tail/turn：256px 原尺寸 q74
//   w2s 转场：q74 隔帧保留（57 → 29，时间轴在 main.js 同步改为物理帧索引）
// 原 1024 母版归档到 .archive/fishcat-a-masters-1024/；进度记录支持中断后续跑。
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import path from 'path';
import { mkdir, copyFile, readFile, writeFile, rename, rm, readdir, stat } from 'fs/promises';
const require = createRequire(import.meta.url);
const sharp = require('sharp');
// Windows 上 libvips 会内存映射输入文件并在操作缓存中持有句柄，导致覆盖输入时 EBUSY；禁用缓存即释放。
sharp.cache(false);

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const DESK = path.join(ROOT, 'desktop', 'src', 'assets', 'fishcat-a');
const WEB = path.join(ROOT, 'website', 'assets', 'fishcat-a');
const ARCHIVE = path.join(ROOT, '.archive', 'fishcat-a-masters-1024');
const LEDGER = path.join(ARCHIVE, 'convert-progress.json');
const QUALITY_SEQ = 74;
const QUALITY_STATIC = 80;
const STATIC_SCALE = 512;
const EFFORT = 4;

const STATICS = [
  'a-sit', 'a-peek', 'a-blink', 'a-pet-left', 'a-pet-right', 'a-tail-left',
  'a-tail-right', 'a-sleep', 'a-walk-a', 'a-walk-b', 'a-eat', 'a-groom',
  'a-dance', 'a-turn-back', 'a-puff', 'a-yawn', 'a-knead', 'a-stretch',
  'a-surprised', 'a-annoyed', 'a-scratch', 'a-wand-play',
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rel = (p) => path.relative(ROOT, p).replaceAll('\\', '/');
async function sizeOf(p) { try { return (await stat(p)).size; } catch { return 0; } }
async function widthOf(p) { try { return (await sharp(p).metadata()).width; } catch { return 0; } }

let ledger = {};
try { ledger = JSON.parse(await readFile(LEDGER, 'utf8')); } catch {}
const saveLedger = () => writeFile(LEDGER, JSON.stringify(ledger, null, 1));

let before = 0, after = 0, skipped = 0, done = 0;
async function convertTo(pngPath, webpPath, scale, quality) {
  const key = rel(webpPath);
  if (ledger[key]) { skipped++; after += await sizeOf(webpPath); return; }
  // 先整体读入内存再编码：libvips 对 buffer 输入不持有文件句柄；
  // 输入与输出彻底解耦后直接写最终路径，无需 tmp 中转（中转文件会被同步盘/杀毒干扰）。
  const input = await readFile(pngPath);
  let buf;
  for (let attempt = 0; attempt < 30; attempt++) {
    try {
      let pipeline = sharp(input);
      if (scale) pipeline = pipeline.resize(scale, scale);
      buf = await pipeline.webp({ quality, effort: EFFORT }).toBuffer();
      if (buf.length < 200) throw new Error(`结果过小: ${pngPath}`);
      await writeFile(webpPath, buf);
      break;
    } catch (e) {
      if (attempt === 29) throw e;
      await sleep(1000);
    }
  }
  ledger[key] = true;
  done++;
  if (done % 20 === 0) await saveLedger();
  after += buf.length;
}

try {
  await mkdir(ARCHIVE, { recursive: true });

  // 1. 静态姿势：PNG 母版 → 512px webp（两棵树），完成后删除源 PNG
  for (const name of STATICS) {
    for (const tree of [DESK, WEB]) {
      const png = path.join(tree, name + '.png');
      const webp = path.join(tree, name + '.webp');
      before += await sizeOf(png);
      if (await sizeOf(png)) {
        await convertTo(png, webp, STATIC_SCALE, QUALITY_STATIC);
        for (let attempt = 0; attempt < 8; attempt++) {
          try { await rm(png, { force: true }); break; }
          catch (e) { if (attempt === 7) throw e; await sleep(600); }
        }
      } else {
        skipped++;
        after += await sizeOf(webp);
      }
    }
  }

  // 2. walk 序列：1024 → 512 q74（平铺在 fishcat-a 根目录，两棵树）
  for (let i = 0; i < 28; i++) {
    const name = `a-walk-seq-${String(i).padStart(2, '0')}.webp`;
    for (const tree of [DESK, WEB]) {
      const p = path.join(tree, name);
      const w = await widthOf(p);
      before += w === 512 ? 0 : await sizeOf(p);
      if (w > 512) await convertTo(p, p, 512, QUALITY_SEQ);
      else { skipped++; after += await sizeOf(p); }
    }
  }

  // 3. groom/tail/turn 序列：1024px → 384px q74（两棵树；大档+200% DPI 最多 368 设备像素，384 覆盖）
  for (const seq of ['groom', 'tail', 'turn']) {
    const dir = path.join(DESK, `${seq}-seq`);
    const files = (await readdir(dir)).filter((f) => f.endsWith('.webp'));
    for (const f of files) {
      for (const tree of [DESK, WEB]) {
        const p = path.join(tree, `${seq}-seq`, f);
        before += await sizeOf(p);
        if ((await widthOf(p)) <= 384) { skipped++; after += await sizeOf(p); continue; }
        await convertTo(p, p, 384, QUALITY_SEQ);
      }
    }
  }

  // 4. w2s：q74 隔帧保留（奇数帧删除）
  for (let i = 0; i < 57; i++) {
    const name = `w2s-seq-${String(i).padStart(2, '0')}.webp`;
    const p = path.join(DESK, 'w2s-seq', name);
    if (i % 2 === 0) {
      before += await sizeOf(p);
      if ((await widthOf(p)) <= 384) { skipped++; after += await sizeOf(p); continue; }
      await convertTo(p, p, 384, QUALITY_SEQ);
    } else {
      for (let attempt = 0; attempt < 30; attempt++) {
        try { await rm(p, { force: true }); break; }
        catch (e) { if (attempt === 29) throw e; await sleep(1000); }
      }
    }
  }

  await saveLedger();
  const mb = (n) => (n / 1048576).toFixed(2) + ' MB';
  console.log(`资产: ${mb(before)} -> ${mb(after)}（跳过已完成 ${skipped} 个文件）`);
  console.log(`w2s 保留: 29 帧(00,02,...,56)`);
  console.log('归档母版: ' + (await readdir(ARCHIVE)).filter((f) => f.endsWith('.png')).length + ' 个 png');
} catch (err) {
  console.error('转换失败，可重跑续接:', err.message);
  process.exit(1);
}
