import fs from 'node:fs';
const file = 'src/main.js';
let s = fs.readFileSync(file, 'utf8');
const edits = [
  [`function catPetZone(px, py) {
  const p = catLocalPoint(px, py);
  if (p.x >= 0 && p.x <= 10 && p.y >= -18.5 && p.y <= -6.1) {
    if (p.y >= -11.2 && p.x >= 1.2) return 'chin';
    return 'head';
  }
  if (p.x >= -7.4 && p.x <= 7.2 && p.y >= -10.4 && p.y <= 2.1) {
    if (p.y >= -2.8 && p.x >= -5 && p.x <= 6.3) return 'paw';
    if (p.y >= -5.2 && p.y <= -0.8) return 'belly';
    return 'back';
  }
  return '';
}`, `function catPetZone(px, py) {
  const p = catLocalPoint(px, py);
  // 头部：耳朵、额头、脸颊；只有脸的下半部算下巴。
  if (p.x >= 0.6 && p.x <= 9.6 && p.y >= -17.3 && p.y <= -6.5) {
    if (p.y >= -9.45 && p.x >= 2.8) return 'chin';
    return 'head';
  }

  // 前爪单独收窄，避免原来的爪区覆盖大半肚皮。
  if (p.x >= 1.0 && p.x <= 5.2 && p.y >= -2.8 && p.y <= 1.3) return 'paw';
  if (p.x >= -3.3 && p.x <= 6.2 && p.y >= -6.0 && p.y <= 1.1) return 'belly';
  if (p.x >= -7.0 && p.x <= 4.6 && p.y >= -8.5 && p.y <= 1.1) return 'back';

  // 尾巴也沿用“顺毛”反馈，不让鼠标在猫尾巴上突然失去可互动感。
  if (p.x >= -13.6 && p.x <= -7.1 && p.y >= -13.4 && p.y <= -2.4) return 'back';
  return '';
}`],
  [`    head: [5, -13.5], chin: [6.6, -8.5], back: [-1.4, -5.4],
    belly: [-1, -3], paw: [2.4, -1.2],`, `    head: [5, -13.5], chin: [6.6, -8.5], back: [-1.4, -5.4],
    belly: [2.2, -4.2], paw: [3.1, -1.2],`],
  [`  petting = false;
  moving = false;
  dragStart = null;
  petLastPoint = null;

  if (wasMoving) {`, `  petting = false;
  moving = false;
  dragStart = null;
  petLastPoint = null;

  // 轻点也必须结束接触态；否则摸一下就松手时，猫会一直停在“被摸”的姿势。
  releasePetFx(now);

  if (wasMoving) {`],
  [`  } else if (movedCat > 0 && !cancelled) {
    releasePetFx(now);
    companion.interactions++;`, `  } else if (movedCat > 0 && !cancelled) {
    companion.interactions++;`],
  [`  const reactHop = reactActive ? -Math.sin(reactProgress * Math.PI) * (cat.reactKind === 'brush' ? 2 : 5) : 0;`, `  const reactHop = reactActive && cat.reactKind === 'highfive'
    ? -Math.sin(reactProgress * Math.PI) * 7
    : 0;`],
  [`      petFx.strokeEnergy *= Math.exp(-dt / 420);
    }
    petFx.contactAt = Math.min(petFx.contactAt, now + 4000);
  } else if (petFx.releaseAt`, `      petFx.strokeEnergy *= Math.exp(-dt / 420);
    }
  } else if (petFx.releaseAt`],
];
for (const [from, to] of edits) {
  if (!s.includes(from)) throw new Error('Missing edit target: ' + from.slice(0, 70));
  s = s.replace(from, to);
}
fs.writeFileSync(file, s);
console.log('Applied', edits.length, 'edits');