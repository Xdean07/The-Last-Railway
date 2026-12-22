// Original train art: coaches, vestibules, cab, furnishings. Authored procedurally with hand-tuned palettes.
// Every exported function keeps its signature, sprite size and anchor (layout and colliders depend on them).
import { Sprite, MAT, C, shade, mix, ramp, mottle, hash2, fbm } from './painter.js';
import { COACH_LEN, VEST_LEN, CAB_LEN, BODY_D, WALL_T, WALL_H, ROOF_H } from '../world/consts.js';
void mottle; void COACH_LEN;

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
  roof: ['#111418', '#181c21', '#20252b', '#292f36', '#333a42', '#3f474f', '#4d565f', '#606a73'],
  lace: ['#6e6452', '#887c66', '#a0947a', '#b4a98e'],
  rubber: ['#0c0d0f', '#141518', '#1c1e22', '#26292e', '#32363c'],
};

// ---------- helpers ----------
// continuous ramp (interpolates between neighbouring colours, unlike painter's ramp which snaps)
const cr = (r, t) => { t = Math.max(0, Math.min(1, t)) * (r.length - 1); const i = Math.min(r.length - 2, Math.floor(t)); return mix(C(r[i]), C(r[i + 1]), t - i); };
const W = (t) => ramp(PAL.wood, t);
const WL = (t) => cr(PAL.woodLight, t);
const B = (t) => cr(PAL.brass, t);
const M = (t) => cr(PAL.metal, t);

// 3x5 plate font (numbers / coach letters)
const MINI = {
  L: ['100', '100', '100', '100', '111'], '1': ['010', '110', '010', '010', '111'], '7': ['111', '001', '010', '010', '010'],
  A: ['010', '101', '111', '101', '101'], B: ['110', '101', '110', '101', '110'],
};
function mini(sp, text, x, y, col, h, m = MAT.METAL) {
  for (const ch of text) {
    const g = MINI[ch]; if (!g) { x += 4; continue; }
    for (let r = 0; r < 5; r++) for (let k = 0; k < 3; k++) if (g[r][k] === '1') sp.set(x + k, y + r, col, h, m, 0, 0.9);
    x += 4;
  }
}

// hand-drawn pixel maps: rows of chars, pal[ch] = [hex, height, mat, nx, ny, glowHex, glowK]
function pixmap(rows, pal) {
  const sp = new Sprite(rows[0].length, rows.length);
  rows.forEach((r, y) => {
    for (let x = 0; x < r.length; x++) {
      const e = pal[r[x]]; if (!e) continue;
      sp.set(x, y, C(e[0]), e[1] ?? 0, e[2] ?? MAT.MATTE, e[3] ?? 0, e[4] ?? 0);
      if (e[5]) sp.glow(x, y, e[5], e[6] ?? 0.7);
    }
  });
  return sp;
}

// mirror a sprite left-right in place (flips the x normal as well)
function mirrorX(sp) {
  const w = sp.w;
  for (const arr of [sp.alb, sp.dat, sp.emi]) {
    for (let y = 0; y < sp.h; y++) for (let x = 0; x < w >> 1; x++) {
      const a = (y * w + x) * 4, b = (y * w + (w - 1 - x)) * 4;
      for (let k = 0; k < 4; k++) { const t = arr[a + k]; arr[a + k] = arr[b + k]; arr[b + k] = t; }
    }
  }
  for (let i = 0; i < w * sp.h; i++) if (sp.alb[i * 4 + 3]) sp.dat[i * 4 + 2] = 255 - sp.dat[i * 4 + 2];
  return sp;
}

// ---------- floors ----------
function plankFloor(sp, x0, y0, w, h, seed) {
  // horizontal planks (along train), staggered joints, grain, nail heads, varnish sheen
  for (let y = 0; y < h; y++) {
    const row = Math.floor(y / 4);
    const rowTone = 0.42 + hash2(row, 3, seed) * 0.16;
    const jointOff = Math.floor(hash2(row, 9, seed) * 40);
    for (let x = 0; x < w; x++) {
      let t = rowTone + (fbm((x + row * 31) * 0.08, row * 2.3, seed, 3) - 0.5) * 0.22;
      t += Math.sin((x + row * 13) * 0.21 + fbm(x * 0.05, row, seed + 2) * 6) * 0.04;
      if (y % 4 === 0) t += 0.05;                               // lit leading edge of each plank
      let c = W(t);
      if (y % 4 === 3) c = shade(W(0.2), 0.95);                  // gap between planks
      const j = (x + jointOff) % 40;
      if (j === 0) c = W(0.15);                                  // butt joint
      if (j === 1 && y % 4 !== 3) c = W(t + 0.1);
      if ((j === 2 || j === 38) && y % 4 === 1) c = B(0.25);     // nail heads
      if (hash2(x, y, seed + 5) > 0.985) c = W(t - 0.15);        // wear spots
      sp.set(x0 + x, y0 + y, c, 0, MAT.WOOD, 0, 0);
    }
  }
}

function carpetRunner(sp, x0, y0, w, h, seed) {
  const R = PAL.carpet, G = PAL.gold, cy = (h - 1) / 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = fbm(x * 0.15, y * 0.3, seed, 2);
    let c = shade(C(R[2]), 0.9 + n * 0.18);
    const e = Math.min(y, h - 1 - y);
    if (e === 0) c = C(R[0]);
    else if (e === 1) c = (x % 2) ? C(G[0]) : shade(C(G[1]), 0.9);       // woven gold border
    else if (e === 2) c = C(R[1]);
    else {
      // medallion lattice every 16px: gold lozenge, rosette centre, dotted inner ring, speckled field
      const mx = ((x + 8) % 16) - 8, my = y - cy;
      const d = Math.abs(mx) + Math.abs(my) * 1.5;
      if (Math.abs(d - 5) < 0.6) c = shade(C(G[1]), 0.85 + n * 0.2);
      else if (d < 1.2) c = C(G[2]);
      else if (Math.abs(d - 2.6) < 0.5 && (x + y) % 2 === 0) c = C(R[3]);
      else if (d > 7.5 && x % 4 === 0 && y % 2 === 0) c = shade(C(G[0]), 0.8);
    }
    if (Math.abs(y - cy) < 3 && hash2(x, y, seed) > 0.75) c = shade(c, 1.07);  // worn path
    sp.set(x0 + x, y0 + y, c, 0, MAT.FABRIC, 0, 0);
  }
}

export function coachFloor(len, seed, variant = 'A') {
  void variant;
  const d = BODY_D - WALL_T * 2;
  const sp = new Sprite(len - 16, d);
  plankFloor(sp, 0, 0, sp.w, d, seed);
  const ay0 = 27 - WALL_T, ah = 18;
  carpetRunner(sp, 0, ay0, sp.w, ah, seed + 1);
  for (let x = 0; x < sp.w; x++) {
    // contact shadows along wall bases and beside the runner
    for (let k = 0; k < 2; k++) { const c = sp.get(x, k); sp.set(x, k, shade(c, 0.6 + k * 0.2), 0, MAT.WOOD); }
    const c2 = sp.get(x, d - 1); sp.set(x, d - 1, shade(c2, 0.75), 0, MAT.WOOD);
    const c3 = sp.get(x, ay0 + ah); sp.set(x, ay0 + ah, shade(c3, 0.82), 0, MAT.WOOD);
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

// ---------- north wall (interior face) ----------
// cap (WALL_T rows at top height) + face (WALL_H rows). windows = [{x,w}], lamps=[x]
// Face bands by row v (z = WALL_H - v - 0.5):
//   0-1 cornice + dentils | 2 shadow | 3 rack top bar | 4-5 rack netting | 6 rack lower bar | 7 shadow
//   8-19 window band (frame 8 and 19) | 20 brass dado | 21-28 wainscot panels | 29 skirting
export function northWall(len, windows, lamps, seed, opts = {}) {
  const sp = new Sprite(len, WALL_T + WALL_H);
  const cab = len === CAB_LEN, vest = len === VEST_LEN;
  // cap: painted body top, inner wooden trim
  for (let y = 0; y < WALL_T; y++) for (let x = 0; x < len; x++) {
    let c = cr(PAL.livery, 0.28 + fbm(x * 0.08, y, seed) * 0.1), m = MAT.METAL;
    if (y === 0) c = ramp(PAL.livery, 0.05);
    else if (y === 1) c = cr(PAL.livery, 0.5);
    if (y === WALL_T - 2) { c = WL(0.62); m = MAT.WOOD; }
    if (y === WALL_T - 1) { c = W(0.3); m = MAT.WOOD; }
    sp.set(x, y, c, WALL_H, m, 0, 0);
  }
  const inWin = (x) => windows.find(w => x >= w.x && x < w.x + w.w);
  // pier extents (gaps between windows) for marquetry inlays
  const pierL = new Int16Array(len), pierR = new Int16Array(len);
  { let last = 0; for (let x = 0; x < len; x++) { if (inWin(x)) last = x + 1; pierL[x] = x - last; } }
  { let next = len; for (let x = len - 1; x >= 0; x--) { if (inWin(x)) next = x; pierR[x] = next - 1 - x; } }

  for (let v = 0; v < WALL_H; v++) {
    const z = WALL_H - v - 0.5, y = WALL_T + v;
    for (let x = 0; x < len; x++) {
      let c, m = MAT.WOOD, ny = 0.95;
      const win = inWin(x);
      if (v === 0) { c = WL(0.55); ny = 0.3; }                                       // cornice lip
      else if (v === 1) c = (x % 4 < 2) ? W(0.45) : W(0.2);                         // dentils
      else if (v === 2) c = W(0.18);
      else if (!vest && v === 3) { c = B(0.82 - (x % 2) * 0.05); m = MAT.METAL; }   // rack top bar
      else if (!vest && (v === 4 || v === 5)) {                                     // rack netting over shadow
        c = W(0.14);
        if ((x + v) % 3 === 0 || (x - v) % 3 === 0) { c = B(0.38); m = MAT.METAL; }
        if (x % 40 === 2) { c = B(0.6); m = MAT.METAL; }                            // brackets
      }
      else if (!vest && v === 6) { c = B(0.6); m = MAT.METAL; }                     // rack lower bar
      else if (v <= 7) c = W(0.22);
      else if (win && v <= 19) {
        const u = x - win.x, wv = v - 8, ww = win.w;
        const corner = (u <= 1 || u >= ww - 2) && (wv === 1 || wv === 10) && (u === 1 || u === ww - 2);
        if (u === 0 || u === ww - 1 || wv === 0 || corner) { c = WL(0.5 + (u === 0 || wv === 0 ? -0.15 : 0)); }
        else if (wv === 11) { c = WL(0.75); ny = 0.4; }                             // sill
        else if (wv === 3) { c = WL(0.4); }                                         // hopper transom
        else {
          // glass: night outside, tree line, rain, a faint warm reflection of the carriage
          const g = wv / 10;
          const tree = fbm(x * 0.09, 0, seed + 11) > 0.45 + g * 0.35;
          c = tree ? C('#0b1514') : mix(C('#12222e'), C('#1d3546'), g);
          if (wv < 3) c = shade(c, 0.8);                                            // tinted hopper pane
          if (hash2(x, Math.floor(wv / 2), seed) > 0.88) c = shade(c, 1.45);       // droplets
          if ((u + wv) % 9 === 0 && u > 2 && u < ww - 3) c = mix(c, C('#7a5a3a'), 0.25); // reflection
          if (u === 1 || wv === 1) c = shade(c, 0.7);
          m = MAT.GLASS;
        }
        if (!cab) {
          // pelmet with fringe across the top, curtains with folds and gold tie-backs
          if (wv === 0) { c = cr(PAL.burg, 0.55); m = MAT.FABRIC; }
          else if (wv === 1 && u % 3 !== 0) { c = PAL.gold[1] ? C(PAL.gold[u % 2]) : c; m = MAT.FABRIC; }
          const cw = wv >= 7 ? 5 : 4;                                                 // curtains flare below the tie-back
          const inL = u >= 1 && u <= cw, inR = u >= ww - 1 - cw && u <= ww - 2;
          if ((inL || inR) && wv >= 2 && wv <= 10) {
            const k = inL ? u : ww - 1 - u;
            c = cr(PAL.burg, 0.32 + (k % 2) * 0.18 + (k === 1 ? -0.08 : 0));
            if (wv === 6) c = B(0.75);                                                // tie-back cord
            m = MAT.FABRIC;
          }
        }
        if (cab && wv === 0) c = M(0.45), m = MAT.METAL;
      }
      else if (v <= 19) {
        // pier: veneer with a marquetry frame and a lozenge inlay
        c = WL(0.42 + (fbm(x * 0.05, z * 0.6, seed) - 0.5) * 0.22);
        const pl = pierL[x], pr = pierR[x], pw = pl + pr + 1;
        if (pw >= 8 && v >= 9 && v <= 18) {
          const frameX = (pl === 2 || pr === 2), frameY = (v === 9 || v === 18) && pl >= 2 && pr >= 2;
          if (frameX || frameY) c = WL(0.72);
          const dx = Math.abs(pl - (pw - 1) / 2), dy = Math.abs(v - 13.5);
          if (pw >= 10 && dx + dy * 0.8 < 2.2) c = (dx + dy * 0.8 < 1) ? B(0.7) : W(0.35);
        }
        if (cab) { c = mix(c, C('#8a8a74'), 0.55); m = MAT.METAL; if (x % 24 === 0) c = shade(c, 0.75); }
      }
      else if (v === 20) { c = B(0.6 + (x % 3 === 0 ? 0.1 : 0)); m = MAT.METAL; }    // dado rail
      else if (v <= 28) {
        // wainscot: raised panels with bevelled edges
        const p = x % 20;
        c = W(0.42 + (fbm(x * 0.07, z * 0.5, seed + 4) - 0.5) * 0.2);
        if (v === 21 || p < 2 || p > 17) c = W(0.32);
        else if (v === 22 || p === 2) c = W(0.6);
        else if (v === 27 || p === 17) c = W(0.2);
        if (v === 28) c = W(0.26);
        if (cab) { c = mix(c, cr(PAL.olive, 0.4), 0.7); m = MAT.METAL; }
      }
      else { c = W(0.1); }                                                           // skirting
      sp.set(x, y, c, z, m, 0, ny);
    }
  }

  if (vest) {
    // gangway: rubber bellows pleats at both ends, painted panel with grab rails and a notice frame
    for (let v = 0; v < WALL_H; v++) for (let x = 0; x < len; x++) {
      const z = WALL_H - v - 0.5, y = WALL_T + v;
      if (x <= 4 || x >= len - 5) {
        const k = x <= 4 ? x : len - 1 - x;
        sp.set(x, y, cr(PAL.rubber, (k % 2 ? 0.75 : 0.25) + (v % 6 === 0 ? 0.1 : 0)), z, MAT.MATTE, k % 2 ? 0.3 : -0.3, 0.9);
      } else if (v >= 3 && v <= 27) {
        let c = cr(PAL.olive, 0.35 + (fbm(x * 0.1, v * 0.1, seed) - 0.5) * 0.08);
        if (v === 3 || v === 27) c = cr(PAL.olive, 0.15);
        if ((x === 8 || x === len - 9) && v >= 8 && v <= 22) c = B(v === 8 || v === 22 ? 0.4 : 0.75);   // grab rails
        if (x >= 12 && x <= len - 13 && v >= 9 && v <= 16) {                                         // notice / route map
          const edge = x === 12 || x === len - 13 || v === 9 || v === 16;
          c = edge ? W(0.3) : C(((v + x) % 3 === 0 && v > 10 && v < 15) ? '#8a8270' : '#d8d0b8');
          if (!edge && v === 12 && x > 13 && x < len - 14) c = C('#8a3a2a');
        }
        sp.set(x, y, c, z, MAT.METAL, 0, 0.95);
      }
    }
  }

  if (cab) {
    // radio set with hanging handset and coiled cord, and a clipboard with the route sheet
    const rx = 96, ry = WALL_T + 10;
    for (let v = 0; v < 7; v++) for (let u = 0; u < 10; u++) {
      let c = M(0.25); if (v === 0) c = M(0.45); if (u === 0 || u === 9 || v === 6) c = M(0.12);
      if (v >= 2 && v <= 4 && u >= 5 && u <= 8) c = ((u + v) % 2) ? M(0.1) : M(0.3);       // speaker grille
      if (v === 2 && u >= 1 && u <= 3) { c = C('#9ee0a0'); sp.glow(rx + u, ry + v, '#6ed080', 0.7); }
      if (v === 4 && (u === 1 || u === 3)) c = M(0.7);                                   // knobs
      sp.set(rx + u, ry + v, c, 24 - v, MAT.METAL, 0, 0.95);
    }
    const hs = [[-3, 1], [-3, 2], [-2, 2], [-2, 3], [-2, 4], [-2, 5], [-3, 5], [-3, 6]];    // handset on its hook
    for (const [dx, dy] of hs) sp.set(rx + dx, ry + dy, C(dy === 1 || dy === 6 ? '#2a2a2a' : '#141414'), 22, MAT.METAL, 0, 0.9);
    for (let k = 0; k < 6; k++) sp.set(rx - 1 + (k % 2), ry + 7 + k, C('#1c1c1c'), 16 - k, MAT.MATTE, 0, 0.9);   // coiled cord
    const bx = 48, by = WALL_T + 11;
    for (let v = 0; v < 8; v++) for (let u = 0; u < 6; u++) {
      let c = C(v % 2 && u > 0 && u < 5 && v > 1 ? '#8e8878' : '#ddd6c2');
      if (v === 0) c = (u >= 2 && u <= 3) ? M(0.7) : W(0.4);
      sp.set(bx + u, by + v, c, 19 - v, MAT.MATTE, 0, 0.95);
    }
  }

  // sconce lamps: brass finial and gallery, frosted tulip glass, collar, backplate
  const SC = ['..b..', '.bBb.', 'gGGGg', 'gGGGg', '.gGg.', '..b..', '.pbp.', '..p..'];
  for (const lx of lamps) {
    for (let r = 0; r < SC.length; r++) for (let k = 0; k < 5; k++) {
      const ch = SC[r][k]; if (ch === '.') continue;
      const x = lx - 2 + k, y = WALL_T + 5 + r, z = 25 - r;
      if (ch === 'g' || ch === 'G') {
        const top = r <= 2;
        sp.set(x, y, C(ch === 'G' ? (top ? '#fff4c8' : '#ffe09a') : '#f0b866'), z, MAT.UNLIT, (k - 2) * 0.4, 0.8);
        sp.glow(x, y, ch === 'G' ? '#ffe7a8' : '#ffbe5c', 1);
      } else sp.set(x, y, ch === 'B' ? B(0.95) : ch === 'p' ? B(0.4) : B(0.7), z, MAT.METAL, (k - 2) * 0.4, 0.8);
    }
  }
  // luggage on the rack: rounded holdalls with straps, a clasp and a handle
  if (opts.bags) for (const b of opts.bags) {
    const base = C(b.c);
    for (let v = 0; v < 5; v++) for (let u = 0; u < b.w; u++) {
      if (v === 0 && (u === 0 || u === b.w - 1)) continue;
      let c = shade(base, v === 0 ? 1.25 : v === 4 ? 0.7 : 1);
      if (u === 0) c = shade(c, 0.8); if (u === b.w - 1) c = shade(c, 0.88);
      if (u === 3 || u === b.w - 4) c = shade(base, 0.6);                    // straps
      if (v === 2 && u === (b.w >> 1)) c = B(0.8);                          // clasp
      sp.set(b.x + u, WALL_T + 1 + v, c, 29 - v, MAT.FABRIC, 0, 0.6);
    }
    const hx = (b.w >> 1) - 2;
    for (const [dx, dy] of [[0, 0], [1, -1], [2, -1], [3, 0]]) sp.set(b.x + hx + dx, WALL_T + 1 + dy, shade(base, 0.55), 30, MAT.FABRIC, 0, 0.5);
  }
  return sp;
}

// South wall cut to a cap band (visible when the player is inside)
export function southCut(len, seed) {
  const h = 6;
  const sp = new Sprite(len, WALL_T + h);
  for (let y = 0; y < WALL_T; y++) for (let x = 0; x < len; x++) {
    let c = cr(PAL.livery, 0.22 + fbm(x * 0.1, y, seed) * 0.12), m = MAT.METAL;
    if (y === 0) { c = WL(0.7); m = MAT.WOOD; }                  // inner wooden sill
    else if (y === 1) { c = W(0.42); m = MAT.WOOD; }
    else if (y === 2) { c = B(0.55); }                            // brass bead between sill and body
    else if (y === WALL_T - 2) c = cr(PAL.livery, 0.45);          // outer edge catches the light
    else if (y === WALL_T - 1) c = ramp(PAL.livery, 0.08);
    sp.set(x, y, c, h, m, 0, 0);
  }
  for (let v = 0; v < h; v++) for (let x = 0; x < len; x++) {
    let c = cr(PAL.livery, 0.28 - v * 0.03);
    if (v === 1 && x % 6 === 3) c = cr(PAL.livery, 0.55);         // rivet row
    if (v === h - 2) c = M(0.32);                                  // solebar
    if (v === h - 1) c = M(0.12);
    sp.set(x, WALL_T + v, c, h - v - 0.5, MAT.METAL, 0, 0.95);
  }
  return sp;
}

// ---------- exterior ----------
// South exterior face (seen when outside on the platform). windows lit from inside; doors=[{x,w}]
// Rows: WALL_T cap (curved roof edge) then face rows v (z = WALL_H - v - 0.5):
//   0 roof curve | 1 rain gutter | 2-4 upper band | 5 pinstripe | 6-17 window band | 18-19 cream waist
//   20-24 lower panel | 25 solebar | 26-33 underframe (bogies, equipment)
export function southExterior(len, windows, doors, seed, kind = 'coach') {
  const sp = new Sprite(len, WALL_T + WALL_H + 4);
  const cab = kind === 'cab', vest = kind === 'vest';
  for (let y = 0; y < WALL_T; y++) for (let x = 0; x < len; x++) {
    let c = cr(PAL.roof, 0.12 + y * 0.015 + (hash2(x, y, seed) > 0.97 ? 0.1 : 0)), m = MAT.WET;
    if (y === WALL_T - 1) { c = M(0.4); m = MAT.METAL; }
    sp.set(x, y, c, WALL_H, m, 0, 0.5 + y * 0.06);
  }
  const inWin = (x) => windows.find(w => x >= w.x && x < w.x + w.w);
  const inDoor = (x) => doors.find(d => x >= d.x - 2 && x < d.x + d.w + 2);
  const NOSE = cab ? len - 20 : len + 99;
  for (let v = 0; v < WALL_H + 4; v++) {
    const z = WALL_H - v - 0.5, y = WALL_T + v;
    for (let x = 0; x < len; x++) {
      let c, m = MAT.METAL, glow = null, gk = 0.75, ny = 0.95, nx = 0;
      const win = inWin(x);
      const n = fbm(x * 0.03, v * 0.25, seed) - 0.5;
      if (v >= 26) { c = C('#07080a'); sp.set(x, y, c, Math.max(z, 0.5), MAT.METAL, 0, 0.9); continue; }
      if (v === 0) { c = cr(PAL.roof, 0.22); ny = 0.6; }
      else if (v === 1) { c = M(0.58); ny = 0.2; }
      else if (v <= 4) c = cr(PAL.livery, 0.5 + n * 0.12);
      else if (v === 5) c = C(PAL.gold[1]);
      else if (v <= 17) c = cr(PAL.livery, 0.38 + n * 0.14);
      else if (v === 18) c = cr(PAL.cream, 0.85);
      else if (v === 19) c = cr(PAL.cream, 0.5);
      else if (v <= 24) c = cr(PAL.livery, 0.3 + n * 0.12);
      else { c = M(0.34); ny = 0.6; }                                               // solebar
      if (v >= 2 && v <= 24) {
        if (!vest && x % 80 === 0 && x > 0 && x < len - 2) c = shade(c, 0.7);      // panel seams
        if (!vest && x % 80 === 1 && x > 1) c = shade(c, 1.12);
        if ((v === 2 || v === 24) && x % 5 === 2) c = shade(c, 1.3);               // rivet rows
        if (v > 18 && hash2(x, 0, seed + 4) > 0.9) c = shade(c, 1.06);             // rain runs below windows
      }
      // windows: rounded aluminium frames, hopper pane, curtains, seat backs against the light
      if (win && v >= 6 && v <= 17 && !(cab && x >= NOSE)) {
        const u = x - win.x, wv = v - 6, ww = win.w;
        const corner = (u === 1 || u === ww - 2) && (wv === 1 || wv === 10);
        if (u === 0 || u === ww - 1 || wv === 0 || wv === 11 || corner) c = M(wv === 0 ? 0.68 : 0.46);
        else if (wv === 3) c = M(0.5);                                              // hopper bar
        else {
          c = mix(C('#ffd690'), C('#e0944e'), wv / 10);
          if (wv < 3) c = shade(c, 0.82);
          glow = '#ffb45a';
          const k = Math.min(u, ww - 1 - u);
          if (!cab && k <= 3 && wv >= 2) { c = cr(PAL.burg, 0.45 + (k % 2) * 0.18); glow = null; if (wv === 6) c = B(0.75); }
          else if (!cab && wv >= 8 && (k >= 4 && k <= 6)) { c = C('#5a2a1e'); glow = '#7a3a14'; gk = 0.3; }   // seat backs
          else if (hash2(x, wv, seed + 3) > 0.93) c = shade(c, 1.12);                // raindrops
          m = MAT.GLASS;
        }
      }
      // corner shading at the unit ends
      if (!cab || x < len / 2) { if (x === 0 || x === len - 1) c = shade(c, 0.6); else if (x === 1 || x === len - 2) c = shade(c, 0.82); }
      sp.set(x, y, c, Math.max(z, 0.5), m, nx, ny);
      if (glow) sp.glow(x, y, glow, gk);
    }
  }

  // doors: outlined leaf with rounded top, lit droplight, lever handle, kick plate, grab rails and a step
  for (const d of doors) {
    for (let v = 2; v <= 26; v++) for (let u = -2; u < d.w + 2; u++) {
      const x = d.x + u, y = WALL_T + v, z = WALL_H - v - 0.5;
      if (x < 0 || x >= len) continue;
      if (u === -2 || u === d.w + 1) {                                               // grab rails
        if (v >= 7 && v <= 20) sp.set(x, y, B(v === 7 || v === 20 ? 0.4 : 0.78), z + 0.5, MAT.METAL, 0, 0.9);
        continue;
      }
      if (u === -1 || u === d.w) {                                                   // step ends
        if (v === 25 || v === 26) sp.set(x, y, M(v === 25 ? 0.62 : 0.28), 3, MAT.METAL, 0, 0.5);
        continue;
      }
      let c = null, m = MAT.METAL, glow = false;
      const edge = u === 0 || u === d.w - 1 || v === 2 || ((u === 1 || u === d.w - 2) && v === 3);
      if (v >= 25) c = M(v === 25 ? 0.65 : 0.3);                                     // step
      else if (edge) c = ramp(PAL.livery, 0.04);
      else if (u >= 3 && u <= d.w - 4 && v >= 6 && v <= 13) {
        if (u === 3 || u === d.w - 4 || v === 6 || v === 13) c = M(0.55);
        else { c = mix(C('#f6d08a'), C('#e09a54'), (v - 7) / 6); m = MAT.GLASS; glow = true; }
      }
      else if (v === 15 && u >= d.w - 5 && u <= d.w - 3) c = B(u === d.w - 5 ? 0.5 : 0.85);
      else if (v >= 22 && u >= 2 && u <= d.w - 3) c = M(((u + v) % 2) ? 0.5 : 0.36);  // kick plate
      if (!c) continue;
      sp.set(x, y, c, v >= 25 ? 3.5 : z, m, 0, v === 25 ? 0.4 : 0.95);
      if (glow) sp.glow(x, y, '#ffc46a', 0.75);
    }
  }

  const y0 = WALL_T + 26;                     // first underframe row
  if (!vest) {
    const bogies = cab ? [24, 80] : [44, len - 44];
    // underframe equipment between the bogies
    let ex = bogies[0] + 20;
    while (ex < bogies[1] - 30) {
      const w = 8 + Math.floor(hash2(ex, 1, seed) * 14), kindE = hash2(ex, 2, seed);
      for (let v = 0; v < 4; v++) for (let u = 0; u < w; u++) {
        let c = M(0.22 + (v === 0 ? 0.14 : 0) - (v === 3 ? 0.08 : 0));
        if (kindE < 0.4 && u % 3 === 0) c = M(0.14);                                  // ribbed battery box
        if (kindE >= 0.4 && kindE < 0.7 && (u === 0 || u === w - 1)) c = M(0.12);     // tank ends
        if (kindE >= 0.7 && v === 1 && u > 1 && u < w - 2) c = M(0.4);                // brake cylinder band
        sp.set(ex + u, y0 + v, c, 3 - v, MAT.METAL, 0, 0.9);
      }
      ex += w + 6 + Math.floor(hash2(ex, 3, seed) * 14);
    }
    for (const bx of bogies) bogie(sp, bx, y0);
  } else {
    // gangway under the vestibule: hanging brake hose and the coupling
    for (let k = 0; k < 6; k++) sp.set(6 + k, y0 + 1 + (k > 1 && k < 4 ? 1 : 0), M(0.3), 2, MAT.METAL, 0, 0.9);
    for (let u = 13; u < 19; u++) for (let v = 1; v <= 3; v++) sp.set(u, y0 + v, M(v === 1 ? 0.5 : 0.25), 2, MAT.METAL, 0, 0.9);
  }

  // plates: running number and coach letter roundel
  const plate = (px, text) => {
    const w = text.length * 4 + 3;
    for (let v = 0; v < 7; v++) for (let u = 0; u < w; u++) {
      const e = u === 0 || u === w - 1 || v === 0 || v === 6;
      sp.set(px + u, WALL_T + 19 + v, e ? B(0.7 - (v === 6 ? 0.25 : 0)) : C('#1a1210'), 6, MAT.METAL, 0, 0.95);
    }
    mini(sp, text, px + 2, WALL_T + 20, cr(PAL.cream, 0.9), 6.5);
  };
  if (kind === 'coach' || kind === 'coachB') {
    plate(10, 'L17');
    // widest pier for the roundel
    let best = null;
    const ws = [...windows].sort((a, b) => a.x - b.x);
    for (let i = 0; i + 1 < ws.length; i++) { const g0 = ws[i].x + ws[i].w, g1 = ws[i + 1].x; if (!best || g1 - g0 > best[1] - best[0]) best = [g0, g1]; }
    if (best) {
      const cx = Math.round((best[0] + best[1]) / 2), cy = WALL_T + 11;
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const d = Math.hypot(dx, dy); if (d > 4.4) continue;
        sp.set(cx + dx, cy + dy, d > 3.4 ? cr(PAL.cream, 0.8 - (dy > 0 ? 0.25 : 0)) : cr(PAL.livery, 0.2), 16, MAT.METAL, dx * 0.1, 0.9);
      }
      mini(sp, kind === 'coach' ? 'A' : 'B', cx - 1, cy - 2, cr(PAL.cream, 0.95), 16.5);
    }
  }
  if (cab) {
    plate(62, 'L17');
    // nose: tapered end, wraparound windscreen, horn grille, warning panel and headlamp
    for (let v = 0; v < 26; v++) for (let x = NOSE; x < len; x++) {
      const k = (x - NOSE) / (len - NOSE), y = WALL_T + v, z = WALL_H - v - 0.5;
      let c = null, m = MAT.METAL, glow = null;
      if (v >= 6 && v <= 15 && x >= NOSE + 4 && x <= len - 3) {
        const top = v === 6, bot = v === 15;
        if (top || bot || x === NOSE + 4 || x === len - 3) c = M(0.2);
        else {
          c = mix(C('#16303a'), C('#0c1a22'), (v - 7) / 8);
          if ((x - NOSE + v) % 7 === 0) c = shade(c, 1.6);                         // reflection streaks
          if (v === 13 && x > NOSE + 6) c = C('#2a3a2c');
          glow = '#3a7a5a'; m = MAT.GLASS;
        }
        if (v - 7 === (x - NOSE - 5) && v < 14) c = M(0.6);                         // wiper
      }
      else if (v >= 2 && v <= 4 && x >= NOSE + 6 && x <= NOSE + 12) c = (x % 2) ? M(0.1) : M(0.35);   // horn grille
      else if (v >= 18 && v <= 24 && x >= NOSE + 8) {
        c = C(((x + v) % 6 < 3) ? '#c9a42a' : '#2a2418');                            // warning chevrons
        if (v === 18) c = shade(c, 1.15);
      }
      if (v >= 19 && v <= 23 && x >= len - 7 && x <= len - 3) {
        const d = Math.hypot(x - (len - 5), v - 21);
        if (d <= 2.4) { c = d < 1.5 ? C('#fff6dc') : M(0.75); if (d < 1.5) { m = MAT.UNLIT; glow = '#fff0c8'; } }
      }
      if (c) sp.set(x, y, shade(c, 1 - k * 0.15), z, m, k * 0.5, 0.9);
      else { const p = sp.get(x, y); sp.set(x, y, shade(p, 1 - k * 0.22), z, MAT.METAL, k * 0.5, 0.9); }
      if (glow) sp.glow(x, y, glow, m === MAT.UNLIT ? 1.2 : 0.35);
    }
    for (let v = 0; v < 26; v++) { const y = WALL_T + v; const p = sp.get(len - 1, y); sp.set(len - 1, y, shade(p, 0.55), WALL_H - v - 0.5, MAT.METAL, 0.8, 0.8); }
  }
  return sp;
}

// bogie: two wheels behind a side frame with axleboxes, coil springs and brake blocks
function bogie(sp, cx, y0) {
  for (const wx of [cx - 10, cx + 10]) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const d = Math.hypot(dx, dy); if (d > 3.7) continue;
      let c = d > 2.7 ? M(0.32 + (dx + dy < -2 ? 0.25 : 0)) : d > 1.2 ? M(0.15) : M(0.55);
      if (d <= 2.7 && d > 1.2 && (dx === 0 || dy === 0)) c = M(0.24);               // spokes
      sp.set(wx + dx, y0 + 4 + dy, c, 0.5, MAT.METAL, dx * 0.2, 0.7);
    }
    for (const bx of [wx - 4, wx + 4]) for (let v = 3; v <= 5; v++) sp.set(bx, y0 + v, M(0.12), 1, MAT.METAL, 0, 0.9);  // brake blocks
  }
  for (let u = -15; u <= 15; u++) {
    const end = Math.abs(u) >= 14;
    sp.set(cx + u, y0 + 1, M(end ? 0.3 : 0.48), 2.5, MAT.METAL, 0, 0.6);
    if (!end) sp.set(cx + u, y0 + 2, M(0.26), 2, MAT.METAL, 0, 0.9);
  }
  for (const ax of [cx - 10, cx + 10]) for (let v = 3; v <= 5; v++) for (let u = -1; u <= 1; u++) sp.set(ax + u, y0 + v, v === 3 ? M(0.6) : C('#6a5a2a'), 1.5, MAT.METAL, 0, 0.9);
  for (let v = 0; v <= 3; v++) for (let u = -2; u <= 2; u++) if (v !== 1 && v !== 2 || Math.abs(u) <= 1) sp.set(cx + u, y0 + v, M(v % 2 ? 0.25 : 0.55), 2.5, MAT.METAL, 0, 0.9);
}

// Rounded carriage roof seen from above: curved shading (lit ridge, dark eaves), rain sheen, ribs every 40px,
// torpedo vents, gutters, grime runs. Vestibule roof is a pleated gangway; the cab gets fans, exhaust, horns and a nose.
export function roof(len, seed) {
  const sp = new Sprite(len, BODY_D);
  const vest = len === VEST_LEN, cab = len === CAB_LEN;
  const half = BODY_D / 2, mid = (BODY_D - 1) / 2;
  for (let y = 0; y < BODY_D; y++) for (let x = 0; x < len; x++) {
    const s = (y - mid) / half, curve = 1 - s * s;
    let t = 0.08 + curve * 0.44 - s * 0.06 + (fbm(x * 0.03, y * 0.15, seed, 3) - 0.5) * 0.06;
    t += Math.max(0, 1 - Math.abs(y - 27) / 4) * 0.07 * (0.6 + 0.4 * fbm(x * 0.08, 3, seed + 2, 2));   // sheen band
    let m = MAT.WET, nx = 0, ny = s * 0.8, h = ROOF_H - (1 - curve) * 3;
    if (vest) { t = 0.1 + curve * 0.3 + (x % 3 === 0 ? -0.08 : x % 3 === 1 ? 0.05 : 0); h -= 2; m = MAT.MATTE; nx = x % 3 === 0 ? -0.3 : x % 3 === 1 ? 0.3 : 0; }
    else {
      const rx = x % 40;
      if (x > 2 && x < len - 3) { if (rx === 0) t -= 0.1; else if (rx === 1) t += 0.07; }
      if (y === 12 || y === 59) t -= 0.04;                                              // longitudinal seams
    }
    let c = cr(vest ? PAL.rubber : PAL.roof, t);
    if (!vest) {
      const g = hash2(Math.floor(x / 2), 7, seed);                                       // grime runs toward the eaves
      if (g > 0.78 && Math.abs(s) > 0.25) c = mix(c, C('#2c241b'), Math.min(0.4, (Math.abs(s) - 0.25) * 0.8) * (g - 0.78) / 0.22);
      const hd = hash2(x, y, seed + 9);                                                  // beaded rain
      if (hd > 0.985) c = shade(c, 1.35); else if (hd < 0.012) c = shade(c, 0.82);
    }
    if (x === 0 || x === len - 1) c = shade(c, 0.6); else if (x === 1 || x === len - 2) c = shade(c, 0.84);
    if (y === 0) { c = cr(PAL.roof, 0.04); ny = -0.6; }
    else if (y === 1) { c = M(0.48); m = MAT.METAL; }
    else if (y === BODY_D - 3) { c = M(0.62); m = MAT.METAL; ny = 0.3; }                // gutter lip
    else if (y === BODY_D - 2) { c = cr(PAL.roof, 0.1); ny = 0.6; m = MAT.WET; }        // wet channel
    else if (y === BODY_D - 1) { c = M(0.28); m = MAT.METAL; ny = 0.9; }
    sp.set(x, y, c, h, m, nx, ny);
  }
  const blob = (cx, cy, rx, ry, fn) => {
    for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
      if (x < 0 || y < 0 || x >= len || y >= BODY_D) continue;
      const dx = (x - cx) / rx, dy = (y - cy) / ry, d = Math.hypot(dx, dy);
      if (d <= 1) fn(x, y, dx, dy, d);
    }
  };
  const dome = (cx, cy, rx, ry, base) => {
    blob(cx + 1.5, cy + 2, rx, ry, (x, y) => { const p = sp.get(x, y); sp.set(x, y, shade(p, 0.6), sp.height(x, y), MAT.WET, 0, 0); });   // cast shadow
    blob(cx, cy, rx, ry, (x, y, dx, dy, d) => {
      let t = base + 0.25 - dx * 0.15 - dy * 0.2 - d * 0.12;
      if (Math.abs(dx + 0.35) < 0.18 && Math.abs(dy + 0.35) < 0.25) t += 0.25;           // specular
      if (d > 0.85) t -= 0.12;
      sp.set(x, y, cr(PAL.roof, t), ROOF_H + 2 * (1 - d * d), MAT.METAL, dx * 0.7, dy * 0.7);
    });
  };
  if (!vest && !cab) {
    for (let vx = 40; vx < len - 20; vx += 80) { dome(vx, mid, 6, 3.2, 0.45); for (let k = -3; k <= 3; k++) sp.set(vx + k, Math.round(mid) + 2, cr(PAL.roof, 0.12), ROOF_H + 1, MAT.METAL, 0, 0.6); }
  }
  if (cab) {
    // radiator fans with blades behind mesh
    for (const fx of [28, 50]) blob(fx, mid, 8, 8, (x, y, dx, dy, d) => {
      let c;
      if (d > 0.85) c = M(0.55 - dy * 0.15);
      else {
        const a = Math.atan2(dy, dx), blade = Math.sin(a * 4 + d * 2) > 0.55;
        c = ((x + y) % 2) ? C('#0d0f12') : (blade ? M(0.32) : C('#22272d'));
        if (d < 0.18) c = M(0.6);
      }
      sp.set(x, y, c, ROOF_H + 1, MAT.METAL, dx * 0.3, dy * 0.3);
    });
    // exhaust with soot halo
    blob(72, 30, 9, 6, (x, y, dx, dy, d) => { const p = sp.get(x, y); sp.set(x, y, mix(p, C('#0c0a08'), (1 - d) * 0.5), sp.height(x, y), MAT.MATTE, 0, 0); });
    blob(70, 30, 3, 2, (x, y, dx, dy, d) => sp.set(x, y, d > 0.6 ? M(0.5) : C('#050505'), ROOF_H + 3, MAT.METAL, dx * 0.5, dy * 0.5));
    // horns
    for (const hy of [28, 43]) for (let u = 0; u < 5; u++) for (let v = 0; v < 2; v++) sp.set(94 + u, hy + v, u === 4 ? B(0.85) : M(0.5 + (v === 0 ? 0.15 : 0)), ROOF_H + 2, MAT.METAL, 0, v ? 0.5 : -0.5);
    // nose: roof falls away toward the front, headlamp lens at the tip
    for (let y = 2; y < BODY_D - 3; y++) for (let x = len - 10; x < len; x++) {
      const k = (x - (len - 10)) / 10, p = sp.get(x, y);
      sp.set(x, y, shade(p, 1 - k * 0.35), ROOF_H - k * 5, MAT.WET, k * 0.8, (y - mid) / half * 0.6);
    }
    blob(len - 2, mid, 1.6, 2.6, (x, y, dx, dy, d) => sp.set(x, y, d > 0.7 ? M(0.7) : C('#efe8d0'), ROOF_H - 4, MAT.GLASS, 0.8, dy * 0.5));
  }
  return sp;
}

// End wall cap (vertical strip, viewed from top) with a framed doorway gap in the aisle.
export function endWall(gapY0, gapY1, withFrame = true) {
  const sp = new Sprite(WALL_T, BODY_D + WALL_H);
  const open = gapY0 < BODY_D;
  for (let y = 0; y < BODY_D; y++) for (let x = 0; x < WALL_T; x++) {
    const inGap = y >= gapY0 && y < gapY1;
    const edgeX = x === 0 || x === WALL_T - 1, trimX = x === 1 || x === WALL_T - 2;
    let c, m = MAT.METAL, h = WALL_H;
    if (inGap) {
      // lintel: panelled wood with brass beading, shaded where it meets the jambs
      c = WL(0.38 + (trimX ? 0.3 : 0) + (x === 3 || x === 4 ? -0.08 : 0));
      if (edgeX) c = B(0.55);
      if (y === gapY0 || y === gapY1 - 1) c = shade(c, 0.72);
      m = MAT.WOOD;
    } else if (withFrame && open && (y === gapY0 - 1 || y === gapY0 - 2 || y === gapY1 || y === gapY1 + 1)) {
      const post = y === gapY0 - 1 || y === gapY1;
      c = edgeX ? B(0.75) : WL(post ? 0.8 : 0.52);
      m = edgeX ? MAT.METAL : MAT.WOOD; h = WALL_H + 0.5;
    } else {
      c = cr(PAL.livery, 0.3 + (hash2(x, y, 3) - 0.5) * 0.05);
      if (edgeX) c = ramp(PAL.livery, 0.06);
      else if (trimX) { c = WL(0.5); m = MAT.WOOD; }
      if (y === 0 || y === BODY_D - 1) c = ramp(PAL.livery, 0.06);
      if (y % 12 === 6 && !edgeX && !trimX) c = cr(PAL.livery, 0.5);                    // fixing bolts
    }
    sp.set(x, y, c, h, m, 0, 0);
  }
  // south end face: rubber gangway bellows on connecting ends, painted body end on the train's ends
  for (let v = 0; v < WALL_H; v++) for (let x = 0; x < WALL_T; x++) {
    const z = WALL_H - v - 0.5;
    let c, m = MAT.MATTE;
    if (open) { c = cr(PAL.rubber, v % 3 === 0 ? 0.1 : v % 3 === 1 ? 0.8 : 0.45); if (x === 0 || x === WALL_T - 1) c = shade(c, 0.6); }
    else {
      m = MAT.METAL;
      c = v < 1 ? cr(PAL.roof, 0.4) : v === 18 ? cr(PAL.cream, 0.8) : v === 19 ? cr(PAL.cream, 0.5) : cr(PAL.livery, 0.3);
      if (x === 0 || x === WALL_T - 1) c = shade(c, 0.7);
    }
    sp.set(x, BODY_D + v, c, z, m, 0, 0.95);
  }
  return sp;
}

// ---------- furniture ----------
// Seat: upholstered box with a tall backrest, armrests and a lace antimacassar.
// facing: 'right' (backrest on the left). Footprint 14x14, sprite 14x34, anchor at the bottom-left.
export function seat(palName, seed, facing = 'right') {
  const P = PAL[palName];
  const fw = 14, fd = 14, hBack = 20, hSeat = 9, hArm = 12, backW = 4;
  const sp = new Sprite(fw, fd + hBack);
  const row = (h, v) => hBack - h + v;              // sprite row of footprint row v at height h
  const F = (t) => cr(P, t);
  // backrest south face (tall)
  for (let v = 0; v < hBack; v++) for (let u = 0; u < backW; u++) {
    const z = hBack - v - 0.5; let c, m = MAT.FABRIC;
    if (z > 11) { c = F(0.5 - v * 0.012 + (u === backW - 1 ? 0.06 : 0)); if (v === 0) c = F(0.72); if (u === 0) c = shade(c, 0.85); }
    else if (z > 10) { c = B(0.6); m = MAT.METAL; }
    else { c = W(0.28 - (z < 1 ? 0.12 : 0)); m = MAT.WOOD; if (u === 0 && z < 1.5) { c = B(0.55); m = MAT.METAL; } }
    sp.set(u, row(hBack, fd) + v, c, z, m, 0, 0.95);
  }
  // cushion: domed, piped front edge, crease at the back, two buttons
  for (let v = 2; v <= 11; v++) for (let u = backW; u < fw; u++) {
    const cu = u - backW;
    let t = 0.55 + (fbm(u * 0.35, v * 0.35, seed, 2) - 0.5) * 0.12 + (1 - Math.abs(v - 6.5) / 5) * 0.06;
    if (cu === 0) t = 0.28;
    if (u === fw - 1) t = 0.8;
    if (v === 2) t -= 0.12;
    if (cu === 5 && (v === 5 || v === 8)) t = 0.3;
    if (cu === 5 && (v === 4 || v === 7)) t += 0.08;
    sp.set(u, row(hSeat, v), F(t), hSeat, MAT.FABRIC, u === fw - 1 ? 0.4 : 0, 0);
  }
  // north armrest: inner face then top
  for (let u = backW; u < fw; u++) {
    for (let k = 0; k < 3; k++) sp.set(u, row(hArm, 2) + k, F(0.4 - k * 0.06), hArm - 0.5 - k, MAT.FABRIC, 0, 0.9);
    for (let v = 0; v < 2; v++) sp.set(u, row(hArm, v), u === fw - 1 ? B(0.75) : F(v === 1 ? 0.82 : 0.62), hArm, u === fw - 1 ? MAT.METAL : MAT.FABRIC, 0, v ? 0.3 : -0.2);
  }
  // south armrest top and the side panel below it
  for (let u = backW; u < fw; u++) {
    for (let v = 12; v < 14; v++) sp.set(u, row(hArm, v), u === fw - 1 ? B(0.75) : F(v === 12 ? 0.82 : 0.64), hArm, u === fw - 1 ? MAT.METAL : MAT.FABRIC, 0, 0);
    for (let k = 0; k < hArm; k++) {
      const z = hArm - k - 0.5; let c, m = MAT.WOOD;
      if (k < 3) { c = F(0.5 - k * 0.05); m = MAT.FABRIC; }
      else if (k === 3) { c = B(0.55); m = MAT.METAL; }
      else if (k === hArm - 1) { c = (u === backW || u === fw - 1) ? B(0.5) : W(0.1); if (u === backW || u === fw - 1) m = MAT.METAL; }
      else {
        c = W(0.32);
        if (u === backW + 1 || u === fw - 2 || k === 5) c = W(0.48);                   // inset panel bevel
        if (k === hArm - 2) c = W(0.18);
      }
      if (u === fw - 1) c = shade(c, 0.85);
      sp.set(u, row(hArm, fd) + k, c, z, m, 0, 0.95);
    }
  }
  // backrest top with a lace antimacassar over the headrest
  for (let v = 0; v < fd; v++) for (let u = 0; u < backW; u++) {
    let t = 0.6 + (u === backW - 1 ? 0.12 : 0) - (u === 0 ? 0.12 : 0);
    if (v === 0 || v === fd - 1) t -= 0.15;
    let c = F(t);
    const laceV = v >= 4 && v <= 9;
    if (laceV && !((v === 4 || v === 9) && u % 2 === 0)) c = cr(PAL.lace, 0.45 + ((u + v) % 2) * 0.3 - (u === 0 ? 0.3 : 0));
    sp.set(u, row(hBack, v), c, hBack, MAT.FABRIC, u === 0 ? -0.5 : u === backW - 1 ? 0.5 : 0, 0);
  }
  sp.outline(ramp(PAL.wood, 0.05));
  if (facing !== 'right') mirrorX(sp);
  sp.anchor = { x: 0, y: sp.h };
  return sp;
}

export function table(seed) {
  const fw = 10, fd = 10, h = 12;
  const sp = new Sprite(fw, fd + h);
  for (let v = 0; v < fd; v++) for (let u = 0; u < fw; u++) {
    let t = 0.55 + (fbm(u * 0.5, v * 0.15, seed, 2) - 0.5) * 0.2 + Math.sin(v * 1.3 + fbm(u * 0.2, v, seed + 1) * 4) * 0.04;
    if (u + v === 7 && u > 1 && v > 1) t += 0.12;                                       // polished reflection
    let c = WL(t), m = MAT.WOOD;
    if (v === 0 || u === 0) c = WL(0.88);                                              // lit edges
    if (u === fw - 1) c = W(0.35);
    if (v === fd - 1) { c = B(0.7); m = MAT.METAL; }                                    // brass edge banding
    sp.set(u, v, c, h, m, 0, 0);
  }
  for (let v = 0; v < h; v++) for (let u = 0; u < fw; u++) {
    const z = h - v - 0.5; let c = null, m = MAT.WOOD;
    if (v === 0) { c = B(0.55); m = MAT.METAL; }
    else if (v === 1) c = W(0.42);
    else if (v === 2 && u > 0 && u < fw - 1) c = W(0.2);
    else if (u === 4 || u === 5) c = u === 4 ? W(0.52) : W(0.28);                       // pedestal
    else if (v === h - 1 && u >= 2 && u <= 7) { c = B(u === 2 ? 0.6 : 0.42); m = MAT.METAL; }   // foot
    if (c) sp.set(u, fd + v, c, z, m, 0, 0.92);
  }
  return sp;
}

export function tableLamp() {
  const sp = new Sprite(6, 10);
  // pleated silk shade, fringed hem
  const SH = [['#ffeab4', '#fff2c8'], ['#ffe2a0', '#f4cc84'], ['#f8c878', '#eab462'], ['#f2b45c', '#e2a24c']];
  for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) {
    if (y === 0 && (x === 0 || x === 5)) continue;
    let c, g;
    if (y < 4) { c = C(SH[y][x % 2]); g = y < 2 ? '#ffd890' : '#ffae4a'; }
    else { c = C(x % 2 ? '#c08a40' : '#a8702e'); g = '#c0782a'; }
    sp.set(x, y, c, 18 - y, MAT.UNLIT, (x - 2.5) * 0.3, 0.7);
    sp.glow(x, y, g, y < 4 ? 1.0 : 0.5);
  }
  for (let y = 5; y < 9; y++) { sp.set(2, y, B(0.85), 14 - (y - 5), MAT.METAL, -0.3, 0.6); sp.set(3, y, B(0.45), 14 - (y - 5), MAT.METAL, 0.3, 0.6); }
  sp.set(1, 7, B(0.6), 12, MAT.METAL); sp.set(4, 7, B(0.35), 12, MAT.METAL);       // knop
  for (let x = 1; x <= 4; x++) sp.set(x, 9, B(x === 1 ? 0.7 : 0.4), 9, MAT.METAL, 0, 0.8);
  return sp;
}

// Small props: hand-drawn so they read at 1x.
export function smallProp(kind) {
  const F = MAT.FABRIC, MT = MAT.MATTE, ME = MAT.METAL;
  let sp;
  if (kind === 'log') {
    // the driver's log lying open: cream ruled pages, a red cloth cover, a pencil left in the spine
    sp = pixmap(['cccccccccccc', 'cwlwlwywlwlc', 'cwwwwwywwwwc', 'cwlwlwywlwwc', 'cwwwwwswwwwc', 'dddddddddddd'], {
      c: ['#6a2420', 1.5, F], w: ['#ded6c0', 1.5, MT], l: ['#8a8474', 1.5, MT], y: ['#d8a838', 2, MT], s: ['#9a9282', 1.2, MT], d: ['#3a1612', 0.5, F, 0, 0.9],
    });
  } else if (kind === 'glove') {
    // a dropped glove, palm down, fingers splayed a little
    sp = pixmap(['.f.f.f', 'ffffff', 'gGGGGg', '.gGGg.', '..dd..'], {
      f: ['#3a2418', 1, F, 0, 0.3], G: ['#5a3a26', 1.2, F, 0, 0.3], g: ['#2e1c12', 1, F, 0, 0.3], d: ['#7a6a5a', 0.8, F, 0, 0.6],
    });
  } else if (kind === 'cap') {
    // the driver's cap on its hook: navy crown, gold-piped band, brass badge, a glossy black peak
    sp = pixmap(['....k....', '....k....', '..nnnnn..', '.nNNbNNn.', '.nNNNNNn.', '.ggggggg.', '..ppppp..'], {
      k: ['#8a8e94', 8, ME, 0, 0.6], n: ['#1e2638', 6, F, 0, 0.7], N: ['#2a3450', 5.5, F, 0, 0.9], b: ['#d8b050', 5.5, ME, 0, 0.9],
      g: ['#a8883a', 4, ME, 0, 0.9], p: ['#16161a', 3, MAT.GLASS, 0, 0.5],
    });
  } else if (kind === 'cup') {
    sp = pixmap(['.rr.', 'rttr', 'wwws', 'wwsh', 'pppp'], {
      r: ['#f6f1e6', 4, MT], t: ['#4a2a18', 3.5, MT], w: ['#e6ded0', 3, MT, 0, 0.6], s: ['#b0a694', 3, MT, 0.4, 0.6], h: ['#c8bfae', 2.5, MT, 0.6, 0.6], p: ['#cfc8ba', 0.5, MT],
    });
  } else if (kind === 'paper') {
    sp = pixmap(['nnnnnnnn', 'nkkkkkkn', 'nllnmmmn', 'nnnnmmmn', 'nllnnnnn', 'dddddddd'], {
      n: ['#dcd6c6', 1, MT], k: ['#3a3630', 1, MT], l: ['#8e887a', 1, MT], m: ['#6a665e', 1, MT], d: ['#a8a292', 1, MT],
    });
  } else if (kind === 'bag') {
    sp = pixmap([
      '....hhhh....', '...h....h...', '.tTTTTTTTTt.', 'tTTTzzzzTTTt', 'tTTTTTTTTTTt', '.tttttttttt.',
      'fFFsFFFFsFFf', 'fFFsFFFFsFFf', 'fFFsFbbFsFFf', 'fFFsFFFFsFFf', 'fFFsFFFFsFFf', '.dddddddddd.'], {
      h: ['#2a1a10', 7, F], t: ['#4e3826', 6, F], T: ['#6e5038', 6, F], z: ['#a08a5a', 6, ME],
      f: ['#3e2c1e', 4, F, 0, 0.9], F: ['#5a3f2a', 4, F, 0, 0.9], s: ['#33241a', 4, F, 0, 0.9], b: ['#d0a850', 4, ME, 0, 0.9], d: ['#241810', 1, F, 0, 0.9],
    });
  } else if (kind === 'suitcase') {
    sp = pixmap([
      '...hhhh...', 'cTTTTTTTTc', 'TTTTTTTTTT', 'cttttttttc',
      'cFsFFFFsFc', 'FFsFFFFsFF', 'FFsFllFsFF', 'FFsFFFFsFF', 'FFsFFFFsFF', 'FFsFFFFsFF', 'FFsFFFFsFF', 'FFsFFFFsFF', 'cFsFFFFsFc', 'cddddddddc'], {
      h: ['#1e2630', 11, F], c: ['#a0a4a8', 10, ME], T: ['#4a5c72', 10, F], t: ['#34445a', 10, F],
      F: ['#40526a', 6, F, 0, 0.9], s: ['#2a2018', 6, F, 0, 0.9], l: ['#c8ccd0', 7, ME, 0, 0.9], d: ['#1c2430', 1, F, 0, 0.9],
    });
  } else if (kind === 'blanket') {
    sp = new Sprite(10, 6);
    for (let y = 0; y < 6; y++) for (let x = 0; x < 10; x++) {
      let c = C('#8a3a32');
      if (x % 4 === 1) c = mix(c, C('#c8b080'), 0.6);
      if (y % 3 === 1) c = mix(c, C('#2e3a2a'), 0.55);
      if (y >= 4) c = shade(c, y === 4 ? 0.82 : 0.65);                                     // folded edge
      sp.set(x, y, c, y >= 4 ? 1.5 : 2.5, F, 0, y >= 4 ? 0.9 : 0);
    }
  } else if (kind === 'drawing') {
    sp = pixmap(['yypRpp', 'yRRRRp', 'pbbbbp', 'pbdbwp', 'gggggg'], {
      y: ['#e8c040', 1, MT], p: ['#efe8d8', 1, MT], R: ['#c04030', 1, MT], b: ['#4a6ab0', 1, MT], d: ['#3a2a20', 1, MT], w: ['#f0e070', 1, MT], g: ['#5aa050', 1, MT],
    });
  } else if (kind === 'thermos') {
    sp = pixmap(['.cc.', 'CCCC', 'hbbs', 'hbbs', 'llll', 'hbbs', 'hbbs', '.ss.'], {
      c: ['#4a4a4a', 7.5, ME], C: ['#262626', 7, ME, 0, 0.6], h: ['#a4c4d2', 5, ME, -0.4, 0.6], b: ['#6a8a9a', 5, ME, 0, 0.6], s: ['#46606e', 4, ME, 0.4, 0.6], l: ['#c8a040', 4, ME, 0, 0.6],
    });
  } else if (kind === 'radio') {
    sp = pixmap(['......a.', 'tttttta.', 'tTTTTTTt', 'gGgGgddf', 'GgGgGddf', 'gGgGgkkf', 'GgGgGkkf', 'ffffffff'], {
      a: ['#c0c0c0', 8, ME], t: ['#5a5644', 5, ME], T: ['#4a4636', 5, ME],
      g: ['#22221c', 4, ME, 0, 0.9], G: ['#4a4a3c', 4, ME, 0, 0.9], d: ['#f0b048', 4, MAT.UNLIT, 0, 0.9, '#ffb040', 0.7], k: ['#8a8a80', 4, ME, 0, 0.9], f: ['#2a2a22', 1, ME, 0, 0.9],
    });
  } else if (kind === 'battery') {
    sp = pixmap(['.n.', 'Ggg', 'Kkk', 'Kkk', 'Kkk'], {
      n: ['#d8d8d8', 4.5, ME], G: ['#f0c050', 4, ME], g: ['#c89028', 4, ME], K: ['#4a4a4a', 3, ME], k: ['#262626', 3, ME],
    });
  } else if (kind === 'module') {
    sp = pixmap(['pppppppp', 'pccpnnpp', 'pccpnnpc', 'pppppppp', 'ffLLffff', 'fnnnnnnf', 'ffffffff', '.dddddd.'], {
      p: ['#3e6a3e', 4, ME], c: ['#1e1e22', 4.5, ME], n: ['#c8a040', 4, ME, 0, 0.9],
      f: ['#2e3a2e', 3, ME, 0, 0.9], L: ['#ffb040', 3, MAT.UNLIT, 0, 0.9, '#ffb040', 0.6], d: ['#1a221a', 0.5, ME, 0, 0.9],
    });
  } else if (kind === 'ticket') {
    sp = pixmap(['bcccccb', 'bcrrrcb', 'bckkkob', 'bcccccb'], {
      b: ['#c8a860', 1, MT], c: ['#efe6cc', 1, MT], r: ['#8a3a2a', 1, MT], k: ['#6a5e4c', 1, MT], o: ['#2a2018', 1, MT],
    });
  } else if (kind === 'wrap') {
    sp = new Sprite(8, 6);
    for (let y = 0; y < 6; y++) for (let x = 0; x < 8; x++) {
      if ((x === 0 || x === 7) && (y === 0 || y === 5)) continue;
      let c = C('#a8aeb6');
      if ((x + y * 2) % 5 === 0) c = C('#dde2e8');                                      // crumpled highlights
      else if ((x * 2 + y) % 7 === 0) c = C('#7a808a');
      if (y === 5) c = shade(c, 0.75);
      sp.set(x, y, c, 2, ME, 0, y === 5 ? 0.8 : 0);
    }
  }
  sp.outline(C('#140c0a'));
  return sp;
}

// Electrical cabinet set into a wall (front face visible). State is drawn via emissive indicator props elsewhere.
export function cabinet(w = 16, h = 22) {
  const sp = new Sprite(w, h + 4);
  sp.box(0, 0, w, 4, h, (u, v) => (v === 3 ? M(0.55) : M(0.35)), (u, v) => {
    let c = M(0.45);
    if (u === 0 || u === w - 1 || v === 0 || v === h - 1) c = M(0.22);                  // frame
    else if (u === 1 || v === 1) c = M(0.58);                                             // door edge catches light
    else if (u === w - 2 || v === h - 2) c = M(0.32);
    if (v >= 3 && v <= 7 && u >= 3 && u <= w - 4) {                                       // warning label with a bolt
      c = C('#c8b030');
      if (v === 3 || v === 7 || u === 3 || u === w - 4) c = C('#1a1a1a');
      const mid = (w - 1) / 2;
      if ((v === 4 && u === Math.round(mid) + 1) || (v === 5 && (u === Math.round(mid) || u === Math.round(mid) + 1)) || (v === 6 && u === Math.round(mid) - 1)) c = C('#1a1a1a');
    }
    if (u === w - 3 && v >= 10 && v <= 13) c = M(v === 10 ? 0.85 : 0.7);                 // handle
    if (u === 1 && (v === 3 || v === h - 4)) c = M(0.7);                                  // hinges
    if (v >= h - 6 && v <= h - 3 && u >= 3 && u <= w - 4) c = (v % 2) ? M(0.15) : M(0.5); // louvres
    return c;
  }, MAT.METAL);
  return sp;
}

export function heaterUnit() {
  const w = 20, d = 6, h = 14;
  const sp = new Sprite(w, d + h);
  sp.box(0, 0, w, d, h, (u, v) => {
    if (v === 0) return B(0.8);                                                            // brass top rail
    if (v === d - 1) return M(0.6);
    return ((u + v) % 2 === 0 && u > 0 && u < w - 1) ? M(0.15) : M(0.42);                 // perforated top
  }, (u, v) => {
    let c = M(0.42);
    if (u === 0 || u === w - 1) c = M(0.25);
    if (v >= 3 && v <= h - 3 && u >= 2 && u <= w - 3) c = (u % 2) ? M(0.14) : M(0.52);   // fins
    if (v === 1 && u === w - 4) c = M(0.85);                                               // knob
    if (v === 1 && u === 3) c = C('#5a1a12');                                              // pilot lamp
    if (v === h - 1) c = (u <= 2 || u >= w - 3) ? M(0.2) : null;                           // feet
    return c;
  }, MAT.METAL);
  return sp;
}

// Driving desk: instrument binnacle with glowing gauges, throttle and brake handles, switches, a log book.
export function console_(w = 40) {
  const d = 10, h = 14;
  const sp = new Sprite(w, d + h);
  const gauges = [6, 14, 22, 32];
  sp.box(0, 0, w, d, h, (u, v) => {
    let c = v < 5 ? C('#1a1e22') : M(0.42 + (v === d - 1 ? 0.2 : 0));
    if (v === 0) c = M(0.5);
    if (v >= 6 && v <= 8 && u >= 8 && u <= 9) c = C('#0e1012');                           // throttle slot
    if (v === 7 && u >= 17 && u <= 19) c = C('#0e1012');                                   // brake quadrant
    if (v === 8 && u >= 24 && u <= 30 && u % 2 === 0) c = M(0.75);                        // toggle switches
    if (v >= 5 && v <= 8 && u >= 33 && u <= w - 3) c = C(v === 5 ? '#b0a888' : '#d8d0b8'); // log book
    return c;
  }, (u, v) => {
    let c = cr(PAL.olive, 0.35);
    if (v === 0) c = M(0.6);
    if (v === 1) c = M(0.3);
    if (v >= 5 && v <= 9 && u >= 4 && u <= 12) c = (v % 2) ? cr(PAL.olive, 0.15) : cr(PAL.olive, 0.45);  // vents
    if (v >= 3 && v <= 4 && u >= 18 && u <= 23) c = B(v === 3 ? 0.8 : 0.5);                // maker's plate
    if (v >= h - 2) c = M(0.18);                                                            // kick plate
    if (u === 0 || u === w - 1) c = shade(c, 0.75);
    return c;
  }, MAT.METAL);
  // gauges
  for (const gx of gauges) {
    const r = gx === 32 ? 2.4 : 1.9;
    for (let v = 0; v < 5; v++) for (let du = -3; du <= 3; du++) {
      const dd = Math.hypot(du, v - 2); if (dd > r + 0.6) continue;
      const u = gx + du; if (u < 0 || u >= w) continue;
      if (dd > r - 0.4) sp.set(u, v, B(0.7), h, MAT.METAL);
      else { sp.set(u, v, C('#e6f0d0'), h, MAT.UNLIT); sp.glow(u, v, '#c8f0b0', 0.8); }
    }
    sp.set(gx, 2, C('#1a1a1a'), h, MAT.UNLIT); sp.set(gx + 1, 1, C('#b03020'), h, MAT.UNLIT);   // needle
  }
  // handles stand proud of the desk
  sp.set(8, 5, C('#1a1a1a'), h + 3, MAT.METAL); sp.set(9, 5, C('#3a3a3a'), h + 3, MAT.METAL);
  sp.set(8, 4, M(0.8), h + 3.5, MAT.METAL);
  for (let u = 17; u <= 19; u++) sp.set(u, 6, C(u === 17 ? '#e04a3a' : '#a02a20'), h + 2, MAT.METAL);
  return sp;
}

// Rain on glass, laid over a coach seen from outside while its roof is opened (a scene's viewInside): a mottled
// mist, rivulets that wander down and end in a bead, and scattered droplets. Drawn translucent in the forward pass,
// lit by whatever light is behind it, so it warms over lit seats and keeps faces soft. Tiles every 128px.
export function rainVeil(W, H, seed) {
  const sp = new Sprite(W, H);
  const MIST = C('#76828f'), STREAK = C('#d8e2ec'), EDGE = C('#6a7686');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const n = fbm(x * 0.045, y * 0.06, seed);
    const pool = Math.max(0, (y - H * 0.72) / (H * 0.28));           // condensation gathers low on the pane
    sp.set(x, y, MIST, 0, MAT.UNLIT, 0, 0, Math.round(44 + (n - 0.5) * 56 + pool * 40));
    if (hash2(x, y, seed + 7) > 0.988) sp.set(x, y, STREAK, 0, MAT.UNLIT, 0, 0, 170);   // droplets
  }
  for (let x = 0; x < W; x++) {
    if (hash2(x, 0, seed + 1) < 0.84) continue;
    const y0 = Math.floor(hash2(x, 1, seed) * H * 0.55), len = 12 + Math.floor(hash2(x, 2, seed) * 52);
    let cx = x;
    for (let y = y0; y < Math.min(H, y0 + len); y++) {
      if (hash2(x, y, seed + 3) > 0.9) cx += hash2(x, y, seed + 4) > 0.5 ? 1 : -1;   // the rivulet wanders
      const px = ((cx % W) + W) % W;
      sp.set(px, y, STREAK, 0, MAT.UNLIT, 0, 0, 120);
      sp.set((px + W - 1) % W, y, EDGE, 0, MAT.UNLIT, 0, 0, 90);
    }
    const ey = Math.min(H - 2, y0 + len), px = ((cx % W) + W) % W;
    sp.set(px, ey, STREAK, 0, MAT.UNLIT, 0, 0, 210); sp.set(px, ey + 1, EDGE, 0, MAT.UNLIT, 0, 0, 150);
  }
  return sp;
}

// One pane fogged thick: a soft oval of condensation, dense at the middle, with a couple of runs cutting through it.
// Laid over a seat a scene must never show clearly (the sleeper at the third table, L05).
export function fogPane(W, H, seed) {
  const sp = new Sprite(W, H);
  const MIST = C('#a49886'), RUN = C('#6a6258');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = (x - W / 2) / (W / 2), v = (y - H / 2) / (H / 2), r = Math.sqrt(u * u + v * v) + (fbm(x * 0.2, y * 0.2, seed) - 0.5) * 0.35;
    if (r >= 1) continue;
    const a = Math.round(215 * Math.min(1, (1 - r) * 1.8));
    sp.set(x, y, MIST, 0, MAT.UNLIT, 0, 0, a);
  }
  for (const rx of [Math.floor(W * 0.3), Math.floor(W * 0.68)]) for (let y = Math.floor(H * 0.35); y < H - 2; y++) sp.set(rx + (y % 7 === 0 ? 1 : 0), y, RUN, 0, MAT.UNLIT, 0, 0, 150);
  return sp;
}

// a small soft curl of steam (from a poured cup or the flask): pale, translucent, unlit; drawn as drifting puffs
export function steamPuff(W, H, seed) {
  const sp = new Sprite(W, H);
  const MIST = C('#e8ddcc');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = (x + 0.5 - W / 2) / (W / 2), v = (y + 0.5 - H / 2) / (H / 2), r = Math.sqrt(u * u + v * v) + (fbm(x * 0.6, y * 0.6, seed) - 0.5) * 0.5;
    if (r >= 1) continue;
    sp.set(x, y, MIST, 0, MAT.UNLIT, 0, 0, Math.round(150 * Math.min(1, (1 - r) * 1.6)));
  }
  return sp;
}
