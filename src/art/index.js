// Builds the full sprite atlas at boot (deterministic, ~1-2 s).
import { Atlas, Sprite, MAT, C, ramp, shade, mix, hash2, fbm } from './painter.js';
import * as T from './train_art.js';
import * as E from './env_art.js';
import { CAST, buildCharacter } from './chars.js';
import { UNITS, unitWindows, unitLamps, DOORS } from '../world/train.js';
import { COACH_LEN, VEST_LEN, CAB_LEN, BODY_D, WALL_T, WALL_H } from '../world/consts.js';
import { buildLocationArt, departureBoard } from './locations_art.js';

export function buildAtlas() {
  const at = new Atlas(2048);
  // ---- train units ----
  const kinds = { coach: COACH_LEN, coachB: COACH_LEN, vest: VEST_LEN, cab: CAB_LEN };
  for (const k in kinds) {
    const len = kinds[k];
    const u = { kind: k, len, x: 0 };
    const wins = unitWindows(u), lamps = unitLamps(u);
    if (k === 'vest') {
      at.add(`tr.floor.${k}`, T.metalFloor(len, BODY_D - WALL_T * 2, 4));
    } else {
      at.add(`tr.floor.${k}`, k === 'cab' ? T.metalFloor(len - 16, BODY_D - WALL_T * 2, 9) : T.coachFloor(len, k === 'coach' ? 11 : 23));
    }
    const bags = k === 'coach' ? [{ x: 92, w: 14, c: '#5e4430' }, { x: 182, w: 10, c: '#2e4a6a' }, { x: 222, w: 16, c: '#6a2a2a' }] : k === 'coachB' ? [{ x: 54, w: 12, c: '#4a5a3a' }] : [];
    at.add(`tr.nwall.${k}`, T.northWall(len, wins, lamps, k.length * 7, { bags }));
    at.add(`tr.scut.${k}`, T.southCut(len, 5));
    const doors = DOORS.filter(d => d.side === 'S' && UNITS.find(uu => uu.id === d.unit).kind === k).map(d => ({ x: d.x - UNITS.find(uu => uu.id === d.unit).x, w: d.w }));
    at.add(`tr.sext.${k}`, T.southExterior(len, k === 'vest' ? [] : wins, doors, 8, k));
    at.add(`tr.sextdark.${k}`, darkenWindows(T.southExterior(len, k === 'vest' ? [] : wins, doors, 8, k)));
    at.add(`tr.roof.${k}`, T.roof(len, 3 + len));
  }
  at.add('tr.veil', T.rainVeil(128, BODY_D + 40, 17));   // rain on the glass of a coach opened from outside (BODY_D + ROOF_TOP)
  at.add('tr.fogpane', T.fogPane(34, 30, 23));
  at.add('tr.steam', T.steamPuff(5, 5, 31));
  at.add('tr.end', T.endWall(27, 45));
  at.add('tr.endsolid', T.endWall(99, 99));
  for (const pal of ['burg', 'olive']) for (const f of ['r', 'l']) at.add(`seat.${pal}.${f}`, T.seat(pal, 3, f === 'r' ? 'right' : 'left'));
  at.add('table', T.table(5));
  at.add('tlamp', T.tableLamp());
  for (const k of ['cup', 'paper', 'bag', 'suitcase', 'blanket', 'drawing', 'thermos', 'radio', 'battery', 'module', 'ticket', 'wrap', 'log', 'cap', 'glove']) at.add(`prop.${k}`, T.smallProp(k));
  at.add('cabinet', T.cabinet(16, 22));
  const red = T.cabinet(14, 20);
  tint(red, (c) => [c[0] * 1.5 + 30, c[1] * 0.6, c[2] * 0.55]);
  at.add('cabinet.red', red);
  at.add('heater', T.heaterUnit());
  at.add('console', T.console_(40));
  at.add('partition', boxSprite(4, 19, WALL_H, (u, v) => ramp(T.PAL.wood, 0.35), (u, v) => ramp(T.PAL.woodLight, 0.4 + (v % 10 === 0 ? -0.2 : 0)), MAT.WOOD));
  at.add('counter', boxSprite(36, 10, 12, (u, v) => (u > 14 && u < 22 && v > 2 && v < 7 ? ramp(T.PAL.metal, 0.6) : ramp(T.PAL.woodLight, 0.55)), (u, v) => (v < 2 ? ramp(T.PAL.wood, 0.5) : u % 12 === 0 ? ramp(T.PAL.wood, 0.2) : ramp(T.PAL.wood, 0.38)), MAT.WOOD));
  at.add('locker', boxSprite(20, 16, 26, (u, v) => ramp(T.PAL.metal, 0.3), (u, v) => (u === 10 ? ramp(T.PAL.metal, 0.15) : (v === 12 && (u === 7 || u === 13)) ? ramp(T.PAL.metal, 0.75) : ramp(T.PAL.olive, 0.45 + (v % 6 === 0 ? -0.1 : 0))), MAT.METAL));
  at.add('bench.in', boxSprite(40, 12, 14, (u, v) => (v < 4 ? ramp(T.PAL.burg, 0.5) : ramp(T.PAL.burg, 0.6)), (u, v) => (v < 3 ? ramp(T.PAL.burg, 0.4) : ramp(T.PAL.wood, 0.3)), MAT.FABRIC));
  at.add('lampUpgrade', lampUpgrade());
  at.add('prop.sketch', snowSketch());
  at.add('prop.lantern', handLantern());
  listeningInterior(at);
  at.add('ld.board', departureBoard([['20:17', 'ARR GRAYBRIDGE', '2'], ['20:40', 'MARSH END', '1'], ['21:05', 'NORTH COAST', '3']]));
  at.add('sign.lindenpost', E.sign('LINDEN', { bg: '#1d3a5a', z: 34, lit: true, post: true }));
  at.add('sign.busstop', E.sign('BUS STOP  14', { bg: '#2a5a3a', fg: '#e8f0e0', z: 34, lit: true, post: true }));
  at.add('cc.diagram', E.sign('◀ 2 3  WEST · EAST  4 5 ▶', { bg: '#2a2418', fg: '#ffe6b0', z: 30, lit: true, post: true }));
  at.add('cc.dest.blank', E.sign('  --:--   ----------  ', { bg: '#101214', fg: '#5a5040', z: 34, lit: true }));
  at.add('cc.dest.linden', E.sign('20:17  L17  LINDEN', { bg: '#101214', fg: '#f2c46a', z: 34, lit: true }));
  at.add('cc.dest.halewood', E.sign('18:06  H06  HALEWOOD', { bg: '#101214', fg: '#9ad0ff', z: 34, lit: true }));
  // ---- characters ----
  for (const name in CAST) buildCharacter(at, name, CAST[name]);
  // ---- environment ----
  E.groundTiles(at);
  for (let i = 0; i < 6; i++) { at.add(`pine.${i}`, E.pine(40 + i * 7, 44 + (i % 3) * 8)); at.add(`pine.snow.${i}`, E.pine(40 + i * 7, 44 + (i % 3) * 8, true)); }
  for (let i = 0; i < 3; i++) { at.add(`bush.${i}`, E.bush(i * 5)); at.add(`bush.snow.${i}`, E.bush(i * 5, true)); at.add(`rock.${i}`, E.rock(i * 3 + 1)); at.add(`rock.snow.${i}`, E.rock(i * 3 + 1, true)); }
  at.add('lamp.station', E.lampPost('station'));
  at.add('lamp.cold', E.lampPost('cold'));
  at.add('pillar', E.pillar(46));
  at.add('pillar.br', E.pillar(46, { brackets: true }));
  at.add('bench', E.bench());
  at.add('fence', E.fence(32));
  at.add('fence.snow', E.fence(32, true));
  at.add('pole', E.pole());
  at.add('signal.red', E.signalPost('red'));
  at.add('signal.green', E.signalPost('green'));
  at.add('signal.off', E.signalPost('off'));
  at.add('crate', E.crate(3));
  at.add('barrel', E.barrel());
  at.add('mast', E.mast(70));
  // clocks: needed times (static) + seconds for the liminal minute
  for (const [h, m] of [[19, 40], [19, 41], [19, 42], [20, 16], [20, 17], [18, 5]]) {
    at.add(`clock.${h}:${m}`, E.clockFace(h, m));
    for (let s = 0; s < 60; s++) at.add(`clock.${h}:${m}:${s}`, E.clockFace(h, m, s));
  }
  buildLocationArt(at);
  at.pack();
  return at;
}

function boxSprite(fw, fd, h, top, front, mat) { const sp = new Sprite(fw, fd + h); sp.box(0, 0, fw, fd, h, top, front, mat); sp.outline(C('#120a08')); return sp; }
function tint(sp, fn) { for (let i = 0; i < sp.w * sp.h; i++) { if (!sp.alb[i * 4 + 3]) continue; const c = fn([sp.alb[i * 4], sp.alb[i * 4 + 1], sp.alb[i * 4 + 2]]); sp.alb[i * 4] = c[0]; sp.alb[i * 4 + 1] = c[1]; sp.alb[i * 4 + 2] = c[2]; } }
function darkenWindows(sp) {
  for (let i = 0; i < sp.w * sp.h; i++) {
    if (sp.emi[i * 4 + 3]) { sp.emi[i * 4 + 3] = 0; sp.alb[i * 4] = 20; sp.alb[i * 4 + 1] = 30; sp.alb[i * 4 + 2] = 40; }
  }
  return sp;
}
// a damp sheet of sketchbook paper lying in the snow: pencil lines, one corner curled
function snowSketch() {
  const sp = new Sprite(9, 6);
  for (let y = 0; y < 6; y++) for (let x = 0; x < 9; x++) {
    if ((x === 8 && y === 0) || (x === 0 && y === 5)) continue;
    const line = (y === 2 || y === 4) && x > 1 && x < 7 && (x + y) % 3 !== 0;
    sp.set(x, y, line ? C('#8a8a92') : (x === 7 && y === 1 ? C('#c8c4bc') : C('#e8e4da')), 1, MAT.MATTE);
  }
  sp.anchor = { x: 4, y: 5 };
  return sp;
}
function lampUpgrade() {
  const sp = new Sprite(8, 14);
  for (let y = 0; y < 14; y++) for (let x = 0; x < 8; x++) {
    if (y < 7) { const d = ((x - 3.5) / 4) ** 2 + ((y - 3.5) / 3.6) ** 2; if (d > 1) continue; const g = d < 0.5; sp.set(x, y, g ? C('#ffe0a0') : C('#8a6a30'), 14 - y, g ? MAT.UNLIT : MAT.METAL); if (g) sp.glow(x, y, '#ffc870', 1.2); }
    else if (x >= 3 && x <= 4) sp.set(x, y, ramp(T.PAL.brass, 0.5), 14 - y, MAT.METAL);
    else if (y === 13 && x > 0 && x < 7) sp.set(x, y, ramp(T.PAL.brass, 0.3), 1, MAT.METAL);
  }
  sp.anchor = { x: 4, y: 14 };
  return sp;
}

// small carried storm lantern (held at hand height): wire handle, cap, glowing glass, base
function handLantern() {
  const sp = new Sprite(7, 11);
  for (let y = 0; y < 11; y++) for (let x = 0; x < 7; x++) {
    const z = 20 - y;
    if (y === 0 && x >= 2 && x <= 4) sp.set(x, y, C('#4a3a24'), z, MAT.METAL);
    else if (y === 1 && (x === 1 || x === 5)) sp.set(x, y, C('#4a3a24'), z, MAT.METAL);
    else if (y === 2 && x >= 1 && x <= 5) sp.set(x, y, ramp(T.PAL.brass, 0.4), z, MAT.METAL);
    else if (y >= 3 && y <= 7 && x >= 1 && x <= 5) {
      const edge = x === 1 || x === 5;
      if (edge) sp.set(x, y, ramp(T.PAL.brass, 0.25), z, MAT.METAL);
      else { const hot = x === 3 && y >= 4 && y <= 6; sp.set(x, y, hot ? C('#fff2c0') : C('#ffc878'), z, MAT.UNLIT); sp.glow(x, y, '#ffb860', hot ? 1.6 : 1.0); }
    } else if (y >= 8 && y <= 9 && x >= 1 && x <= 5) sp.set(x, y, ramp(T.PAL.brass, y === 8 ? 0.5 : 0.3), z, MAT.METAL);
  }
  sp.anchor = { x: 3, y: 11 };
  return sp;
}

// Signal Station 7 interior shell, shown instead of the building while Eli is inside (cutaway):
// the north wall's inner face at full height, low cut walls elsewhere so the room reads from above.
function listeningInterior(at) {
  const conc = (u, v) => ramp(['#1a2426', '#223032', '#2a3a3c'], 0.5 + (hash2(u, v, 3) - 0.5) * 0.3);
  const nw = new Sprite(180, 6 + 52);
  nw.box(0, 0, 180, 6, 52, conc, (u, v) => {
    const fromB = 52 - v;
    if (v === 0) return C('#3a4a48');
    if (fromB <= 2) return C('#141c1c');                                             // skirting
    if (fromB <= 20) return ramp(['#1c3430', '#24403a', '#2c4a44'], 0.5 + (u % 24 === 0 ? -0.3 : 0) + (hash2(u, v, 9) - 0.5) * 0.15); // dado
    if (fromB === 21 || fromB === 22) return C('#6a7a70');                           // rail
    // plaster with faint water stains
    const st = fbm(u * 0.08, v * 0.12, 21, 3);
    return ramp(['#3a4642', '#46524c', '#525e56', '#5e6a60'], 0.35 + st * 0.35 + (hash2(u, v, 5) - 0.5) * 0.08);
  }, MAT.MATTE);
  // a wall clock with no hands, above the receiver
  const cx = 92, cy = 6 + 14;
  for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) {
    const d = Math.hypot(x, y);
    if (d <= 6.2) nw.set(cx + x, cy + y, d > 5.2 ? C('#1a1a18') : C('#d8d2bc'), 40 - y, MAT.MATTE, 0, 0.9);
  }
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; nw.set(Math.round(cx + Math.cos(a) * 4.2), Math.round(cy + Math.sin(a) * 4.2), C('#3a3830'), 40, MAT.MATTE, 0, 0.9); }
  // notice sheets pinned near the door end
  for (const [nx, ny, w, h] of [[150, 14, 8, 10], [160, 16, 7, 9]]) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) nw.set(nx + x, ny + y, (y % 2 === 1 && x > 0 && x < w - 1) ? C('#9a9480') : C('#c8c0a8'), 40 - y, MAT.MATTE, 0, 0.9);
  nw.outline(C('#0a0e0e'));
  at.add('lp.in.nwall', nw);
  const low = (w, d, h) => { const sp = new Sprite(w, d + h); sp.box(0, 0, w, d, h, (u, v) => ramp(['#2a3a3c', '#344648'], 0.5 + (v === 0 ? 0.4 : 0)), (u, v) => ramp(['#1a2426', '#223032'], 0.5 + (v === 0 ? 0.3 : 0)), MAT.MATTE); sp.outline(C('#0a0e0e')); return sp; };
  at.add('lp.in.swall', low(76, 8, 10));
  at.add('lp.in.side', low(8, 62, 10));
}
