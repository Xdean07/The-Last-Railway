// The consist: coach-local layout, colliders, lights, occluders, doors and anchors.
// Train-local coordinates: x from rear (0) to front (TOTAL), y 0..BODY_D (north..south).
import { COACH_LEN, VEST_LEN, CAB_LEN, BODY_D, WALL_T, WALL_H, ROOF_H, AISLE_Y0, AISLE_Y1, TRACK_OFFSET } from './consts.js';

export const UNITS = [
  { id: 'coachA', kind: 'coach', x: 0, len: COACH_LEN },
  { id: 'vest1', kind: 'vest', x: COACH_LEN, len: VEST_LEN },
  { id: 'coachB', kind: 'coachB', x: COACH_LEN + VEST_LEN, len: COACH_LEN },
  { id: 'vest2', kind: 'vest', x: COACH_LEN * 2 + VEST_LEN, len: VEST_LEN },
  { id: 'cab', kind: 'cab', x: COACH_LEN * 2 + VEST_LEN * 2, len: CAB_LEN },
];
export const TOTAL = UNITS[4].x + CAB_LEN;
export const unit = (id) => UNITS.find(u => u.id === id);

const A = unit('coachA'), V1 = unit('vest1'), B = unit('coachB'), V2 = unit('vest2'), CAB = unit('cab');

// windows on north & south walls (local x within unit)
export function unitWindows(u) {
  const w = [];
  if (u.kind === 'coach') { for (let i = 0; i < 6; i++) w.push({ x: 22 + i * 40, w: 26 }); w.push({ x: 268, w: 18 }); }
  else if (u.kind === 'coachB') { for (let i = 0; i < 4; i++) w.push({ x: 22 + i * 40, w: 26 }); w.push({ x: 196, w: 18 }); w.push({ x: 262, w: 22 }); }
  else if (u.kind === 'cab') { w.push({ x: 16, w: 20 }); w.push({ x: 56, w: 30 }); }
  return w;
}
export function unitLamps(u) {
  const l = [];
  if (u.kind === 'coach') { for (let i = 0; i < 7; i++) l.push(15 + i * 40); }
  else if (u.kind === 'coachB') { for (let i = 0; i < 5; i++) l.push(15 + i * 40); l.push(250); l.push(300); }
  else if (u.kind === 'cab') l.push(44);
  return l;
}

// Doors (local to train). side: 'S' exterior platform door; 'E' internal end door (between units).
export const DOORS = [
  { id: 'door.v1.S', unit: 'vest1', x: V1.x + 8, w: 16, side: 'S' },
  { id: 'door.v2.S', unit: 'vest2', x: V2.x + 8, w: 16, side: 'S' },
  { id: 'door.A.E', unit: 'coachA', x: A.x + COACH_LEN - WALL_T, w: WALL_T, side: 'E', y0: AISLE_Y0, y1: AISLE_Y1 },
  { id: 'door.B.W', unit: 'coachB', x: B.x, w: WALL_T, side: 'E', y0: AISLE_Y0, y1: AISLE_Y1 },
  { id: 'door.B.E', unit: 'coachB', x: B.x + COACH_LEN - WALL_T, w: WALL_T, side: 'E', y0: AISLE_Y0, y1: AISLE_Y1 },
  { id: 'door.cab.W', unit: 'cab', x: CAB.x, w: WALL_T, side: 'E', y0: AISLE_Y0, y1: AISLE_Y1 },
  { id: 'door.B.part', unit: 'coachB', x: B.x + 196, w: 4, side: 'E', y0: AISLE_Y0, y1: AISLE_Y1 },
];

// Furniture / props in train-local coords. kind maps to sprite keys.
export function buildTrainLayout() {
  const props = [];
  const seatsAt = (u, bays, colorA = 'burg', colorB = 'olive') => {
    for (let i = 0; i < bays; i++) {
      const bx = u.x + 16 + i * 40;
      const pal = i % 2 ? colorB : colorA;
      // north side: seat facing right, table, seat facing left
      props.push({ id: `${u.id}.seat.n${i}a`, kind: `seat.${pal}.r`, x: bx + 1, y: 9, fw: 14, fd: 14, h: 20, seat: { face: 'right', sx: bx + 9, sy: 18 } });
      props.push({ id: `${u.id}.table.n${i}`, kind: 'table', x: bx + 16, y: 10, fw: 10, fd: 10, h: 12 });
      props.push({ id: `${u.id}.seat.n${i}b`, kind: `seat.${pal}.l`, x: bx + 27, y: 9, fw: 14, fd: 14, h: 20, seat: { face: 'left', sx: bx + 32, sy: 18 } });
      // south side
      const pal2 = i % 2 ? colorA : colorB;
      props.push({ id: `${u.id}.seat.s${i}a`, kind: `seat.${pal2}.r`, x: bx + 1, y: 48, fw: 14, fd: 14, h: 20, seat: { face: 'right', sx: bx + 9, sy: 57 } });
      props.push({ id: `${u.id}.seat.s${i}b`, kind: `seat.${pal2}.l`, x: bx + 27, y: 48, fw: 14, fd: 14, h: 20, seat: { face: 'left', sx: bx + 32, sy: 57 } });
    }
  };
  seatsAt(A, 6);
  // coach A service alcove (east end)
  props.push({ id: 'coachA.cabinet', kind: 'cabinet', x: A.x + 268, y: 8, fw: 16, fd: 4, h: 22, wallMounted: true });
  props.push({ id: 'coachA.emerg', kind: 'cabinet.red', x: A.x + 270, y: 60, fw: 14, fd: 4, h: 20, wallMounted: true, south: true });
  // coach B: three bays then partition then service compartment
  seatsAt(B, 4, 'olive', 'burg');
  props.push({ id: 'coachB.partition.n', kind: 'partition', x: B.x + 196, y: 8, fw: 4, fd: AISLE_Y0 - 8, h: WALL_H });
  props.push({ id: 'coachB.partition.s', kind: 'partition', x: B.x + 196, y: AISLE_Y1, fw: 4, fd: 64 - AISLE_Y1, h: WALL_H });
  props.push({ id: 'coachB.heater', kind: 'heater', x: B.x + 214, y: 8, fw: 20, fd: 6, h: 14 });
  props.push({ id: 'coachB.galley', kind: 'counter', x: B.x + 244, y: 8, fw: 36, fd: 10, h: 12 });
  props.push({ id: 'coachB.kettle', kind: 'thermos', x: B.x + 262, y: 11, fw: 4, fd: 2, h: 8, onTop: 12 });
  props.push({ id: 'coachB.bench', kind: 'bench.in', x: B.x + 216, y: 50, fw: 40, fd: 12, h: 14, seat: { face: 'up', sx: B.x + 236, sy: 56 } });
  props.push({ id: 'coachB.locker', kind: 'locker', x: B.x + 286, y: 46, fw: 20, fd: 16, h: 26 });
  props.push({ id: 'coachB.lampAnchor', kind: 'anchor', x: B.x + 258, y: 50, fw: 1, fd: 1, h: 0 });
  // cab
  props.push({ id: 'cab.console', kind: 'console', x: CAB.x + 64, y: 10, fw: 40, fd: 10, h: 14 });
  props.push({ id: 'cab.chair', kind: 'seat.olive.r', x: CAB.x + 48, y: 14, fw: 14, fd: 14, h: 20, seat: { face: 'right', sx: CAB.x + 56, sy: 22 } });
  props.push({ id: 'cab.panel', kind: 'cabinet', x: CAB.x + 20, y: 8, fw: 16, fd: 4, h: 22, wallMounted: true });
  return props;
}

// Static collision rects in train-local space (walls, end walls, furniture). Door-gated rects carry doorId.
export function buildTrainColliders(props) {
  const R = [];
  const add = (x, y, w, h, extra = {}) => R.push({ x, y, w, h, ...extra });
  add(-4, 0, TOTAL + 8, WALL_T);                         // north wall
  // south wall with door gaps
  let cx = -4;
  for (const d of DOORS.filter(d => d.side === 'S').sort((a, b) => a.x - b.x)) {
    add(cx, BODY_D - WALL_T, d.x - cx, WALL_T);
    add(d.x, BODY_D - WALL_T, d.w, WALL_T, { doorId: d.id });
    cx = d.x + d.w;
  }
  add(cx, BODY_D - WALL_T, TOTAL + 4 - cx, WALL_T);
  // end walls with aisle doorway gaps
  const ends = [0, A.x + COACH_LEN - WALL_T, B.x, B.x + COACH_LEN - WALL_T, CAB.x, TOTAL - WALL_T];
  for (const ex of ends) {
    const d = DOORS.find(d => d.side === 'E' && Math.abs(d.x - ex) < 1);
    if (ex === 0 || ex === TOTAL - WALL_T) { add(ex, 0, WALL_T, BODY_D); continue; }
    add(ex, WALL_T, WALL_T, AISLE_Y0 - WALL_T);
    add(ex, AISLE_Y1, WALL_T, BODY_D - WALL_T - AISLE_Y1);
    if (d) add(ex, AISLE_Y0, WALL_T, AISLE_Y1 - AISLE_Y0, { doorId: d.id });
  }
  // vestibule gangway: narrow bellows between end walls -> keep north/south of vestibules open interior
  for (const p of props) {
    if (p.kind === 'anchor') continue;
    if (p.kind.startsWith('seat')) add(p.x + 1, p.y + 1, p.fw - 2, p.fd - 2, { seatId: p.id });
    else if (p.kind === 'partition') add(p.x, p.y, p.fw, p.fd);
    else if (p.kind === 'thermos') continue;
    else add(p.x, p.y, p.fw, p.fd);
  }
  // partition door
  const pd = DOORS.find(d => d.id === 'door.B.part');
  add(pd.x, AISLE_Y0, pd.w, AISLE_Y1 - AISLE_Y0, { doorId: pd.id });
  return R;
}

// Lights in train-local coords (z height). powerGroup ties to train power state.
export function buildTrainLights() {
  const L = [];
  for (const u of UNITS) {
    for (const lx of unitLamps(u)) L.push({ id: `${u.id}.sconce.${lx}`, x: u.x + lx, y: WALL_T + 2, z: 24, r: 96, c: [1.0, 0.72, 0.42], i: 2.2, group: u.kind === 'cab' ? 'cab' : u.id, haze: 0.06 });
    if (u.kind === 'vest') L.push({ id: `${u.id}.ceil`, x: u.x + 16, y: 36, z: 28, r: 60, c: [1.0, 0.78, 0.5], i: 1.6, group: u.id, haze: 0.05 });
  }
  // window spill: warm light near each window so interior glow reaches the ground outside
  for (const u of UNITS) for (const w of unitWindows(u)) {
    L.push({ id: `${u.id}.spillS.${w.x}`, x: u.x + w.x + w.w / 2, y: BODY_D - WALL_T - 4, z: 18, r: 70, c: [1.0, 0.7, 0.4], i: 0.9, group: u.kind === 'cab' ? 'cab' : u.id, haze: 0.03, spill: true });
    L.push({ id: `${u.id}.spillN.${w.x}`, x: u.x + w.x + w.w / 2, y: WALL_T + 4, z: 18, r: 64, c: [1.0, 0.7, 0.4], i: 0.6, group: u.kind === 'cab' ? 'cab' : u.id, haze: 0.03, spill: true });
  }
  // table lamps (coach A bays 1,3,5)
  for (const i of [1, 3, 5]) L.push({ id: `coachA.tlamp.${i}`, x: A.x + 16 + i * 40 + 21, y: 13, z: 18, r: 54, c: [1.0, 0.66, 0.36], i: 1.8, group: 'coachA', haze: 0.05, tableLamp: true });
  L.push({ id: 'coachB.tlamp.1', x: B.x + 16 + 40 + 21, y: 13, z: 18, r: 54, c: [1.0, 0.66, 0.36], i: 1.8, group: 'coachB', tableLamp: true, haze: 0.05 });
  L.push({ id: 'cab.gauges', x: CAB.x + 84, y: 20, z: 16, r: 36, c: [0.6, 1.0, 0.7], i: 0.35, group: 'cab' });
  L.push({ id: 'coachA.cabinet.ind', x: A.x + 276, y: 13, z: 14, r: 22, c: [1.0, 0.5, 0.2], i: 0.0, group: 'indicator' });
  L.push({ id: 'coachB.heater.glow', x: B.x + 224, y: 16, z: 6, r: 50, c: [1.0, 0.45, 0.18], i: 0.0, group: 'heater' });
  // headlight
  L.push({ id: 'cab.headlight', x: TOTAL + 2, y: 36, z: 10, r: 260, c: [1.0, 0.92, 0.75], i: 1.3, group: 'head', cone: { dir: 0, outer: 0.42, inner: 0.15 }, haze: 0.22 });
  // tail lamp: a small red glow off the rear end cap, with a little haze so it hangs in rain and fog (on with the headlight)
  L.push({ id: 'rear.taillamp', x: -3, y: 36, z: 12, r: 40, c: [1.0, 0.1, 0.06], i: 1.1, group: 'head', shadow: false, haze: 0.3, tail: true });
  return L;
}

// Occluder volumes for the consist (local). Interior is roofed: top 40 with open gap 0..33.5
export const ROOF_LO = 33.5, ROOF_TOP = 40;
export function buildTrainOccluders() {
  const O = [];
  // interior roof volume
  O.push({ x: 0, y: 0, w: TOTAL, h: BODY_D, top: ROOF_TOP, lo: 0, hi: ROOF_LO, vol: true });
  for (const u of UNITS) {
    const wins = unitWindows(u);
    // north and south walls with window gaps
    for (const yy of [0, BODY_D - WALL_T]) {
      let cx = u.x;
      for (const w of wins) {
        if (w.x + u.x > cx) O.push({ x: cx, y: yy, w: u.x + w.x - cx, h: WALL_T, top: ROOF_TOP, lo: 0, hi: 0 });
        O.push({ x: u.x + w.x, y: yy, w: w.w, h: WALL_T, top: ROOF_TOP, lo: 12, hi: 22.5 });
        cx = u.x + w.x + w.w;
      }
      if (cx < u.x + u.len) O.push({ x: cx, y: yy, w: u.x + u.len - cx, h: WALL_T, top: ROOF_TOP, lo: 0, hi: 0 });
    }
  }
  // end walls (solid except doorway gaps, which are open to roof height)
  const ends = [0, A.x + COACH_LEN - WALL_T, B.x, B.x + COACH_LEN - WALL_T, CAB.x, TOTAL - WALL_T];
  for (const ex of ends) {
    if (ex === 0 || ex === TOTAL - WALL_T) { O.push({ x: ex, y: 0, w: WALL_T, h: BODY_D, top: ROOF_TOP, lo: ex ? 12 : 0, hi: ex ? 22 : 0 }); continue; }
    O.push({ x: ex, y: 0, w: WALL_T, h: AISLE_Y0, top: ROOF_TOP, lo: 0, hi: 0 });
    O.push({ x: ex, y: AISLE_Y1, w: WALL_T, h: BODY_D - AISLE_Y1, top: ROOF_TOP, lo: 0, hi: 0 });
    O.push({ x: ex, y: AISLE_Y0, w: WALL_T, h: AISLE_Y1 - AISLE_Y0, top: ROOF_TOP, lo: 26, hi: ROOF_LO, door: true });
  }
  return O;
}

export const ANCHORS = {
  'coach.main.seat.original': { x: A.x + 16 + 2 * 40 + 9, y: 18, face: 'right', unit: 'coachA' },
  'coach.main.seat.mara': { x: A.x + 16 + 2 * 40 + 32, y: 18, face: 'left', unit: 'coachA' },
  'coach.main.table': { x: A.x + 16 + 2 * 40 + 21, y: 15 },
  'coach.vestibule.door': { x: V1.x + 16, y: BODY_D - 10 },
  'coach.service.panel': { x: A.x + 276, y: 24 },
  'coach.service.emerg': { x: A.x + 277, y: 50 },
  'coach.B.heater': { x: B.x + 224, y: 24 },
  'coach.B.bench': { x: B.x + 236, y: 56 },
  'coach.B.galley': { x: B.x + 262, y: 24 },
  'coach.B.radio': { x: B.x + 250, y: 24 },
  'cab.controls': { x: CAB.x + 80, y: 26 },
  'cab.seat': { x: CAB.x + 56, y: 22 },
  'cab.radio': { x: CAB.x + 96, y: 26 },
};
export { TRACK_OFFSET, BODY_D };
