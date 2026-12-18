// Original environment art: ground materials, foliage, trackside furniture, station architecture.
import { Sprite, MAT, C, shade, mix, ramp, mottle, hash2, fbm, vnoise } from './painter.js';
import { tfbm as tfbm32, tnoise } from '../core/rng.js';
const tfbm = (x, y, c, s, o = 3) => tfbm32(x, y, c, s, o, 64);
import { PAL } from './train_art.js';
import { paintText, measure } from '../ui/font.js';

export const EP = {
  grass: ['#0c1810', '#122216', '#192d1c', '#213a22', '#2c4a2a', '#3a5e32'],
  moss: ['#1c2412', '#28321a', '#364222', '#48552c'],
  needle: ['#1a140e', '#261c13', '#33261a', '#433322'],
  ballast: ['#1a1a1c', '#25252a', '#323238', '#414148', '#53535a', '#68686e'],
  stone: ['#2a2826', '#363330', '#43403c', '#524e48', '#625d55', '#757066'],
  snow: ['#5a6678', '#76849a', '#94a2b8', '#b4c0d2', '#d4dce8', '#eef2f8'],
  pine: ['#06100c', '#0a1a12', '#0f2618', '#16331f', '#1f4228', '#2b5433'],
  bark: ['#1a120c', '#2a1c12', '#3a281a'],
  rust: ['#3a1e12', '#5a2e18', '#7a4222', '#9a5a2e'],
  olive: ['#2a2c1a', '#3a3c24', '#4c4e2e', '#60623a'],
  tealDark: ['#0a1416', '#0f1e22', '#16292e', '#1e3840', '#294a54'],
};

function tile(w, h, fn, mat, name) { const sp = new Sprite(w, h, name); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const r = fn(x, y); if (r) sp.set(x, y, r, 0, r.m ?? mat, r.nx || 0, r.ny || 0); } return sp; }

function edgeFade(x, y) { const d = Math.min(x, y, 63 - x, 63 - y); return d < 8 ? (8 - d) * 0.05 : 0; }

export const GT = 64;
export function groundTiles(atlas) {
  const T = GT;
  for (let v = 0; v < 4; v++) {
    const s = 100 + v * 13;
    atlas.add(`t.ballast.${v}`, tile(T, T, (x, y) => {
      const cell = tnoise(x * 0.5, y * 0.5, 16, s);
      const pebble = hash2(Math.floor(x / 2), Math.floor(y / 2), s);
      let c = ramp(EP.ballast, 0.25 + cell * 0.45 + (pebble - 0.5) * 0.25);
      if (hash2(x, y, s + 1) > 0.93) c = shade(c, 1.25);
      c = shade(c, 0.85 + tfbm(x, y, 3, 100) * 0.3);
      return c;
    }, MAT.WET));
    atlas.add(`t.grass.${v}`, tile(T, T, (x, y) => {
      const n = tfbm(x, y, 2, 100);
      let c = ramp(EP.grass, 0.25 + n * 0.4);
      const blade = hash2(x, y, s);
      if (blade > 0.9 && y % 2 === 0) c = ramp(EP.grass, 0.7);
      else if (blade < 0.05) c = ramp(EP.grass, 0.08);
      return c;
    }, MAT.FOLIAGE));
    atlas.add(`t.forest.${v}`, tile(T, T, (x, y) => {
      const n = tfbm(x, y, 2, 105);
      const m = tfbm(x, y, 4, 106);
      let c = mix(ramp(EP.needle, 0.3 + n * 0.45), ramp(EP.moss, 0.3 + m * 0.4), Math.max(0, Math.min(1, (m - 0.45) * 2.2)));
      const h = hash2(x, y, s + 9);
      if (h > 0.975) c = shade(c, 1.3);
      else if (h < 0.03) c = shade(c, 0.72);
      // short needle strokes
      if (hash2(Math.floor(x / 3), y, s + 2) > 0.94 && x % 3 !== 2) c = ramp(EP.needle, 0.85);
      return c;
    }, MAT.FOLIAGE));
    atlas.add(`t.platform.${v}`, tile(T, T, (x, y) => {
      // large wet stone slabs 16x16 with staggered seams
      const row = Math.floor(y / 16), off = row % 2 ? 8 : 0; // 4 slab rows per tile
      const sx = Math.floor((x + off) / 16);
      const slab = hash2(sx, row, s);
      let c = ramp(EP.stone, 0.3 + slab * 0.3 + (tfbm(x, y, 3, 100) - 0.5) * 0.2);
      if (y % 16 === 0 || (x + off) % 16 === 0) c = ramp(EP.stone, 0.08);
      if (hash2(x, y, s + 2) > 0.97) c = shade(c, 1.15);
      const puddle = tfbm(x + v * 9, y + v * 5, 2, 140 + v) - edgeFade(x, y);
      if (puddle > 0.645) { c = mix(c, C('#202832'), 0.34); return Object.assign(c, { m: MAT.WATER }); }
      if (puddle > 0.62) { c = mix(c, C('#2a3038'), 0.18); return Object.assign(c, { m: MAT.WATER }); }
      return c;
    }, MAT.WET));
    atlas.add(`t.asphalt.${v}`, tile(T, T, (x, y) => {
      let c = ramp(EP.ballast, 0.2 + tfbm(x, y, 5, 100) * 0.2 + (hash2(x, y, s) - 0.5) * 0.08);
      const puddle = tfbm(x + v * 7, y, 2, 141 + v) - edgeFade(x, y);
      if (puddle > 0.6) return Object.assign(mix(c, C('#182028'), 0.3), { m: MAT.WATER });
      return c;
    }, MAT.WET));
    atlas.add(`t.snow.${v}`, tile(T, T, (x, y) => {
      const n = tfbm(x, y, 2, 100 + 7);
      let c = ramp(EP.snow, 0.35 + n * 0.45);
      if (hash2(x, y, s) > 0.96) c = ramp(EP.snow, 0.95);
      if ((x + y * 3) % 23 === 0 && n < 0.45) c = ramp(EP.snow, 0.2);
      return c;
    }, MAT.SNOW));
    atlas.add(`t.concrete.${v}`, tile(T, T, (x, y) => {
      let c = ramp(EP.stone, 0.4 + tfbm(x, y, 2, 100) * 0.2 + (hash2(x, y, s) - 0.5) * 0.06);
      if (x % 32 === 0 || y % 32 === 0) c = ramp(EP.stone, 0.15);
      c = mix(c, ramp(EP.rust, 0.4), Math.max(0, tfbm(x, y, 4, 103) - 0.6));
      return c;
    }, MAT.MATTE));
    atlas.add(`t.marble.${v}`, tile(T, T, (x, y) => {
      const chk = ((Math.floor(x / 16) + Math.floor(y / 16)) % 2);
      let c = chk ? C('#2a3036') : C('#3a3228');
      const vein = Math.abs(Math.sin((x * 0.3 + y * 0.12) + tfbm(x, y, 2, 100) * 5));
      if (vein < 0.08) c = shade(c, 1.35);
      c = shade(c, 0.92 + tfbm(x, y, 3, 100) * 0.16);
      if (x % 16 === 0 || y % 16 === 0) c = C('#1a1a1c');
      return c;
    }, MAT.WET));
    atlas.add(`t.dirtsnow.${v}`, tile(T, T, (x, y) => {
      const n = tfbm(x, y, 2, 100 + 70);
      if (n > 0.5) return ramp(EP.snow, 0.25 + (n - 0.5) * 1.2);
      return ramp(EP.ballast, 0.2 + n * 0.4);
    }, MAT.SNOW));
    atlas.add(`t.floorboard.${v}`, tile(T, T, (x, y) => {
      const row = Math.floor(y / 5);
      let c = ramp(PAL.wood, 0.3 + hash2(row, 2, s) * 0.2 + (fbm(x * 0.1, row, s) - 0.5) * 0.2);
      if (y % 5 === 4) c = ramp(PAL.wood, 0.1);
      return c;
    }, MAT.WOOD));
  }
  // track strip: sleepers + two rails; 32 wide x 26 tall (rails at y=7 and y=18)
  for (const snow of [0, 1]) {
    atlas.add(`t.track${snow ? 'snow' : ''}`, tile(32, 26, (x, y) => {
      const sleeper = (x % 8) < 5 && y >= 3 && y <= 22;
      let c = null;
      const base = snow ? ramp(EP.snow, 0.3 + tfbm(x, y, 3, 3) * 0.3) : ramp(EP.ballast, 0.2 + tnoise(x * 0.5, y * 0.5, 16, 4) * 0.35);
      c = base;
      if (sleeper) { c = ramp(PAL.wood, 0.15 + (x % 8 === 0 ? -0.05 : 0.05) + hash2(Math.floor(x / 8), y, 5) * 0.05); if (snow && hash2(x, y, 9) > 0.6) c = ramp(EP.snow, 0.6); }
      if (y === 7 || y === 18) return Object.assign(ramp(PAL.metal, 0.75), { m: MAT.METAL });
      if (y === 8 || y === 19) return Object.assign(ramp(PAL.metal, 0.3), { m: MAT.METAL });
      if ((y === 6 || y === 17) && sleeper) c = ramp(PAL.metal, 0.2);
      return c;
    }, MAT.WET));
  }
  // platform edge: 32 x 10 (tactile strip, yellow line, coping stone, drop shadow)
  atlas.add('t.pedge', tile(32, 10, (x, y) => {
    if (y === 0) return ramp(EP.stone, 0.75);
    if (y <= 2) return ramp(EP.stone, 0.55);
    if (y === 3 || y === 4) return Object.assign(C(x % 4 < 2 ? '#c8a43a' : '#b8942e'), {});
    if (y >= 5 && y <= 7) return (x % 3 === 0 && y === 6) ? ramp(EP.stone, 0.25) : ramp(EP.stone, 0.4);
    return ramp(EP.stone, 0.2);
  }, MAT.WET));
  // platform north face (drop to track): 32 x 6, faces north (invisible) — we draw a dark lip instead
  atlas.add('t.plip', tile(32, 4, (x, y) => ramp(EP.stone, 0.12 - y * 0.02 + 0.05), MAT.MATTE));
}

export function pine(seed, h = 52, snow = false) {
  const w = 34;
  const sp = new Sprite(w, h + 6);
  const cx = w / 2;
  const trunkH = 7;
  // trunk
  for (let y = h - trunkH; y < h + 2; y++) for (let x = cx - 2; x < cx + 2; x++) sp.set(x, y, ramp(EP.bark, (x === cx - 2 ? 0 : 0.6)), h + 1 - y, MAT.WOOD, (x - cx) * 0.4, 0.5);
  // layered tiers
  const tiers = 5;
  for (let t = 0; t < tiers; t++) {
    const ty = 2 + t * ((h - trunkH - 6) / tiers);
    const tw = 5 + t * 3.0 + hash2(t, 1, seed) * 2;
    const th = (h - trunkH) / tiers + 5;
    for (let y = 0; y < th; y++) {
      const yy = Math.floor(ty + y);
      const half = (tw * (0.35 + 0.65 * (y / th)));
      for (let x = Math.floor(cx - half); x <= Math.ceil(cx + half); x++) {
        const edge = Math.abs(x - cx) / half;
        if (edge > 1) continue;
        // jagged needle edge
        if (edge > 0.75 && hash2(x, yy, seed) > 0.55) continue;
        const light = 0.5 - (x - cx) / half * 0.25 - y / th * 0.3 + (hash2(x, yy, seed + 1) - 0.5) * 0.25;
        let c = ramp(EP.pine, 0.25 + light * 0.75);
        if (y === Math.floor(th) - 1 || (y > th - 3 && hash2(x, yy, seed + 2) > 0.5)) c = ramp(EP.pine, 0.05);
        if (snow && y < th * 0.45 && hash2(x, yy, seed + 3) > 0.3 - (1 - y / th) * 0.3) c = ramp(EP.snow, 0.55 + light * 0.4);
        const hz = (h + 1 - yy);
        sp.set(x, yy, c, Math.min(63, hz), MAT.FOLIAGE, (x - cx) / half * 0.7, 0.4);
      }
    }
  }
  sp.anchor = { x: cx, y: h + 1 };
  return sp;
}

export function bush(seed, snow = false) {
  const sp = new Sprite(16, 12);
  for (let y = 0; y < 12; y++) for (let x = 0; x < 16; x++) {
    const d = ((x - 8) / 8) ** 2 + ((y - 7) / 6) ** 2;
    if (d > 1 || (d > 0.7 && hash2(x, y, seed) > 0.5)) continue;
    let c = ramp(EP.grass, 0.3 + (1 - d) * 0.4 - y * 0.02 + (hash2(x, y, seed) - 0.5) * 0.3);
    if (snow && y < 6 && hash2(x, y, seed + 1) > 0.35) c = ramp(EP.snow, 0.7);
    sp.set(x, y, c, 12 - y, MAT.FOLIAGE, (x - 8) / 8 * 0.6, 0.5);
  }
  sp.anchor = { x: 8, y: 12 };
  return sp;
}

export function rock(seed, snow = false) {
  const sp = new Sprite(12, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 12; x++) {
    const d = ((x - 6) / 6) ** 2 + ((y - 5) / 4.5) ** 2 + (hash2(x, y, seed) - 0.5) * 0.3;
    if (d > 1) continue;
    let c = ramp(EP.stone, 0.25 + (1 - d) * 0.45 - (x / 12) * 0.2);
    if (y < 3 && snow) c = ramp(EP.snow, 0.7);
    else if (fbm(x * 0.4, y * 0.4, seed) > 0.62) c = ramp(EP.moss, 0.5);
    sp.set(x, y, c, 8 - y, MAT.WET, (x - 6) / 6 * 0.6, 0.4);
  }
  sp.anchor = { x: 6, y: 9 };
  return sp;
}

// tall lamp post with lantern head (light at z~38)
export function lampPost(style = 'station') {
  const h = 42;
  const sp = new Sprite(10, h + 2);
  for (let y = 6; y < h + 2; y++) { sp.set(4, y, ramp(PAL.metal, 0.5), h + 1 - y, MAT.METAL, -0.4, 0.6); sp.set(5, y, ramp(PAL.metal, 0.25), h + 1 - y, MAT.METAL, 0.4, 0.6); }
  for (let x = 3; x < 7; x++) sp.set(x, h + 1, ramp(PAL.metal, 0.3), 1, MAT.METAL);
  // head
  const col = style === 'cold' ? ['#d8ecff', '#a8c8f0'] : ['#fff0c0', '#ffc870'];
  for (let y = 0; y < 7; y++) for (let x = 1; x < 9; x++) {
    const frame = y === 0 || y === 6 || x === 1 || x === 8;
    if (frame) { if (y === 0 && (x === 1 || x === 8)) continue; sp.set(x, y, ramp(PAL.metal, 0.35), h - y + 2, MAT.METAL, (x - 4.5) * 0.2, 0.6); }
    else { sp.set(x, y, C(y < 3 ? col[0] : col[1]), h - y + 2, MAT.UNLIT); sp.glow(x, y, y < 3 ? col[0] : col[1], 1.1); }
  }
  sp.anchor = { x: 5, y: h + 2 };
  return sp;
}

export function pillar(h = 46) {
  const sp = new Sprite(6, h + 6);
  sp.box(0, 0, 6, 6, h, (u, v) => ramp(PAL.metal, 0.5), (u, v) => {
    let c = ramp(PAL.livery, 0.35 + (u === 0 ? -0.15 : u === 5 ? -0.1 : 0.05));
    if (v === 4 || v === 5) c = ramp(PAL.cream, 0.5);
    if (v > h - 3) c = ramp(PAL.metal, 0.25);
    return c;
  }, MAT.METAL);
  sp.anchor = { x: 0, y: h + 6 };
  return sp;
}

export function bench() {
  const sp = new Sprite(26, 14);
  sp.box(0, 4, 26, 6, 4, (u, v) => (v % 2 ? ramp(PAL.woodLight, 0.55) : ramp(PAL.woodLight, 0.35)), (u, v) => (u % 12 < 2 ? ramp(PAL.metal, 0.3) : null), MAT.WOOD);
  for (let u = 0; u < 26; u++) for (let v = 0; v < 4; v++) sp.set(u, v, v === 0 ? ramp(PAL.woodLight, 0.5) : ramp(PAL.woodLight, 0.3), 12 - v, MAT.WOOD, 0, 0.9);
  sp.anchor = { x: 0, y: 14 };
  return sp;
}

// Clock face (12x12) on a bracket; time hh:mm:ss drawn with hands. Used for station clocks.
export function clockFace(hh, mm, ss = -1) {
  const sp = new Sprite(15, 15);
  const cx = 7, cy = 7, R = 6.6;
  for (let y = 0; y < 15; y++) for (let x = 0; x < 15; x++) {
    const d = Math.hypot(x - cx, y - cy);
    if (d > R + 0.6) continue;
    let c = d > R - 0.8 ? ramp(PAL.metal, 0.25) : C('#f4ecd4');
    sp.set(x, y, c, 36 - y * 0.1, d > R - 0.8 ? MAT.METAL : MAT.UNLIT, 0, 0.9);
    if (d <= R - 0.8) sp.glow(x, y, '#c8b890', 0.45);
  }
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; sp.set(cx + Math.sin(a) * 5.2, cy - Math.cos(a) * 5.2, C('#3a3a3a'), 36, MAT.UNLIT); }
  const hand = (a, len, col) => { for (let t = 0; t <= len; t += 0.5) sp.set(Math.round(cx + Math.sin(a) * t), Math.round(cy - Math.cos(a) * t), C(col), 36, MAT.UNLIT); };
  hand(((hh % 12) + mm / 60) / 12 * Math.PI * 2, 3.2, '#141414');
  hand(mm / 60 * Math.PI * 2, 5.0, '#141414');
  if (ss >= 0) hand(ss / 60 * Math.PI * 2, 5.5, '#b02a20');
  return sp;
}

// Hanging station sign with text
export function sign(text, opts = {}) {
  const w = measure(text) + 8, h = 11;
  const sp = new Sprite(w, h + (opts.post ? 14 : 0));
  const bg = C(opts.bg || '#1d3a5a'), fg = C(opts.fg || '#ecebe2');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let c = (y === 0 || y === h - 1 || x === 0 || x === w - 1) ? shade(bg, 0.6) : bg;
    sp.set(x, y, c, (opts.z || 30) + (h - y) * 0.1, opts.lit ? MAT.UNLIT : MAT.METAL, 0, 0.95);
    if (opts.lit) sp.glow(x, y, shade(bg, 0.5), 0.4);
  }
  paintText(sp, text, 4, 2, fg, (opts.z || 30), opts.lit ? MAT.UNLIT : MAT.METAL, opts.lit ? opts.fg || '#ecebe2' : null, 0.6);
  if (opts.post) for (let y = h; y < h + 14; y++) { sp.set(w / 2, y, ramp(PAL.metal, 0.4), (opts.z || 30) - (y - h), MAT.METAL); }
  sp.anchor = { x: 0, y: sp.h };
  return sp;
}

// Generic building: footprint (w x d), height H; front facade generator with windows/door; flat roof.
export function building(w, d, H, opts = {}) {
  const sp = new Sprite(w, d + H);
  const wallPal = opts.wall || PAL.cream;
  const seed = opts.seed || 1;
  // roof (top) at z=H
  for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) {
    let c = ramp(opts.roof || EP.stone, 0.2 + fbm(x * 0.08, y * 0.08, seed) * 0.25);
    if (y === d - 1 || x === 0 || x === w - 1 || y === 0) c = ramp(opts.roof || EP.stone, 0.5);
    if (opts.snowRoof) c = ramp(EP.snow, 0.5 + fbm(x * 0.1, y * 0.1, seed) * 0.3);
    sp.set(x, y, c, H, opts.snowRoof ? MAT.SNOW : MAT.WET, 0, 0);
  }
  const wins = opts.windows || [];
  const doors = opts.doors || [];
  for (let v = 0; v < H; v++) for (let x = 0; x < w; x++) {
    const z = H - v - 0.5;
    let c, m = MAT.MATTE, glow = null;
    const brick = opts.brick;
    if (brick) {
      const row = Math.floor(z / 3), off = row % 2 ? 3 : 0;
      c = ramp(wallPal, 0.35 + hash2(Math.floor((x + off) / 6), row, seed) * 0.25);
      if (Math.floor(z) % 3 === 0 || (x + off) % 6 === 0) c = ramp(wallPal, 0.1);
    } else {
      c = ramp(wallPal, 0.4 + (fbm(x * 0.05, z * 0.1, seed) - 0.5) * 0.3);
      if (x % 24 === 0) c = ramp(wallPal, 0.2);
    }
    if (z > H - 3) c = ramp(opts.trim || PAL.livery, 0.35);
    if (z < 2) c = ramp(EP.stone, 0.25);
    for (const wd of wins) {
      if (x >= wd.x && x < wd.x + wd.w && z >= wd.z && z < wd.z + wd.h) {
        const u = x - wd.x, vz = z - wd.z;
        if (u === 0 || u === wd.w - 1 || vz < 1 || vz >= wd.h - 1) { c = ramp(opts.trim || PAL.livery, 0.25); m = MAT.METAL; }
        else if (wd.lit) { c = mix(C(wd.col || '#ffd08a'), C('#c07a3a'), 1 - vz / wd.h); glow = wd.col || '#ffbe6a'; m = MAT.GLASS; if (u === Math.floor(wd.w / 2)) c = ramp(opts.trim || PAL.livery, 0.25); }
        else { c = mix(C('#101820'), C('#1c2a36'), vz / wd.h); m = MAT.GLASS; if (u === Math.floor(wd.w / 2)) c = ramp(opts.trim || PAL.livery, 0.25); }
      }
    }
    for (const dr of doors) {
      if (x >= dr.x && x < dr.x + dr.w && z < dr.h) {
        const u = x - dr.x;
        c = dr.open ? C('#0a0806') : ramp(PAL.wood, 0.35 + (u === 0 || u === dr.w - 1 ? -0.2 : 0));
        if (dr.lit) { c = mix(C('#ffd08a'), C('#a06a3a'), 1 - z / dr.h); glow = '#ffb860'; }
        if (u === 0 || u === dr.w - 1 || z > dr.h - 1) c = ramp(opts.trim || PAL.livery, 0.2);
      }
    }
    sp.set(x, d + v, c, z, m, 0, 0.95);
    if (glow) sp.glow(x, d + v, glow, 0.85);
  }
  if (opts.sign) paintText(sp, opts.sign, Math.floor((w - measure(opts.sign)) / 2), d + 2, C(opts.signCol || '#f0e6c8'), H - 3, MAT.UNLIT, opts.signCol || '#f0d8a0', 0.7);
  sp.anchor = { x: 0, y: d + H };
  return sp;
}

export function canopyRoof(w, d, seed) {
  // glazed platform canopy: steel ribs and edge beams, translucent rain-streaked glass panes
  const sp = new Sprite(w, d + 3);
  for (let y = 0; y < d + 3; y++) for (let x = 0; x < w; x++) {
    if (y >= d) { sp.set(x, y, ramp(PAL.livery, 0.25 - (y - d) * 0.06), 46, MAT.METAL, 0, 0.95); continue; } // fascia
    const rib = x % 24 < 2, beam = y < 2 || (y > d / 2 - 1 && y < d / 2 + 1), purlin = y % 14 === 0;
    if (rib || beam) { sp.set(x, y, ramp(PAL.metal, rib ? 0.34 + (x % 24) * 0.08 : 0.4), 46, MAT.METAL, 0, -0.2); continue; }
    if (purlin) { sp.set(x, y, ramp(PAL.metal, 0.3), 46, MAT.METAL, 0, 0, 200); continue; }
    // glass: faint cool tint, occasional rain streaks and dirt toward the edges
    const streak = hash2(x, Math.floor(y / 5), seed) > 0.93;
    const dirt = fbm(x * 0.08, y * 0.08, seed) * 0.6 + (y > d - 8 ? 0.3 : 0);
    const a = streak ? 105 : Math.round(34 + dirt * 46);
    sp.set(x, y, streak ? C('#b8c8d8') : mix(C('#5a6a7a'), C('#6a6250'), dirt), 46, MAT.GLASS, 0, 0, a);
  }
  sp.anchor = { x: 0, y: d + 46 };
  return sp;
}

export function fence(len = 32, snow = false) {
  const sp = new Sprite(len, 12);
  for (let x = 0; x < len; x++) {
    const post = x % 16 < 2;
    for (let y = 0; y < 12; y++) {
      const z = 12 - y;
      if (post || y === 2 || y === 6) sp.set(x, y, post ? ramp(PAL.metal, 0.4 + (x % 16) * 0.1) : ramp(PAL.metal, 0.5), z, MAT.METAL, 0, 0.8);
      if (snow && (y === 1 || y === 5) && hash2(x, y, 3) > 0.4) sp.set(x, y, ramp(EP.snow, 0.8), z, MAT.SNOW);
    }
  }
  return sp;
}

export function pole() {
  const h = 54;
  const sp = new Sprite(14, h);
  for (let y = 0; y < h; y++) { sp.set(6, y, ramp(EP.bark, 0.8), h - y, MAT.WOOD, -0.3, 0.6); sp.set(7, y, ramp(EP.bark, 0.4), h - y, MAT.WOOD, 0.3, 0.6); }
  for (let x = 0; x < 14; x++) { sp.set(x, 4, ramp(EP.bark, 0.6), h - 4, MAT.WOOD); if (x % 5 === 1) sp.set(x, 3, C('#b8c0c0'), h - 3, MAT.METAL); }
  sp.anchor = { x: 7, y: h };
  return sp;
}

export function signalPost(state = 'red') {
  const h = 40;
  const sp = new Sprite(8, h);
  for (let y = 10; y < h; y++) { sp.set(3, y, ramp(PAL.metal, 0.45), h - y, MAT.METAL); sp.set(4, y, ramp(PAL.metal, 0.25), h - y, MAT.METAL); }
  for (let y = 0; y < 11; y++) for (let x = 1; x < 7; x++) sp.set(x, y, ramp(PAL.metal, 0.12), h - y, MAT.METAL, 0, 0.9);
  const lamp = (yy, col, on) => { for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) { sp.set(3 + dx, yy + dy, on ? C(col) : shade(C(col), 0.25), h - yy, MAT.UNLIT); if (on) sp.glow(3 + dx, yy + dy, col, 1.3); } };
  lamp(2, '#ff4a3a', state === 'red');
  lamp(6, '#5aff9a', state === 'green');
  sp.anchor = { x: 4, y: h };
  return sp;
}

export function shed(w, d, H, opts) { return building(w, d, H, opts); }

// Waiting-room interior floor + small furniture are composed from tiles & props in the location builders.
export function crate(seed) {
  const sp = new Sprite(12, 20);
  sp.box(0, 0, 12, 8, 12, (u, v) => (u === 0 || v === 0 || u === 11 || v === 7 ? ramp(PAL.woodLight, 0.3) : ramp(PAL.woodLight, 0.5)), (u, v) => ((u + v) % 6 === 0 || u === 0 || u === 11 ? ramp(PAL.woodLight, 0.25) : ramp(PAL.woodLight, 0.42)), MAT.WOOD);
  sp.anchor = { x: 0, y: 20 };
  return sp;
}
export function barrel() {
  const sp = new Sprite(10, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 10; x++) {
    const top = y < 5;
    if (top) { const d = ((x - 4.5) / 5) ** 2 + ((y - 2.5) / 2.5) ** 2; if (d > 1) continue; sp.set(x, y, ramp(EP.rust, 0.4 + (1 - d) * 0.3), 12, MAT.METAL); }
    else { if (x === 0 || x === 9) continue; sp.set(x, y, ramp(EP.rust, 0.3 + (x < 4 ? 0.2 : 0) + (y % 5 === 0 ? -0.15 : 0)), 16 - y, MAT.METAL, (x - 4.5) / 5, 0.7); }
  }
  sp.anchor = { x: 0, y: 16 };
  return sp;
}
export function mast(h = 60) {
  const sp = new Sprite(20, h + 2);
  for (let y = 0; y < h; y++) {
    const half = 2 + (y / h) * 7;
    for (let x = Math.floor(10 - half); x <= Math.ceil(10 + half); x++) {
      const edge = Math.abs(x - 10) >= half - 1;
      const cross = (y + Math.abs(x - 10) * 2) % 8 === 0;
      if (edge || cross) sp.set(x, y, ramp(PAL.metal, 0.35 + (x < 10 ? 0.1 : 0)), h - y, MAT.METAL);
    }
  }
  sp.set(10, 0, C('#ff3a2a'), h, MAT.UNLIT); sp.glow(10, 0, '#ff3a2a', 1.5);
  sp.anchor = { x: 10, y: h + 1 };
  return sp;
}
