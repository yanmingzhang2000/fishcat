import fs from 'node:fs';
import vm from 'node:vm';
const src = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const grab = (name) => {
  const start = src.indexOf('function ' + name + '(');
  if (start < 0) throw new Error('missing ' + name);
  let depth = 0;
  for (let i = src.indexOf('{', start); i < src.length; i++) {
    if (src[i] === '{') depth++;
    if (src[i] === '}' && --depth === 0) return src.slice(start, i + 1);
  }
  throw new Error('unclosed ' + name);
};
const context = { S: 6, sizeScale: 1, cat: { x: 300, y: 400, dir: 1, pose: 'sit' } };
vm.createContext(context);
vm.runInContext(grab('catLocalPoint') + '\n' + grab('catPetZone'), context);
function screen(lx, ly, dir = 1) {
  context.cat.dir = dir;
  return { x: context.cat.x + dir * (lx - 7) * 6, y: context.cat.y + (ly - 1) * 6 };
}
const cases = [
  ['head-top', 5, -14, 'head'], ['left-ear', 3, -16, 'head'],
  ['chin', 6.2, -8.5, 'chin'], ['back', -2, -6.2, 'back'],
  ['tail', -10, -7, 'back'], ['belly', 2.2, -4.2, 'belly'],
  ['paw', 3.1, -1.2, 'paw'], ['outside', 12, 6, ''],
];
for (const dir of [1, -1]) {
  for (const [name, lx, ly, want] of cases) {
    const p = screen(lx, ly, dir);
    const got = context.catPetZone(p.x, p.y);
    if (got !== want) throw new Error(`${name} dir=${dir}: expected ${want}, got ${got}`);
  }
}
console.log('Zone checks passed:', cases.length * 2);