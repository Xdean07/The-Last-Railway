// Location-specific architecture sprites (station buildings, signs, boards).
import { Sprite, MAT, C, ramp, shade, mix, hash2, fbm } from './painter.js';
import * as E from './env_art.js';
import { EP } from './env_art.js';
import { PAL } from './train_art.js';
import { paintText, measure } from '../ui/font.js';

// The Ashfield station house's facade openings, shared by the house and the tally marks scratched around them.
const AF_WINDOWS = [{ x: 12, z: 14, w: 12, h: 16, lit: false }, { x: 32, z: 14, w: 12, h: 16, lit: false }, { x: 106, z: 14, w: 12, h: 16, lit: false }, { x: 126, z: 14, w: 12, h: 16, lit: true, col: '#d8c890' }];
const AF_DOORS = [{ x: 62, w: 26, h: 24, lit: false }];

export function buildLocationArt(at) {
  // Graybridge (ordinary origin): warm brick station house with lit windows, entrance arch.
  at.add('gb.house', E.building(220, 40, 44, { brick: true, wall: ['#2a1612', '#3e2018', '#53291e', '#683426', '#7c412e'], trim: PAL.cream, seed: 3, roofKind: 'tile', chimney: true,
    windows: [{ x: 14, z: 14, w: 14, h: 18, lit: true }, { x: 38, z: 14, w: 14, h: 18, lit: true }, { x: 150, z: 14, w: 14, h: 18, lit: true }, { x: 174, z: 14, w: 14, h: 18, lit: true }, { x: 198, z: 14, w: 14, h: 18, lit: false }],
    doors: [{ x: 84, w: 52, h: 26, lit: true }], sign: 'GRAYBRIDGE' }));
  at.add('gb.canopy', E.canopyRoof(96, 98, 4));
  at.add('gb.canopy.l', E.canopyRoof(96, 98, 4, { endL: true }));
  at.add('gb.canopy.r', E.canopyRoof(96, 98, 4, { endR: true }));
  at.add('af.canopy', E.canopyRoof(96, 98, 5, { worn: true }));
  at.add('af.canopy.out', E.canopyRoof(96, 98, 6, { worn: true, lamp: false }));
  at.add('af.canopy.l', E.canopyRoof(96, 98, 5, { worn: true, endL: true }));
  at.add('af.canopy.r', E.canopyRoof(96, 98, 6, { worn: true, lamp: false, endR: true }));
  at.add('gb.kiosk', E.building(40, 22, 24, { wall: ['#1c2c3c', '#24384c', '#2e4660', '#3a5674'], trim: PAL.cream, seed: 9, roofKind: 'tin', windows: [{ x: 6, z: 8, w: 28, h: 10, lit: true, col: '#ffe2b0' }] }));
  at.add('sign.graybridge', E.sign('GRAYBRIDGE', { bg: '#1d3a5a', z: 34, lit: true }));
  at.add('sign.p2', E.sign('2  LINDEN  L17', { bg: '#20262e', fg: '#f2c46a', z: 34, lit: true }));
  at.add('sign.p2arrow', E.sign('PLATFORM 2 ▶', { bg: '#1d3a5a', z: 30, lit: true, post: true }));
  at.add('sign.exit', E.sign('◀ WAY OUT', { bg: '#2a5a3a', z: 30, lit: true }));
  // Departure board (lit)
  at.add('gb.board', departureBoard([['19:42', 'LINDEN', '2'], ['19:55', 'MARSH END', '1'], ['20:10', 'NORTH COAST', '3']]));
  // Ashfield Junction: olive worn wooden station, maintenance shed with warm room.
  at.add('af.house', E.building(150, 36, 40, { wall: ['#26281a', '#323420', '#3e4228', '#4c5032', '#5c603c'], trim: ['#3a2a18', '#4e3a22', '#6a4e2c', '#866438'], seed: 5, wallKind: 'board', roofKind: 'slate', chimney: true,
    windows: AF_WINDOWS, doors: AF_DOORS, sign: 'ASHFIELD JUNCTION', signCol: '#d8d0a8' }));
  at.add('af.tallies', afTallies(150, 40, AF_WINDOWS, AF_DOORS));   // J01: scratched into the same facade, drawn over af.house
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
  at.add('ny.store', E.building(90, 40, 34, { wall: ['#3a3430', '#4e443a', '#62564a'], snowRoof: true, seed: 13, wallKind: 'board', roofKind: 'tile', windows: [{ x: 10, z: 12, w: 12, h: 10, lit: true, col: '#ffb060' }], doors: [{ x: 50, w: 20, h: 22, open: true }] }));   // a paraffin lamp left burning in the store window
  at.add('ny.generator', boxSpr(28, 16, 18, (u, v) => ramp(['#3a2a1a', '#5a3e22', '#7a5428', '#9a6a30'], 0.5 + (v % 4 === 0 ? -0.2 : 0)), (u, v) => (v > 4 && v < 12 && u > 3 && u < 12 ? ((u + v) % 2 ? C('#1a1a1a') : C('#3a3a3a')) : ramp(['#3a2a1a', '#5a3e22', '#7a5428', '#9a6a30'], 0.45)), MAT.METAL));
  at.add('ny.locker', boxSpr(26, 14, 30, (u, v) => ramp(['#76849a', '#94a2b8', '#b4c0d2', '#d4dce8'], 0.55 + (v < 2 ? 0.3 : 0) + (hash2(u, v, 71) - 0.5) * 0.08),   /* snow lying on the lid */ (u, v) => (u % 13 === 0 ? ramp(PAL.metal, 0.15) : (v === 14 && u % 13 === 10) ? ramp(PAL.metal, 0.8) : ramp(['#24343a', '#2e4048', '#3a5058', '#466068'], 0.5)), MAT.METAL));
  at.add('ny.shelf', boxSpr(30, 8, 24, (u, v) => ramp(PAL.wood, 0.4), (u, v) => (v % 8 === 0 ? ramp(PAL.wood, 0.5) : (u % 7 < 4 && v % 8 > 3) ? ramp(['#5a4a30', '#6a5a38', '#7a6a40'], hash2(u, v, 4)) : ramp(PAL.wood, 0.15)), MAT.WOOD));
  at.add('ny.manual', boxSpr(10, 6, 2, (u, v) => (v === 0 || v === 5 ? C('#7a2a2a') : (u === 1 ? C('#5a1a1a') : C('#e0d8c0'))), () => C('#5a1a1a'), MAT.MATTE));
  at.add('ny.barrier', E.fence(32, true));
  at.add('ny.wagon', wagon());
  yardArt(at);
  at.add('sign.northyard', E.sign('NORTH YARD', { bg: '#2a3440', fg: '#dce4ec', z: 34 }));
  // Listening Post: blue-green concrete facility with antenna.
  at.add('lp.building', listeningBuilding());
  at.add('lp.desk', lpDesk());
  at.add('lp.receiver', lpReceiver());
  at.add('lp.terminal', lpTerminal());
  at.add('lp.cabinet', lpCabinet());
  at.add('lp.map', lpMap());
  at.add('sign.listening', E.sign('SIGNAL STATION 7', { bg: '#163032', fg: '#bfe6dc', z: 34 }));
  // Concourse: grand terminal, columns, route boards.
  at.add('cc.column', ccColumn());
  at.add('cc.board', ccBoard());
  at.add('cc.arch', ccArch());
  at.add('cc.bench', ccBench());
  // Graybridge forecourt: kerbs, road markings, bollards, a taxi on the rank and a bus shelter
  forecourtArt(at);
  // ground for the memory fragments in the remembered landscape
  at.add('mem.ground.linden', E.fragmentGround(150, 38, 'platform', 31));
  at.add('mem.ground.square', E.fragmentGround(112, 84, 'paving', 32));
  at.add('mem.ground.busstop', E.fragmentGround(118, 34, 'pavement', 33));
  // Ashfield gone to seed: a worn desire line along the fence (sprite origin x0+100, y 208) and a path wandering
  // off into the woods (origin x0+430, y 220); rough seeding grass clumps for the margins
  at.add('af.path.fence', E.earthPath(1030, 44, [[1010, 16], [800, 24], [600, 18], [400, 28], [200, 22], [20, 30]], { seed: 51, width: 9, puddles: 0.24 }));
  at.add('af.path.woods', E.earthPath(200, 280, [[170, 12], [158, 40], [150, 66], [132, 96], [128, 122], [110, 150], [96, 176], [92, 200], [74, 228], [56, 252], [50, 270]], { seed: 52, width: 7, puddles: 0.22 }));
  for (let i = 0; i < 6; i++) at.add('af.tuft.' + i, E.seedTuft(60 + i));
  at.add('cc.lamp', ccLamp());
  at.add('cc.pendant', ccPendant());
  at.add('cc.clock', ccClock());
  at.add('cc.band', ccBand());
  at.add('cc.medal', ccMedal());
  at.add('sign.concourse', E.sign('CONCOURSE', { bg: '#3a2c18', fg: '#ffe6b0', z: 40, lit: true }));
  at.add('sign.plat4', E.sign('4  L17  LINDEN', { bg: '#20262e', fg: '#f2c46a', z: 34, lit: true }));
  at.add('sign.plat5', E.sign('5  H06  HALEWOOD', { bg: '#20262e', fg: '#9ad0ff', z: 34, lit: true }));
  at.add('sign.plat3', E.sign('3  L17  LINDEN', { bg: '#20262e', fg: '#f2c46a', z: 34, lit: true }));
  // Linden (apparent reality)
  at.add('ld.house', lindenHouse());
  at.add('ld.notice', ldNotice());
  at.add('ld.planter', ldPlanter());
  at.add('ld.bike', ldBike());
  at.add('af.payphone', afPayphone());
  at.add('prop.umbrella', umbrella());
  at.add('sign.linden', E.sign('LINDEN', { bg: '#1d3a5a', z: 34, lit: true }));
  at.add('tunnel.wall', tunnelWall());
  at.add('tunnel.sill', tunnelWall(7));   // the south wall as a low cutaway, so the coach and the floor below it stay visible
  at.add('tunnel.lamp', tunnelLamp());
  at.add('house.suburb', E.building(70, 40, 34, { brick: true, wall: ['#2a1e1a', '#3a2a22', '#4a362a'], seed: 31, roofKind: 'tile', chimney: true, windows: [{ x: 10, z: 12, w: 12, h: 12, lit: true }, { x: 46, z: 12, w: 12, h: 12, lit: false }] }));
  // Act 5 "remembered" biome and dense-forest undergrowth
  for (let i = 0; i < 3; i++) at.add('fern.' + i, E.fern(i * 7 + 3));
  at.add('fig.waiting', waitingFigure());
  at.add('mem.facade', memFacade());
  at.add('mem.timetable', memTimetable());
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






function tunnelWall(H = 60) {
  const w = 64, d = 16;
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

// ---------------------------------------------------------------------------------------------
// The remembered biome (Act 5): pieces of Eli's life standing quietly among the trees.

// The waiting figure: one still adult in a long dark coat, seen from behind, facing the line. Always the same
// sprite, so it reads as the same person every time it comes round. Near-black and unlit so it stays a clean
// silhouette in the lamp's pool, with a thin warm rim on the lamp side (left). 12x26, anchor (6, 26), feet at row 25.
export function waitingFigure() {
  const rows = [
    '....HHhh....',
    '...Hhhhhhh..',
    '...Hhhhhhh..',
    '...Hhhhhhh..',
    '...Hhhhhhh..',
    '....hhhhh...',
    '....kkkkk...',
    '..CCkkkkkcc.',
    '.CCccccccccd',
    '.Cccccccccdd',
    '.Ccxcccccxdd',
    '.Ccxcccccxdd',
    '.Ccxcccccxdd',
    '.Ccxcccccxdd',
    '.Ccxcccccxdd',
    '.Ccxcccccxdd',
    '.Ccxcccccxdd',
    '.gCcccccccg.',
    '..Ccccccccd.',
    '..Ccccccccd.',
    '..CCcccccdd.',
    '...Pp..pp...',
    '...Pp..pp...',
    '...Pp..pp...',
    '...Pp..pp...',
    '..sss..sss..',
  ];
  const col = { h: '#070608', H: '#3a2a1e', k: '#0b0a0d', c: '#09080b', C: '#2e221a', d: '#050507', x: '#030304', g: '#1c1412', p: '#070609', P: '#1e1814', s: '#040404' };
  const sp = new Sprite(12, 26);
  rows.forEach((row, y) => { for (let x = 0; x < 12; x++) {
    const ch = row[x]; if (ch === '.') continue;
    const nx = ch === 'C' || ch === 'H' || ch === 'P' ? -0.7 : ch === 'd' ? 0.6 : (x - 6) / 8;
    sp.set(x, y, C(col[ch]), Math.max(0.5, 25.5 - y), MAT.UNLIT, nx, y < 6 ? 0.2 : 0.85);
  } });
  sp.anchor = { x: 6, y: 26 };
  return sp;
}

// A fragment of Graybridge station house: same brick, cream trim and sign as the real one, cut down to one bay,
// with ivy taking back its ends and moss along the plinth. Footprint 72 x 14, facade 40. anchor (0, 54).
export function memFacade() {
  const d = 14, H = 40, w = 72;
  const sp = E.building(w, d, H, { brick: true, wall: ['#2a1612', '#3e2018', '#53291e', '#683426', '#7c412e'], trim: PAL.cream, seed: 3, roofKind: 'tile',
    windows: [{ x: 7, z: 13, w: 12, h: 16, lit: false }, { x: 53, z: 13, w: 12, h: 16, lit: true }], doors: [{ x: 28, w: 16, h: 24, lit: false }], sign: 'GRAYBRIDGE' });
  const ivy = ['#0e1a12', '#15261a', '#1d3322', '#27422c', '#33543a'];
  for (let y = 0; y < d + H; y++) for (let x = 0; x < w; x++) {
    if (!sp.has(x, y)) continue;
    const z = y < d ? H : H - (y - d);
    const edge = Math.min(x, w - 1 - x);
    // ivy climbs from both ends and the base, thinning upward
    const reach = 7 + fbm(y * 0.18, x < w / 2 ? 1 : 5, 41) * 9 - (z / H) * 4;
    const base = y >= d && z < 4 + fbm(x * 0.2, 2, 43) * 4;
    if ((edge < reach && hash2(x, y, 44) > 0.25 + edge / reach * 0.5) || (base && hash2(x, y, 45) > 0.35)) {
      const l = 0.45 - (x > w / 2 ? 0.12 : 0) + (hash2(x, y, 46) - 0.5) * 0.35;
      sp.set(x, y, ramp(ivy, Math.max(0, Math.min(1, l))), z + 0.5, MAT.FOLIAGE, x < w / 2 ? -0.4 : 0.4, 0.6);
    }
  }
  return sp;
}

// A Graybridge timetable case standing on its own two posts: blue header, the printed sheet behind glass, softly
// lit from inside, the 20:16 to Linden ringed in pen. 42 x 34, anchor (0, 34).
export function memTimetable() {
  const w = 42, bh = 24, ph = 10, sp = new Sprite(w, bh + ph);
  for (let y = 0; y < bh; y++) for (let x = 0; x < w; x++) {
    const frame = x < 2 || x >= w - 2 || y < 2 || y >= bh - 2;
    let c, m = MAT.GLASS, glow = null;
    if (frame) { c = ramp(PAL.livery, x === 0 || y === 0 ? 0.55 : x === w - 1 || y === bh - 1 ? 0.15 : 0.35); m = MAT.METAL; }
    else if (y < 8) { c = C('#1d3a5a'); }
    else {
      c = mix(C('#ece2c6'), C('#b8a888'), (y - 8) / (bh - 10) * 0.6);
      const ruled = (y - 9) % 3 === 0 && y < bh - 3;
      if (ruled && x > 3 && x < w - 4 && !(x > 17 && x < 20) && hash2(x >> 1, y, 51) > 0.18) c = C('#4a4640');
      glow = '#3a3020';
    }
    sp.set(x, y, c, 30 - y * 0.2, m, 0, 0.95);
    if (glow) sp.glow(x, y, glow, 0.5);
  }
  paintSmall(sp, 'TIMETABLE', 4, 2, '#ecebe2', 30, false);
  // the ringed departure
  const ry = 15;
  for (let y = ry - 2; y <= ry + 2; y++) for (let x = 3; x < 24; x++) sp.set(x, y, C('#e4d8ba'), 26, MAT.GLASS);
  paintSmall(sp, '20:16', 4, ry - 2, '#2a2420', 26, false);
  for (let x = 2; x < 25; x++) { sp.set(x, ry - 3, C('#a8302a'), 26, MAT.MATTE); sp.set(x, ry + 3, C('#a8302a'), 26, MAT.MATTE); }
  for (let y = ry - 3; y <= ry + 3; y++) { sp.set(2, y, C('#a8302a'), 26, MAT.MATTE); sp.set(24, y, C('#a8302a'), 26, MAT.MATTE); }
  // glass glint and a small roof cap
  for (let t = 0; t < 7; t++) sp.set(30 + t, 9 + t, C('#fff4dc'), 30, MAT.GLASS);
  for (let x = 0; x < w; x++) sp.set(x, 0, ramp(PAL.livery, 0.7), 31, MAT.METAL, 0, -0.3);
  // posts
  for (let y = bh; y < bh + ph; y++) for (const px of [6, w - 8]) { sp.set(px, y, ramp(PAL.metal, 0.5), bh + ph - y, MAT.METAL, -0.4, 0.6); sp.set(px + 1, y, ramp(PAL.metal, 0.2), bh + ph - y, MAT.METAL, 0.4, 0.6); }
  sp.anchor = { x: 0, y: bh + ph };
  return sp;
}

// ---------------------------------------------------------------------------------------------
// Listening Post (Signal Station 7): a weathered blue-green concrete station with roof plant, a cable run
// out to the mast, a stencilled 7 and a caged lamp over the door. Same 180x70 footprint and 56 facade.
const STEEL = ['#0e1416', '#162022', '#1e2c2e', '#283a3c', '#344a4c', '#43595a', '#566c6c'];
const LP_WALL = ['#101a1c', '#162426', '#1e3032', '#283e40', '#324c4e'];
function px(sp, x, y, c, z, m, nx = 0, ny = 0.95) { sp.set(x, y, typeof c === 'string' ? C(c) : c, z, m, nx, ny); }
// small raised box drawn onto a roof (top face rows y0..y0+dd-1, front face below), at roof height z0
function roofBox(sp, x0, y0, w, dd, hh, z0, top, front, m = MAT.METAL) {
  for (let v = 0; v < dd; v++) for (let u = 0; u < w; u++) { const c = top(u, v); if (c) px(sp, x0 + u, y0 + v, c, z0 + hh, m, 0, 0); }
  for (let v = 0; v < hh; v++) for (let u = 0; u < w; u++) { const c = front(u, v); if (c) px(sp, x0 + u, y0 + dd + v, c, z0 + hh - v - 0.5, m, u === 0 ? -0.4 : u === w - 1 ? 0.4 : 0, 0.9); }
}
export function listeningBuilding() {
  const w = 180, d = 70, H = 56;
  const sp = E.building(w, d, H, { wall: LP_WALL, roof: ['#141c1e', '#1a2426', '#222e30', '#2c3a3c', '#364648'], seed: 17, wallKind: 'concrete', roofKind: 'flat',
    windows: [{ x: 20, z: 24, w: 10, h: 18, lit: false }, { x: 44, z: 24, w: 10, h: 18, lit: false }, { x: 150, z: 24, w: 10, h: 18, lit: true, col: '#ffcf8a' }],
    doors: [{ x: 76, w: 28, h: 30, open: true }], sign: 'SIGNAL STATION 7', signCol: '#a8d0c8' });
  const S = (t) => ramp(STEEL, t);
  // --- roof: ponded rainwater in the low spots, tar-patched seams, a hatch, two plant units, cable tray to the mast
  for (let y = 3; y < d - 3; y++) for (let x = 3; x < w - 3; x++) {
    const n = fbm(x * 0.045, y * 0.07, 71);
    if (n > 0.64) px(sp, x, y, mix(C('#0b1416'), C('#1c2c30'), (n - 0.64) * 2.5 + (hash2(x, y, 72) > 0.96 ? 0.6 : 0)), H + 0.2, MAT.WATER, 0, 0);
    else if ((x % 36 === 17 || y % 23 === 11) && hash2(x, y, 73) > 0.2) px(sp, x, y, '#0d1213', H + 0.1, MAT.WET, 0, 0);
  }
  roofBox(sp, 22, 12, 14, 10, 3, H, (u, v) => (u === 0 || v === 0 ? S(0.7) : u === 13 || v === 9 ? S(0.25) : (u + v) % 5 === 0 ? S(0.35) : S(0.5)), (u) => S(u < 2 ? 0.45 : 0.28));
  for (const [ux, uy] of [[112, 10], [140, 10]]) {
    roofBox(sp, ux, uy, 22, 14, 5, H, (u, v) => {
      const r = Math.hypot(u - 10.5, v - 6.5);
      if (r < 5.5) { const a = Math.atan2(v - 6.5, u - 10.5); return r < 1.2 ? S(0.6) : (Math.floor((a + Math.PI) / (Math.PI / 3)) % 2 ? C('#0a0e0f') : S(0.2)); }
      return u === 0 || v === 0 ? S(0.75) : u === 21 || v === 13 ? S(0.25) : r < 6.5 ? S(0.3) : S(0.55);
    }, (u, v) => (v === 0 ? S(0.6) : u % 3 === 1 ? S(0.18) : S(0.38)));
  }
  for (let x = 134; x < w - 1; x++) for (let k = 0; k < 3; k++) px(sp, x, 34 + k, k === 1 ? (x % 4 === 0 ? S(0.6) : C('#121212')) : S(k === 0 ? 0.55 : 0.25), H + 1.5, MAT.METAL, 0, k === 0 ? -0.3 : 0.3);
  for (let y = 24; y < 34; y++) for (let k = 0; k < 3; k++) px(sp, 134 + k, y, k === 1 ? C('#121212') : S(k === 0 ? 0.55 : 0.25), H + 1.5, MAT.METAL);
  for (const [x, y] of [[30, 48], [86, 26], [70, 56]]) for (let k = -2; k <= 2; k++) { px(sp, x + k, y, S(0.4), H + 0.5, MAT.METAL); px(sp, x, y + k, S(0.4), H + 0.5, MAT.METAL); } // drains
  // --- facade
  const F = (x, z) => [x, d + (H - 1 - z)];                               // facade pixel at height z
  const fset = (x, z, c, m = MAT.MATTE, nx = 0, ny = 0.95) => { const [fx, fy] = F(x, z); px(sp, fx, fy, c, z + 0.5, m, nx, ny); };
  // stencilled "7", sun-faded paint, right of the door
  for (let z = 6; z < 36; z++) for (let x = 112; x < 134; x++) {
    const top = z >= 30 && x >= 113, off = x - (128 - (30 - z) * 0.55), diag = z < 30 && off >= 0 && off < 5;
    const gap = top && x === 123;                                        // stencil bridge
    if ((top || diag) && !gap && hash2(x, z, 74) > 0.14) fset(x, z, mix(C('#a8bab0'), C('#566a66'), 0.2 + hash2(x, z, 75) * 0.5));
  }
  // hazard stripes on the door jambs and a caged bulkhead lamp above the door
  for (let z = 1; z < 30; z++) for (const x of [74, 75, 104, 105]) fset(x, z, ((z + (x > 100 ? 2 : 0)) >> 1) % 2 ? '#c8a024' : '#141414', MAT.METAL);
  for (let x = 86; x < 95; x++) for (let z = 31; z < 36; z++) {
    const cage = x === 86 || x === 94 || z === 35 || x === 90;
    fset(x, z, cage ? S(0.5) : '#ffe2a8', cage ? MAT.METAL : MAT.UNLIT);
    if (!cage) { const [fx, fy] = F(x, z); sp.glow(fx, fy, '#ffc070', 1.2); }
  }
  // louvred vent, conduit to a junction box, small warning plate
  for (let x = 58; x < 70; x++) for (let z = 36; z < 46; z++) fset(x, z, (x === 58 || x === 69 || z === 36 || z === 45) ? S(0.55) : (z % 2 ? S(0.15) : S(0.42)), MAT.METAL, 0, z % 2 ? 0.95 : 0.4);
  for (let z = 6; z < 52; z++) { fset(166, z, S(0.55), MAT.METAL, -0.4); fset(167, z, S(0.22), MAT.METAL, 0.4); }
  for (let x = 162; x < 172; x++) for (let z = 10; z < 22; z++) fset(x, z, (x === 162 || z === 21) ? S(0.65) : (x === 171 || z === 10) ? S(0.2) : S(0.4), MAT.METAL);
  for (let x = 164; x < 170; x++) for (let z = 13; z < 18; z++) fset(x, z, (x + z) % 2 ? '#c8a024' : '#1a1a1a', MAT.METAL);
  return sp;
}

export function lpDesk() {
  const sp = new Sprite(48, 28), S = (t) => ramp(STEEL, t);
  // desktop, as placed in Signal Station 7: the logbook centred near u 24 (the logbook interaction point),
  // a green-shaded desk lamp at u 28 behind it (the location's warm desk light), mug, pencil, headset, a loose sheet
  sp.box(0, 0, 48, 14, 14, (u, v) => {
    if (u >= 25 && u < 32 && v < 3) return v === 0 ? C('#1e4a2a') : u === 25 || u === 31 ? C('#123018') : C('#2a6a3a');                 // lamp shade
    if (u >= 17 && u < 33 && v >= 4 && v < 12) { if (u === 25) return C('#8a826c'); return (v - 5) % 2 === 0 && (u - 17) % 8 > 0 && (u - 17) % 8 < 7 && v < 11 ? C('#7a7466') : C(u > 25 ? '#efe4c6' : '#e4d8b8'); } // logbook
    if (Math.hypot(u - 9.5, v - 5.5) < 2) return Math.hypot(u - 9.5, v - 5.5) < 1 ? C('#2a1a10') : C('#c8c2b4');                          // mug
    if (v === 10 && u > 4 && u < 12) return C('#d8b040');                                                                                 // pencil
    if (Math.abs(Math.hypot(u - 40, v - 9) - 3.5) < 0.7 && v < 11) return C('#1a1a1a');                                                // headset band
    if ((u === 37 || u === 43) && v >= 9 && v < 12) return C('#262626');
    if (u >= 35 && u < 46 && v >= 1 && v < 4) return C('#cfc8b0');                                                                       // loose sheet
    const pool = Math.max(0, 1 - Math.hypot(u - 28, (v - 3) * 1.6) / 9);                                                                 // lamp light on the steel
    return mix(S(u === 0 || v === 0 ? 0.62 : 0.48 + (hash2(u, v, 81) - 0.5) * 0.06), C('#8a7a52'), pool * 0.5);
  }, (u, v) => {
    if (v < 2) return S(v === 0 ? 0.55 : 0.2);                                                                                                  // top edge
    if (u >= 15 && u < 33) return v < 4 ? S(0.3) : C('#07090a');                                                                             // kneehole
    const lu = u < 15 ? u : u - 33;
    if (lu === 0 || lu === 14) return S(0.2);
    if ((v - 2) % 4 === 0) return S(0.18);                                                                                                       // drawer gaps
    if ((v - 2) % 4 === 2 && lu >= 5 && lu <= 9) return S(0.75);                                                                                // handles
    return S(0.4 - (lu > 10 ? 0.05 : 0));
  }, MAT.METAL);
  for (let u = 26; u < 31; u++) sp.glow(u, 3, '#ffcf80', 0.9);                                                                     // lit underside of the shade
  sp.outline(C('#060808'));
  sp.anchor = { x: 0, y: 28 };
  return sp;
}

// Receiver console: a big backlit tuning dial with a red needle, a glowing signal-bar meter, knobs, speaker grille.
export function lpReceiver() {
  const sp = new Sprite(34, 24), S = (t) => ramp(STEEL, t);
  sp.box(0, 0, 34, 8, 16, (u, v) => (u === 0 || v === 0 ? S(0.65) : v > 1 && v < 6 && u > 22 && u < 31 && u % 2 ? S(0.2) : S(0.48)), (u, v) => {
    if (u === 0 || u === 33 || v === 15) return S(0.22);
    if (v === 0) return S(0.62);
    return mix(C('#3a3224'), C('#2a2418'), v / 16);
  }, MAT.METAL);
  const fy = 8;
  // tuning dial: cream backlit face, tick marks, red needle
  const cx = 9.5, cy = fy + 7.5;
  for (let y = fy + 1; y < fy + 15; y++) for (let x = 2; x < 18; x++) {
    const r = Math.hypot(x + 0.5 - cx - 0.5, y + 0.5 - cy);
    if (r > 6.8) continue;
    if (r > 5.8) { px(sp, x, y, ramp(PAL.metal, x < cx ? 0.75 : 0.35), 10, MAT.METAL, (x - cx) / 7, (y - cy) / 7); continue; }
    const a = Math.atan2(y + 0.5 - cy, x + 0.5 - cx);
    let c = mix(C('#f6e0a8'), C('#d8a860'), r / 6);
    if (r > 4.2 && Math.round((a + Math.PI) / (Math.PI / 8)) % 1 === 0 && Math.abs(((a + Math.PI) / (Math.PI / 8)) % 1 - 0.5) > 0.38) c = C('#3a2a1a');
    px(sp, x, y, c, 10, MAT.UNLIT); sp.glow(x, y, '#ffb850', 0.75);
  }
  const na = -2.3;
  for (let t = 0; t < 5.2; t += 0.5) { const x = Math.round(cx + Math.cos(na) * t), y = Math.round(cy + Math.sin(na) * t); px(sp, x, y, '#c8281e', 10, MAT.UNLIT); sp.glow(x, y, '#ff3a20', 0.5); }
  px(sp, Math.round(cx), Math.round(cy), '#1a1a1a', 10, MAT.METAL);
  // signal-bar meter (8 bars rising, 5 lit)
  for (let b = 0; b < 8; b++) for (let k = 0; k <= 1 + Math.floor(b * 0.6); k++) {
    const x = 20 + b, y = fy + 6 - k, lit = b < 5, col = b < 3 ? '#6aff9a' : '#d8ff6a';
    px(sp, x, y, lit ? col : '#1e2a1e', 10, lit ? MAT.UNLIT : MAT.GLASS); if (lit) sp.glow(x, y, col, 0.9);
  }
  for (let x = 19; x < 29; x++) { px(sp, x, fy + 1, '#0a0e0a', 10, MAT.GLASS); px(sp, x, fy + 7, S(0.6), 10, MAT.METAL); }
  for (let x = 29; x < 32; x++) for (let y = fy + 2; y < fy + 7; y++) px(sp, x, y, (x + y) % 2 ? '#e8d8a0' : '#2a2418', 10, MAT.MATTE); // channel card
  // knobs and speaker grille
  for (const kx of [21, 25, 29]) { px(sp, kx, fy + 9, S(0.8), 10, MAT.METAL, -0.5, 0.4); px(sp, kx + 1, fy + 9, S(0.4), 10, MAT.METAL, 0.5, 0.4); px(sp, kx, fy + 10, S(0.35), 10, MAT.METAL); px(sp, kx + 1, fy + 10, S(0.2), 10, MAT.METAL); }
  for (let x = 20; x < 32; x++) for (let y = fy + 12; y < fy + 15; y++) px(sp, x, y, (x + y) % 2 ? '#141210' : '#3a3428', 10, MAT.FABRIC);
  sp.outline(C('#060808'));
  sp.anchor = { x: 0, y: 24 };
  return sp;
}

// CRT terminal: glowing green screen with lines of text, keyboard plinth.
export function lpTerminal() {
  const sp = new Sprite(16, 28), S = (t) => ramp(['#2a2a26', '#3a3a34', '#4c4c44', '#605f55', '#76746a'], t);
  sp.box(0, 0, 16, 8, 20, (u, v) => (v < 2 ? S(0.3) : u === 0 || v === 2 ? S(0.8) : S(0.55)), (u, v) => {
    if (v >= 14) return v === 14 ? S(0.8) : (v < 18 && u > 1 && u < 14 && (u + v) % 2 === 0) ? S(0.25) : S(0.5);  // keyboard
    if (u === 0 || u === 15 || v === 0 || v === 13) return S(u === 0 || v === 0 ? 0.75 : 0.3);
    if (u === 1 || u === 14 || v === 1 || v === 12) return S(0.15);
    return null;
  }, MAT.MATTE);
  for (let y = 10; y < 20; y++) for (let x = 2; x < 14; x++) {
    const ln = y - 11, text = ln >= 0 && ln % 2 === 0 && ln < 8 && x > 2 && x < 13 - (ln * 7 % 5) && hash2(x, y, 91) > 0.25;
    const edge = x === 2 || x === 13 || y === 10 || y === 19;
    const c = text ? C('#9affc0') : mix(C('#0e3a26'), C('#06180f'), edge ? 0.7 : (Math.hypot(x - 7.5, y - 14.5) / 8));
    px(sp, x, y, c, 16, MAT.UNLIT); sp.glow(x, y, text ? '#5aff9a' : '#0a4a2a', text ? 0.9 : 0.6);
  }
  px(sp, 4, 18, '#d0ffe0', 16, MAT.UNLIT); sp.glow(4, 18, '#9affc0', 1.2);                                                                   // cursor
  sp.outline(C('#060808'));
  sp.anchor = { x: 0, y: 28 };
  return sp;
}

// Equipment rack: tape reels, rows of status LEDs, vent slots.
export function lpCabinet() {
  const sp = new Sprite(14, 40), S = (t) => ramp(STEEL, t);
  sp.box(0, 0, 14, 10, 30, (u, v) => (u === 0 || v === 0 ? S(0.65) : (v % 3 === 1 && u > 2 && u < 11) ? S(0.2) : S(0.45)), (u, v) => {
    if (u === 0 || u === 13) return S(u === 0 ? 0.5 : 0.2);
    if (v === 0) return S(0.62);
    if (v >= 2 && v < 11) {                                                                                     // two tape reels behind glass
      const r1 = Math.hypot(u - 4, v - 6), r2 = Math.hypot(u - 9.5, v - 6);
      const r = Math.min(r1, r2);
      if (r < 1) return S(0.7); if (r < 2.5) return C('#2a1e16'); if (r < 3) return S(0.6);
      return C('#0c1214');
    }
    if (v === 11 || v === 18 || v === 25) return S(0.15);
    if (v > 26) return (u % 2 && v === 28) ? S(0.1) : S(0.35);
    return S(0.38);
  }, MAT.METAL);
  const leds = ['#5aff7a', '#5aff7a', '#ffb02a', '#5aff7a', '#ff3a2a', '#5aff7a'];
  for (let r = 0; r < 2; r++) for (let k = 0; k < 5; k++) {
    const x = 2 + k * 2, y = 10 + 13 + r * 7, col = leds[(k + r * 3) % 6], on = hash2(k, r, 93) > 0.25;
    px(sp, x, y, on ? col : '#1a1a1a', 14, on ? MAT.UNLIT : MAT.GLASS); if (on) sp.glow(x, y, col, 1.0);
  }
  for (let r = 0; r < 2; r++) for (let x = 2; x < 12; x++) px(sp, x, 10 + 15 + r * 7, x % 2 ? S(0.12) : S(0.3), 14, MAT.METAL);
  sp.outline(C('#060808'));
  sp.anchor = { x: 0, y: 40 };
  return sp;
}

// Wall map: survey sheet with contour lines, the river, the line through the cutting, a red pin at Station 7.
export function lpMap() {
  const w = 40, h = 26, sp = new Sprite(w, h);
  const rail = (x) => 20 - x * 0.28 + Math.sin(x * 0.2) * 2;
  const river = (x) => 6 + x * 0.12 + Math.sin(x * 0.35) * 2.2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let c, m = MAT.MATTE;
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) c = ramp(PAL.wood, x === 0 || y === 0 ? 0.5 : 0.2), m = MAT.WOOD;
    else {
      const e = fbm(x * 0.07, y * 0.09, 95) * 1.4 + (y / h) * 0.3;
      const band = (e * 9) % 1;
      c = mix(C('#d4ccae'), C('#b4c09a'), Math.min(1, Math.max(0, e - 0.5)));
      if (band < 0.13) c = mix(c, C('#8a6a44'), 0.55);                       // contour
      if (Math.abs(y - river(x)) < 0.8) c = C('#4a7aa8');
      if (Math.abs(y - rail(x)) < 0.6) c = x % 3 === 0 ? C('#e8e2d0') : C('#1a1a1a');
      if (x > 2 && x < 9 && y > 2 && y < 6) c = (y === 3 && x < 8) || (y === 5 && x < 6) ? C('#4a4438') : c;   // legend
    }
    px(sp, x, y, c, 30 - y * 0.3, m);
  }
  const pinX = 27, pinY = Math.round(rail(27)) - 2;
  for (const [x, y, c] of [[pinX, pinY, '#e0302a'], [pinX + 1, pinY, '#a01a18'], [pinX, pinY - 1, '#ff6a5a'], [pinX, pinY + 1, '#5a1a18']]) px(sp, x, y, c, 30, MAT.MATTE);
  for (const [x, y] of [[13, 15], [33, 9]]) px(sp, x, y, '#1a1a1a', 30, MAT.MATTE);                         // stations
  sp.anchor = { x: 0, y: h };
  return sp;
}

// ---------------------------------------------------------------------------------------------
// Concourse: the finale's vast, luminous terminal. Warm marble, gilt metal, split-flap boards. Grand but quiet.
const MARBLE = ['#3a3026', '#4e4234', '#665846', '#806e58', '#9c886c', '#b8a282', '#d2bc98'];
const GILT = ['#3a2810', '#5a4018', '#7e5c22', '#a47c30', '#c89c44', '#e8c068'];
const Mb = (t) => ramp(MARBLE, t), Gt = (t) => ramp(GILT, t);

// Fluted marble column with a gilt capital and base. 14x80, footprint 14x10, h 70, anchor (0, 80).
export function ccColumn() {
  const h = 70, sp = new Sprite(14, h + 10);
  sp.box(0, 0, 14, 10, h, (u, v) => {
    if (u === 0 || v === 0) return Gt(0.85);
    if (u === 13 || v === 9) return Gt(0.35);
    return Gt(0.55 + (hash2(u, v, 61) - 0.5) * 0.1);
  }, (u, v) => {
    const shadeU = 0.18 - u * 0.03;                                       // round shaft lit from the left
    if (v < 3) return Gt(v === 0 ? 0.9 : v === 1 ? 0.6 : 0.3);            // abacus
    if (v < 8) { if (v === 5 && u % 3 === 1) return Gt(0.2); return Gt(0.7 + shadeU - (v - 3) * 0.04); } // echinus with egg-and-dart dots
    if (v === 8) return Gt(0.25);
    if (v >= h - 7) { const bv = v - (h - 7); return bv === 0 || bv === 4 ? Gt(0.85 + shadeU) : bv === 6 ? Mb(0.2) : Gt(0.5 + shadeU); } // gilt base rings
    const flute = u % 3;
    let t = 0.56 + shadeU + (flute === 0 ? 0.1 : flute === 2 ? -0.14 : 0) + (fbm(u * 0.3, v * 0.05, 62) - 0.5) * 0.12;
    if (u === 0) t -= 0.05; if (u === 13) t = 0.2;
    if (Math.abs(Math.sin(v * 0.21 + u * 0.4) + fbm(u * 0.5, v * 0.1, 63) - 1.2) < 0.06) t -= 0.12;      // veining
    return Mb(t);
  }, MAT.MATTE);
  // gilt parts get metal response
  for (let y = 0; y < h + 10; y++) for (let x = 0; x < 14; x++) {
    const v = y - 10; if (y < 10 || v < 9 || v >= h - 7) { if (sp.has(x, y)) { const i = (y * 14 + x) * 4; sp.dat[i + 1] = MAT.METAL; } }
  }
  sp.anchor = { x: 0, y: h + 10 };
  return sp;
}

// Large departures board: gilt frame with corner rosettes, a header, and the departures on split-flap cells.
// Rows are unchanged from the original board. 120x48, anchor (0, 48).
export function ccBoard() {
  const w = 120, h = 46, sp = new Sprite(w, h + 2);
  for (let y = 0; y < h + 2; y++) for (let x = 0; x < w; x++) {
    let c, m = MAT.UNLIT, glow = null;
    const fr = Math.min(x, y, w - 1 - x, h - 1 - y);
    if (y >= h) { if (x > 8 && x < w - 8) { c = Gt(y === h ? 0.4 : 0.2); m = MAT.METAL; } else continue; }  // bottom moulding
    else if (fr < 3) {
      m = MAT.METAL;
      c = fr === 0 ? Gt(0.3) : fr === 1 ? Gt(((x + y) % 3 === 0) ? 0.95 : 0.7) : Gt(0.4);           // beaded gilt frame
      const cx = x < w / 2 ? 2 : w - 3, cy = y < h / 2 ? 2 : h - 3;
      if (Math.hypot(x - cx, y - cy) < 2.2) c = Gt(Math.hypot(x - cx, y - cy) < 1 ? 1 : 0.55);           // rosettes
    } else if (y < 11) { c = mix(C('#1a1408'), C('#0c0a06'), (y - 3) / 8); if (y === 10) c = Gt(0.5), m = MAT.METAL; }
    else c = C('#07080b');
    px(sp, x, y, c, 50, m);
    if (glow) sp.glow(x, y, glow, 0.5);
  }
  // split-flap cells for every character position (time 5, destination 12, platform 1)
  const fields = [[4, 5], [28, 12], [108, 1]];
  const rows = [['20:16', 'L17 LINDEN', '4'], ['20:16', 'L17 LINDEN', '3'], ['18:05', 'H06 HALEWOOD', '5'], ['--:--', 'NO SERVICE', '-']];
  rows.forEach((r, i) => {
    const y = 12 + i * 8;
    for (const [fx, n] of fields) for (let k = 0; k < n; k++) for (let yy = y - 1; yy < y + 6; yy++) for (let xx = fx + k * 4 - 1; xx < fx + k * 4 + 3; xx++) {
      const split = yy === y + 2;
      px(sp, xx, yy, xx === fx + k * 4 - 1 ? C('#050607') : split ? C('#0a0b0e') : C(yy < y + 2 ? '#1c1e24' : '#16181d'), 50, MAT.UNLIT);
    }
    paintSmall(sp, r[0], 4, y, '#f2b84a', 50); paintSmall(sp, r[1], 28, y, '#e8e0c8', 50); paintSmall(sp, r[2], 108, y, '#f2b84a', 50);
    for (const [fx, n] of fields) for (let xx = fx; xx < fx + n * 4; xx++) { const i = ((y + 2) * w + xx) * 4; if (sp.emi[i + 3]) { sp.alb[i] *= 0.7; sp.alb[i + 1] *= 0.7; sp.alb[i + 2] *= 0.7; } }
  });
  paintSmall(sp, 'DEPARTURES', 4, 4, '#e8d8b0', 50);
  // a small gilt clock face set into the header's right end
  for (let y = 3; y < 10; y++) for (let x = 107; x < 116; x++) { const r = Math.hypot(x - 111, (y - 6.3) * 1.2); if (r < 4) { px(sp, x, y, r > 3.2 ? Gt(0.7) : C('#f0e4c4'), 50, r > 3.2 ? MAT.METAL : MAT.UNLIT); if (r <= 3.2) sp.glow(x, y, '#c8b080', 0.5); } }
  px(sp, 111, 4, '#1a1410', 50, MAT.UNLIT); px(sp, 111, 5, '#1a1410', 50, MAT.UNLIT); px(sp, 112, 6, '#1a1410', 50, MAT.UNLIT);
  sp.anchor = { x: 0, y: h + 2 };
  return sp;
}

// Archway: rusticated marble wall with gilt pilasters, voussoirs and a carved keystone around the same opening,
// dentilled cornice, and a lit clock over the keystone. 128x92 (footprint 128x12, facade 80), anchor (0, 92).
export function ccArch(hh = 20, mm = 16) {
  const w = 128, d = 12, H = 80, sp = new Sprite(w, d + H);
  const archTopAt = (u) => { const ax = (u - w / 2) / (w / 2 - 14); return Math.abs(ax) < 1 ? 30 + Math.sqrt(Math.max(0, 1 - ax * ax)) * 26 : -1; };
  sp.box(0, 0, w, d, H, (u, v) => (v === 0 ? Gt(0.6) : v === d - 1 ? Mb(0.35) : Mb(0.5 + (hash2(u >> 3, v, 64) - 0.5) * 0.08)), (u, v) => {
    const z = H - v - 0.5, at = archTopAt(u);
    if (at > 0 && z < at) return null;                                     // opening (unchanged)
    // cornice with dentils
    if (z > H - 3) return Gt(z > H - 1 ? 0.85 : 0.45);
    if (z > H - 6) return (u % 4 < 2) ? Mb(0.7) : Mb(0.25);
    if (z > H - 7) return Mb(0.2);
    // pilasters with gilt capitals
    if (u < 10 || u >= w - 10) {
      const pu = u < 10 ? u : u - (w - 10);
      if (z > H - 13) return Gt(pu === 0 || pu === 9 ? 0.4 : 0.75 - (z > H - 9 ? 0.2 : 0));
      if (z < 6) return Gt(z < 2 ? 0.35 : 0.6);
      return Mb(pu === 0 ? 0.42 : pu === 9 ? 0.22 : (pu % 3 === 1 ? 0.62 : 0.5));
    }
    // voussoirs: a 7px ring of wedge stones following the arch, keystone at the crown
    const ax = (u - w / 2) / (w / 2 - 14), ring = Math.sqrt(Math.max(0, 1 - Math.min(1, ax * ax)));
    const top = 30 + ring * 26;
    if (Math.abs(ax) < 1.18 && z >= top - 0.5 && z < top + 7) {
      if (Math.abs(u - w / 2) < 5 && z < top + 9) return Mb(0.8 - (Math.abs(u - w / 2) > 3 ? 0.25 : 0) + (z > top + 5 ? 0.05 : 0)); // keystone
      const a = Math.atan2(z - 30, (u - w / 2) * 0.55), seg = Math.floor(a / 0.16);
      if (Math.abs(a / 0.16 - Math.round(a / 0.16)) < 0.12) return Mb(0.18);                                         // joints
      return Mb(0.62 + (hash2(seg, 1, 65) - 0.5) * 0.12 - (z - top) * 0.015);
    }
    if (Math.abs(u - w / 2) < 5 && z >= top && z < top + 9) return Mb(0.75);
    if (Math.abs(ax) < 1.25 && z >= top - 1.5 && z < top - 0.5) return Gt(0.7);                                     // gilt inner edge
    // rusticated courses
    const row = Math.floor(z / 8), off = row % 2 ? 12 : 0;
    let t = 0.46 + (hash2(Math.floor((u + off) / 24), row, 66) - 0.5) * 0.1 + (fbm(u * 0.06, z * 0.06, 67) - 0.5) * 0.12;
    if (Math.floor(z) % 8 === 0 || (u + off) % 24 === 0) t = 0.24; else if (Math.floor(z) % 8 === 7) t += 0.08;
    return Mb(t);
  }, MAT.MATTE);
  // clock in the spandrel above the keystone
  const cy = d + (H - 1 - 70), cx = w / 2;
  for (let y = cy - 7; y <= cy + 7; y++) for (let x = cx - 8; x <= cx + 7; x++) {
    const r = Math.hypot(x - cx + 0.5, y - cy);
    if (r > 7.2) continue;
    if (r > 6) { px(sp, x, y, Gt(x < cx ? 0.85 : 0.45), 72, MAT.METAL, (x - cx) / 8, (y - cy) / 8); continue; }
    px(sp, x, y, mix(C('#f6ecd0'), C('#d8c8a0'), r / 6), 72, MAT.UNLIT); sp.glow(x, y, '#e8d0a0', 0.6);
  }
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; px(sp, Math.round(cx - 0.5 + Math.sin(a) * 4.8), Math.round(cy - Math.cos(a) * 4.8), '#4a3a28', 72, MAT.UNLIT); }
  const hand = (a, len) => { for (let t = 0; t <= len; t += 0.5) px(sp, Math.round(cx - 0.5 + Math.sin(a) * t), Math.round(cy - Math.cos(a) * t), '#18120c', 72, MAT.UNLIT); };
  hand(((hh % 12) + mm / 60) / 12 * Math.PI * 2, 3.2); hand(mm / 60 * Math.PI * 2, 5);
  sp.anchor = { x: 0, y: d + H };
  return sp;
}

// Grand bench: polished dark wood slats between cast brass ends. 26x14, anchor (0, 14).
export function ccBench() {
  const sp = new Sprite(26, 14);
  const W = (t) => ramp(['#1e0e08', '#2e160c', '#421f10', '#5a2c16', '#74391c', '#904a26'], t);
  sp.box(0, 4, 26, 6, 4, (u, v) => (u < 2 || u > 23 ? Gt(u === 0 ? 0.8 : 0.45) : v % 2 ? W(0.7 - (u > 20 ? 0.1 : 0)) : W(0.25)), (u, v) => (u < 2 || u > 23 ? Gt(0.4) : v === 0 ? W(0.55) : (u % 12 < 2 ? Gt(0.3) : null)), MAT.WOOD);
  for (let u = 0; u < 26; u++) for (let v = 0; v < 4; v++) {
    const brass = u < 2 || u > 23;
    const c = brass ? Gt(v === 0 ? 0.95 : u === 0 || u === 24 ? 0.7 : 0.4) : v === 0 ? W(0.85) : v === 2 ? W(0.15) : W(0.55);
    px(sp, u, v, c, 12 - v, brass ? MAT.METAL : MAT.WOOD, 0, v === 0 ? 0.3 : 0.9);
  }
  sp.anchor = { x: 0, y: 14 };
  return sp;
}

// New: brass standard lamp with three opal globes. 14x58, anchor (7, 58). Suggested light z 52, r 120.
export function ccLamp() {
  const sp = new Sprite(14, 58);
  for (let y = 12; y < 58; y++) {
    const z = 57 - y, base = y > 52, w2 = base ? 3 + (y - 52) * 0.6 : (y % 12 === 0 ? 2 : 1);
    for (let x = Math.round(7 - w2); x < Math.round(7 + w2); x++) px(sp, x, y, Gt(x < 7 ? 0.8 : 0.35), z, MAT.METAL, (x - 7) / 4, 0.7);
  }
  for (let x = 2; x < 12; x++) px(sp, x, 11, Gt(x < 7 ? 0.8 : 0.4), 46, MAT.METAL, 0, 0.4);                           // crossbar
  for (const [gx, gy] of [[2.5, 7.5], [7, 3], [11.5, 7.5]]) {
    for (let y = Math.floor(gy - 3); y <= gy + 3; y++) for (let x = Math.floor(gx - 3); x <= gx + 3; x++) {
      const r = Math.hypot(x + 0.5 - gx, y + 0.5 - gy); if (r > 2.4) continue;
      px(sp, x, y, mix(C('#fff2d8'), C('#d8a868'), Math.min(1, r / 2.4 + (x + 0.5 > gx ? 0.25 : 0))), 50 - (y - gy), MAT.UNLIT); sp.glow(x, y, '#ffd890', 1.0 - r * 0.2);
    }
    px(sp, Math.floor(gx), Math.floor(gy + 2.6), Gt(0.6), 48, MAT.METAL);
  }
  sp.anchor = { x: 7, y: 58 };
  return sp;
}

// Hanging corona for the Concourse vault: a brass rod dropping out of the dark, a gilt ring with four small globes
// round a big opal one. 19x56, anchor set so the opal globe hangs at z 56 over the floor point (no collider: it is
// up in the air). Its light is placed at the same height, so each warm pool on the marble has a visible source.
export function ccPendant() {
  const O = 150, sp0 = new Sprite(19, 56 + O);   // rod stays south of the platform edge, so it never crosses a train
  const A = 100 + O, zOf = (y) => A - y;
  const sp = { set: (x, y, ...r) => sp0.set(x, y + O, ...r), glow: (x, y, ...r) => sp0.glow(x, y + O, ...r) };   // head drawn in its own coordinates, below the long rod
  for (let y = -O; y < 38; y++) {                                                            // rod and chain links
    const link = y % 5 === 0;
    const fade = Math.min(1, (y + O) / 60);                                                   // dissolves up into the vault's dark
    if (hash2(9, y, 41) > fade) continue;
    const t = 0.15 + 0.85 * fade;
    px(sp0, 9, y + O, Gt((link ? 0.75 : 0.55) * t), zOf(y), MAT.METAL, -0.3, 0.6);
    if (link) px(sp0, 10, y + O, Gt(0.35 * t), zOf(y), MAT.METAL, 0.3, 0.6);
  }
  for (let x = 1; x < 18; x++) {                                                            // gilt ring
    const e = Math.abs(x - 9) / 8;
    px(sp, x, 41 + Math.round(e * e * 2), Gt(x < 9 ? 0.85 : 0.45), zOf(41), MAT.METAL, (x - 9) / 9, -0.2);
  }
  for (let x = 6; x < 13; x++) px(sp, x, 38, Gt(x < 9 ? 0.8 : 0.4), zOf(38), MAT.METAL, 0, 0.5);   // crown
  for (let x = 8; x < 11; x++) { px(sp, x, 39, Gt(0.6), zOf(39), MAT.METAL); px(sp, x, 40, Gt(0.5), zOf(40), MAT.METAL); }
  const globe = (gx, gy, R, hot) => {
    for (let y = Math.floor(gy - R - 1); y <= gy + R + 1; y++) for (let x = Math.floor(gx - R - 1); x <= gx + R + 1; x++) {
      const r = Math.hypot(x + 0.5 - gx, y + 0.5 - gy); if (r > R) continue;
      const k = Math.min(1, r / R + (x + 0.5 > gx ? 0.2 : 0) + (y + 0.5 > gy ? 0.1 : 0));
      px(sp, x, y, mix(C(hot ? '#fff6e2' : '#ffe8c0'), C('#c89050'), k), zOf(y), MAT.UNLIT);
      sp.glow(x, y, '#ffd890', (hot ? 1.1 : 0.85) - r / R * 0.5);
    }
  };
  for (const [gx, gy] of [[2.5, 43.5], [16.5, 43.5]]) globe(gx, gy, 1.8, false);
  for (const [gx, gy] of [[6, 45], [13, 45]]) globe(gx, gy, 1.9, false);
  globe(9.5, 47.5, 3.6, true);
  px(sp, 9, 52, Gt(0.6), zOf(52), MAT.METAL); px(sp, 9, 53, Gt(0.4), zOf(53), MAT.METAL);   // finial
  sp0.anchor = { x: 9, y: A };
  return sp0;
}

// New: hanging two-faced station clock in a gilt case. 20x34, anchor (10, 34) at the floor point under it
// (the rods take it up out of reach). Suggested: hang over the main walkway.
export function ccClock(hh = 20, mm = 16) {
  const sp = new Sprite(20, 34);
  for (let y = 0; y < 14; y++) { px(sp, 9, y, Gt(0.7), 63, MAT.METAL); px(sp, 10, y, Gt(0.3), 63, MAT.METAL); }
  const cx = 10, cy = 23;
  for (let y = 14; y < 33; y++) for (let x = 0; x < 20; x++) {
    const r = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
    if (r > 9.3) continue;
    if (r > 7.6) { px(sp, x, y, Gt(x < cx ? 0.9 : 0.45) , 60, MAT.METAL, (x - cx) / 10, (y - cy) / 10); continue; }
    px(sp, x, y, mix(C('#faf2dc'), C('#e0d0a8'), r / 7.6), 60, MAT.UNLIT); sp.glow(x, y, '#f0d8a8', 0.7);
  }
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; px(sp, Math.round(cx - 0.5 + Math.sin(a) * 6.2), Math.round(cy - 0.5 - Math.cos(a) * 6.2), '#2a2218', 60, MAT.UNLIT); }
  const hand = (a, len, col) => { for (let t = 0; t <= len; t += 0.5) px(sp, Math.round(cx - 0.5 + Math.sin(a) * t), Math.round(cy - 0.5 - Math.cos(a) * t), col, 60, MAT.UNLIT); };
  hand(((hh % 12) + mm / 60) / 12 * Math.PI * 2, 3.8, '#140e08'); hand(mm / 60 * Math.PI * 2, 6.2, '#140e08');
  sp.anchor = { x: 10, y: 34 };
  return sp;
}

// ---------------------------------------------------------------------------------------------
// Linden: an ordinary small-town station at 20:17, just after rain. Warm windows, a clock, lit notices,
// wet sheen along the plinth and down the brick.
export function lindenHouse() {
  const w = 220, d = 40, H = 44;
  const sp = E.building(w, d, H, { brick: true, wall: ['#2c1a14', '#40241a', '#552e20', '#6a3a28', '#7e4632'], trim: PAL.cream, seed: 21, roofKind: 'tile', chimney: true,
    windows: [{ x: 14, z: 14, w: 14, h: 18, lit: true }, { x: 38, z: 14, w: 14, h: 18, lit: true }, { x: 150, z: 14, w: 14, h: 18, lit: true }, { x: 174, z: 14, w: 14, h: 18, lit: true }, { x: 198, z: 14, w: 14, h: 18, lit: true }],
    doors: [{ x: 84, w: 52, h: 26, lit: true }], sign: 'LINDEN' });
  const F = (x, z) => [x, d + (H - 1 - z)];
  const fset = (x, z, c, m = MAT.MATTE, nx = 0, ny = 0.95) => { const [fx, fy] = F(x, z); px(sp, fx, fy, c, z + 0.5, m, nx, ny); return [fx, fy]; };
  // rain: darker wet brick near the ground and under the eaves drip line, with a few bright run-off streaks
  for (let z = 3; z < H - 5; z++) for (let x = 3; x < w - 3; x++) {
    const [fx, fy] = F(x, z); const i = (fy * w + fx) * 4; if (!sp.alb[i + 3] || sp.emi[i + 3]) continue;
    const m = sp.dat[i + 1]; if (m !== MAT.MATTE) continue;
    const wet = z < 8 ? (8 - z) / 8 * 0.3 : 0;
    const run = hash2(x, 5, 22) > 0.93 && z < 20 + hash2(x, 6, 22) * 18;
    if (wet > 0 || run) { const k = run ? 1.12 : 1 - wet; sp.alb[i] *= k; sp.alb[i + 1] *= k; sp.alb[i + 2] *= Math.min(1.2, k * 1.04); sp.dat[i + 1] = MAT.WET; }
  }
  // station clock on a bracket, between the left windows and the entrance, showing 20:17
  const ck = E.clockFace(20, 17);
  for (let y = 0; y < ck.h; y++) for (let x = 0; x < ck.w; x++) if (ck.has(x, y)) {
    const [fx, fy] = F(61 + x, 33 - y); const j = (y * ck.w + x) * 4;
    px(sp, fx, fy, [ck.alb[j], ck.alb[j + 1], ck.alb[j + 2]], 34, ck.dat[j + 1]);
    if (ck.emi[j + 3]) sp.glow(fx, fy, [ck.emi[j], ck.emi[j + 1], ck.emi[j + 2]], 1);
  }
  for (let x = 66; x < 72; x++) fset(x, 34, ramp(PAL.metal, 0.5), MAT.METAL);
  // lit notice cases either side of the entrance
  for (const nx0 of [138, 70]) {
    const top = nx0 === 70 ? 16 : 22;
    for (let x = nx0; x < nx0 + 10; x++) for (let z = top - 12; z < top; z++) {
      const frame = x === nx0 || x === nx0 + 9 || z === top - 12 || z === top - 1;
      const line = !frame && (top - 1 - z) % 2 === 0 && z < top - 3 && x > nx0 + 1 && x < nx0 + 8 - ((z * 3) % 3);
      const c = frame ? ramp(PAL.livery, 0.35) : (z >= top - 3 ? C('#2a4a7a') : line ? C('#6a6458') : C('#f0e6c8'));
      const [fx, fy] = fset(x, z, c, frame ? MAT.METAL : MAT.UNLIT);
      if (!frame) sp.glow(fx, fy, z >= top - 3 ? '#3a5a8a' : '#a89870', 0.55);
    }
  }
  // flower boxes under the end windows
  for (const wx of [14, 198]) for (let x = wx - 1; x < wx + 15; x++) for (let z = 10; z < 13; z++) {
    const leaf = z === 12 && hash2(x, z, 23) > 0.3, flower = leaf && hash2(x, z, 24) > 0.7;
    fset(x, z, flower ? (hash2(x, 1, 25) > 0.5 ? '#d84a3a' : '#e8c048') : leaf ? ramp(EP.grass, 0.5 + hash2(x, z, 26) * 0.3) : ramp(PAL.wood, z === 11 ? 0.5 : 0.3), leaf ? MAT.FOLIAGE : MAT.WOOD);
  }
  return sp;
}

// New: free-standing lit poster case for the forecourt. 14x30, anchor (7, 30).
export function ldNotice() {
  const sp = new Sprite(14, 30);
  for (let y = 0; y < 22; y++) for (let x = 0; x < 14; x++) {
    const frame = x === 0 || x === 13 || y === 0 || y === 21;
    if (frame) { px(sp, x, y, ramp(PAL.livery, x === 0 || y === 0 ? 0.55 : 0.2), 30 - y * 0.2, MAT.METAL); continue; }
    let c = mix(C('#f2e8cc'), C('#d8c8a0'), y / 22);
    if (y > 2 && y < 9 && x > 1 && x < 12) c = mix(C('#3a6a8a'), C('#c8a050'), (y - 3) / 6);              // a poster: dusk over a lake
    if (y === 6 && x > 3 && x < 10) c = C('#f0d090');
    if (y > 10 && y < 19 && (y % 2 === 0) && x > 1 && x < 12 - (y % 4)) c = C('#5a5448');
    px(sp, x, y, c, 30 - y * 0.2, MAT.UNLIT); sp.glow(x, y, '#b8a478', 0.6);
  }
  for (let y = 22; y < 30; y++) { px(sp, 6, y, ramp(PAL.metal, 0.5), 30 - y, MAT.METAL, -0.4); px(sp, 7, y, ramp(PAL.metal, 0.2), 30 - y, MAT.METAL, 0.4); }
  for (let x = 4; x < 10; x++) px(sp, x, 29, ramp(PAL.metal, 0.35), 0.5, MAT.METAL);
  sp.anchor = { x: 7, y: 30 };
  return sp;
}

// New: wooden planter with wet flowers. 18x14 (footprint 18x6, h 6), anchor (0, 14).
export function ldPlanter() {
  const sp = new Sprite(18, 14);
  sp.box(0, 2, 18, 6, 6, (u, v) => (u === 0 || u === 17 || v === 0 || v === 5 ? ramp(PAL.wood, 0.55) : ramp(EP.soil, 0.4)), (u, v) => ramp(PAL.wood, v % 3 === 2 ? 0.2 : u === 0 ? 0.55 : 0.4), MAT.WOOD);
  for (let i = 0; i < 26; i++) {
    const x = 1 + Math.floor(hash2(i, 1, 27) * 16), y = 1 + Math.floor(hash2(i, 2, 27) * 6), f = hash2(i, 3, 27);
    px(sp, x, y, f > 0.72 ? (f > 0.86 ? '#e04a3a' : '#f0d050') : ramp(EP.grass, 0.4 + f * 0.6), 8, f > 0.72 ? MAT.MATTE : MAT.FOLIAGE, 0, 0.3);
  }
  sp.anchor = { x: 0, y: 14 };
  return sp;
}

// New: a bicycle left leaning on its stand, side-on. 22x13, anchor (11, 13).
export function ldBike() {
  const sp = new Sprite(22, 13);
  const frame = '#2a4a6a', M = (t) => ramp(PAL.metal, t);
  for (const cx of [4.5, 17.5]) for (let y = 4; y < 13; y++) for (let x = 0; x < 22; x++) {
    const r = Math.hypot(x + 0.5 - cx, y + 0.5 - 8.5);
    if (r > 3.6 && r < 4.6) px(sp, x, y, C('#141414'), 9 - y * 0.5, MAT.MATTE);
    else if (r < 3.6 && (Math.round(Math.atan2(y + 0.5 - 8.5, x + 0.5 - cx) * 2.5) % 2 === 0) && r > 0.8) px(sp, x, y, M(0.55), 9 - y * 0.5, MAT.METAL);
  }
  const line = (x0, y0, x1, y1, c, m = MAT.METAL) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let t = 0; t <= n; t++) px(sp, Math.round(x0 + (x1 - x0) * t / n), Math.round(y0 + (y1 - y0) * t / n), c, 9, m); };
  line(4, 8, 9, 8, frame); line(9, 8, 7, 3, frame); line(7, 3, 15, 4, frame); line(15, 4, 9, 8, frame); line(15, 4, 17, 8, frame);
  line(6, 2, 9, 2, '#1a1410', MAT.FABRIC); line(14, 2, 16, 1, M(0.7)); line(15, 1, 15, 4, M(0.6));
  px(sp, 9, 9, M(0.8), 9, MAT.METAL); line(9, 10, 11, 12, M(0.4));
  for (let x = 3; x < 7; x++) px(sp, x, 5, '#3a3a3a', 9, MAT.METAL);                                                // rear mudguard
  sp.anchor = { x: 11, y: 13 };
  return sp;
}

// Floor inlay band: verde marble between two gilt fillets, 32x12, tiles along x.
const VERDE = ['#0e1a16', '#142620', '#1c342c', '#26443a', '#33584a'];
function ccBand() {
  const sp = new Sprite(32, 12);
  for (let y = 0; y < 12; y++) for (let x = 0; x < 32; x++) {
    let c, m = MAT.WET, ny = 0, h = 0;
    if (y === 0 || y === 11) c = C('#141210');
    else if (y === 1 || y === 10) { c = Gt(0.62 + (hash2(x, y, 4) - 0.5) * 0.15); m = MAT.METAL; ny = y === 1 ? -0.3 : 0.3; }
    else {
      const v = Math.abs(Math.sin(x * 0.21 + y * 0.6 + fbm(x * 0.2, y * 0.3, 2, 71) * 4));
      c = ramp(VERDE, 0.45 + (fbm(x * 0.15, y * 0.2, 3, 72) - 0.5) * 0.4 + (v < 0.1 ? 0.35 : 0));
      if (x === 0) c = shade(c, 0.6);   // joint between slabs
    }
    sp.set(x, y, c, h, m, 0, ny);
  }
  return sp;
}
// Compass-star medallion in the floor: gilt ring, eight-point star in verde and cream marble. 72x72.
function ccMedal() {
  const N = 72, cx = 35.5, cy = 35.5, sp = new Sprite(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    if (r > 35.5) continue;
    let c, m = MAT.WET;
    if (r > 33.5) c = C('#141210');
    else if (r > 31) { c = Gt(0.55 + (hash2(x, y, 9) - 0.5) * 0.15 + (dy < 0 ? 0.1 : -0.05)); m = MAT.METAL; }
    else if (r > 29.5) c = C('#141210');
    else {
      // eight points: long ones on the axes, short ones on the diagonals
      const seg = Math.PI / 4, idx = ((Math.round(a / seg) % 8) + 8) % 8, off = a - Math.round(a / seg) * seg;
      const long = idx % 2 === 0, tip = long ? 28 : 19, d = Math.abs(off) / (seg / 2);
      const reach = tip - (tip - 7) * Math.min(1, d);
      if (r < reach) {
        const half = off > 0;   // two-tone facets, lit on one side of each point
        c = long ? Mb(half ? 0.85 : 0.62) : ramp(VERDE, half ? 0.7 : 0.45);
        if (r < 3.2) { c = Gt(0.8); m = MAT.METAL; }
      } else c = Mb(0.28 + (fbm(x * 0.12, y * 0.12, 3, 77) - 0.5) * 0.2);
    }
    sp.set(x, y, c, 0, m);
  }
  return sp;
}

// Ashfield: an old payphone under a little hood on a post. 14x34, anchor (7, 34).
export function afPayphone() {
  const sp = new Sprite(14, 34);
  const hood = (t) => ramp(['#2a1010', '#4a1a16', '#6e2620', '#923428', '#b4483a'], t);
  for (let y = 0; y < 20; y++) for (let x = 0; x < 14; x++) {
    const edge = x === 0 || x === 13, top = y < 3;
    if (top) { px(sp, x, y, hood(0.75 - y * 0.15 + (x < 3 ? 0.1 : 0)), 34 - y * 0.2, MAT.METAL, 0, -0.6); continue; }
    if (edge) { px(sp, x, y, hood(x === 0 ? 0.55 : 0.25), 34 - y, MAT.METAL, x === 0 ? -0.6 : 0.6); continue; }
    let c = mix(C('#1a1612'), C('#262019'), y / 20);
    if (y >= 6 && y < 15 && x >= 3 && x < 11) c = ramp(PAL.metal, 0.3 + (x === 3 ? 0.2 : 0));           // the phone body
    if (y >= 7 && y < 10 && x >= 4 && x < 10) c = C('#0e0e0e');                                       // display
    if (y === 8 && x >= 5 && x < 9) { c = C('#7ad08a'); }
    if (y >= 11 && y < 14 && x >= 5 && x < 9 && (x + y) % 2 === 0) c = ramp(PAL.metal, 0.75);          // keys
    if (x === 2 && y >= 5 && y < 13) c = C('#101010');                                                // handset
    px(sp, x, y, c, 30 - y * 0.5, MAT.METAL);
    if (y === 8 && x >= 5 && x < 9) sp.glow(x, y, '#7ad08a', 0.8);
  }
  for (let y = 20; y < 34; y++) { px(sp, 6, y, ramp(PAL.metal, 0.45), 34 - y, MAT.METAL, -0.4); px(sp, 7, y, ramp(PAL.metal, 0.2), 34 - y, MAT.METAL, 0.4); }
  for (let x = 4; x < 10; x++) px(sp, x, 33, ramp(PAL.metal, 0.3), 0.5, MAT.METAL);
  sp.anchor = { x: 7, y: 34 };
  return sp;
}
// A folded black umbrella leaning against something, dry. 5x15, anchor (2, 15).
export function umbrella() {
  const sp = new Sprite(5, 15);
  for (let y = 0; y < 15; y++) {
    const w = y < 2 ? 1 : y < 11 ? 3 - (y < 4 ? 1 : 0) : 1;
    for (let x = 0; x < 5; x++) {
      const cx = 2 - Math.round(y * 0.08);
      if (Math.abs(x - cx) * 2 >= w + (y < 2 ? 0 : 1)) continue;
      const c = y < 2 ? ramp(PAL.wood, 0.5) : y >= 13 ? ramp(PAL.metal, 0.6) : (x < cx ? C('#2a2a32') : C('#121218'));
      px(sp, x, y, c, 15 - y, y < 2 ? MAT.WOOD : MAT.FABRIC, x < cx ? -0.5 : 0.3);
    }
  }
  sp.anchor = { x: 2, y: 15 };
  return sp;
}

// ---------------------------------------------------------------------------------------------
// Graybridge forecourt (P01): the first playable street. Kerb stones with a lit edge, white road markings worn by
// tyres, cast-iron bollards with a brass band, a waiting taxi with its roof sign lit, and a glass bus shelter
// with a lit advert panel. All original, drawn here.
function forecourtArt(at) {
  const stone = EP.stone;
  // kerb: 32 x 6, the road-side face shaded, joints every 16
  const kerb = new Sprite(32, 6);
  for (let y = 0; y < 6; y++) for (let x = 0; x < 32; x++) {
    let t = y === 0 ? 0.72 : y < 3 ? 0.5 + (hash2(x, y, 4) - 0.5) * 0.08 : 0.3 - (y - 3) * 0.06;
    if (x % 16 === 0) t -= 0.18;
    kerb.set(x, y, ramp(stone, t), y < 3 ? 1 : 0.5, MAT.WET, 0, y === 0 ? -0.4 : y < 3 ? 0 : 0.6);
  }
  kerb.anchor = { x: 0, y: 6 }; at.add('fc.kerb', kerb);
  // a far kerb seen from above: just the lit top and a dark joint line
  const kerbTop = new Sprite(32, 3);
  for (let y = 0; y < 3; y++) for (let x = 0; x < 32; x++) kerbTop.set(x, y, ramp(stone, y === 2 ? 0.66 : y === 1 ? 0.48 : 0.16) , 1, MAT.WET, 0, y === 2 ? -0.3 : 0);
  at.add('fc.kerbtop', kerbTop);
  // worn white paint: zebra bar (64 x 6) and a centre-line dash (32 x 2)
  const paint = (w, h, seed) => { const sp = new Sprite(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const wear = fbm(x * 0.2, y * 0.6, seed) + (hash2(x, y, seed) - 0.5) * 0.3; if (wear < 0.36) continue; sp.set(x, y, mix(C('#5e605c'), C('#a8a8a0'), Math.min(1, wear)), 0.2, MAT.WET, 0, 0); } return sp; };
  at.add('fc.zebra', paint(64, 6, 7));
  const dash = new Sprite(32, 2); for (let x = 2; x < 20; x++) for (let y = 0; y < 2; y++) if (hash2(x, y, 9) > 0.15) dash.set(x, y, C('#b8b49a'), 0.2, MAT.WET, 0, 0);
  at.add('fc.dash', dash);
  // bollard: 5 x 12, black iron, brass band, rounded cap
  const bol = new Sprite(5, 12);
  for (let y = 0; y < 12; y++) for (let x = 0; x < 5; x++) {
    if (y < 2 && (x === 0 || x === 4)) continue;
    const band = y === 3 || y === 4;
    const c = band ? C(x < 2 ? '#c8a050' : '#7a5a28') : ramp(PAL.metal, y === 0 ? 0.55 : x === 1 ? 0.4 : x === 0 ? 0.25 : 0.12);
    bol.set(x, y, c, 12 - y, MAT.METAL, (x - 2) * 0.4, y === 0 ? -0.5 : 0.6);
  }
  bol.anchor = { x: 2, y: 12 }; at.add('fc.bollard', bol);
  // taxi, seen from above at an angle, facing east: 40 x 22 (roof 26 x 10 on a 40 x 14 body, 8 px front face)
  const taxi = new Sprite(40, 24);
  const body = ['#141418', '#1c1d22', '#25272d', '#30333a', '#3e424a'];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 40; x++) {
    const rx = Math.min(x, 39 - x), ry = Math.min(y, 15 - y);
    if (rx + ry < 2) continue;                                                     // rounded corners
    const roof = x >= 9 && x < 31 && y >= 3 && y < 13;
    const glass = roof && (x < 13 || x >= 26 || y === 3 || y === 12);
    let c = ramp(body, roof ? 0.55 : 0.35 + (y < 3 ? 0.25 : 0));
    let m = MAT.METAL;
    if (glass) { c = C(x >= 26 ? '#2a3a48' : '#1e2a36'); m = MAT.GLASS; }
    taxi.set(x, y, c, roof ? 14 : 9, m, 0, y < 8 ? -0.3 : 0.2);
  }
  for (let x = 17; x < 23; x++) for (let y = 6; y < 10; y++) { taxi.set(x, y, C('#f0c040'), 16, MAT.UNLIT); taxi.glow(x, y, C('#ffc840'), 0.9); }   // TAXI sign, lit
  for (let y = 16; y < 24; y++) for (let x = 1; x < 39; x++) {                    // side (south) face
    const wheel = (x >= 6 && x < 12 || x >= 28 && x < 34) && y >= 20;
    let c = wheel ? C('#0a0a0c') : y < 18 && x > 9 && x < 31 ? C('#1e2a36') : ramp(body, 0.3 - (y - 16) * 0.03);
    taxi.set(x, y, c, 24 - y, wheel ? MAT.MATTE : y < 18 && x > 9 && x < 31 ? MAT.GLASS : MAT.METAL, 0, 0.9);
  }
  for (const y of [17, 18]) { taxi.set(39, y, C('#fff4d0'), 6, MAT.UNLIT); taxi.glow(39, y, C('#ffe8b0'), 0.6); taxi.set(0, y, C('#a02020'), 6, MAT.UNLIT); taxi.glow(0, y, C('#c02020'), 0.5); }
  taxi.anchor = { x: 20, y: 24 }; at.add('fc.taxi', taxi);
  // taxi rank sign on a post
  at.add('fc.taxisign', E.sign('TAXI', { bg: '#202020', fg: '#f0c040', z: 30, lit: true, post: true }));
  // bus shelter: 46 wide, roof 10 deep, glass front 24 high, lit advert panel at the east end
  const sh = new Sprite(46, 36);
  for (let y = 0; y < 10; y++) for (let x = 0; x < 46; x++) sh.set(x, y, ramp(PAL.metal, y === 9 ? 0.2 : 0.3 + (y === 0 ? 0.2 : 0) + (hash2(x, y, 3) - 0.5) * 0.04), 26, MAT.WET, 0, y === 0 ? -0.4 : 0);
  for (let y = 10; y < 36; y++) for (let x = 0; x < 46; x++) {
    const v = y - 10, post = x < 2 || x > 43 || x === 22 || x === 23;
    if (post) { sh.set(x, y, ramp(PAL.metal, x % 2 ? 0.25 : 0.45), 26 - v, MAT.METAL, 0, 0.9); continue; }
    if (x >= 30 && v >= 3 && v < 20) {                                             // advert panel, lit
      // a travel poster: dusk sky over a low warm horizon band, a dark frame, all muted so it glows rather than blares
      const frame = x === 30 || x === 42 || v === 3 || v === 19;
      const sky = mix(C('#3c5a78'), C('#b88a68'), Math.min(1, Math.max(0, (v - 6) / 9)));
      const art = frame ? C('#2a2e34') : (v > 14 ? mix(C('#5a4a3a'), C('#7a6448'), fbm(x * 0.3, v * 0.3, 5)) : sky);
      sh.set(x, y, shade(art, 0.7), 26 - v, MAT.UNLIT, 0, 0.9); if (!frame) sh.glow(x, y, art, 0.2); continue;
    }
    if (v === 24 || v === 25) { sh.set(x, y, ramp(PAL.metal, 0.3), 26 - v, MAT.METAL, 0, 0.9); continue; }   // kick rail
    sh.set(x, y, mix(C('#3a4856'), C('#8aa0b4'), hash2(x, Math.floor(v / 4), 6) > 0.9 ? 0.6 : 0.15), 26 - v, MAT.GLASS, 0, 0.9, 110);  // glass
  }
  sh.anchor = { x: 0, y: 36 }; at.add('fc.shelter', sh);
}

// North Yard clutter: sodium lamps, oil drums and a stack of sleepers under snow, a buffer stop closing a buried
// siding, drifts banked against the walls and a line of footprints from the platform to the workshop door.
const SNOWC = ['#5a6678', '#76849a', '#94a2b8', '#b4c0d2', '#d4dce8', '#eef2f8'];
function yardArt(at) {
  at.add('lamp.sodium', E.lampPost('sodium'));
  at.add('ny.tower', waterTower());
  // three oil drums (two standing, one on its side), snow on the lids
  {
    const sp = new Sprite(30, 24);
    const drum = (ox, base, col) => {
      for (let y = 0; y < 14; y++) for (let x = 0; x < 9; x++) {
        const e = (x - 4) / 4.5, sh = 0.5 - e * 0.35 + (y % 5 === 0 ? -0.12 : 0);
        sp.set(ox + x, base - y, ramp(col, sh + (hash2(x, y, ox) - 0.5) * 0.06), y, MAT.METAL, e * 0.8, 0.3);
      }
      for (let x = 0; x < 9; x++) for (let k = 0; k < 3; k++) sp.set(ox + x, base - 14 - k, ramp(SNOWC, 0.62 + (k === 2 ? 0.25 : 0) - Math.abs(x - 4) * 0.03), 14 + k, MAT.SNOW, (x - 4) * 0.1, -0.5);
    };
    const RUST = ['#2a1610', '#4a2416', '#6a361c', '#8a4824'], BLUE = ['#14202e', '#1e3044', '#2a425a', '#3a566e'];
    drum(1, 23, RUST); drum(11, 21, BLUE);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 11; x++) {                 // one on its side
      const e = (y - 4) / 4; sp.set(19 + x, 23 - y, ramp(RUST, 0.5 - e * 0.3 + (x % 5 === 0 ? -0.1 : 0)), y, MAT.METAL, 0, e * 0.8);
      if (y === 7) sp.set(19 + x, 23 - y - 1, ramp(SNOWC, 0.7), 8, MAT.SNOW, 0, -0.6);
    }
    sp.anchor = { x: 0, y: 24 }; at.add('ny.drums', sp);
  }
  // stacked sleepers, snow on top, ends showing
  {
    const sp = new Sprite(44, 20);
    for (let row = 0; row < 3; row++) for (let y = 0; y < 4; y++) for (let x = 0; x < 44; x++) {
      const z = row * 4 + y, py = 19 - z, end = x < 2 || x > 41;
      sp.set(x, py, ramp(EP.bark, end ? 0.85 : 0.55 + (hash2(x >> 3, row, 5) - 0.5) * 0.2 + (y === 3 ? 0.15 : 0)), z, MAT.WOOD, 0, y === 3 ? -0.5 : 0.5);
    }
    for (let x = 0; x < 44; x++) for (let k = 0; k < 6; k++) { const d = Math.abs(x - 22) / 22; if (k > 4.5 - d * 2.5) continue; sp.set(x, 9 - k, ramp(SNOWC, 0.62 + k * 0.05 - (x > 22 ? d * 0.12 : 0)), 11 + k, MAT.SNOW, (x - 22) / 60, -0.6); }   // a soft cushion of snow over the whole top
    sp.anchor = { x: 0, y: 20 }; at.add('ny.sleepers', sp);
  }
  // buffer stop: two raked rails, a beam striped red and white, snow piled on the beam
  {
    const sp = new Sprite(30, 22);
    for (const bx of [4, 24]) for (let y = 0; y < 14; y++) { sp.set(bx, 21 - y, ramp(PAL.metal, 0.4), y, MAT.METAL, -0.3, 0.5); sp.set(bx + 1, 21 - y, ramp(PAL.metal, 0.2), y, MAT.METAL, 0.3, 0.5); }
    for (let y = 0; y < 5; y++) for (let x = 0; x < 30; x++) sp.set(x, 8 - y + 5 - 5, Math.floor(x / 5) % 2 ? C(y === 4 ? '#c8c0b8' : '#a8a098') : C(y === 4 ? '#a03028' : '#7a2420'), 13 + y, MAT.WOOD, 0, y === 4 ? -0.5 : 0.4);
    for (let x = 1; x < 29; x++) for (let k = 0; k < 3; k++) if (hash2(x, k, 9) > k * 0.3) sp.set(x, 3 - k, ramp(SNOWC, 0.7 + k * 0.08), 18 + k, MAT.SNOW, 0, -0.6);
    sp.anchor = { x: 0, y: 22 }; at.add('ny.buffer', sp);
  }
  // snow drifts banked against walls (ground layer): soft mounds that catch the lamp light on their crests
  for (let i = 0; i < 3; i++) {
    const W = 70 + i * 20, H = 18, sp = new Sprite(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = x / W, prof = Math.sin(u * Math.PI) * (0.7 + 0.3 * fbm(x * 0.06, i, 40 + i)), top = H - 1 - prof * (H - 2);
      if (y < top) continue;
      const k = (y - top) / Math.max(1, H - top), h = (1 - k) * prof * 5;
      sp.set(x, y, ramp(SNOWC, 0.55 + (1 - k) * 0.35 + (hash2(x, y, i) - 0.5) * 0.05), h, MAT.SNOW, Math.cos(u * Math.PI) * -0.3, k < 0.3 ? -0.6 : 0.3);
    }
    sp.anchor = { x: 0, y: H }; at.add('ny.drift.' + i, sp);
  }
  // footprints (ground layer): paired boot dents from the platform to the workshop door, and Eli's trail from the
  // platform through the store's doorway to the locker lift
  const trail = (W, H, pts, lift = 0) => {
    const sp = new Sprite(W, H);
    let s = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1], L = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / L, ny = (bx - ax) / L;
      for (let d = 0; d < L; d += 7, s++) {
        const t = d / L, side = s % 2 ? 1 : -1, px = ax + (bx - ax) * t + nx * side * 2.5, py = ay + (by - ay) * t + ny * side * 2.5;
        for (const [ox, oy, sh] of [[0, 0, 0.12], [1, 0, 0.18], [0, 1, 0.1], [1, 1, 0.16], [0, 2, 0.22]]) sp.set(Math.round(px + ox), Math.round(py + oy), ramp(SNOWC, sh + lift), 0, MAT.SNOW, 0, 0.6);
      }
    }
    sp.anchor = { x: 0, y: H };
    return sp;
  };
  // buried sidings (ground layer): only what pokes through a deep, even snowfall: two rail heads catching the light
  // where the cover thins, the low ridge the snow keeps over each rail (lit north face, shadowed south face) and
  // a sleeper end every 8px showing as a soft bump. Transparent elsewhere, so the field's own snow shows between.
  const siding = (W, seed) => {
    const H = 26, sp = new Sprite(W, H);
    for (let x = 0; x < W; x++) {
      const fade = Math.min(1, x / 24, (W - 1 - x) / 24);                 // rails run out under deeper snow at each end
      for (const ry of [7, 18]) {
        const cover = fbm(x * 0.035, ry * 0.1, seed) - (1 - fade) * 0.5;
        if (cover > 0.62) continue;                                        // fully buried here
        const bare = cover < 0.44 && (hash2(x, ry, seed + 1) > 0.08);
        if (bare) {
          sp.set(x, ry, ramp(PAL.metal, 0.7 + (hash2(x, ry, seed + 2) > 0.85 ? 0.12 : 0)), 1.2, MAT.METAL, 0, -0.4);
          sp.set(x, ry + 1, ramp(PAL.metal, 0.28), 0.8, MAT.METAL, 0, 0.6);
        } else {
          sp.set(x, ry, ramp(SNOWC, 0.78), 1.6, MAT.SNOW, 0, -0.5);         // snow ridge over the rail
        }
        const hw = hash2(x >> 2, ry, seed + 3);                            // ridge width wanders in 4px runs
        if (hw > 0.35) sp.set(x, ry - 1, ramp(SNOWC, 0.7), 1.0, MAT.SNOW, 0, -0.6);   // lit north shoulder
        sp.set(x, ry + 2, ramp(SNOWC, 0.4), 0.4, MAT.SNOW, 0, 0.6);         // its shadowed south face
        if (hw > 0.6) sp.set(x, ry + 3, ramp(SNOWC, 0.46), 0.2, MAT.SNOW, 0, 0.4);
        if (x % 8 === 3 && cover < 0.56) for (const sy of [ry === 7 ? 4 : 21]) {
          sp.set(x, sy, ramp(SNOWC, 0.72), 0.8, MAT.SNOW, 0, -0.4); sp.set(x + 1, sy, ramp(SNOWC, 0.72), 0.8, MAT.SNOW, 0, -0.4);
          sp.set(x, sy + 1, ramp(SNOWC, 0.45), 0.3, MAT.SNOW, 0, 0.5); sp.set(x + 1, sy + 1, ramp(SNOWC, 0.45), 0.3, MAT.SNOW, 0, 0.5);
        }
      }
    }
    sp.anchor = { x: 0, y: H };
    return sp;
  };
  // a hand points lever beside the buried siding: timber ground frame, a quadrant plate, the lever thrown over and
  // painted red with a white-banded grip, snow capping the frame
  {
    const sp = new Sprite(16, 24), WOODC = EP.bark;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 16; x++) sp.set(x, 23 - y, ramp(WOODC, 0.45 + (y === 3 ? 0.2 : 0) + (hash2(x >> 2, y, 4) - 0.5) * 0.1), y, MAT.WOOD, 0, y === 3 ? -0.5 : 0.5);
    for (let x = 4; x < 12; x++) for (let y = 0; y < 3; y++) sp.set(x, 19 - y, ramp(PAL.metal, 0.38 + (y === 2 ? 0.2 : 0)), 4 + y, MAT.METAL, 0, y === 2 ? -0.5 : 0.4);
    for (let i = 0; i < 15; i++) {                                     // the lever, leaning toward the siding
      const x = 6 + Math.round(i * 0.42), y = 18 - i, grip = i > 11;
      const c = grip ? C(i % 2 ? '#d8d0c4' : '#a83028') : C(i % 3 === 0 ? '#7a2420' : '#9a2c24');
      sp.set(x, y, c, 6 + i, MAT.METAL, -0.3, 0.2); sp.set(x + 1, y, shade(c, 0.7), 6 + i, MAT.METAL, 0.3, 0.2);
    }
    for (let x = 0; x < 16; x++) for (let k = 0; k < 2; k++) if (hash2(x, k, 31) > k * 0.45 && !(x >= 6 && x <= 8)) sp.set(x, 19 - k, ramp(SNOWC, 0.7 + k * 0.08), 4 + k, MAT.SNOW, 0, -0.6);
    sp.anchor = { x: 0, y: 24 }; at.add('ny.lever', sp);
  }
  // ---- Fenwick (L05) ----
  // running-in nameboard: a long cream enamel board in a dark green frame on two posts, black lettering, rust
  // weeping from the bolts and rain running down the face; a small hooded lamp on top lights it from above
  {
    const text = 'FENWICK', tw = measure(text), W = tw + 26, BH = 13, PH = 20, H = BH + PH + 3, Z = 36;
    const sp = new Sprite(W, H);
    const FR = ['#14241c', '#1e3428', '#2a4434'], CREAM = ['#8a8270', '#b0a88e', '#d2c8aa', '#e6dec2'];
    for (const px of [5, W - 7]) for (let y = 3 + BH; y < H; y++) { const z = H - y; sp.set(px, y, ramp(FR, 0.7), z, MAT.METAL, -0.4, 0.6); sp.set(px + 1, y, ramp(FR, 0.2), z, MAT.METAL, 0.4, 0.6); }
    for (let y = 3; y < 3 + BH; y++) for (let x = 0; x < W; x++) {
      const frame = y === 3 || y === 2 + BH || x < 2 || x >= W - 2, z = Z - (y - 3) * 0.1;
      if (frame) { sp.set(x, y, ramp(FR, y === 3 ? 0.95 : x < 2 ? 0.7 : 0.35), z, MAT.METAL, 0, y === 3 ? -0.4 : 0.9); continue; }
      let t = 0.72 + (fbm(x * 0.2, y * 0.4, 61) - 0.5) * 0.18 - (y > BH - 2 ? 0.08 : 0);
      if (hash2(x, 0, 62) > 0.86 && y > 4 + hash2(x, 1, 62) * 4) t -= 0.12;                 // rain runs down the enamel
      sp.set(x, y, ramp(CREAM, t), z, MAT.WET, 0, 0.95);
    }
    for (const bx of [4, W - 5]) { sp.set(bx, 5, C('#3a2a1e'), Z, MAT.METAL); sp.set(bx, 6, C('#7a4a2a'), Z, MAT.MATTE, 0, 0.95); sp.set(bx, 7, C('#6a4a32'), Z, MAT.MATTE, 0, 0.95); }   // bolts weeping rust
    paintText(sp, text, Math.floor((W - tw) / 2), 6, '#141412', Z, MAT.MATTE, null, 0.6);
    for (let x = Math.floor(W / 2) - 3; x <= Math.floor(W / 2) + 3; x++) sp.set(x, 2, ramp(FR, 0.5), Z + 3, MAT.METAL, 0, -0.3);   // hood
    for (let x = Math.floor(W / 2) - 1; x <= Math.floor(W / 2) + 1; x++) { sp.set(x, 1, ramp(FR, 0.8), Z + 4, MAT.METAL, 0, -0.5); }
    sp.anchor = { x: 0, y: H }; at.add('sign.fenwick', sp);
  }
  // island stair head: an opening in the platform where steps go down under the lines, iron railings round three
  // sides, the treads darkening as they drop away east; the way out the nurse takes
  {
    const W = 64, D = 22, RH = 9, H = D + RH, sp = new Sprite(W, H);
    for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) {
      const gy = y + RH, step = Math.floor(x / 5), depth = x / W;
      if (y < 2 || y >= D - 2 || x < 2) { sp.set(x, gy, ramp(EP.stone, y < 2 ? 0.62 : 0.5), 0, MAT.WET, 0, 0.5); continue; }   // stone kerb
      const nose = x % 5 === 0;
      sp.set(x, gy, ramp(EP.stone, Math.max(0.02, (nose ? 0.42 : 0.28) - depth * 0.3)), -depth * 18, MAT.WET, 0, nose ? -0.6 : 0.3);
    }
    const M = (t) => ramp(PAL.metal, t);
    const rail = (x, y0, len, dx) => { for (let i = 0; i < len; i++) { const xx = x + i * dx; sp.set(xx, y0, M(0.6), RH, MAT.METAL, 0, -0.5); if (i % 8 === 0) for (let k = 1; k <= RH; k++) sp.set(xx, y0 + k, M(k < 3 ? 0.4 : 0.22), RH - k, MAT.METAL, 0, 0.5); } };
    rail(1, RH - 9 + 1, W - 2, 1);             // north rail (back)
    for (let y = 0; y < D; y++) { sp.set(1, RH - 8 + y, M(0.55), RH, MAT.METAL, -0.3, 0); if (y % 8 === 0) for (let k = 1; k <= RH; k++) sp.set(1, RH - 8 + y + k, M(0.3), RH - k, MAT.METAL); }   // west rail, across the head
    for (let i = 0; i < W - 2; i++) { const xx = 1 + i; sp.set(xx, D - 1, M(0.62), RH, MAT.METAL, 0, -0.5); if (i % 8 === 0) for (let k = 1; k <= RH; k++) sp.set(xx, D - 1 + k, M(k < 3 ? 0.42 : 0.2), RH - k, MAT.METAL, 0, 0.5); }   // south rail (front)
    sp.anchor = { x: 0, y: H }; at.add('fw.stairs', sp);
  }
  // rain puddles for the platforms: shallow, irregular, mirror-dark with a pale lip (MAT.WATER streak-reflects the
  // lit windows and lamps above them)
  // the same shapes in the Concourse's warm marble tones ('cc.spill.*': a thin skin of water from the leaking vault,
  // darker than the stone, with a barely-there lip so it reads as gloss rather than a grey stain)
  for (const [name, LIP, POOL] of [['fw.puddle.', '#4a525c', '#262e38'], ['cc.spill.', '#4a3c30', '#241c16']]) for (let i = 0; i < 3; i++) {
    const W = [26, 18, 34][i], H = [6, 5, 7][i], sp = new Sprite(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = (x - W / 2) / (W / 2), v = (y - H / 2) / (H / 2), r = u * u + v * v + (fbm(x * 0.3, y * 0.6, 70 + i) - 0.5) * 0.7;
      if (r > 1) continue;
      sp.set(x, y, r > 0.75 ? C(LIP) : C(POOL), 0, r > 0.75 ? MAT.WET : MAT.WATER, 0, 0);
    }
    sp.anchor = { x: 0, y: H }; at.add(name + i, sp);
  }
  at.add('ny.siding.a', siding(520, 71));
  at.add('ny.siding.b', siding(640, 83));
  at.add('ny.prints', trail(120, 230, [[100, 4], [92, 60], [76, 120], [66, 170], [60, 226]]));
  at.add('c.far.prints', trail(250, 24, [[246, 6], [180, 12], [120, 9], [60, 14], [4, 16]], 0.22));   // the far figure's own trail, in from the east
  // a newspaper left open on the marble: two spread pages, columns of grey type, a headline, one page lifted
  {
    const sp = new Sprite(20, 12);
    for (let y = 0; y < 12; y++) for (let x = 0; x < 20; x++) {
      const page = x < 10 ? 0 : 1, u = x - page * 10, vy = y - (page ? 1 : 0);
      if (vy < 0 || vy > 10 || (page && u > 8 && vy < 2)) continue;
      let c = C('#d6cfbe');
      if (u === 0 && page === 1) c = C('#a8a090');                                   // the fold
      else if (vy === 1 && u > 1 && u < 8 && page === 0) c = C('#2a2622');           // headline
      else if (vy > 2 && vy < 10 && u > 0 && u < 9 && u % 4 !== 0 && (vy + (u > 4 ? 1 : 0)) % 2 === 0) c = C('#8a847a');   // type
      else if (vy === 10) c = C('#b0a896');
      sp.set(x, y, c, page ? 0.8 : 0.4, MAT.MATTE, page ? -0.15 : 0.05, 0.2);
    }
    sp.anchor = { x: 0, y: 12 }; at.add('cc.newspaper', sp);
  }
  // a porter's luggage trolley left on the marble: a slatted oak bed on an iron frame, two spoked wheels at the front,
  // a bent iron handle rising at the back, and one brown case still strapped on it (nobody came back for it)
  {
    const W = 34, H = 26, sp = new Sprite(W, H), M = (t) => ramp(PAL.metal, t);
    const BED = 14, BX0 = 3, BX1 = 28;
    for (let x = BX0; x <= BX1; x++) for (let y = BED; y < BED + 6; y++) {               // bed: top (front-facing depth rows) then the front rail
      const top = y < BED + 4, slat = (x - BX0) % 5 === 4;
      sp.set(x, y, top ? C(slat ? '#4a3220' : (y === BED ? '#9a7048' : '#7a5636')) : M(y === BED + 4 ? 0.5 : 0.3), top ? 7 : 5 - (y - BED - 4), top ? MAT.WOOD : MAT.METAL, 0, top ? -0.7 : 0.4);
    }
    for (const wx of [6, 24]) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {   // wheels
      const r = Math.hypot(dx, dy); if (r > 3.3) continue;
      const rim = r > 2.4, hub = r < 1.1, spoke = !rim && !hub && (dx === 0 || dy === 0);
      if (!rim && !hub && !spoke) continue;
      sp.set(wx + dx, BED + 6 + 3 + dy, M(hub ? 0.7 : rim ? 0.38 : 0.5), 3 - dy, MAT.METAL, dx / 3, dy / 3);
    }
    for (let y = 2; y < BED; y++) { const x = BX1 + 1 + (y < 5 ? 2 : y < 8 ? 1 : 0); sp.set(x, y, M(y === 2 ? 0.7 : 0.5), 7 + (BED - y), MAT.METAL, 0.6, 0); sp.set(x + 1, y, M(0.28), 7 + (BED - y), MAT.METAL, 0.9, 0); }   // handle
    for (let x = BX1 + 1; x <= BX1 + 4; x++) sp.set(x, 2, M(0.75), 19, MAT.METAL, 0, -0.8);
    const CX0 = 6, CX1 = 22, CT = 5;                                                     // the case, lying on the bed
    for (let x = CX0; x <= CX1; x++) for (let y = CT; y < BED + 1; y++) {
      const top = y < CT + 4, edge = x === CX0 || x === CX1 || y === CT, strap = x === 11 || x === 18, clasp = (x === 9 || x === 20) && y === CT + 5;
      let c = top ? (y === CT ? '#a8784a' : '#8a5e36') : '#6a4428';
      if (edge) c = '#4a2e1a'; if (strap) c = '#3a2414'; if (clasp) c = '#d8b468';
      sp.set(x, y, C(c), top ? 12 : 12 - (y - CT - 4), clasp ? MAT.METAL : MAT.MATTE, 0, top ? -0.7 : 0.3);
    }
    sp.anchor = { x: 0, y: H }; at.add('cc.trolley', sp);
  }
  at.add('ny.prints.store', trail(120, 280, [[100, 4], [90, 70], [82, 134], [80, 204], [72, 240], [65, 266]]));
  // boarded foot crossing over the main line beyond the train's front (ground layer, world x0+1142, y -64..36):
  // weathered planks laid along the rails, cut round them with a flangeway gap inside each rail, dusted with snow
  // and trodden grey down the middle; a packed path of boot-worn snow leads to it from the platform and away north.
  // Rail rows (world y -6,-5 / 5,6) stay clear so the rails show through.
  {
    const W = 56, H = 100, sp = new Sprite(W, H), Y0 = -64;
    const rail = (wy) => wy === -6 || wy === -5 || wy === 5 || wy === 6, flange = (wy) => wy === -4 || wy === 4;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const wy = Y0 + y, n = fbm(x * 0.15, y * 0.15, 81), cx = Math.abs(x - 28 - Math.sin(y * 0.07) * 1.5);
      if (wy >= -18 && wy <= 18 && x >= 8 && x < 48) {
        if (rail(wy)) continue;
        if (flange(wy)) { sp.set(x, y, C('#141618'), 0, MAT.MATTE, 0, 0.3); continue; }
        const row = wy + 18, joint = row % 4 === 3, bid = (row >> 2) * 7 + (x >= 28 ? 1 : 0), end = x === 8 || x === 47;
        // silvered, weathered timber (not new brown): a grey-brown ramp, joints only a shade darker
        let c = ramp(['#2e2a28', '#3e3934', '#504a42', '#625a50', '#766d60'], 0.4 + hash2(bid, 0, 82) * 0.2 + (hash2(x, y, 83) - 0.5) * 0.08 - (joint ? 0.14 : 0) - (end ? 0.1 : 0)), m = MAT.WOOD;
        // snow over the boards: drifted in at the ends, ragged at the deck's edge, packed grey down the trodden middle
        const lay = n * 0.9 + Math.min(1, Math.abs(x - 28) / 16) * 0.55 + (Math.abs(wy) > 13 ? 0.3 : 0) - 0.15;
        const rim = Math.min(x - 8, 47 - x, 18 - Math.abs(wy)), drift = rim < 3 && hash2(x, y, 87) > rim * 0.3;   // snow spilling over the deck's edge
        if (drift) { c = ramp(SNOWC, 0.55 + n * 0.1); m = MAT.SNOW; }
        else if (cx < 5 && !joint) { c = mix(c, ramp(SNOWC, 0.45 + n * 0.1), 0.7); m = MAT.SNOW; }
        else if (lay > 0.55 && !(joint && lay < 0.8)) { c = ramp(SNOWC, 0.5 + (lay - 0.55) * 0.4 + (hash2(x, y, 84) - 0.5) * 0.05); m = MAT.SNOW; }
        sp.set(x, y, c, 0.5, m, 0, joint ? 0.6 : 0.1);
        continue;
      }
      if (rail(wy) || wy > 30) continue;
      // packed path: soft-edged, greyer than the fresh snow either side, with boot dents
      const half = 7 + n * 4;
      if (cx > half) continue;
      const edge = cx / half;
      if (edge > 0.75 && hash2(x, y, 85) < (edge - 0.75) * 4) continue;
      const dent = hash2(Math.floor(x / 3), Math.floor(y / 4), 86) > 0.8;
      sp.set(x, y, ramp(SNOWC, 0.3 + edge * 0.18 + n * 0.08 - (dent ? 0.08 : 0)), 0, MAT.SNOW, 0, 0.4);
    }
    sp.anchor = { x: 0, y: H }; at.add('ny.crossing', sp);
  }
}

// Water tower: a timber tank bound with iron hoops on four braced steel legs, a snow-laden conical cap, a swung-up
// filler spout with icicles, a ladder up one leg. 56x120, anchor at the middle of its footprint's front edge.
function waterTower() {
  const W = 56, H = 120, sp = new Sprite(W, H), M = (t) => ramp(PAL.metal, t);
  const zAt = (y) => H - 1 - y;                       // the tower stands upright: screen row maps to height
  // legs (x 8,9 and 46,47), with a second pair behind shown slightly inset and darker
  for (let y = 54; y < H; y++) {
    for (const [lx, t] of [[8, 0.5], [9, 0.25], [46, 0.45], [47, 0.2], [16, 0.25], [39, 0.2]]) sp.set(lx, y, M(lx === 16 || lx === 39 ? t * 0.7 : t), zAt(y), MAT.METAL, lx < 28 ? -0.4 : 0.4, 0.4);
  }
  // cross bracing between the front legs, two bays
  for (const [y0, y1] of [[62, 88], [88, 114]]) for (let i = 0; i <= 36; i++) {
    const t = i / 36, x = Math.round(10 + t * 35);
    sp.set(x, Math.round(y0 + t * (y1 - y0)), M(0.3), zAt(y0 + t * (y1 - y0)), MAT.METAL, 0, 0.5);
    sp.set(x, Math.round(y1 - t * (y1 - y0)), M(0.22), zAt(y1 - t * (y1 - y0)), MAT.METAL, 0, 0.5);
  }
  for (let x = 8; x < 48; x++) { sp.set(x, 88, M(0.35), zAt(88), MAT.METAL, 0, -0.3); sp.set(x, 62, M(0.35), zAt(62), MAT.METAL, 0, -0.3); }
  // ladder up the right leg
  for (let y = 56; y < H; y++) { sp.set(50, y, M(0.4), zAt(y), MAT.METAL, 0.3, 0.4); if (y % 4 === 0) { sp.set(48, y, M(0.5), zAt(y), MAT.METAL); sp.set(49, y, M(0.45), zAt(y), MAT.METAL); } }
  // tank: staves, hoops, a darker underside
  for (let y = 24; y < 58; y++) for (let x = 2; x < 54; x++) {
    const e = (x - 28) / 26, hoop = y % 8 === 3;
    let c = ramp(EP.bark, 0.42 - e * 0.25 + (x % 4 === 0 ? -0.1 : 0) + (hash2(x >> 2, y >> 3, 61) - 0.5) * 0.12);
    if (hoop) c = M(0.4 - e * 0.25);
    if (y >= 55) c = shade(c, 0.55);
    sp.set(x, y, c, zAt(y), hoop ? MAT.METAL : MAT.WOOD, e * 0.9, 0.2);
  }
  // conical cap with snow, overhang
  for (let y = 4; y < 25; y++) {
    const half = 4 + (y - 4) * 1.25;
    for (let x = Math.round(28 - half); x <= Math.round(28 + half); x++) {
      if (x < 0 || x >= W) continue;
      // a clean, soft cap of snow, lit on the left and falling into blue shade on the right; only the rim's last
      // row shows the dark metal edge
      const e = (x - 28) / Math.max(half, 1), rim = y === 24 && Math.abs(e) > 0.2;
      sp.set(x, y, rim ? M(0.25) : ramp(SNOWC, 0.82 - Math.max(0, e) * 0.3 + Math.min(0, e) * 0.04 - (y - 4) * 0.004), zAt(y), rim ? MAT.METAL : MAT.SNOW, e * 0.6, -0.5);
    }
  }
  for (let x = 1; x < 55; x++) if (hash2(x, 0, 65) > 0.55) for (let k = 0; k < 1 + Math.floor(hash2(x, 1, 65) * 4); k++) sp.set(x, 25 + k, ramp(SNOWC, 0.85 - k * 0.1), zAt(25 + k), MAT.SNOW, 0, 0.3);   // icicles off the rim
  // filler spout swung up on the left, a frozen drip
  for (let i = 0; i < 14; i++) { const x = 2 - Math.round(i * 0.15), y = 40 + i; sp.set(Math.max(0, x), y, M(0.45), zAt(y), MAT.METAL, -0.5, 0.3); }
  for (let k = 0; k < 6; k++) sp.set(0, 54 + k, ramp(SNOWC, 0.8 - k * 0.06), zAt(54 + k), MAT.SNOW);
  // footing blocks with snow
  for (const fx of [6, 44]) for (let y = H - 4; y < H; y++) for (let x = fx; x < fx + 6; x++) sp.set(x, y, y === H - 4 ? ramp(SNOWC, 0.7) : ramp(EP.stone, 0.4), zAt(y), y === H - 4 ? MAT.SNOW : MAT.MATTE, 0, 0.5);
  sp.anchor = { x: 28, y: H };
  return sp;
}

// Tally marks in neat groups of five, scratched into a board facade of w x H (a building() front wall) in rows
// around its windows and door and below its fascia sign. Freshest at the right-hand end, by the payphone, fading
// toward the left. Same size and anchor as the facade rows of the building, so it lays straight over them.
export function afTallies(w, H, windows, doors) {
  const sp = new Sprite(w, H);
  const holes = [...windows.map(o => ({ x: o.x, z: o.z, w: o.w, h: o.h })), ...doors.map(o => ({ x: o.x, z: 0, w: o.w, h: o.h }))];
  const free = (x0, z0, gw, gh) => x0 >= 3 && x0 + gw <= w - 3 && z0 + gh <= H - 11 &&
    holes.every(o => x0 + gw < o.x - 1 || x0 > o.x + o.w || z0 + gh < o.z - 1 || z0 > o.z + o.h);
  const GW = 9, GH = 4;   // strokes at 1, 3, 5, 7 and a slash from 0 to 8
  for (let z0 = 2; z0 + GH <= H; z0 += 5) for (let x0 = 3; x0 + GW <= w; x0 += 10) {
    if (!free(x0, z0, GW, GH)) continue;
    const age = 0.35 + 0.65 * (x0 / w) + (hash2(x0, z0, 77) - 0.5) * 0.15;   // older to the left
    const cut = mix(C('#4a4c30'), C('#a8a47a'), Math.max(0, Math.min(1, age)));
    const deep = mix(C('#181a10'), cut, 0.35);
    const put = (x, z, c) => { const v = Math.round(H - z - 0.5); px(sp, x, v, c, z, MAT.WOOD, 0, 0.95); };
    for (const sx of [1, 3, 5, 7]) {
      const top = GH - (hash2(x0 + sx, z0, 78) > 0.75 ? 1 : 0);   // a hand-cut stroke, now and then a row short
      for (let k = 0; k < top; k++) put(x0 + sx, z0 + k, k === 0 ? deep : cut);
    }
    for (let k = 0; k <= 8; k++) put(x0 + k, z0 + Math.round(k * (GH - 1) / 8), cut);
  }
  sp.anchor = { x: 0, y: H };
  return sp;
}
