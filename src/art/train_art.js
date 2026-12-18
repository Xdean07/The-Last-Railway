// Original train art: coaches, vestibules, cab, furnishings. Authored procedurally with hand-tuned palettes.
import { Sprite, MAT, C, shade, mix, ramp, mottle, hash2, fbm } from './painter.js';
import { COACH_LEN, VEST_LEN, CAB_LEN, BODY_D, WALL_T, WALL_H, ROOF_H } from '../world/consts.js';

export const PAL = {
  wood: ['#1e110c', '#2e1a11', '#432617', '#5a341e', '#744528', '#905a33', '#ab7242'],
  woodLight: ['#3a2416', '#55361f', '#704a2a', '#8c6036', '#a87a46', '#c49458'],
  brass: ['#3e2a12', '#6e4e20', '#a07c34', '#d2ad56', '#f2dc94'],
  burg: ['#2c0f12', '#46171b', '#621f24', '#7e2c2e', '#9a3c3a', '#b45248'],
  olive: ['#1e2614', '#2e381e', '#424e2a', '#576636', '#6e7e44', '#889a56'],
  livery: ['#0f1915', '#16241e', '#1f3229', '#2a4436', '#365642', '#46684f'],
  cream: ['#7c6e50', '#a29270', '#c4b48c', '#ddd0aa'],
  metal: ['#16181b', '#22252a', '#33373e', '#474c55', '#60666f', '#80878f', '#a6adb4'],
  carpet: ['#3e1410', '#5a1d17', '#74281f', '#8e3427'],
  gold: ['#8a6026', '#b5853a', '#d8a850'],
};

const W = (t) => ramp(PAL.wood, t);

function plankFloor(sp, x0, y0, w, h, seed, opts = {}) {
  // horizontal planks (along train), staggered joints, grain
  for (let y = 0; y < h; y++) {
    const row = Math.floor(y / 4);
    const rowTone = 0.42 + hash2(row, 3, seed) * 0.16;
    const jointOff = Math.floor(hash2(row, 9, seed) * 40);
    for (let x = 0; x < w; x++) {
      let t = rowTone + (fbm((x + row * 31) * 0.08, row * 2.3, seed, 3) - 0.5) * 0.22;
      const grain = Math.sin((x + row * 13) * 0.21 + fbm(x * 0.05, row, seed + 2) * 6) * 0.04;
      t += grain;
      let c = W(t);
      if (y % 4 === 3) c = shade(W(0.2), 0.95);              // gap between planks
      if ((x + jointOff) % 40 === 0) c = W(0.18);            // butt joint
      if ((x + jointOff) % 40 === 1 && y % 4 !== 3) c = W(t + 0.1);
      if (hash2(x, y, seed + 5) > 0.985) c = W(t - 0.15);    // wear spots
      sp.set(x0 + x, y0 + y, c, 0, MAT.WOOD, 0, 0);
    }
  }
}

function carpetRunner(sp, x0, y0, w, h, seed) {
  const R = PAL.carpet, G = PAL.gold;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let c = C(R[2]);
    const n = fbm(x * 0.15, y * 0.3, seed, 2);
    c = shade(c, 0.88 + n * 0.22);
    if (y === 0 || y === h - 1) c = C(R[0]);
    else if (y === 1 || y === h - 2) c = C(G[0]);
    else if (y === 2 || y === h - 3) c = C(R[1]);
    else {
      // repeating diamond motif
      const mx = (x % 12) - 6, my = (y - h / 2);
      const d = Math.abs(mx) + Math.abs(my * 1.4);
      if (Math.abs(d - 4) < 0.7) c = shade(C(G[1]), 0.85 + n * 0.2);
      else if (d < 1.2) c = C(G[2]);
    }
    // worn center path
    if (Math.abs(y - h / 2) < 3 && hash2(x, y, seed) > 0.8) c = shade(c, 1.08);
    sp.set(x0 + x, y0 + y, c, 0, MAT.FABRIC, 0, 0);
  }
}

export function coachFloor(len, seed, variant = 'A') {
  const d = BODY_D - WALL_T * 2;
  const sp = new Sprite(len - 16, d);
  plankFloor(sp, 0, 0, sp.w, d, seed);
  const ay0 = 27 - WALL_T, ah = 18;
  carpetRunner(sp, 0, ay0, sp.w, ah, seed + 1);
  // contact shadows along wall bases
  for (let x = 0; x < sp.w; x++) {
    for (let k = 0; k < 2; k++) { const c = sp.get(x, k); sp.set(x, k, shade(c, 0.6 + k * 0.2), 0, MAT.WOOD); }
    const c2 = sp.get(x, d - 1); sp.set(x, d - 1, shade(c2, 0.75), 0, MAT.WOOD);
  }
  return sp;
}

export function metalFloor(w, h, seed) {
  // studded rubber flooring with brushed-steel threshold strips (matte so lamps don't glare)
  const sp = new Sprite(w, h);
  const rub = ['#121110', '#1a1817', '#211f1d', '#2a2724', '#34302c'];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const edge = x < 2 || x >= w - 2;
    if (edge) { sp.set(x, y, ramp(PAL.metal, x === 0 || x === w - 1 ? 0.2 : 0.45), 0, MAT.METAL, 0, 0); continue; }
    let c = ramp(rub, 0.35 + fbm(x * 0.12, y * 0.12, seed) * 0.25);
    const sx = (x + (Math.floor(y / 4) % 2) * 2) % 4, sy = y % 4;
    if (sx === 1 && sy === 1) c = ramp(rub, 0.85);          // stud highlight
    else if (sx === 2 && sy === 2) c = ramp(rub, 0.05);     // stud shadow
    if (hash2(x, y, seed) > 0.985) c = shade(c, 1.3);      // grit
    sp.set(x, y, c, 0, MAT.MATTE, 0, 0);
  }
  return sp;
}

// North wall interior face: cap (WALL_T rows at top height) + face (WALL_H rows). windows = [{x,w}], lamps=[x]
export function northWall(len, windows, lamps, seed, opts = {}) {
  const sp = new Sprite(len, WALL_T + WALL_H);
  // cap
  for (let y = 0; y < WALL_T; y++) for (let x = 0; x < len; x++) {
    let c = ramp(PAL.livery, 0.25 + (y === WALL_T - 1 ? 0.3 : 0) + fbm(x * 0.1, y, seed) * 0.1);
    if (y === 0) c = ramp(PAL.livery, 0.05);
    sp.set(x, y, c, WALL_H, MAT.METAL, 0, 0);
  }
  const inWin = (x) => windows.find(w => x >= w.x && x < w.x + w.w);
  for (let v = 0; v < WALL_H; v++) {
    const z = WALL_H - v - 0.5, y = WALL_T + v;
    for (let x = 0; x < len; x++) {
      let c, m = MAT.WOOD, ny = 0.95;
      const win = inWin(x);
      if (z > 27) { c = ramp(PAL.wood, 0.25 + (z > 29 ? -0.1 : 0.05)); }                  // cornice
      else if (z > 25.5 && z <= 27) { c = ramp(PAL.brass, z > 26.3 ? 0.75 : 0.45); m = MAT.METAL; } // brass rack rail
      else if (z > 23 && z <= 25.5) { c = ramp(PAL.wood, 0.3); if (x % 6 === 0) c = ramp(PAL.brass, 0.5); }  // rack mesh shadow
      else if (win && z > 10 && z <= 23) {
        const u = x - win.x, wv = 23 - z;
        if (u === 0 || u === win.w - 1 || z > 22 || z <= 11) { c = ramp(PAL.woodLight, 0.5 + (u === 0 ? -0.2 : 0)); }
        else {
          // glass: night exterior with rain streaks and faint forest silhouette
          const tree = fbm(x * 0.09, 0, seed + 11) > 0.5 + (wv / 14) * 0.3;
          c = tree ? C('#0b1514') : mix(C('#12222e'), C('#1c3444'), wv / 12);
          if ((hash2(x, Math.floor(wv / 3), seed) > 0.86)) c = shade(c, 1.5);        // droplets
          if (u === 1 || wv < 1) c = shade(c, 0.7);
          m = MAT.GLASS;
        }
        // curtains tied at sides
        if (u >= -1 && (u < 3 || u >= win.w - 3) && z > 13) { c = ramp(PAL.burg, 0.45 + ((x + Math.floor(z)) % 3 === 0 ? 0.15 : 0)); m = MAT.FABRIC; }
      }
      else if (z > 10) {
        // upper panel: lighter veneer with vertical inlay lines
        c = ramp(PAL.woodLight, 0.45 + (fbm(x * 0.05, z * 0.6, seed) - 0.5) * 0.25);
        if (x % 40 === 20) c = ramp(PAL.woodLight, 0.2);
      }
      else if (z > 9) { c = ramp(PAL.brass, 0.5); m = MAT.METAL; }                     // dado rail
      else if (z > 1.5) {
        c = ramp(PAL.wood, 0.42 + (fbm(x * 0.07, z * 0.5, seed + 4) - 0.5) * 0.25);   // lower wainscot
        const p = x % 20;
        if (p === 0 || z < 2.5 || z > 8) c = ramp(PAL.wood, 0.22);
        if (p === 1) c = ramp(PAL.wood, 0.6);
      }
      else { c = ramp(PAL.wood, 0.1); }                                                 // baseboard
      sp.set(x, y, c, z, m, 0, ny);
    }
  }
  // sconce lamps
  for (const lx of lamps) {
    const zc = 22;
    const yy = WALL_T + (WALL_H - zc);
    for (let dy = -3; dy <= 3; dy++) for (let dx = -2; dx <= 2; dx++) {
      const r = Math.abs(dx) + Math.abs(dy) * 0.7;
      if (r > 2.8) continue;
      const glass = Math.abs(dx) <= 1 && dy >= -2 && dy <= 1;
      const c = glass ? C(dy < 0 ? '#fff2c0' : '#ffd47a') : ramp(PAL.brass, 0.6);
      sp.set(lx + dx, yy + dy, c, zc - dy, glass ? MAT.UNLIT : MAT.METAL, dx * 0.4, 0.8);
      if (glass) sp.glow(lx + dx, yy + dy, dy < 0 ? '#ffe7a8' : '#ffbe5c', 1);
    }
    sp.set(lx, yy + 4, ramp(PAL.brass, 0.4), zc - 4, MAT.METAL, 0, 0.9);
  }
  // luggage on racks
  if (opts.bags) for (const b of opts.bags) {
    for (let v = 0; v < 4; v++) for (let u = 0; u < b.w; u++) {
      const c = shade(C(b.c), (v === 0 ? 1.2 : 1) * (u === 0 ? 0.8 : 1));
      sp.set(b.x + u, WALL_T + (WALL_H - 28) + v, c, 28 - v, MAT.FABRIC, 0, 0.6);
    }
  }
  return sp;
}

// South wall cut to a cap band (visible when the player is inside)
export function southCut(len, seed) {
  const h = 6;
  const sp = new Sprite(len, WALL_T + h);
  for (let y = 0; y < WALL_T; y++) for (let x = 0; x < len; x++) {
    let c = ramp(PAL.livery, 0.2 + fbm(x * 0.1, y, seed) * 0.12);
    if (y === 0) c = ramp(PAL.woodLight, 0.55);          // inner wooden sill
    if (y === 1) c = ramp(PAL.wood, 0.4);
    if (y === WALL_T - 1) c = ramp(PAL.livery, 0.1);
    sp.set(x, y, c, h, MAT.METAL, 0, 0);
  }
  for (let v = 0; v < h; v++) for (let x = 0; x < len; x++) {
    const c = ramp(PAL.livery, 0.15 - v * 0.02);
    sp.set(x, WALL_T + v, c, h - v - 0.5, MAT.METAL, 0, 0.95);
  }
  return sp;
}

// South exterior face (seen when outside on the platform). windows lit from inside; doors=[{x,w}]
export function southExterior(len, windows, doors, seed, kind = 'coach') {
  const sp = new Sprite(len, WALL_T + WALL_H + 4);
  for (let y = 0; y < WALL_T; y++) for (let x = 0; x < len; x++) sp.set(x, y, ramp(PAL.livery, 0.3 + (y === WALL_T - 1 ? 0.25 : 0)), WALL_H, MAT.METAL, 0, 0);
  const inWin = (x) => windows.find(w => x >= w.x && x < w.x + w.w);
  const inDoor = (x) => doors.find(d => x >= d.x && x < d.x + d.w);
  for (let v = 0; v < WALL_H + 4; v++) {
    const z = WALL_H - v - 0.5, y = WALL_T + v;
    for (let x = 0; x < len; x++) {
      let c, m = MAT.METAL, glow = null;
      const win = inWin(x), door = inDoor(x);
      if (z < 0) { // bogie / underframe below body
        const bog = (x % 160) > 20 && (x % 160) < 60 || (x % 160) > 100 && (x % 160) < 140;
        c = bog ? ramp(PAL.metal, z < -2 ? 0.08 : 0.2) : C('#08090b');
        if (bog && (x % 20 < 8) && z < -1.5) c = ramp(PAL.metal, 0.3);
        sp.set(x, y, c, 0.5, MAT.METAL, 0, 0.9);
        continue;
      }
      if (door) {
        const u = x - door.x;
        c = ramp(PAL.livery, 0.32);
        if (u === 0 || u === door.w - 1) c = ramp(PAL.livery, 0.1);
        if (u === Math.floor(door.w / 2)) c = ramp(PAL.livery, 0.12);
        if (z > 13 && z < 22 && (u > 1 && u < door.w - 2) && u !== Math.floor(door.w / 2)) { c = C('#f0c477'); m = MAT.GLASS; glow = '#ffc46a'; }
        if (z > 9 && z < 11 && (u === 3 || u === door.w - 4)) { c = ramp(PAL.brass, 0.7); }
        if (z < 2) c = ramp(PAL.metal, 0.4);
      } else if (z > 25) c = ramp(PAL.livery, 0.45);
      else if (z > 23.5) c = ramp(PAL.cream, 0.6);
      else if (win && z > 11 && z <= 23) {
        const u = x - win.x;
        if (u === 0 || u === win.w - 1 || z > 22 || z <= 12) c = ramp(PAL.metal, 0.5);
        else {
          c = mix(C('#ffcf82'), C('#e39a52'), (23 - z) / 12);
          if ((u < 3 || u >= win.w - 3) && z > 14) c = ramp(PAL.burg, 0.6); // curtains seen from outside
          glow = (u < 3 || u >= win.w - 3) ? null : '#ffb45a';
          m = MAT.GLASS;
        }
      } else if (z > 10 && z <= 11.5) c = ramp(PAL.cream, 0.6);
      else {
        c = ramp(PAL.livery, 0.3 + (fbm(x * 0.03, z * 0.4, seed) - 0.5) * 0.15);
        if (x % 80 === 0) c = ramp(PAL.livery, 0.15);  // panel seams
        if (z < 1.5) c = ramp(PAL.livery, 0.08);
        if (hash2(x, v, seed) > 0.992) c = ramp(PAL.livery, 0.5); // rivets
      }
      sp.set(x, y, c, Math.max(z, 0.5), m, 0, 0.95);
      if (glow) sp.glow(x, y, glow, 0.75);
    }
  }
  return sp;
}

export function roof(len, seed) {
  const sp = new Sprite(len, BODY_D);
  for (let y = 0; y < BODY_D; y++) for (let x = 0; x < len; x++) {
    const ridge = 1 - Math.abs(y - BODY_D / 2) / (BODY_D / 2);
    let c = mix(ramp(PAL.metal, 0.12 + ridge * 0.2 + (fbm(x * 0.05, y * 0.1, seed) - 0.5) * 0.08), C('#2a2018'), 0.25);
    if (y % 6 === 0) c = shade(c, 0.82);
    if (y === 0 || y === BODY_D - 1) c = ramp(PAL.livery, 0.1);
    if (x % 40 === 0) c = shade(c, 0.8);
    if (Math.abs(y - BODY_D / 2) < 4 && x % 80 > 30 && x % 80 < 46) c = ramp(PAL.metal, 0.5 + (y % 2) * 0.1); // vents
    const wet = hash2(x, y, seed) > 0.97;
    const ny = (y - BODY_D / 2) / (BODY_D / 2) * 0.35;
    sp.set(x, y, wet ? shade(c, 1.3) : c, ROOF_H, MAT.WET, 0, ny);
  }
  return sp;
}

// End wall cap (vertical strip, viewed from top) with a doorway gap in the aisle.
export function endWall(gapY0, gapY1, withFrame = true) {
  const sp = new Sprite(WALL_T, BODY_D + WALL_H);
  // top cap rows: (we draw footprint at z=WALL_H, shifted up by WALL_H rows)
  for (let y = 0; y < BODY_D; y++) for (let x = 0; x < WALL_T; x++) {
    const inGap = y >= gapY0 && y < gapY1;
    if (inGap) continue;
    let c = ramp(PAL.livery, 0.22 + (x === 0 || x === WALL_T - 1 ? -0.1 : 0.05));
    sp.set(x, y, c, WALL_H, MAT.METAL, 0, 0);
  }
  // lintel over doorway (thinner)
  for (let y = gapY0; y < gapY1; y++) for (let x = 1; x < WALL_T - 1; x++) sp.set(x, y, ramp(PAL.woodLight, 0.3), WALL_H, MAT.WOOD, 0, 0);
  // front face of the strip's south end (below footprint) to give thickness
  for (let v = 0; v < WALL_H; v++) for (let x = 0; x < WALL_T; x++) sp.set(x, BODY_D + v, ramp(PAL.wood, 0.3 - v * 0.004), WALL_H - v - 0.5, MAT.WOOD, 0, 0.95);
  // door-jamb face visible south of the gap end (gives depth for the opening)
  for (let v = 0; v < WALL_H - 4; v++) for (let x = 0; x < WALL_T; x++) {
    const y = gapY1 + v; if (y >= BODY_D) break;
    // only overwrite if no cap (it's covered by cap rows anyway)
  }
  return sp;
}

// Seat: box with backrest. facing: 'right' (backrest on the left). Returns sprite with footprint 14x14.
export function seat(palName, seed, facing = 'right') {
  const P = PAL[palName];
  const fw = 14, fd = 14, hBack = 20, hSeat = 9;
  const sp = new Sprite(fw, fd + hBack);
  const backW = 4;
  // seat cushion (top at z=hSeat)
  const oy = hBack; // footprint rows begin at y = hBack in sprite (top of sprite = highest point)
  for (let v = 0; v < fd; v++) for (let u = 0; u < fw; u++) {
    const isBack = facing === 'right' ? u < backW : u >= fw - backW;
    if (isBack) continue;
    let c = ramp(P, 0.55 + (fbm(u * 0.3, v * 0.3, seed) - 0.5) * 0.15);
    if (v === 0 || u === (facing === 'right' ? backW : 0) || u === (facing === 'right' ? fw - 1 : fw - backW - 1)) c = ramp(P, 0.35);
    if (v === 2 || v === fd - 3) c = ramp(P, 0.7);               // armrest piping
    sp.set(u, oy - hSeat + v, c, hSeat, MAT.FABRIC, 0, 0);
  }
  // seat front face
  for (let v = 0; v < hSeat; v++) for (let u = 0; u < fw; u++) {
    const isBack = facing === 'right' ? u < backW : u >= fw - backW;
    if (isBack) continue;
    let c = v < 2 ? ramp(P, 0.4) : ramp(PAL.wood, 0.2 + (v === hSeat - 1 ? -0.1 : 0));
    if (v >= 2 && (u === 0 || u === fw - 1)) c = ramp(PAL.brass, 0.4);
    sp.set(u, oy - hSeat + fd + v, c, hSeat - v - 0.5, v < 2 ? MAT.FABRIC : MAT.WOOD, 0, 0.95);
  }
  // backrest (tall box)
  const bx0 = facing === 'right' ? 0 : fw - backW;
  for (let v = 0; v < fd; v++) for (let u = 0; u < backW; u++) {
    let c = ramp(P, 0.65 + (u === (facing === 'right' ? backW - 1 : 0) ? 0.15 : 0));
    if (v === 0 || v === fd - 1) c = ramp(P, 0.4);
    if (v === 4 || v === 9) c = ramp(P, 0.45);                     // tufting
    sp.set(bx0 + u, oy - hBack + v, c, hBack, MAT.FABRIC, (facing === 'right' ? 0.5 : -0.5), 0);
  }
  for (let v = 0; v < hBack; v++) for (let u = 0; u < backW; u++) {
    let c = ramp(P, 0.42 - v * 0.01);
    if (v > hBack - hSeat) c = ramp(PAL.wood, 0.2);
    if (v === 0) c = ramp(PAL.brass, 0.7);
    sp.set(bx0 + u, oy - hBack + fd + v, c, hBack - v - 0.5, MAT.FABRIC, 0, 0.95);
  }
  sp.outline(ramp(PAL.wood, 0.05));
  sp.anchor = { x: 0, y: sp.h };
  return sp;
}

export function table(seed) {
  const fw = 10, fd = 10, h = 12;
  const sp = new Sprite(fw, fd + h);
  sp.box(0, 0, fw, fd, h,
    (u, v) => { let c = ramp(PAL.woodLight, 0.6 + (fbm(u * 0.4, v * 0.2, seed) - 0.5) * 0.3); if (u === 0 || v === 0 || u === fw - 1 || v === fd - 1) c = ramp(PAL.wood, 0.45); return c; },
    (u, v) => (v < 2 ? ramp(PAL.wood, 0.4) : (u === 4 || u === 5) ? ramp(PAL.brass, 0.45) : null), MAT.WOOD);
  return sp;
}

export function tableLamp() {
  const sp = new Sprite(6, 10);
  // shade
  for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) {
    if (y === 0 && (x === 0 || x === 5)) continue;
    const c = y < 4 ? C(y < 2 ? '#ffe2a0' : '#f4b860') : C('#c08a40');
    sp.set(x, y, c, 18 - y, MAT.UNLIT, (x - 2.5) * 0.3, 0.7);
    sp.glow(x, y, y < 2 ? '#ffd890' : '#ffae4a', 1.0);
  }
  for (let y = 5; y < 10; y++) sp.set(2, y, ramp(PAL.brass, 0.6), 14 - (y - 5), MAT.METAL), sp.set(3, y, ramp(PAL.brass, 0.4), 14 - (y - 5), MAT.METAL);
  return sp;
}

export function smallProp(kind) {
  let sp;
  if (kind === 'cup') {
    sp = new Sprite(4, 5);
    for (let y = 0; y < 5; y++) for (let x = 0; x < 4; x++) { const c = y === 0 ? C('#3a2418') : shade(C('#e8e0d0'), x === 0 ? 0.8 : 1); sp.set(x, y, c, 4 - y, MAT.MATTE, 0, 0.6); }
  } else if (kind === 'paper') {
    sp = new Sprite(8, 6);
    for (let y = 0; y < 6; y++) for (let x = 0; x < 8; x++) { let c = C('#d6d0c0'); if (y % 2 === 1 && x > 0 && x < 7) c = C('#8a8478'); if (x === 4) c = C('#b0aa9a'); sp.set(x, y, c, 1, MAT.MATTE, 0, 0); }
  } else if (kind === 'bag') {
    sp = new Sprite(12, 12);
    sp.box(0, 0, 12, 6, 6, (u, v) => (v === 0 ? C('#3a2a1e') : shade(C('#5e4430'), u % 5 === 0 ? 0.85 : 1)), (u, v) => (v === 2 ? C('#b08a4a') : shade(C('#4a3424'), 1 - v * 0.04)), MAT.FABRIC);
  } else if (kind === 'suitcase') {
    sp = new Sprite(10, 14);
    sp.box(0, 0, 10, 4, 10, (u, v) => C('#2e3a4a'), (u, v) => (v === 1 && u > 3 && u < 7 ? C('#a0a0a0') : shade(C('#36465a'), u % 4 === 0 ? 0.8 : 1)), MAT.FABRIC);
  } else if (kind === 'blanket') {
    sp = new Sprite(10, 6);
    for (let y = 0; y < 6; y++) for (let x = 0; x < 10; x++) sp.set(x, y, ((x + y) % 4 < 2) ? C('#8a3a32') : C('#b8a070'), 2, MAT.FABRIC, 0, 0);
  } else if (kind === 'drawing') {
    sp = new Sprite(6, 5);
    for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) sp.set(x, y, (x === 2 && y > 1) || (x === 4 && y > 2) ? C('#4a6ab0') : (y === 4 ? C('#5aa050') : C('#efe8d8')), 1, MAT.MATTE, 0, 0);
  } else if (kind === 'thermos') {
    sp = new Sprite(4, 8);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) sp.set(x, y, y < 2 ? C('#2a2a2a') : shade(C('#6a8a9a'), x === 0 ? 0.7 : 1), 7 - y, MAT.METAL, (x - 1.5) * 0.3, 0.6);
  } else if (kind === 'radio') {
    sp = new Sprite(8, 8);
    sp.box(0, 0, 8, 3, 5, (u, v) => C('#3a3a30'), (u, v) => (v > 0 && v < 4 && u > 0 && u < 4 ? C(((u + v) % 2) ? '#22221c' : '#4a4a3c') : (u === 6 && v === 2 ? C('#d0503a') : C('#555544'))), MAT.METAL);
    sp.set(6, 0, C('#999'), 8, MAT.METAL);
  } else if (kind === 'battery') {
    sp = new Sprite(3, 5);
    for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) sp.set(x, y, y === 0 ? C('#ccc') : (y < 2 ? C('#d4a032') : C('#2a2a2a')), 4 - y, MAT.METAL);
  } else if (kind === 'module') {
    sp = new Sprite(8, 8);
    sp.box(0, 0, 8, 4, 4, (u, v) => C('#5a6a5a'), (u, v) => (u === 3 || u === 4 ? C('#e0a040') : C('#3e4a3e')), MAT.METAL);
    sp.glow(3, 5, '#ffb040', 0.6); sp.glow(4, 5, '#ffb040', 0.6);
  } else if (kind === 'ticket') {
    sp = new Sprite(7, 4);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 7; x++) sp.set(x, y, x === 0 || x === 6 ? C('#c8a860') : (y === 1 && x > 1 && x < 5 ? C('#8a3a2a') : C('#efe6cc')), 1, MAT.MATTE);
  } else if (kind === 'wrap') {
    sp = new Sprite(8, 6);
    for (let y = 0; y < 6; y++) for (let x = 0; x < 8; x++) sp.set(x, y, (x + y) % 3 === 0 ? C('#c0c4c8') : C('#9aa0a8'), 2, MAT.METAL);
  }
  sp.outline(C('#140c0a'));
  return sp;
}

// Electrical cabinet set into a wall (front face visible). state drawn via emissive indicator props elsewhere.
export function cabinet(w = 16, h = 22) {
  const sp = new Sprite(w, h + 4);
  sp.box(0, 0, w, 4, h, (u, v) => ramp(PAL.metal, 0.35), (u, v) => {
    let c = ramp(PAL.metal, 0.42 + (u === 0 || u === w - 1 ? -0.15 : 0));
    if (v === 0 || v === h - 1) c = ramp(PAL.metal, 0.25);
    if (v > 2 && v < 6 && u > 2 && u < w - 3) c = C('#c8b030');          // warning label
    if (v === 4 && u > 3 && u < w - 4 && u % 2) c = C('#1a1a1a');
    if (u === w - 3 && v > 9 && v < 13) c = ramp(PAL.metal, 0.7);          // handle
    return c;
  }, MAT.METAL);
  return sp;
}

export function heaterUnit() {
  const w = 20, d = 6, h = 14;
  const sp = new Sprite(w, d + h);
  sp.box(0, 0, w, d, h, (u, v) => (v % 2 ? ramp(PAL.metal, 0.3) : ramp(PAL.metal, 0.45)), (u, v) => {
    let c = ramp(PAL.metal, 0.4);
    if (v > 2 && v < h - 2 && u > 1 && u < w - 2) c = (v % 2) ? ramp(PAL.metal, 0.15) : ramp(PAL.metal, 0.35); // grille
    if (u === w - 4 && v === 1) c = C('#808080');
    return c;
  }, MAT.METAL);
  return sp;
}

export function console_(w = 40) {
  const d = 10, h = 14;
  const sp = new Sprite(w, d + h);
  sp.box(0, 0, w, d, h, (u, v) => {
    let c = ramp(PAL.metal, 0.3 + (v < 3 ? 0.1 : 0));
    if (v > 2 && v < 7 && u % 8 > 1 && u % 8 < 6) c = C('#12161a');           // gauge wells
    return c;
  }, (u, v) => (v < 2 ? ramp(PAL.metal, 0.5) : ramp(PAL.metal, 0.22)), MAT.METAL);
  // gauges glow
  for (let u = 0; u < w; u++) if (u % 8 > 1 && u % 8 < 6) for (let v = 3; v < 7; v++) { if ((u % 8 === 3 || u % 8 === 4) && v === 4) { sp.set(u, v, C('#e6f0d0'), h, MAT.UNLIT); sp.glow(u, v, '#c8f0b0', 0.8); } }
  return sp;
}
