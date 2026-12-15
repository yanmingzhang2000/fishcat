import fs from 'node:fs';
import path from 'node:path';

const outDir = path.resolve('qa/visual-refresh/round-1');
const P = {
  body: '#f5a742',
  stripe: '#e08a2e',
  light: '#ffd28a',
  pink: '#ff9eb5',
  eye: '#2b1c10',
  cream: '#fff8ee',
  paper: '#f4f0e8',
  panel: '#fffaf2',
  muted: '#8c7564',
  edge: '#d9cbbb',
  screen: '#263247',
};

const dirs = {
  A: {
    letter: 'A',
    name: '温和圆脸',
    note: '更圆、更亲和，成年感由小下颌和短口鼻保证。',
    headW: 222, headH: 158, eyeW: 35, eyeH: 27,
    bodyW: 1.02, bodyH: 1.00, earTilt: 0, eyeLid: 0,
  },
  B: {
    letter: 'B',
    name: '利落机灵',
    note: '脸略窄、眼神更清醒，像会观察用户状态的工位猫。',
    headW: 204, headH: 150, eyeW: 32, eyeH: 25,
    bodyW: 0.92, bodyH: 0.97, earTilt: -1.5, eyeLid: -1,
  },
  C: {
    letter: 'C',
    name: '松弛紧凑',
    note: '身体更紧凑、眼睑更松，最慵懒但仍有猫科轮廓。',
    headW: 216, headH: 164, eyeW: 35, eyeH: 21,
    bodyW: 0.94, bodyH: 0.95, earTilt: 1, eyeLid: 3,
  },
};

const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

function paw(x, y, rx, ry, cream = true) {
  return `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${cream ? P.cream : P.body}" stroke="${P.eye}" stroke-width="5"/>`;
}

function tailPath(d) {
  const flip = d.letter === 'B' ? -1 : 1;
  const x = 275;
  const y = 203;
  return `<g>
    <path d="M ${x - 72 * flip} ${y + 125} C ${x - 165 * flip} ${y + 142}, ${x - 176 * flip} ${y + 210}, ${x - 112 * flip} ${y + 226} C ${x - 65 * flip} ${y + 238}, ${x - 48 * flip} ${y + 206}, ${x - 62 * flip} ${y + 194}" fill="none" stroke="${P.eye}" stroke-width="31" stroke-linecap="round"/>
    <path d="M ${x - 72 * flip} ${y + 125} C ${x - 165 * flip} ${y + 142}, ${x - 176 * flip} ${y + 210}, ${x - 112 * flip} ${y + 226} C ${x - 65 * flip} ${y + 238}, ${x - 48 * flip} ${y + 206}, ${x - 62 * flip} ${y + 194}" fill="none" stroke="${P.body}" stroke-width="21" stroke-linecap="round"/>
    <path d="M ${x - 158 * flip} ${y + 166} q ${-18 * flip} 10 ${-2 * flip} 17" fill="none" stroke="${P.stripe}" stroke-width="7" stroke-linecap="round"/>
    <path d="M ${x - 136 * flip} ${y + 207} q ${-14 * flip} 13 ${5 * flip} 17" fill="none" stroke="${P.stripe}" stroke-width="7" stroke-linecap="round"/>
  </g>`;
}

function sitBody(d) {
  const x = 275;
  const y = 203;
  const w = 92 * d.bodyW;
  const bh = 210 * d.bodyH;
  return `<g>
    ${tailPath(d)}
    <ellipse cx="${x}" cy="${y + bh - 2}" rx="${94 * d.bodyW}" ry="15" fill="#2b1c10" opacity=".12"/>
    <path d="M ${x - w * .55} ${y + 68}
      C ${x - w * 1.04} ${y + 108}, ${x - w * 1.02} ${y + 182}, ${x - w * .58} ${y + bh}
      L ${x + w * .58} ${y + bh}
      C ${x + w * 1.02} ${y + 182}, ${x + w * 1.04} ${y + 108}, ${x + w * .55} ${y + 68}
      C ${x + 35} ${y + 52}, ${x - 35} ${y + 52}, ${x - w * .55} ${y + 68} Z"
      fill="${P.body}" stroke="${P.eye}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M ${x - 33} ${y + 88} C ${x - 50} ${y + 122}, ${x - 50} ${y + 171}, ${x - 32} ${y + 199}
      C ${x - 12} ${y + 211}, ${x + 12} ${y + 211}, ${x + 32} ${y + 199}
      C ${x + 50} ${y + 171}, ${x + 50} ${y + 122}, ${x + 33} ${y + 88}
      C ${x + 12} ${y + 76}, ${x - 12} ${y + 76}, ${x - 33} ${y + 88} Z"
      fill="${P.cream}" stroke="${P.eye}" stroke-width="5"/>
    <path d="M ${x - 67} ${y + 157} C ${x - 76} ${y + 188}, ${x - 72} ${y + 214}, ${x - 55} ${y + 229}
      L ${x - 24} ${y + 229} C ${x - 20} ${y + 207}, ${x - 21} ${y + 181}, ${x - 29} ${y + 158} Z"
      fill="${P.body}" stroke="${P.eye}" stroke-width="6" stroke-linejoin="round"/>
    <path d="M ${x + 29} ${y + 158} C ${x + 21} ${y + 181}, ${x + 20} ${y + 207}, ${x + 24} ${y + 229}
      L ${x + 55} ${y + 229} C ${x + 72} ${y + 214}, ${x + 76} ${y + 188}, ${x + 67} ${y + 157} Z"
      fill="${P.body}" stroke="${P.eye}" stroke-width="6" stroke-linejoin="round"/>
    ${paw(x - 40, y + 226, 25, 13)}
    ${paw(x + 40, y + 226, 25, 13)}
    ${paw(x - 77, y + 211, 28, 14)}
    ${paw(x + 77, y + 211, 28, 14)}
  </g>`;
}

function face(d, cx, cy, opts = {}) {
  const w = d.headW * (opts.scale ?? 1);
  const h = d.headH * (opts.scale ?? 1);
  const eyeX = w * 0.225;
  const eyeY = -8;
  const eyeW = (opts.eyeW ?? d.eyeW) * (opts.scale ?? 1);
  const eyeH = (opts.eyeH ?? d.eyeH) * (opts.scale ?? 1);
  const tilt = (opts.tilt ?? 0) + (d.earTilt ?? 0);
  const closed = !!opts.closed;
  const alert = !!opts.alert;
  const drawEye = (x) => closed
    ? `<path d="M ${x - eyeW * .52} ${eyeY + 2} C ${x - eyeW * .2} ${eyeY + 13}, ${x + eyeW * .2} ${eyeY + 13}, ${x + eyeW * .52} ${eyeY + 2}" fill="none" stroke="${P.eye}" stroke-width="5.5" stroke-linecap="round"/>`
    : `<g>
        <path d="M ${x - eyeW / 2} ${eyeY} C ${x - eyeW * .27} ${eyeY - eyeH * .55}, ${x + eyeW * .27} ${eyeY - eyeH * .55}, ${x + eyeW / 2} ${eyeY} C ${x + eyeW * .24} ${eyeY + eyeH * .5}, ${x - eyeW * .24} ${eyeY + eyeH * .5}, ${x - eyeW / 2} ${eyeY} Z" fill="${P.eye}" stroke="${P.eye}" stroke-width="2" stroke-linejoin="round"/>
        <ellipse cx="${x - eyeW * .06}" cy="${eyeY - eyeH * .12}" rx="${eyeW * .11}" ry="${eyeH * .17}" fill="${P.cream}"/>
        ${alert ? `<circle cx="${x}" cy="${eyeY + 2}" r="${eyeH * .17}" fill="${P.light}" opacity=".72"/>` : ''}
        <path d="M ${x - eyeW * .43} ${eyeY - eyeH * .47} C ${x - eyeW * .18} ${eyeY - eyeH * .7}, ${x + eyeW * .2} ${eyeY - eyeH * .66}, ${x + eyeW * .42} ${eyeY - eyeH * .43}" fill="none" stroke="${P.stripe}" stroke-width="3.5" stroke-linecap="round" opacity=".82"/>
      </g>`;

  return `<g transform="translate(${cx} ${cy}) rotate(${tilt})">
    <path d="M ${-w * .43} -61 L ${-w * .32} -125 L ${-w * .07} -72 Z" fill="${P.body}" stroke="${P.eye}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M ${w * .43} -61 L ${w * .32} -125 L ${w * .07} -72 Z" fill="${P.body}" stroke="${P.eye}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M ${-w * .36} -73 L ${-w * .31} -108 L ${-w * .15} -78 Z" fill="${P.pink}" stroke="${P.eye}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M ${w * .36} -73 L ${w * .31} -108 L ${w * .15} -78 Z" fill="${P.pink}" stroke="${P.eye}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M ${-w * .49} -44
      C ${-w * .58} -75}, ${-w * .54} -105}, ${-w * .31} -113}
      C ${-w * .12} -119}, ${w * .12} -119}, ${w * .31} -113}
      C ${w * .54} -105}, ${w * .58} -75}, ${w * .49} -44}
      C ${w * .52} -7}, ${w * .46} 42}, ${w * .34} 72}
      C ${w * .16} 97}, ${-w * .16} 97}, ${-w * .34} 72}
      C ${-w * .46} 42}, ${-w * .52} -7}, ${-w * .49} -44} Z"
      fill="${P.body}" stroke="${P.eye}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M ${-w * .35} -103 C ${-w * .29} -86}, ${-w * .23} -77}, ${-w * .17} -59}" fill="none" stroke="${P.stripe}" stroke-width="7" stroke-linecap="round"/>
    <path d="M ${-w * .13} -111 C ${-w * .11} -91}, ${-w * .08} -78}, ${-w * .04} -62}" fill="none" stroke="${P.stripe}" stroke-width="7" stroke-linecap="round"/>
    <path d="M ${w * .13} -111 C ${w * .11} -91}, ${w * .08} -78}, ${w * .04} -62}" fill="none" stroke="${P.stripe}" stroke-width="7" stroke-linecap="round"/>
    <path d="M ${w * .35} -103 C ${w * .29} -86}, ${w * .23} -77}, ${w * .17} -59}" fill="none" stroke="${P.stripe}" stroke-width="7" stroke-linecap="round"/>
    <path d="M ${-w * .47} -30 l ${-w * .09} 5" stroke="${P.stripe}" stroke-width="6" stroke-linecap="round"/>
    <path d="M ${-w * .46} -12 l ${-w * .09} 8" stroke="${P.stripe}" stroke-width="6" stroke-linecap="round"/>
    <path d="M ${w * .47} -30 l ${w * .09} 5" stroke="${P.stripe}" stroke-width="6" stroke-linecap="round"/>
    <path d="M ${w * .46} -12 l ${w * .09} 8" stroke="${P.stripe}" stroke-width="6" stroke-linecap="round"/>
    ${drawEye(-eyeX)}
    ${drawEye(eyeX)}
    <ellipse cx="${-w * .10}" cy="45" rx="${w * .13}" ry="${h * .12}" fill="${P.cream}" stroke="${P.eye}" stroke-width="4"/>
    <ellipse cx="${w * .10}" cy="45" rx="${w * .13}" ry="${h * .12}" fill="${P.cream}" stroke="${P.eye}" stroke-width="4"/>
    <path d="M -11 28 Q 0 21 11 28 Q 8 39 0 42 Q -8 39 -11 28 Z" fill="${P.pink}" stroke="${P.eye}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M 0 42 L 0 51 M 0 51 Q -10 61 -18 52 M 0 51 Q 10 61 18 52" fill="none" stroke="${P.eye}" stroke-width="4" stroke-linecap="round"/>
    <ellipse cx="0" cy="78" rx="${w * .11}" ry="${h * .055}" fill="${P.cream}" stroke="${P.eye}" stroke-width="3"/>
    <path d="M ${-w * .20} 45 L ${-w * .48} 37 M ${-w * .20} 52 L ${-w * .49} 55 M ${-w * .19} 59 L ${-w * .43} 70" stroke="${P.eye}" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>
    <path d="M ${w * .20} 45 L ${w * .48} 37 M ${w * .20} 52 L ${w * .49} 55 M ${w * .19} 59 L ${w * .43} 70" stroke="${P.eye}" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>
    <circle cx="${-w * .20}" cy="54" r="2" fill="${P.stripe}" opacity=".7"/>
    <circle cx="${-w * .16}" cy="63" r="1.7" fill="${P.stripe}" opacity=".6"/>
    <circle cx="${w * .20}" cy="54" r="2" fill="${P.stripe}" opacity=".7"/>
    <circle cx="${w * .16}" cy="63" r="1.7" fill="${P.stripe}" opacity=".6"/>
  </g>`;
}

function sit(d) {
  return `<g>
    <ellipse cx="275" cy="421" rx="120" ry="16" fill="#2b1c10" opacity=".12"/>
    ${sitBody(d)}
    ${face(d, 275, 196)}
  </g>`;
}

function peek(d) {
  return `<g>
    <path d="M 180 316 C 190 272, 225 250, 275 250 C 325 250, 360 272, 370 316 Z" fill="${P.body}" stroke="${P.eye}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M 248 262 L 250 319 L 300 319 L 302 262" fill="${P.cream}" stroke="${P.eye}" stroke-width="5"/>
    ${face(d, 275, 211, { alert: true, eyeH: d.eyeH + 3 })}
    <rect x="38" y="336" width="474" height="112" rx="18" fill="${P.screen}" stroke="${P.eye}" stroke-width="7"/>
    <path d="M 54 352 H 496" stroke="#506079" stroke-width="3" stroke-linecap="round"/>
    ${paw(230, 337, 26, 13)}
    ${paw(320, 337, 26, 13)}
  </g>`;
}

function pet(d) {
  return `<g>
    <ellipse cx="275" cy="421" rx="120" ry="16" fill="#2b1c10" opacity=".12"/>
    ${sitBody(d)}
    ${face(d, 275, 196, { closed: true, tilt: -7 })}
    <path d="M 142 142 C 121 128, 118 155, 137 163" fill="none" stroke="${P.stripe}" stroke-width="5" stroke-linecap="round" opacity=".55"/>
    <path d="M 149 118 C 133 100, 126 117, 137 132" fill="none" stroke="${P.stripe}" stroke-width="4" stroke-linecap="round" opacity=".45"/>
  </g>`;
}

function sleep(d) {
  return `<g>
    <ellipse cx="275" cy="416" rx="152" ry="16" fill="#2b1c10" opacity=".12"/>
    <path d="M 136 363 C 103 323, 121 269, 181 251 C 238 234, 332 239, 388 271 C 444 303, 432 371, 379 396 C 321 423, 194 420, 136 363 Z" fill="${P.body}" stroke="${P.eye}" stroke-width="8" stroke-linejoin="round"/>
    <path d="M 153 341 C 175 299, 220 282, 274 287" fill="none" stroke="${P.stripe}" stroke-width="8" stroke-linecap="round" opacity=".8"/>
    <path d="M 175 373 C 195 340, 229 327, 270 329" fill="none" stroke="${P.stripe}" stroke-width="8" stroke-linecap="round" opacity=".7"/>
    <path d="M 365 364 C 414 350, 431 383, 397 400 C 367 416, 331 402, 314 381 C 294 355, 319 328, 350 335" fill="none" stroke="${P.eye}" stroke-width="31" stroke-linecap="round"/>
    <path d="M 365 364 C 414 350, 431 383, 397 400 C 367 416, 331 402, 314 381 C 294 355, 319 328, 350 335" fill="none" stroke="${P.body}" stroke-width="21" stroke-linecap="round"/>
    ${paw(292, 360, 38, 21)}
    ${paw(338, 365, 34, 19)}
    ${face(d, 258, 291, { closed: true, tilt: 5, scale: .82, eyeH: d.eyeH * .9 })}
    <path d="M 335 247 q 9 -22 23 -4 q 7 -18 19 -2" fill="none" stroke="${P.stripe}" stroke-width="4" stroke-linecap="round" opacity=".48"/>
  </g>`;
}

function panel(d, pose, label, x, y) {
  const art = pose === 'sit' ? sit(d) : pose === 'peek' ? peek(d) : pose === 'pet' ? pet(d) : sleep(d);
  return `<g transform="translate(${x} ${y})">
    <rect x="0" y="0" width="550" height="500" rx="26" fill="${P.panel}" stroke="${P.edge}" stroke-width="2"/>
    <text x="24" y="34" font-family="Microsoft YaHei, Arial" font-size="16" font-weight="700" fill="${P.muted}">${esc(label)}</text>
    ${art}
    <line x1="24" y1="465" x2="526" y2="465" stroke="${P.edge}" stroke-width="1.5" opacity=".8"/>
    <text x="24" y="486" font-family="Microsoft YaHei, Arial" font-size="14" fill="${P.muted}">同一角色 · 相同色板 · 可拆层动画</text>
  </g>`;
}

function sheet(d) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" viewBox="0 0 1200 1200">
    <rect width="1200" height="1200" fill="${P.paper}"/>
    <text x="40" y="42" font-family="Microsoft YaHei, Arial" font-size="25" font-weight="800" fill="${P.eye}">FishCat 视觉方向 ${d.letter} · ${esc(d.name)}</text>
    <text x="40" y="70" font-family="Microsoft YaHei, Arial" font-size="14" fill="${P.muted}">${esc(d.note)}</text>
    <circle cx="1140" cy="46" r="24" fill="${P.body}" stroke="${P.eye}" stroke-width="4"/>
    <text x="1140" y="54" text-anchor="middle" font-family="Arial" font-size="24" font-weight="800" fill="${P.eye}">${d.letter}</text>
    ${panel(d, 'sit', '01 / 正坐待机', 40, 95)}
    ${panel(d, 'peek', '02 / 从边缘探头', 610, 95)}
    ${panel(d, 'pet', '03 / 被摸时眯眼', 40, 630)}
    ${panel(d, 'sleep', '04 / 睡觉', 610, 630)}
    <text x="40" y="1168" font-family="Microsoft YaHei, Arial" font-size="14" fill="${P.muted}">方向预览 · 用于选型，不作为最终 AI 成图 · 2026-12-15</text>
    <g transform="translate(914 1149)">
      <rect x="0" y="0" width="18" height="18" rx="4" fill="${P.body}"/>
      <rect x="26" y="0" width="18" height="18" rx="4" fill="${P.stripe}"/>
      <rect x="52" y="0" width="18" height="18" rx="4" fill="${P.light}"/>
      <rect x="78" y="0" width="18" height="18" rx="4" fill="${P.pink}"/>
      <rect x="104" y="0" width="18" height="18" rx="4" fill="${P.eye}"/>
      <rect x="130" y="0" width="18" height="18" rx="4" fill="${P.cream}" stroke="${P.edge}"/>
      <text x="158" y="15" font-family="Arial" font-size="12" fill="${P.muted}">PALETTE</text>
    </g>
  </svg>`;
}

for (const [key, d] of Object.entries(dirs)) {
  const svg = sheet(d);
  const safe = key.toLowerCase();
  fs.writeFileSync(path.join(outDir, `direction-${safe}-sheet.svg`), svg, 'utf8');
  fs.writeFileSync(path.join(outDir, `direction-${safe}-sheet.html`), `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;width:1200px;height:1200px;overflow:hidden;background:#f4f0e8}svg{display:block}</style></head><body>${svg}</body></html>`, 'utf8');
}
console.log('generated direction SVG/HTML sheets');
