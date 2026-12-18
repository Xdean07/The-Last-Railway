// Builds the full sprite atlas at boot (deterministic, ~1-2 s).
import { Atlas, Sprite, MAT, C, ramp, shade, mix, hash2, fbm } from './painter.js';
import * as T from './train_art.js';
import * as E from './env_art.js';
import { CAST, buildCharacter } from './chars.js';
import { UNITS, unitWindows, unitLamps, DOORS } from '../world/train.js';
import { COACH_LEN, VEST_LEN, CAB_LEN, BODY_D, WALL_T, WALL_H } from '../world/consts.js';
import { buildLocationArt } from './locations_art.js';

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
  at.add('tr.end', T.endWall(27, 45));
  at.add('tr.endsolid', T.endWall(99, 99));
  for (const pal of ['burg', 'olive']) for (const f of ['r', 'l']) at.add(`seat.${pal}.${f}`, T.seat(pal, 3, f === 'r' ? 'right' : 'left'));
  at.add('table', T.table(5));
  at.add('tlamp', T.tableLamp());
  for (const k of ['cup', 'paper', 'bag', 'suitcase', 'blanket', 'drawing', 'thermos', 'radio', 'battery', 'module', 'ticket', 'wrap']) at.add(`prop.${k}`, T.smallProp(k));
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
  // ---- characters ----
  for (const name in CAST) buildCharacter(at, name, CAST[name]);
  // ---- environment ----
  E.groundTiles(at);
  for (let i = 0; i < 6; i++) { at.add(`pine.${i}`, E.pine(40 + i * 7, 44 + (i % 3) * 8)); at.add(`pine.snow.${i}`, E.pine(40 + i * 7, 44 + (i % 3) * 8, true)); }
  for (let i = 0; i < 3; i++) { at.add(`bush.${i}`, E.bush(i * 5)); at.add(`bush.snow.${i}`, E.bush(i * 5, true)); at.add(`rock.${i}`, E.rock(i * 3 + 1)); at.add(`rock.snow.${i}`, E.rock(i * 3 + 1, true)); }
  at.add('lamp.station', E.lampPost('station'));
  at.add('lamp.cold', E.lampPost('cold'));
  at.add('pillar', E.pillar(46));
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
