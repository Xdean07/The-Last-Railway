// Location-specific architecture sprites (station buildings, signs, boards).
import { Sprite, MAT, C, ramp, shade, mix, hash2, fbm } from './painter.js';
import * as E from './env_art.js';
import { PAL } from './train_art.js';
import { paintText, measure } from '../ui/font.js';

export function buildLocationArt(at) {
  // Graybridge (ordinary origin): warm brick station house with lit windows, entrance arch.
  at.add('gb.house', E.building(220, 40, 44, { brick: true, wall: ['#2a1612', '#3e2018', '#53291e', '#683426', '#7c412e'], trim: PAL.cream, seed: 3, roofKind: 'tile', chimney: true,
    windows: [{ x: 14, z: 14, w: 14, h: 18, lit: true }, { x: 38, z: 14, w: 14, h: 18, lit: true }, { x: 150, z: 14, w: 14, h: 18, lit: true }, { x: 174, z: 14, w: 14, h: 18, lit: true }, { x: 198, z: 14, w: 14, h: 18, lit: false }],
    doors: [{ x: 84, w: 52, h: 26, lit: true }], sign: 'GRAYBRIDGE' }));
  at.add('gb.canopy', E.canopyRoof(96, 98, 4));
  at.add('gb.kiosk', E.building(40, 22, 24, { wall: ['#1c2c3c', '#24384c', '#2e4660', '#3a5674'], trim: PAL.cream, seed: 9, roofKind: 'tin', windows: [{ x: 6, z: 8, w: 28, h: 10, lit: true, col: '#ffe2b0' }] }));
  at.add('sign.graybridge', E.sign('GRAYBRIDGE', { bg: '#1d3a5a', z: 34, lit: true }));
  at.add('sign.p2', E.sign('2  LINDEN  L17', { bg: '#20262e', fg: '#f2c46a', z: 34, lit: true }));
  at.add('sign.p2arrow', E.sign('PLATFORM 2 ▶', { bg: '#1d3a5a', z: 30, lit: true, post: true }));
  at.add('sign.exit', E.sign('◀ WAY OUT', { bg: '#2a5a3a', z: 30, lit: true }));
  // Departure board (lit)
  at.add('gb.board', departureBoard([['19:42', 'LINDEN', '2'], ['19:55', 'MARSH END', '1'], ['20:10', 'NORTH COAST', '3']]));
  // Ashfield Junction: olive worn wooden station, maintenance shed with warm room.
  at.add('af.house', E.building(150, 36, 40, { wall: ['#26281a', '#323420', '#3e4228', '#4c5032', '#5c603c'], trim: ['#3a2a18', '#4e3a22', '#6a4e2c', '#866438'], seed: 5, wallKind: 'board', roofKind: 'slate', chimney: true,
    windows: [{ x: 12, z: 14, w: 12, h: 16, lit: false }, { x: 32, z: 14, w: 12, h: 16, lit: false }, { x: 106, z: 14, w: 12, h: 16, lit: false }, { x: 126, z: 14, w: 12, h: 16, lit: true, col: '#d8c890' }],
    doors: [{ x: 62, w: 26, h: 24, lit: false }], sign: 'ASHFIELD JUNCTION', signCol: '#d8d0a8' }));
  at.add('af.shed', E.building(96, 44, 36, { wall: ['#1e1812', '#2a2018', '#3a2c20', '#4a3a2a'], roof: ['#2a1e16', '#3a2a1e', '#4a3828', '#5a4632'], seed: 7, wallKind: 'board', roofKind: 'tin',
    windows: [{ x: 14, z: 12, w: 16, h: 14, lit: true, col: '#ffc77a' }, { x: 66, z: 12, w: 16, h: 14, lit: true, col: '#ffc77a' }], doors: [{ x: 38, w: 20, h: 24, open: true }] }));
  at.add('sign.ashfield', E.sign('ASHFIELD JUNCTION', { bg: '#3a3e22', fg: '#e8e0c0', z: 34 }));
  at.add('af.board', departureBoard([['--:--', 'NORTH YARD', '1'], ['20:16', 'LINDEN', '2'], ['18:06', 'HALEWOOD', '3'], ['??:??', 'CONCOURSE', '-']], true));
  at.add('af.diagram', routeDiagram('ash'));
  at.add('af.cabinet', boxSpr(18, 6, 24, (u, v) => ramp(['#2a2c1e', '#3a3e28', '#4a5032'], 0.5), (u, v) => (v > 3 && v < 8 && u > 3 && u < 14 ? C('#c8b030') : ramp(['#2a2c1e', '#3a3e28', '#4a5032', '#5a6040'], 0.5 + (u === 0 ? -0.3 : 0))), MAT.METAL));
  at.add('af.lever', leverFrame());
  // North Yard: snow, workshop with generator, locker lift.
  at.add('ny.workshop', E.building(200, 60, 46, { wall: ['#1a1e24', '#222830', '#2c343e', '#38424e', '#465260'], roof: ['#2a2e34', '#3a3e44', '#4a4e54'], snowRoof: true, seed: 11, wallKind: 'metal', roofKind: 'tin',
    windows: [{ x: 16, z: 18, w: 20, h: 14, lit: true, col: '#ffb860' }, { x: 160, z: 18, w: 20, h: 14, lit: false }], doors: [{ x: 84, w: 34, h: 30, open: true }], sign: 'NORTH YARD  DEPOT 4', signCol: '#c8d0d8' }));
  at.add('ny.store', E.building(90, 40, 34, { wall: ['#2a2420', '#3a3028', '#4a3e32'], snowRoof: true, seed: 13, wallKind: 'board', roofKind: 'tile', windows: [{ x: 10, z: 12, w: 12, h: 10, lit: false }], doors: [{ x: 50, w: 20, h: 22, open: true }] }));
  at.add('ny.generator', boxSpr(28, 16, 18, (u, v) => ramp(['#3a2a1a', '#5a3e22', '#7a5428', '#9a6a30'], 0.5 + (v % 4 === 0 ? -0.2 : 0)), (u, v) => (v > 4 && v < 12 && u > 3 && u < 12 ? ((u + v) % 2 ? C('#1a1a1a') : C('#3a3a3a')) : ramp(['#3a2a1a', '#5a3e22', '#7a5428', '#9a6a30'], 0.45)), MAT.METAL));
  at.add('ny.locker', boxSpr(26, 14, 30, (u, v) => ramp(PAL.metal, 0.35), (u, v) => (u % 13 === 0 ? ramp(PAL.metal, 0.15) : (v === 14 && u % 13 === 10) ? ramp(PAL.metal, 0.8) : ramp(['#24343a', '#2e4048', '#3a5058', '#466068'], 0.5)), MAT.METAL));
  at.add('ny.shelf', boxSpr(30, 8, 24, (u, v) => ramp(PAL.wood, 0.4), (u, v) => (v % 8 === 0 ? ramp(PAL.wood, 0.5) : (u % 7 < 4 && v % 8 > 3) ? ramp(['#5a4a30', '#6a5a38', '#7a6a40'], hash2(u, v, 4)) : ramp(PAL.wood, 0.15)), MAT.WOOD));
  at.add('ny.manual', boxSpr(10, 6, 2, (u, v) => (v === 0 || v === 5 ? C('#7a2a2a') : (u === 1 ? C('#5a1a1a') : C('#e0d8c0'))), () => C('#5a1a1a'), MAT.MATTE));
  at.add('ny.barrier', E.fence(32, true));
  at.add('ny.wagon', wagon());
  at.add('sign.northyard', E.sign('NORTH YARD', { bg: '#2a3440', fg: '#dce4ec', z: 34 }));
  // Listening Post: blue-green concrete facility with antenna.
  at.add('lp.building', E.building(180, 70, 56, { wall: ['#101a1c', '#162426', '#1e3032', '#283e40', '#324c4e'], roof: ['#1a2224', '#243032', '#2e3c3e'], seed: 17, wallKind: 'concrete', roofKind: 'flat',
    windows: [{ x: 20, z: 24, w: 10, h: 18, lit: false }, { x: 150, z: 24, w: 10, h: 18, lit: true, col: '#ffcf8a' }], doors: [{ x: 76, w: 28, h: 30, open: true }], sign: 'SIGNAL STATION 7', signCol: '#a8d0c8' }));
  at.add('lp.desk', boxSpr(48, 14, 14, (u, v) => (u > 6 && u < 20 && v > 2 && v < 10 ? C('#d8d0b8') : ramp(['#1a2a2c', '#243638', '#2e4446'], 0.6)), (u, v) => ramp(['#141e20', '#1a2a2c', '#243638'], 0.5 + (v < 2 ? 0.4 : 0)), MAT.METAL));
  at.add('lp.receiver', receiver());
  at.add('lp.terminal', boxSpr(16, 8, 20, (u, v) => ramp(PAL.metal, 0.3), (u, v) => (v > 2 && v < 12 && u > 2 && u < 13 ? C('#0e2a22') : ramp(PAL.metal, 0.35)), MAT.METAL));
  at.add('lp.cabinet', boxSpr(14, 10, 30, (u, v) => ramp(PAL.metal, 0.3), (u, v) => ((v % 5 === 2 && u > 2 && u < 11) ? C('#2a3a3a') : ramp(['#1a2a2c', '#243638', '#2e4446'], 0.5)), MAT.METAL));
  at.add('lp.map', wallMap());
  at.add('sign.listening', E.sign('SIGNAL STATION 7', { bg: '#163032', fg: '#bfe6dc', z: 34 }));
  // Concourse: grand terminal, columns, route boards.
  at.add('cc.column', column());
  at.add('cc.board', bigBoard());
  at.add('cc.arch', archWall());
  at.add('cc.bench', E.bench());
  at.add('sign.concourse', E.sign('CONCOURSE', { bg: '#3a2c18', fg: '#ffe6b0', z: 40, lit: true }));
  at.add('sign.plat4', E.sign('4  L17  LINDEN', { bg: '#20262e', fg: '#f2c46a', z: 34, lit: true }));
  at.add('sign.plat5', E.sign('5  H06  HALEWOOD', { bg: '#20262e', fg: '#9ad0ff', z: 34, lit: true }));
  at.add('sign.plat3', E.sign('3  L17  LINDEN', { bg: '#20262e', fg: '#f2c46a', z: 34, lit: true }));
  // Linden (apparent reality)
  at.add('ld.house', E.building(220, 40, 44, { brick: true, wall: ['#2c1a14', '#40241a', '#552e20', '#6a3a28', '#7e4632'], trim: PAL.cream, seed: 21, roofKind: 'tile', chimney: true,
    windows: [{ x: 14, z: 14, w: 14, h: 18, lit: true }, { x: 38, z: 14, w: 14, h: 18, lit: true }, { x: 150, z: 14, w: 14, h: 18, lit: true }, { x: 174, z: 14, w: 14, h: 18, lit: true }, { x: 198, z: 14, w: 14, h: 18, lit: true }],
    doors: [{ x: 84, w: 52, h: 26, lit: true }], sign: 'LINDEN' }));
  at.add('sign.linden', E.sign('LINDEN', { bg: '#1d3a5a', z: 34, lit: true }));
  at.add('tunnel.wall', tunnelWall());
  at.add('tunnel.lamp', tunnelLamp());
  at.add('house.suburb', E.building(70, 40, 34, { brick: true, wall: ['#2a1e1a', '#3a2a22', '#4a362a'], seed: 31, roofKind: 'tile', chimney: true, windows: [{ x: 10, z: 12, w: 12, h: 12, lit: true }, { x: 46, z: 12, w: 12, h: 12, lit: false }] }));
  at.add('house.suburb2', E.building(60, 36, 30, { wall: ['#2a2e34', '#363c44', '#444a54'], seed: 33, roofKind: 'slate', windows: [{ x: 8, z: 10, w: 10, h: 12, lit: false }, { x: 40, z: 10, w: 10, h: 12, lit: true, col: '#bcd8ff' }] }));
}

function boxSpr(fw, fd, h, top, front, mat) { const sp = new Sprite(fw, fd + h); sp.box(0, 0, fw, fd, h, top, front, mat); sp.outline(C('#0c0808')); return sp; }

export function departureBoard(rows, eerie = false) {
  const w = 72, h = 8 + rows.length * 9;
  const sp = new Sprite(w, h + 2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = (y === 0 || x === 0 || x === w - 1 || y === h - 1) ? ramp(PAL.metal, 0.3) : C('#0a0c10');
    sp.set(x, y, c, 36 - y * 0.05, MAT.UNLIT, 0, 0.95);
  }
  rows.forEach((r, i) => {
    const y = 3 + i * 9;
    const col = eerie && i === 1 ? '#ffd27a' : '#f2b84a';
    paintSmall(sp, r[0], 3, y, col);
    paintSmall(sp, r[1], 27, y, '#e8e0c8');
    paintSmall(sp, r[2], 66, y, col);
  });
  sp.anchor = { x: 0, y: h + 2 };
  return sp;
}
// tiny 3x5 font for boards
const SM = {
  '0': ['###', '# #', '# #', '# #', '###'], '1': [' # ', '## ', ' # ', ' # ', '###'], '2': ['## ', '  #', ' # ', '#  ', '###'], '3': ['## ', '  #', ' # ', '  #', '## '], '4': ['# #', '# #', '###', '  #', '  #'],
  '5': ['###', '#  ', '## ', '  #', '## '], '6': [' ##', '#  ', '###', '# #', '###'], '7': ['###', '  #', ' # ', ' # ', ' # '], '8': ['###', '# #', '###', '# #', '###'], '9': ['###', '# #', '###', '  #', '## '],
  ':': [' ', '#', ' ', '#', ' '], '-': ['   ', '   ', '###', '   ', '   '], '?': ['## ', '  #', ' # ', '   ', ' # '], ' ': ['  ', '  ', '  ', '  ', '  '],
  A: [' # ', '# #', '###', '# #', '# #'], B: ['## ', '# #', '## ', '# #', '## '], C: [' ##', '#  ', '#  ', '#  ', ' ##'], D: ['## ', '# #', '# #', '# #', '## '], E: ['###', '#  ', '## ', '#  ', '###'], F: ['###', '#  ', '## ', '#  ', '#  '],
  G: [' ##', '#  ', '# #', '# #', ' ##'], H: ['# #', '# #', '###', '# #', '# #'], I: ['###', ' # ', ' # ', ' # ', '###'], K: ['# #', '## ', '#  ', '## ', '# #'], L: ['#  ', '#  ', '#  ', '#  ', '###'], M: ['# #', '###', '###', '# #', '# #'],
  N: ['## ', '# #', '# #', '# #', '# #'], O: [' # ', '# #', '# #', '# #', ' # '], P: ['## ', '# #', '## ', '#  ', '#  '], R: ['## ', '# #', '## ', '# #', '# #'], S: [' ##', '#  ', ' # ', '  #', '## '], T: ['###', ' # ', ' # ', ' # ', ' # '],
  U: ['# #', '# #', '# #', '# #', '###'], V: ['# #', '# #', '# #', '# #', ' # '], W: ['# #', '# #', '###', '###', '# #'], Y: ['# #', '# #', ' # ', ' # ', ' # '], J: ['  #', '  #', '  #', '# #', ' # '], X: ['# #', '# #', ' # ', '# #', '# #'], '/': ['  #', '  #', ' # ', '#  ', '#  '],
};
export function paintSmall(sp, text, x, y, col, h = 36, glow = true) {
  let cx = x;
  for (const ch of text) {
    const g = SM[ch] || SM['?'];
    g.forEach((row, yy) => { for (let xx = 0; xx < row.length; xx++) if (row[xx] === '#') { sp.set(cx + xx, y + yy, col, h, MAT.UNLIT); if (glow) sp.glow(cx + xx, y + yy, col, 0.9); } });
    cx += g[0].length + 1;
  }
  return cx;
}
export { SM };

function routeDiagram(kind) {
  const w = 44, h = 30;
  const sp = new Sprite(w, h + 12);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) sp.set(x, y, (y === 0 || x === 0 || x === w - 1 || y === h - 1) ? ramp(PAL.wood, 0.3) : C('#d8d0b4'), 26, MAT.MATTE, 0, 0.95);
  // lines
  const line = (pts, col) => { for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let t = 0; t <= n; t++) sp.set(Math.round(x0 + (x1 - x0) * t / n), Math.round(y0 + (y1 - y0) * t / n), C(col), 26, MAT.MATTE); } };
  line([[3, 16], [20, 16], [40, 16]], '#2a2a2a');
  line([[20, 16], [30, 8], [40, 8]], '#2a5a9a');
  line([[20, 16], [30, 24], [40, 24]], '#9a3a2a');
  paintSmall(sp, 'Y', 41, 6, '#2a5a9a', 26, false);
  for (let y = h; y < h + 12; y++) sp.set(w / 2, y, ramp(PAL.metal, 0.4), 26 - (y - h), MAT.METAL);
  sp.anchor = { x: w / 2, y: h + 12 };
  return sp;
}

function leverFrame() {
  const sp = new Sprite(14, 18);
  sp.box(0, 0, 14, 6, 12, (u, v) => ramp(['#2a2c1e', '#3a3e28', '#4a5032'], 0.6), (u, v) => ramp(['#2a2c1e', '#3a3e28', '#4a5032'], 0.4), MAT.METAL);
  sp.anchor = { x: 0, y: 18 };
  return sp;
}

function wagon() {
  const sp = new Sprite(160, 72 + 26);
  sp.box(0, 0, 160, 72, 26, (u, v) => {
    let c = ramp(['#1e2224', '#2a2e30', '#363a3c'], 0.5 + (u % 20 === 0 ? -0.4 : 0));
    if (fbm(u * 0.08, v * 0.08, 3) > 0.55) c = ramp(['#94a2b8', '#b4c0d2', '#d4dce8'], fbm(u * 0.2, v * 0.2, 2));
    return c;
  }, (u, v) => (v > 22 ? C('#0a0a0a') : ramp(['#2a1a14', '#3a2418', '#4e301e', '#62402a'], 0.5 + (u % 32 === 0 ? -0.4 : 0) + (v === 0 ? 0.3 : 0))), MAT.METAL);
  return sp;
}

function receiver() {
  const sp = new Sprite(34, 24);
  sp.box(0, 0, 34, 8, 16, (u, v) => ramp(PAL.metal, 0.35), (u, v) => {
    if (v > 2 && v < 10 && u > 2 && u < 14) return C('#122018');                     // scope
    if (v > 3 && v < 9 && u > 18 && u < 30) return ((u - 24) ** 2 + (v - 6) ** 2 < 9) ? ramp(PAL.metal, 0.75) : ramp(PAL.metal, 0.3); // dial
    return ramp(['#2a2418', '#3a3220', '#4a402a'], 0.5);
  }, MAT.METAL);
  for (let u = 4; u < 13; u++) { sp.set(u, 8 + 6, C('#6aff9a'), 10, MAT.UNLIT); sp.glow(u, 14, '#5aff8a', 0.7); }
  return sp;
}

function wallMap() {
  const w = 40, h = 26;
  const sp = new Sprite(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) sp.set(x, y, (x === 0 || y === 0 || x === w - 1 || y === h - 1) ? ramp(PAL.wood, 0.3) : C('#c8c0a4'), 30 - y * 0.3, MAT.MATTE, 0, 0.95);
  const pts = [[4, 20], [12, 16], [20, 17], [27, 10], [35, 5]];
  for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let t = 0; t <= n; t++) sp.set(Math.round(x0 + (x1 - x0) * t / n), Math.round(y0 + (y1 - y0) * t / n), C('#3a3a3a'), 30, MAT.MATTE); }
  for (const [x, y] of pts) sp.set(x, y, C('#b02a20'), 30, MAT.MATTE);
  sp.anchor = { x: 0, y: h };
  return sp;
}

function column() {
  const h = 70;
  const sp = new Sprite(14, h + 10);
  sp.box(0, 0, 14, 10, h, (u, v) => ramp(['#3a3024', '#4a3e2e', '#5c4e3a'], 0.6), (u, v) => {
    let c = ramp(['#2a241c', '#3a3024', '#4a3e2e', '#5c4e3a', '#706048'], 0.4 + (u < 3 ? -0.2 : u > 10 ? -0.1 : 0.1));
    if (v < 4 || v > h - 6) c = ramp(['#4a3e2e', '#5c4e3a', '#706048', '#8a7858'], 0.6);
    if (u % 4 === 1 && v > 4 && v < h - 6) c = shade(c, 0.85);
    return c;
  }, MAT.MATTE);
  sp.anchor = { x: 0, y: h + 10 };
  return sp;
}

function bigBoard() {
  const w = 120, h = 46;
  const sp = new Sprite(w, h + 2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) sp.set(x, y, (y < 2 || x < 2 || x > w - 3 || y > h - 3) ? ramp(['#3a3024', '#5c4e3a', '#8a7858'], 0.5) : C('#07080b'), 50, MAT.UNLIT, 0, 0.95);
  paintSmall(sp, 'DEPARTURES', 4, 4, '#e8d8b0', 50);
  const rows = [['20:16', 'L17 LINDEN', '4'], ['20:16', 'L17 LINDEN', '3'], ['18:05', 'H06 HALEWOOD', '5'], ['--:--', 'NO SERVICE', '-']];
  rows.forEach((r, i) => { const y = 12 + i * 8; paintSmall(sp, r[0], 4, y, '#f2b84a', 50); paintSmall(sp, r[1], 28, y, '#e8e0c8', 50); paintSmall(sp, r[2], 108, y, '#f2b84a', 50); });
  sp.anchor = { x: 0, y: h + 2 };
  return sp;
}

function archWall() {
  const w = 128, d = 12, H = 80;
  const sp = new Sprite(w, d + H);
  sp.box(0, 0, w, d, H, (u, v) => ramp(['#2a241c', '#3a3024', '#4a3e2e'], 0.5), (u, v) => {
    const z = H - v;
    const ax = (u - w / 2) / (w / 2 - 14);
    const archTop = 30 + Math.sqrt(Math.max(0, 1 - ax * ax)) * 26;
    if (Math.abs(ax) < 1 && z < archTop) return null; // opening
    let c = ramp(['#2a241c', '#3a3024', '#4a3e2e', '#5c4e3a'], 0.45 + fbm(u * 0.05, z * 0.05, 7) * 0.25);
    if (Math.abs(ax) < 1.12 && Math.abs(z - archTop) < 3) c = ramp(['#5c4e3a', '#706048', '#8a7858'], 0.5);
    if (z % 16 === 0) c = shade(c, 0.85);
    return c;
  }, MAT.MATTE);
  return sp;
}

function tunnelWall() {
  const w = 64, d = 16, H = 60;
  const sp = new Sprite(w, d + H);
  sp.box(0, 0, w, d, H, (u, v) => ramp(['#0a0a0c', '#121216', '#1a1a20'], 0.4), (u, v) => {
    const row = Math.floor(v / 5), off = row % 2 ? 6 : 0;
    let c = ramp(['#0c0c0e', '#16161a', '#202026', '#2a2a32'], 0.35 + hash2(Math.floor((u + off) / 12), row, 2) * 0.3);
    if (v % 5 === 0 || (u + off) % 12 === 0) c = C('#08080a');
    if (fbm(u * 0.1, v * 0.1, 9) > 0.62) c = mix(c, C('#1e2a22'), 0.4); // seep
    return c;
  }, MAT.WET);
  return sp;
}
function tunnelLamp() {
  const sp = new Sprite(6, 4);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) { sp.set(x, y, y === 0 || x === 0 || x === 5 ? C('#2a2a2a') : C('#ffd890'), 30, MAT.UNLIT); if (y > 0 && x > 0 && x < 5) sp.glow(x, y, '#ffc060', 1.4); }
  sp.anchor = { x: 3, y: 4 };
  return sp;
}
