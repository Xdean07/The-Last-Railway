// Original environment art: ground materials, foliage, trackside furniture, station architecture.
import { Sprite, MAT, C, shade, mix, ramp, mottle, hash2, fbm, vnoise } from './painter.js';
import { tfbm as tfbm32, tnoise } from '../core/rng.js';
const tfbm = (x, y, c, s, o = 3) => tfbm32(x, y, c, s, o, 64);
import { PAL } from './train_art.js';
import { paintText, measure } from '../ui/font.js';

export const EP = {
  grass: ['#16241a', '#1d2e1f', '#253a25', '#2f472c', '#3b5634', '#4b673e', '#5e7a4a'],
  moss: ['#26301a', '#323e20', '#3e4c28', '#4c5c30', '#5c6c3a'],
  needle: ['#2c2016', '#3a2a1c', '#4a3824', '#5c472d', '#705836'],
  soil: ['#1e1610', '#271d14', '#30241a', '#3b2d20', '#473727'],
  leaf: ['#5a3018', '#7a4220', '#985628', '#b06c34'],
  ballast: ['#24231f', '#2f2d29', '#3b3833', '#48443e', '#57524a', '#686259'],
  stone: ['#2a2826', '#363330', '#43403c', '#524e48', '#625d55', '#757066'],
  asphalt: ['#1c1e22', '#23252a', '#2a2d32', '#33363c', '#3e4148', '#4c5058'],
  snow: ['#5a6678', '#76849a', '#94a2b8', '#b4c0d2', '#d4dce8', '#eef2f8'],
  pine: ['#08130e', '#0e1d15', '#14281c', '#1c3524', '#26442d', '#335637', '#426a43', '#557e52'],
  bark: ['#1a120c', '#2a1c12', '#3a281a', '#4a3422'],
  rust: ['#3a1e12', '#5a2e18', '#7a4222', '#9a5a2e'],
  olive: ['#2a2c1a', '#3a3c24', '#4c4e2e', '#60623a'],
  tealDark: ['#0a1416', '#0f1e22', '#16292e', '#1e3840', '#294a54'],
  roofTile: ['#24181a', '#311f20', '#3f2826', '#4e322e', '#5f3e38', '#724c44'],
  slate: ['#1c2028', '#252a33', '#2f3540', '#3a414e', '#474f5e', '#58616f'],
  tin: ['#262a2e', '#30353a', '#3b4147', '#474e55', '#565e66', '#6a737b'],
};

function tile(w, h, fn, mat, name) { const sp = new Sprite(w, h, name); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const r = fn(x, y); if (r) sp.set(x, y, r, r.h ?? 0, r.m ?? mat, r.nx || 0, r.ny || 0); } return sp; }

function edgeFade(x, y) { const d = Math.min(x, y, 63 - x, 63 - y); return d < 8 ? (8 - d) * 0.05 : 0; }

// ---------------------------------------------------------------------------------------------
// Ground tiles. Each 64x64 tile is seamless and, because neighbouring 64px cells pick variants at random,
// every variant must also join every other variant. So low-frequency structure is either shared by all
// variants or masked to the tile interior (`inner`), and decals (roots, leaves, puddles, cracks) are placed
// fully inside a margin. Pixel-level texture is free to differ.
export const GT = 64;
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const inner = (x, y, m = 10) => sstep(0, m, Math.min(x, y, 63 - x, 63 - y));
const wrap = (v) => ((v % 64) + 64) % 64;

// paint buffer for a tile: colour + material + normal + height per pixel
class TB {
  constructor(w = 64, h = 64) { this.w = w; this.h = h; this.c = new Array(w * h); this.m = new Int8Array(w * h); this.nx = new Float32Array(w * h); this.ny = new Float32Array(w * h); this.z = new Float32Array(w * h); }
  set(x, y, c, m, nx = 0, ny = 0, z = 0) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = y * this.w + x; this.c[i] = c; if (m !== undefined && m !== null) this.m[i] = m; this.nx[i] = nx; this.ny[i] = ny; this.z[i] = z; }
  get(x, y) { return this.c[y * this.w + x]; }
  tint(x, y, fn) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = y * this.w + x; this.c[i] = fn(this.c[i]); }
  sprite(name) { const sp = new Sprite(this.w, this.h, name); for (let i = 0; i < this.w * this.h; i++) if (this.c[i]) sp.set(i % this.w, (i / this.w) | 0, this.c[i], this.z[i], this.m[i], this.nx[i], this.ny[i]); return sp; }
}
// small deterministic RNG for decal placement
function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// periodic Worley cells (stones). size = cell px, period px. Returns nearest/second distance + cell id + offset.
function worley(x, y, size, period, seed) {
  const n = period / size, cx = Math.floor(x / size), cy = Math.floor(y / size);
  let d1 = 1e9, d2 = 1e9, id = 0, ox = 0, oy = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const gx = cx + i, gy = cy + j, wx = ((gx % n) + n) % n, wy = ((gy % n) + n) % n;
    const px = (gx + 0.15 + hash2(wx, wy, seed) * 0.7) * size, py = (gy + 0.15 + hash2(wx, wy, seed + 1) * 0.7) * size;
    const d = Math.hypot(x + 0.5 - px, y + 0.5 - py);
    if (d < d1) { d2 = d1; d1 = d; id = wy * n + wx; ox = x + 0.5 - px; oy = y + 0.5 - py; } else if (d < d2) d2 = d;
  }
  return { d1, d2, id, ox, oy };
}

// stones (ballast / gravel): rounded pebbles lit from the upper left with dark crevices
function stones(tb, pal, seed, v, opts = {}) {
  const size = opts.size || 3.2, period = opts.period || 64, wetK = opts.wet ?? 0.35;
  for (let y = 0; y < tb.h; y++) for (let x = 0; x < tb.w; x++) {
    const w = worley(x, y, size, period, seed);
    const edge = w.d2 - w.d1;
    const tone = hash2(w.id, 3, seed);
    const varTone = hash2(w.id, 5 + v, seed) * inner(x, y, 6) * 0.12; // variant tint only away from the seams
    const lit = (-w.ox - w.oy) / (size * 0.9);
    let t = 0.3 + tone * 0.3 + lit * 0.14 + varTone + (tfbm32(x, y, 2, seed + 40, 3, period) - 0.5) * 0.16;
    if (edge < 0.9) t = 0.04 + edge * 0.08;
    let c = ramp(pal, t);
    if (edge >= 0.9 && lit > 0.45 && hash2(x, y, seed + v) > 0.55) c = shade(c, 1.12);
    const wet = edge >= 0.9 && hash2(w.id, 9, seed) < wetK;
    tb.set(x, y, c, edge < 0.9 ? MAT.MATTE : wet ? MAT.WET : MAT.MATTE, Math.max(-0.6, Math.min(0.6, w.ox / size)), Math.max(-0.6, Math.min(0.6, w.oy / size)) * 0.6 + 0.2, edge < 0.9 ? 0 : 0.6);
  }
}

// a soft irregular puddle with a lighter rim, placed inside the tile margin
function puddle(tb, R, base, rimCol, waterCol) {
  const cx = 16 + R() * 32, cy = 16 + R() * 32, rx = 6 + R() * 7, ry = 3 + R() * 4, s = Math.floor(R() * 1000);
  for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++) for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
    const d = Math.hypot((x - cx) / rx, (y - cy) / ry) + (vnoise(x * 0.35, y * 0.35, s) - 0.5) * 0.45;
    if (d < 0.86) tb.set(x, y, mix(tb.get(x, y) || base, waterCol, 0.28 + (1 - d) * 0.12), MAT.WATER, 0, 0, 0);
    else if (d < 1.0) tb.set(x, y, mix(tb.get(x, y) || base, rimCol, 0.3), MAT.WET, 0, -0.3, 0);
  }
}

// a meandering crack (asphalt / concrete)
function crack(tb, R, dark, light, len = 18) {
  let x = 8 + R() * 48, y = 8 + R() * 48, a = R() * Math.PI * 2;
  for (let i = 0; i < len; i++) {
    if (x < 3 || y < 3 || x > 60 || y > 60) break;
    tb.tint(x, y, (c) => mix(c, dark, 0.7)); tb.tint(x, y + 1, (c) => mix(c, light, 0.25));
    a += (R() - 0.5) * 0.9; x += Math.cos(a); y += Math.sin(a);
    if (R() < 0.08) { let bx = x, by = y, ba = a + (R() < 0.5 ? 1 : -1); for (let k = 0; k < 5; k++) { bx += Math.cos(ba); by += Math.sin(ba); if (bx < 3 || by < 3 || bx > 60 || by > 60) break; tb.tint(bx, by, (c) => mix(c, dark, 0.5)); } }
  }
}

// a tuft of grass blades rooted at (x, y)
function tuft(tb, R, x, y, pal, n = 5) {
  for (let k = 0; k < n; k++) {
    const bx = x + Math.round((R() - 0.5) * 4), len = 2 + Math.floor(R() * 3), lean = R() < 0.3 ? -1 : R() > 0.7 ? 1 : 0;
    for (let j = 0; j < len; j++) { const t = j / len; tb.set(bx + (j === len - 1 ? lean : 0), y - j, ramp(pal, 0.45 + t * 0.5 + R() * 0.08), MAT.FOLIAGE, lean * 0.3 - 0.2, 0.1, 1 + j * 0.6); }
  }
}

export function groundTiles(atlas) {
  const T = GT;
  const kept = {};
  const keepT = (fam, v, tb) => { if (v === 0) kept[fam] = tb; return tb; };
  for (let v = 0; v < 4; v++) {
    const s = 100 + v * 13;

    // ---- ballast: rounded wet stones, warm grey, crevices ----
    { const tb = new TB(); stones(tb, EP.ballast, 211, v); atlas.add(`t.ballast.${v}`, keepT('ballast', v, tb).sprite()); }

    // ---- grass (verges, suburb, fields): dense short blades, low-contrast patches, a few flowers ----
    {
      const tb = new TB(), R = rng(s * 7 + 1);
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        const n = tfbm(x, y, 2, 300) * 0.6 + tfbm(x, y, 4, 301 + v) * 0.4 * inner(x, y) + tfbm(x, y, 4, 301) * 0.4 * (1 - inner(x, y));
        let t = 0.32 + (n - 0.5) * 0.3;
        const b = hash2(x, y, s);
        if (b > 0.86) t += 0.18 * (y % 2 ? 1 : 0.6); else if (b < 0.1) t -= 0.12;
        if (hash2(x, y + 1, s) > 0.86 && y % 2 === 0) t += 0.1; // two-pixel blades
        tb.set(x, y, ramp(EP.grass, t), MAT.FOLIAGE, (hash2(x, y, s + 3) - 0.5) * 0.5, 0.35 + (b > 0.86 ? -0.2 : 0), b > 0.86 ? 1 : 0.3);
      }
      for (let k = 0; k < 7; k++) tuft(tb, R, 6 + R() * 52, 8 + R() * 50, EP.grass, 5 + Math.floor(R() * 4));
      for (let k = 0; k < (v === 2 ? 5 : 2); k++) { const x = 5 + R() * 54, y = 5 + R() * 54; tb.set(x, y, C(R() < 0.5 ? '#d8d4b8' : '#c8b45a'), MAT.FOLIAGE, 0, 0.2, 1.5); }
      if (v === 1) for (let y = 20; y < 44; y++) for (let x = 18; x < 46; x++) { const d = Math.hypot((x - 32) / 14, (y - 32) / 10) + (vnoise(x * 0.3, y * 0.3, 9) - 0.5) * 0.5; if (d < 0.8) tb.tint(x, y, (c) => mix(c, ramp(EP.soil, 0.55 + hash2(x, y, 4) * 0.2), 0.45 * (0.8 - d) / 0.8 + 0.15)); }
      atlas.add(`t.grass.${v}`, keepT('grass', v, tb).sprite());
    }

    // ---- forest floor: needle litter over dark soil, moss patches, roots, fallen leaves, tufts ----
    {
      const tb = new TB(), R = rng(s * 11 + 5);
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        // shared low-contrast litter field (joins any variant); variety comes from decals below
        const n = tfbm(x, y, 2, 410) * 0.5 + tfbm(x, y, 4, 415) * 0.5;
        let c = mix(ramp(EP.soil, 0.5 + (hash2(x, y, s) - 0.5) * 0.45), ramp(EP.needle, 0.32 + (hash2(x, y, s + 1) - 0.5) * 0.5), 0.35 + (n - 0.5) * 0.5);
        // toned toward brown-grey leaf litter, with small-scale damp and dry variation so a patch isn't one flat red
        const m2 = tfbm(x, y, 8, 420);
        c = shade(mix(c, ramp(EP.stone, 0.32 + (m2 - 0.5) * 0.3), 0.52), 0.9 + (m2 - 0.5) * 0.35);
        tb.set(x, y, c, MAT.FOLIAGE, (hash2(x, y, s + 4) - 0.5) * 0.4, 0.35, 0.2);
      }
      // moss patches: soft irregular blobs, fully inside the tile
      for (let k = 0; k < (v % 2) + (v === 2 ? 1 : 0); k++) {
        const cx = 14 + R() * 36, cy = 14 + R() * 36, rx = 3 + R() * 5, ry = 2.5 + R() * 4, ms = Math.floor(R() * 999);
        for (let y = Math.floor(cy - ry - 3); y <= cy + ry + 3; y++) for (let x = Math.floor(cx - rx - 3); x <= cx + rx + 3; x++) {
          const d = Math.hypot((x - cx) / rx, (y - cy) / ry) + (vnoise(x * 0.4, y * 0.4, ms) - 0.5) * 0.7;
          if (d < 1 && x > 1 && y > 1 && x < 62 && y < 62) tb.set(x, y, mix(tb.get(x, y), ramp(EP.moss, 0.16 + hash2(x, y, s + 2) * 0.32 + (1 - d) * 0.1), Math.min(0.6, (1 - d) * 1.6)), MAT.FOLIAGE, (hash2(x, y, s + 5) - 0.5) * 0.4, 0.25, 0.5);
        }
      }
      // needle strokes: short 2-3px straight lines in four directions
      const dirs = [[1, 0], [1, 1], [0, 1], [1, -1]];
      for (let k = 0; k < 170; k++) {
        const [dx, dy] = dirs[Math.floor(R() * 4)], x = 2 + R() * 58, y = 2 + R() * 58, len = 2 + Math.floor(R() * 2), light = R() < 0.5;
        for (let j = 0; j < len; j++) tb.set(x + dx * j, y + dy * j, light ? mix(tb.get(Math.round(x + dx * j), Math.round(y + dy * j)), ramp(EP.needle, 0.8 + R() * 0.2), 0.6) : ramp(EP.soil, 0.1), MAT.FOLIAGE, -0.2, light ? 0.15 : 0.4, 0.4);
      }
      // roots: a meandering raised line with a lit upper edge
      for (let k = 0; k < (v % 2 ? 2 : 1); k++) {
        let x = 8 + R() * 48, y = 10 + R() * 44, a = R() * Math.PI * 2;
        const len = 14 + R() * 16;
        for (let j = 0; j < len; j++) {
          if (x < 3 || y < 3 || x > 60 || y > 60) break;
          tb.set(x, y, ramp(EP.bark, 0.55 + R() * 0.2), MAT.WOOD, 0, 0.6, 1.5); tb.set(x, y - 1, ramp(EP.bark, 1), MAT.WOOD, 0, -0.1, 1.8); tb.tint(x, y + 1, (c) => shade(c, 0.7));
          a += (R() - 0.5) * 0.6; x += Math.cos(a); y += Math.sin(a) * 0.6;
        }
      }
      // fallen leaves and cones
      for (let k = 0; k < 7 + v * 2; k++) { const x = 4 + R() * 56, y = 4 + R() * 56, c = ramp(EP.leaf, R()); tb.set(x, y, c, MAT.FOLIAGE, -0.2, 0.2, 0.5); tb.set(x + 1, y, shade(c, 0.8), MAT.FOLIAGE, 0.2, 0.3, 0.5); if (R() < 0.5) tb.set(x, y + 1, shade(c, 0.7), MAT.FOLIAGE, 0, 0.5, 0.3); }
      for (let k = 0; k < 2; k++) { const x = 5 + R() * 54, y = 5 + R() * 54; tb.set(x, y, ramp(EP.bark, 0.9), MAT.WOOD, -0.3, 0.1, 1); tb.set(x + 1, y, ramp(EP.bark, 0.6), MAT.WOOD, 0.3, 0.3, 1); tb.set(x, y + 1, ramp(EP.bark, 0.4), MAT.WOOD, 0, 0.6, 0.8); tb.set(x + 1, y + 1, ramp(EP.bark, 0.2), MAT.WOOD, 0.3, 0.6, 0.6); }
      // small pebbles and grass tufts
      for (let k = 0; k < 4; k++) { const x = 4 + R() * 56, y = 4 + R() * 56; tb.set(x, y, ramp(EP.stone, 0.7), MAT.WET, -0.3, 0.1, 0.8); tb.set(x + 1, y, ramp(EP.stone, 0.4), MAT.WET, 0.3, 0.3, 0.6); }
      for (let k = 0; k < 2 + (v === 3 ? 3 : 0); k++) tuft(tb, R, 6 + R() * 52, 9 + R() * 50, EP.moss, 4 + Math.floor(R() * 3));
      atlas.add(`t.forest.${v}`, keepT('forest', v, tb).sprite());
    }

    // ---- platform: bevelled wet stone slabs, worn centres, subtle puddles with a lighter rim ----
    {
      const tb = new TB(), R = rng(s * 13 + 9);
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        // 32 x 16 flagstones in a running bond: quieter than a square grid, with soft joints so the platform
        // reads as one wet floor under the lamps rather than a wall of tiles
        const row = Math.floor(y / 16), off = row % 2 ? 16 : 0, sx = Math.floor((x + off) / 32) % 2;
        const u = (x + off) % 32, w = y % 16;
        const slab = hash2(sx, row, 77); // shared by every variant so slabs crossing tile edges match
        let t = 0.24 + slab * 0.14 + (tfbm(x, y, 4, 500) - 0.5) * 0.16 + (hash2(x, y, s) - 0.5) * 0.06;
        t += (tfbm(x, y, 2, 510 + v) - 0.5) * 0.1 * inner(x, y);
        let ny = 0.05, z = 0.3;
        if (w === 0 || u === 0) { t = 0.14; z = 0; }
        else if (w === 1) { t += 0.05; ny = -0.3; }
        else if (w === 15 || u === 31) { t -= 0.04; ny = 0.4; }
        const c = ramp(EP.stone, t);
        tb.set(x, y, c, MAT.WET, u === 1 ? -0.3 : u === 15 ? 0.3 : 0, ny, z);
      }
      for (let k = 0; k < 6; k++) { const x = 6 + R() * 52, y = 6 + R() * 52; tb.tint(x, y, (c) => shade(c, 1.18)); }
      if (v === 1 || v === 3) puddle(tb, R, ramp(EP.stone, 0.4), ramp(EP.stone, 0.7), C('#1a2028'));
      if (v === 2) crack(tb, R, ramp(EP.stone, 0.05), ramp(EP.stone, 0.7), 12);
      atlas.add(`t.platform.${v}`, tb.sprite());
    }

    // ---- asphalt: fine aggregate, cracks, patched repairs, shallow puddles ----
    {
      const tb = new TB(), R = rng(s * 17 + 3);
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        let t = 0.34 + (tfbm(x, y, 3, 600) - 0.5) * 0.12 + (tfbm(x, y, 3, 610 + v) - 0.5) * 0.1 * inner(x, y);
        const h = hash2(x, y, s);
        if (h > 0.92) t += 0.22; else if (h > 0.8) t += 0.08; else if (h < 0.06) t -= 0.12;
        tb.set(x, y, ramp(EP.asphalt, t), MAT.WET, 0, 0, 0);
      }
      if (v === 0) { const x0 = 14 + Math.floor(R() * 16), y0 = 12 + Math.floor(R() * 16), w = 16 + Math.floor(R() * 12), h = 10 + Math.floor(R() * 10); for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) tb.tint(x, y, (c) => (y === y0 || x === x0 ? mix(c, ramp(EP.asphalt, 0.05), 0.6) : shade(c, 0.88))); }
      crack(tb, R, ramp(EP.asphalt, 0.02), ramp(EP.asphalt, 0.8), 14 + Math.floor(R() * 10));
      if (v === 2) crack(tb, R, ramp(EP.asphalt, 0.02), ramp(EP.asphalt, 0.8), 10);
      if (v === 1 || v === 3) puddle(tb, R, ramp(EP.asphalt, 0.3), ramp(EP.asphalt, 0.75), C('#141a22'));
      atlas.add(`t.asphalt.${v}`, tb.sprite());
    }

    // ---- snow: soft drifts shaded from a height field, sparkles, a few twigs poking through ----
    {
      const tb = new TB(), R = rng(s * 19 + 7);
      const hf = (x, y) => tfbm(wrap(x), wrap(y), 2, 700, 3) * 0.8 + tfbm(wrap(x), wrap(y), 4, 710, 2) * 0.2;
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        const gx = (hf(x + 1, y) - hf(x - 1, y)) * 3, gy = (hf(x, y + 1) - hf(x, y - 1)) * 3;
        let t = 0.62 + (hf(x, y) - 0.5) * 0.22 - gx * 0.22 - gy * 0.3 + (hash2(x, y, s + 1) - 0.5) * 0.03;
        // wind ripples (sastrugi) in patches: low ridges across the wind with a soft windward slope and a sharp
        // lee edge, wavering; integer ridge counts per tile keep them seamless
        // the ridge field is shared by all variants (so ripples run on across tile borders), set diagonal to the
        // wind and warped; each variant adds its own patchiness, faded out toward the tile's edges, so neighbouring
        // tiles don't repeat in columns
        const ew = Math.min(1, Math.min(x, T - 1 - x, y, T - 1 - y) / 14);
        const patch = tfbm(wrap(x), wrap(y), 2, 720, 2) * 0.3 + 0.28 + (tfbm(wrap(x), wrap(y), 3, 750 + v * 3, 2) - 0.5) * 1.6 * ew;
        const ph = (x * 5 + y * 4) / T + (tfbm(wrap(x), wrap(y), 2, 730, 2) - 0.5) * 1.3 + (tfbm(wrap(x), wrap(y), 4, 740, 2) - 0.5) * 0.8;
        const saw = ph - Math.floor(ph), rip = Math.max(0, Math.min(1, (patch - 0.47) * 4));
        let rx = 0;
        if (rip > 0) { const lee = saw > 0.86; t += rip * (lee ? -0.07 : (saw - 0.43) * 0.08); rx = rip * (lee ? 0.5 : -0.15); }
        const h = hash2(x, y, s);
        if (h > 0.992) t = 0.98;
        tb.set(x, y, ramp(EP.snow, t), MAT.SNOW, -gx + rx, 0.2 - gy, hf(x, y) * 2);
      }
      for (let k = 0; k < (v === 1 ? 1 : 0); k++) { const x = 6 + R() * 52, y = 8 + R() * 50; for (let j = 0; j < 2 + R() * 2; j++) tb.set(x + (j > 1 ? 1 : 0), y - j, ramp(EP.bark, 0.5 + j * 0.2), MAT.WOOD, 0, 0.3, 1 + j); }   // a rare twig: many read as dirt specks
      for (let k = 0; k < 3; k++) { const x = 6 + R() * 52, y = 6 + R() * 52; tb.tint(x, y, (c) => shade(c, 0.86)); tb.tint(x + 1, y, (c) => shade(c, 0.9)); }
      atlas.add(`t.snow.${v}`, keepT('snow', v, tb).sprite());
    }

    // ---- concrete yard: slabs with joints, cracks, rust and oil stains ----
    {
      const tb = new TB(), R = rng(s * 23 + 1);
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        let t = 0.4 + (tfbm(x, y, 2, 800) - 0.5) * 0.16 + (hash2(x, y, s) - 0.5) * 0.08 + (hash2(Math.floor(x / 32), Math.floor(y / 32), 81) - 0.5) * 0.08;
        let ny = 0;
        if (x % 32 === 0 || y % 32 === 0) t = 0.12; else if (x % 32 === 1 || y % 32 === 1) { t += 0.06; ny = -0.2; }
        let c = ramp(EP.stone, t);
        const rust = Math.max(0, tfbm(x, y, 4, 803 + v) - 0.62) * inner(x, y) * (v === 0 || v === 2 ? 1.4 : 0.5);
        c = mix(c, ramp(EP.rust, 0.45), rust);
        tb.set(x, y, c, MAT.MATTE, 0, ny, 0);
      }
      crack(tb, R, ramp(EP.stone, 0.05), ramp(EP.stone, 0.7), 12);
      if (v === 3) for (let y = 30; y < 48; y++) for (let x = 20; x < 44; x++) { const d = Math.hypot((x - 32) / 10, (y - 39) / 6) + (vnoise(x * 0.4, y * 0.4, 3) - 0.5) * 0.4; if (d < 1) tb.set(x, y, mix(tb.get(x, y), C('#14161a'), 0.35 * (1 - d)), MAT.WET); }
      atlas.add(`t.concrete.${v}`, tb.sprite());
    }

    // ---- concourse floor: polished stone in 32px slabs, two close tones in a quiet diagonal rhythm, a thin brass
    // inlay framing every 64px bay and soft veining. Reflective, so the lamp pools and boards carry the floor
    // (the old 16px blue/brown checkerboard fought every figure standing on it).
    atlas.add(`t.marble.${v}`, tile(T, T, (x, y) => {
      const bx = Math.floor(x / 32), by = Math.floor(y / 32), u = x % 32, w = y % 32;
      const alt = (bx + by) % 2;
      let c = alt ? C('#2c2a2a') : C('#332e28');
      const vein = Math.abs(Math.sin((x * 0.21 + y * 0.09) + tfbm(x, y, 2, 100 + alt) * 6));
      const vk = tfbm(x, y, 2, 108); if (vein < 0.05 && vk > 0.45) c = mix(c, C("#5a5248"), 0.35); else if (vein < 0.12 && vk > 0.5) c = mix(c, C("#463f37"), 0.2);
      c = shade(c, 0.9 + tfbm(x, y, 3, 104) * 0.2 + (hash2(x, y, s) - 0.5) * 0.04);
      if (x === 0 || y === 0) return Object.assign(C('#6a5530'), { m: MAT.METAL });    // brass inlay at the bay edge
      if (x === 1 || y === 1) c = shade(c, 0.7);
      if (u === 0 || w === 0) c = shade(c, 0.6);                                       // slab joint
      else if (u === 1 || w === 1) c = shade(c, 1.08);
      return c;
    }, MAT.WET));

    // ---- frozen ballast with drifted snow ----
    {
      const tb = new TB(); stones(tb, ['#343a43', '#3d444e', '#48505b', '#545d69', '#626c78', '#717b88'], 223, v, { wet: 0.1 });
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        const n = tfbm(x, y, 2, 170) * 0.65 + tfbm(x, y, 4, 175) * 0.35 + (tfbm(x, y, 4, 180 + v) - 0.5) * 0.2 * inner(x, y) + (hash2(x, y, s + 3) - 0.5) * 0.03;
        if (n > 0.34) { const k = sstep(0.34, 0.5, n); const c = ramp(EP.snow, 0.5 + (n - 0.5) * 0.6 + (hash2(x, y, s) > 0.98 ? 0.3 : 0)); tb.set(x, y, mix(tb.get(x, y), c, 0.35 + k * 0.65), MAT.SNOW, 0, 0.1, 0.5); }
      }
      atlas.add(`t.dirtsnow.${v}`, keepT('dirtsnow', v, tb).sprite());
    }

    atlas.add(`t.floorboard.${v}`, tile(T, T, (x, y) => {
      const row = Math.floor(y / 5);
      let c = ramp(PAL.wood, 0.3 + hash2(row, 2, s) * 0.2 + (fbm(x * 0.1, row, s) - 0.5) * 0.2);
      if (y % 5 === 4) c = ramp(PAL.wood, 0.1);
      return c;
    }, MAT.WOOD));
  }

  // ---- ground blends: organic edges where one natural ground meets another ----
  // collectGround samples the ground at the four corners of each 32px cell. Where they differ it lays the lower
  // family's tile and, over it, each higher family through one of these masks (marching squares: one per corner
  // pattern). The mask is a field built from the covered corners plus noise; the noise is a function of the pixel's
  // place in the 64px tile, like the textures, so contours meet across cell edges and blobs read as drifts and
  // creeping verges instead of 32px steps. The pixels just inside the contour are shaded as a soft contact line.
  for (const fam in kept) {
    const src = kept[fam], seed = 940 + fam.length * 13;
    for (let cs = 1; cs < 15; cs++) {
      const tl = cs & 1, tr = (cs >> 1) & 1, bl = (cs >> 2) & 1, br = (cs >> 3) & 1;
      const out = new TB();
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        const u = ((x % 32) + 0.5) / 32, w = ((y % 32) + 0.5) / 32;
        // a cone from each covered corner (0.5 at the edge midpoints, so neighbouring cells agree on every edge):
        // single corners become rounded lobes and diagonal pairs a soft waist, never a pointed diamond
        const cone = (on, cx, cy) => on ? Math.max(0, 1 - Math.hypot(u - cx, w - cy)) : 0;
        // the noise stays inside +-0.45: never enough to show a pixel where no corner is covered or hide one in a
        // fully covered cell, so a blended cell always meets its plain neighbours without a seam
        const nz = Math.max(-0.45, Math.min(0.45, (tfbm(x, y, 2, seed, 3) - 0.5) * 1.5 + (tfbm(x, y, 8, seed + 5, 2) - 0.5) * 0.3 + (hash2(x, y, seed + 1) - 0.5) * 0.06));
        const f = cone(tl, 0, 0) + cone(tr, 1, 0) + cone(bl, 0, 1) + cone(br, 1, 1) + nz;
        if (f < 0.5) continue;
        const i = y * T + x;
        let c = src.c[i]; if (!c) continue;
        if (f < 0.56) c = shade(c, fam === 'snow' ? 0.86 : 0.78);
        out.set(x, y, c, src.m[i], src.nx[i], src.ny[i], src.z[i]);
      }
      atlas.add(`t.bl.${fam}.${cs}`, out.sprite());
    }
  }

  // track strip: sleepers + two rails; 32 wide x 26 tall (rails at y=7 and y=18)
  for (const snow of [0, 1]) {
    const tb = new TB(32, 26);
    stones(tb, snow ? ['#262a30', '#30353c', '#3b4149', '#474e57', '#565e68', '#666f7a'] : EP.ballast, 233, 0, { size: 3.2, period: 32, wet: snow ? 0.1 : 0.4 });
    for (let y = 0; y < 26; y++) for (let x = 0; x < 32; x++) {
      const u = x % 8;
      const sleeper = u < 5 && y >= 3 && y <= 22;
      if (sleeper) {
        const sid = Math.floor(x / 8);
        let t = 0.16 + hash2(sid, 1, 5) * 0.08 + (hash2(x, y, 6) - 0.5) * 0.04;
        if (u === 0) t += 0.08; if (u === 4) t -= 0.08; if (y === 3) t += 0.06; if (y === 22) t -= 0.06;
        if (u === 2 && hash2(sid, y >> 2, 7) > 0.6) t -= 0.06; // grain / checks
        let c = ramp(PAL.wood, t), m = MAT.WOOD;
        if (snow && y !== 7 && y !== 18 && (u > 0 && u < 4 || hash2(x, y, 9) > 0.5) && hash2(sid, y >> 1, 11) > 0.2) { c = ramp(EP.snow, 0.5 + (u === 1 ? 0.12 : 0) + hash2(x, y, 10) * 0.08); m = MAT.SNOW; }
        tb.set(x, y, c, m, u === 0 ? -0.3 : u === 4 ? 0.3 : 0, y === 3 ? -0.3 : 0.1, 1);
        // tie plates + bolts under each rail
        if ((y >= 5 && y <= 9) || (y >= 16 && y <= 20)) { const bolt = (y === 5 || y === 9 || y === 16 || y === 20) && (u === 1 || u === 3); tb.set(x, y, ramp(PAL.metal, bolt ? 0.55 : 0.18), MAT.METAL, 0, 0.2, 1.2); }
      }
      if (snow && !sleeper && y !== 7 && y !== 18 && y !== 8 && y !== 19) { const n = tfbm32(x, y, 2, 333, 2, 32); if (n + (hash2(x, y, 12) - 0.5) * 0.2 > 0.42) tb.set(x, y, ramp(EP.snow, 0.45 + n * 0.25), MAT.SNOW, 0, 0.1, 0.4); }
      if (y === 7 || y === 18) tb.set(x, y, ramp(PAL.metal, 0.82 + (hash2(x, y, 2) > 0.8 ? 0.1 : 0)), MAT.METAL, 0, -0.4, 2);
      if (y === 8 || y === 19) tb.set(x, y, ramp(PAL.metal, 0.32), MAT.METAL, 0, 0.7, 1.5);
      if (y === 9 || y === 20) tb.tint(x, y, (c) => shade(c, 0.6));
    }
    atlas.add(`t.track${snow ? 'snow' : ''}`, tb.sprite());
    if (snow) {
      // half-covered snowy track, for where the rails pass from bare to snowy: the snow thins out toward one end
      // along a ragged, noisy line instead of stopping at the segment's edge
      for (const side of ['L', 'R']) {
        const out = new TB(32, 26);
        for (let y = 0; y < 26; y++) for (let x = 0; x < 32; x++) {
          const u = side === 'L' ? x : 31 - x;                      // distance from the snowy end
          const edge = 14 + (vnoise(3.5, y * 0.35, 51 + side.length) - 0.5) * 16 + (hash2(x, y, 52) - 0.5) * 6;
          if (u > edge) continue;
          const i = y * 32 + x; if (!tb.c[i]) continue;
          out.set(x, y, tb.c[i], tb.m[i], tb.nx[i], tb.ny[i], tb.z[i]);
        }
        atlas.add(`t.tracksnow.${side}`, out.sprite());
      }
    }
  }
  // platform edge: 32 x 10 (coping stone with bevel, yellow safety line, tactile strip, shadow)
  atlas.add('t.pedge', tile(32, 10, (x, y) => {
    if (y === 0) return Object.assign(ramp(EP.stone, 0.78), { ny: -0.4 });
    if (y <= 2) return ramp(EP.stone, 0.55 + (x % 16 === 0 ? -0.3 : 0) + (hash2(x, y, 3) - 0.5) * 0.06);
    if (y === 3 || y === 4) return C(x % 4 < 2 ? '#c8a43a' : '#b8942e');
    if (y >= 5 && y <= 7) return (x % 3 === 1 && y === 6) ? Object.assign(ramp(EP.stone, 0.62), { ny: -0.4, h: 0.4 }) : ramp(EP.stone, 0.38);
    return ramp(EP.stone, 0.18);
  }, MAT.WET));
  atlas.add('t.plip', tile(32, 4, (x, y) => ramp(EP.stone, 0.12 - y * 0.02 + 0.05), MAT.MATTE));
}

// Layered pine: drooping tiers lit from the upper left, dark undersides, moonlit branch tips so trees read
// against dark ground. Sprite w=34, h=h+6, anchor at the trunk base (cx, h+1).
const MOON_RIM = C('#9cb4d4');
export function pine(seed, h = 52, snow = false) {
  const w = 34;
  const sp = new Sprite(w, h + 6);
  const cx = w / 2;
  const trunkH = 7;
  const R = rng(seed * 31 + 7);
  // trunk with bark texture and root flare
  for (let y = h - trunkH - 2; y < h + 2; y++) for (let x = cx - 2; x < cx + 2; x++) {
    const flare = y >= h ? 1 : 0;
    const t = (x === cx - 2 ? 0.9 : x === cx - 1 ? 0.65 : x === cx ? 0.4 : 0.15) + (hash2(x, y, seed) > 0.7 ? -0.1 : 0);
    sp.set(x, y, ramp(EP.bark, t), h + 1 - y, MAT.WOOD, (x - cx + 0.5) * 0.4, 0.5);
    if (flare) { sp.set(cx - 3, y, ramp(EP.bark, 0.5), 1, MAT.WOOD, -0.5, 0.3); sp.set(cx + 2, y, ramp(EP.bark, 0.1), 1, MAT.WOOD, 0.5, 0.3); }
  }
  const tiers = h > 60 ? 6 : 5;
  const crownH = h - trunkH;
  const P = EP.pine;
  const put = (x, y, c, nx, ny) => { if (x < 0 || x >= w || y < 0) return; sp.set(x, y, c, Math.min(63, h + 1 - y), MAT.FOLIAGE, nx, ny); };
  // draw from the bottom tier up so upper tiers overlap lower ones
  for (let t = tiers - 1; t >= 0; t--) {
    const k = t / (tiers - 1);                                  // 0 top .. 1 bottom
    const ty = Math.floor(1 + k * (crownH - 12));               // tier top
    const th = Math.floor(9 + k * 5);                           // tier height
    const half = 3 + k * 12.5 + (hash2(t, 1, seed) - 0.5) * 1.5; // half-width at the tier's bottom
    const lean = (hash2(t, 2, seed) - 0.5) * 1.2;
    for (let y = 0; y < th; y++) {
      const yy = ty + y, f = y / (th - 1);
      const hw = half * (0.25 + 0.75 * Math.pow(f, 0.85));
      for (let x = Math.floor(cx - hw - 1); x <= Math.ceil(cx + hw + 1); x++) {
        const dx = (x + 0.5 - cx - lean * f) / hw;
        if (Math.abs(dx) > 1) continue;
        // scalloped, drooping bottom edge: branch tips hang lower at the sides
        const tipDrop = Math.abs(Math.sin((x + seed) * 1.3)) * 2 + Math.abs(dx) * 2;
        if (y > th - 1 - tipDrop * 0.5 && f > 0.75 && hash2(x, yy, seed) > 0.4 + (1 - Math.abs(dx)) * 0.3) continue;
        if (Math.abs(dx) > 0.82 && hash2(x, yy, seed + 1) > 0.6) continue; // ragged sides
        // lighting: upper-left lit, lower edge in the shadow of the needles, inner core dark
        let l = 0.45 - dx * 0.22 - f * 0.28 + (1 - k) * 0.1 + (hash2(x, yy, seed + 2) - 0.5) * 0.22;
        if (f > 0.82) l -= 0.25;
        if (y <= 1) l += 0.12;
        let c = ramp(P, Math.max(0, Math.min(1, l)));
        // moonlit branch tips along the upper-left slope
        const edgeL = Math.abs(dx) > 0.7 && dx < 0 && f > 0.25 && f < 0.85;
        if (edgeL && hash2(x, yy, seed + 3) > 0.45) c = ramp(P, 0.85 + hash2(x, yy, seed + 4) * 0.15);
        // needle clumps: small brighter dabs
        if (hash2(x, yy, seed + 5) > 0.93 && l > 0.3) c = ramp(P, Math.min(1, l + 0.25));
        if (snow) {
          const cap = f < 0.35 - Math.abs(dx) * 0.12 && hash2(x, yy, seed + 6) > 0.3;
          const ledge = f > 0.58 && f < 0.72 && Math.abs(dx) < 0.85 && hash2(x, yy, seed + 7) > 0.62;
          if (cap || ledge) c = mix(c, ramp(EP.snow, 0.42 + (0.2 - dx * 0.15)), cap ? 0.85 : 0.65);
        }
        put(x, yy, c, dx * 0.7, 0.15 + f * 0.5);
        // a faint cool moon-rim on the lit slope and the top of each tier: emissive and very low, so the crowns
        // separate from the dark forest floor even where no lamp reaches, without looking lit
        if (yy < h + 6 && (edgeL || (y === 0 && dx < 0.4)) && hash2(x, yy, seed + 8) > 0.35) sp.glow(x, yy, mix(c, MOON_RIM, 0.7), edgeL ? 0.18 : 0.1);
      }
    }
  }
  // tip
  put(cx - 1, 0, ramp(P, 0.7), -0.2, 0.1); if (snow) put(cx - 1, 0, ramp(EP.snow, 0.8), 0, 0.1);
  void R;
  sp.anchor = { x: cx, y: h + 1 };
  return sp;
}

// Leafy bush: a few overlapping round clumps, each lit from the upper left. 16x12, anchor (8, 12).
export function bush(seed, snow = false) {
  const sp = new Sprite(16, 12);
  const R = rng(seed * 13 + 3);
  const clumps = [[8, 7, 6.5, 4.8]];
  for (let k = 0; k < 3; k++) clumps.push([3.5 + R() * 9, 4.5 + R() * 3, 2.8 + R() * 1.8, 2.6 + R() * 1.4]);
  clumps.sort((a, b) => a[1] - b[1]);
  for (const [cx, cy, rx, ry] of clumps) for (let y = 0; y < 12; y++) for (let x = 0; x < 16; x++) {
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d = dx * dx + dy * dy;
    if (d > 1 || (d > 0.75 && hash2(x, y, seed + cx) > 0.55)) continue;
    let l = 0.42 - dx * 0.2 - dy * 0.25 + (hash2(x, y, seed) - 0.5) * 0.25;
    if (d > 0.6 && dy > 0.2) l -= 0.18;
    let c = ramp(EP.grass, Math.max(0.05, Math.min(1, l)));
    if (hash2(x, y, seed + 9) > 0.92 && l > 0.35) c = ramp(EP.grass, 0.95);
    if (snow && dy < -0.15 && hash2(x, y, seed + 1) > 0.25) c = ramp(EP.snow, 0.65 + (-dx) * 0.1);
    sp.set(x, y, c, 12 - y, MAT.FOLIAGE, dx * 0.6, 0.2 + dy * 0.4);
  }
  sp.anchor = { x: 8, y: 12 };
  return sp;
}

// Low fern: five or six arching fronds from one crown. Each frond is a thin dark rachis with bright leaflets on
// alternate sides, so it reads as feathery rather than a blob; lit from the upper left. 16x10, anchor (8, 10).
export function fern(seed) {
  const W = 16, H = 10, sp = new Sprite(W, H);
  const R = rng(seed * 17 + 11);
  const G = EP.grass;
  const n = 5 + (seed % 2);
  const fronds = [];
  for (let i = 0; i < n; i++) fronds.push(-1.35 + (i + 0.5) / n * 2.7 + (R() - 0.5) * 0.3);
  fronds.sort((p, q) => Math.abs(q) - Math.abs(p));                 // outer, lower fronds first
  for (const a of fronds) {
    const len = 8.5 - Math.abs(a) * 1.4 + R() * 1.5;
    let x = W / 2 - 0.5, y = H - 1, dir = a;
    for (let t = 0; t < len; t += 0.6) {
      const f = t / len;
      dir = a + Math.sign(a || 1) * f * f * 1.1;                     // tips arch over and droop
      x += Math.sin(dir) * 0.6; y -= Math.cos(dir) * 0.6;
      const lit = (a < 0 ? 0.62 : 0.44) - f * 0.08 + (hash2(Math.round(x), Math.round(y), seed) - 0.5) * 0.12;
      sp.set(x, y, ramp(G, Math.max(0.1, lit - 0.28)), H - y, MAT.FOLIAGE, Math.sin(dir) * 0.5, 0.1 + f * 0.4);
      const step = Math.round(t / 0.6);
      if (f > 0.12 && f < 0.92 && step % 2 === 0) {
        const s = (step % 4 === 0 ? 1 : -1), px = Math.cos(dir) * s * (1.4 - f * 0.6), py = Math.sin(dir) * s * (1.4 - f * 0.6);
        const up = py < 0 || (py === 0 && s < 0);
        sp.set(x + px, y + py, ramp(G, Math.min(1, lit + (up ? 0.18 : 0.02))), H - y, MAT.FOLIAGE, -s * 0.4, up ? -0.1 : 0.5);
      }
    }
  }
  for (let x = W / 2 - 2; x < W / 2 + 1; x++) sp.set(x, H - 1, ramp(G, 0.05), 0.5, MAT.FOLIAGE, 0, 0.6);
  sp.anchor = { x: W / 2, y: H };
  return sp;
}

// Faceted boulder: lit top plane, shaded front, a crack, moss or a snow cap. 12x9, anchor (6, 9).
export function rock(seed, snow = false) {
  const sp = new Sprite(12, 9);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 12; x++) {
    const d = ((x + 0.5 - 6) / 6) ** 2 + ((y + 0.5 - 5) / 4.3) ** 2 + (hash2(x, y, seed) - 0.5) * 0.25;
    if (d > 1) continue;
    const top = y < 4 - Math.abs(x - 5.5) * 0.2;
    let t = top ? 0.6 - x * 0.025 : 0.36 - (x / 12) * 0.18 - (y - 4) * 0.03;
    t += (hash2(x, y, seed + 1) - 0.5) * 0.08;
    if (d > 0.8) t -= 0.1;
    let c = ramp(EP.stone, t), m = MAT.WET;
    if (x === 4 + (seed % 4) && y > 3 && y < 8) c = ramp(EP.stone, 0.08);
    if (snow && top && hash2(x, y, seed + 2) > 0.15) { c = ramp(EP.snow, 0.7 - x * 0.02); m = MAT.SNOW; }
    else if (!snow && top && fbm(x * 0.5, y * 0.5, seed) > 0.55) { c = ramp(EP.moss, 0.5 + hash2(x, y, seed) * 0.3); m = MAT.FOLIAGE; }
    sp.set(x, y, c, 8 - y, m, (x - 6) / 6 * 0.6, top ? -0.1 : 0.6);
  }
  sp.anchor = { x: 6, y: 9 };
  return sp;
}

// tall lamp post with lantern head (light at z~38). 10 x 44, anchor (5, 44).
export function lampPost(style = 'station') {
  const h = 42;
  const sp = new Sprite(10, h + 2);
  const M = (t) => ramp(PAL.metal, t);
  // fluted post with collars and a stepped base
  for (let y = 8; y < h + 2; y++) {
    const z = h + 1 - y;
    sp.set(4, y, M(0.52), z, MAT.METAL, -0.4, 0.6); sp.set(5, y, M(0.22), z, MAT.METAL, 0.4, 0.6);
    if (y === 16 || y === 28 || y === 9) { sp.set(3, y, M(0.45), z, MAT.METAL, -0.6, 0.6); sp.set(6, y, M(0.18), z, MAT.METAL, 0.6, 0.6); }
  }
  for (let y = h - 3; y < h + 2; y++) for (let x = 2; x < 8; x++) { if (y < h - 1 && (x === 2 || x === 7)) continue; sp.set(x, y, M(x < 4 ? 0.5 : x > 5 ? 0.16 : 0.32) , h + 1 - y, MAT.METAL, (x - 4.5) * 0.2, 0.6); }
  // lantern: cap, glass panes with a central bar, bottom ring
  const col = style === 'cold' ? ['#e4f2ff', '#a8c8f0'] : style === 'sodium' ? ['#ffd890', '#f09a3a'] : ['#fff2c8', '#ffc870'];
  for (let y = 0; y < 8; y++) for (let x = 1; x < 9; x++) {
    const z = h - y + 2;
    if (y === 0) { if (x >= 3 && x <= 6) sp.set(x, y, M(x < 5 ? 0.6 : 0.3), z, MAT.METAL, (x - 4.5) * 0.2, -0.2); continue; }
    if (y === 1) { sp.set(x, y, M(x < 5 ? 0.5 : 0.22), z, MAT.METAL, (x - 4.5) * 0.2, 0.1); continue; }
    if (y === 7) { if (x >= 2 && x <= 7) sp.set(x, y, M(0.3), z, MAT.METAL, 0, 0.6); continue; }
    if (x === 1 || x === 8 || x === 4 || x === 5 && y === 2) { sp.set(x, y, M(x === 1 ? 0.45 : 0.2), z, MAT.METAL, (x - 4.5) * 0.2, 0.6); continue; }
    const c = y < 4 ? col[0] : col[1];
    sp.set(x, y, C(c), z, MAT.UNLIT); sp.glow(x, y, c, 1.1);
  }
  sp.anchor = { x: 5, y: h + 2 };
  return sp;
}

export function pillar(h = 46, opts = {}) {
  // Cast-iron canopy column in the station livery with a cream band. With brackets: open spandrel brackets curving
  // out from the column head to carry the canopy beam, each pierced with a ring.
  const B = opts.brackets ? 11 : 0, BD = 17;
  const sp = new Sprite(6 + B * 2, h + 6);
  sp.box(B, 0, 6, 6, h, (u, v) => ramp(PAL.metal, 0.5), (u, v) => {
    let c = ramp(PAL.livery, 0.35 + (u === 0 ? -0.15 : u === 5 ? -0.1 : 0.05));
    if (v === 4 || v === 5) c = ramp(PAL.cream, 0.5);
    if (B && v === BD + 1) c = ramp(PAL.cream, 0.4);             // collar where the brackets spring from
    if (v > h - 3) c = ramp(PAL.metal, 0.25);
    return c;
  }, MAT.METAL);
  if (B) for (const side of [-1, 1]) for (let dx = 1; dx <= B; dx++) for (let v = 0; v <= BD; v++) {
    const f = 1 - dx / (B + 1), vb = 1.5 + (BD - 1.5) * Math.pow(f, 1.7);   // underside curve: deep at the column, thin at the tip
    const ring = Math.abs(Math.hypot(dx - 4.5, v - 5) - 2.2) < 0.6;
    const solid = v <= 1 || Math.abs(v - vb) < 0.75 || (v < vb && ring) || (dx <= 1 && v < vb);
    if (!solid) continue;
    const x = side < 0 ? B - dx : B + 5 + dx;
    const t = v <= 1 ? 0.42 : v === Math.round(vb) ? 0.3 : 0.38;
    sp.set(x, 6 + v, ramp(PAL.livery, t), h - v - 0.5, MAT.METAL, side * 0.3, v === Math.round(vb) ? 0.4 : 0.92);
  }
  sp.anchor = { x: B, y: h + 6 };
  return sp;
}

export function bench() {
  const sp = new Sprite(26, 14);
  const W = (t) => ramp(PAL.woodLight, t);
  sp.box(0, 4, 26, 6, 4, (u, v) => (v % 2 ? W(0.58 - (u === 25 ? 0.15 : 0)) : W(0.3)), (u, v) => (u % 12 < 2 || u > 23 ? ramp(PAL.metal, u % 12 === 0 ? 0.4 : 0.2) : null), MAT.WOOD);
  // backrest slats with gaps, cast-iron ends
  for (let u = 0; u < 26; u++) for (let v = 0; v < 4; v++) {
    const iron = u < 2 || u > 23;
    const c = iron ? ramp(PAL.metal, u === 0 || u === 24 ? 0.42 : 0.2) : v === 0 ? W(0.62) : v === 2 ? W(0.15) : W(0.4);
    sp.set(u, v, c, 12 - v, iron ? MAT.METAL : MAT.WOOD, 0, v === 0 ? 0.3 : 0.9);
  }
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

// Generic building: footprint (w x d) seen from above as a roof, plus a front facade of height H.
// Rows 0..d-1 are the roof (pitched along x: back slope, ridge, front slope, gutter); rows d..d+H-1 the wall.
// opts: wall (palette), trim, roof (palette), seed, windows [{x,z,w,h,lit,col}], doors [{x,w,h,lit,open}], sign, signCol,
//       snowRoof, brick (= wallKind 'brick'), wallKind: brick|board|plaster|metal|concrete, roofKind: tile|slate|tin|flat,
//       chimney: true|false.
export function building(w, d, H, opts = {}) {
  const sp = new Sprite(w, d + H);
  const wallPal = opts.wall || PAL.cream;
  const trimPal = opts.trim || PAL.livery;
  const seed = opts.seed || 1;
  const wallKind = opts.wallKind || (opts.brick ? 'brick' : 'plaster');
  const roofKind = opts.roofKind || (opts.snowRoof ? 'tin' : 'tile');
  const roofPal = opts.roof || (roofKind === 'tin' ? EP.tin : roofKind === 'slate' ? EP.slate : roofKind === 'flat' ? EP.stone : EP.roofTile);
  const snow = !!opts.snowRoof;
  const R = rng(seed * 101 + w);

  // ---------------- roof ----------------
  const r = roofKind === 'flat' ? 0 : Math.max(2, Math.round(d * 0.42));
  const ridgeH = roofKind === 'flat' ? 0 : Math.min(8, Math.round(d * 0.18));
  for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) {
    let c, m = MAT.WET, ny, z;
    const back = y < r;
    const fr = back ? y / Math.max(1, r) : (y - r) / Math.max(1, d - 1 - r); // back: 0 edge..1 ridge; front: 0 ridge..1 eaves
    z = roofKind === 'flat' ? H : H + ridgeH * (back ? fr : 1 - fr);
    ny = roofKind === 'flat' ? 0 : back ? -0.45 : 0.5;
    const sideLight = back ? -0.08 : 0.06;
    if (roofKind === 'flat') {
      const parapet = x < 2 || x >= w - 2 || y < 2 || y >= d - 2;
      let t = 0.3 + (fbm(x * 0.15, y * 0.15, seed) - 0.5) * 0.12 + (hash2(x, y, seed) - 0.5) * 0.08;
      if (x % 16 === 0 || y % 12 === 0) t -= 0.07;
      if (parapet) { t = (x === 0 || y === 0) ? 0.62 : (x === w - 1 || y === d - 1) ? 0.22 : 0.48; z = H + 2; }
      c = ramp(roofPal, t);
    } else if (roofKind === 'tin') {
      const rib = x % 3, sheet = Math.floor((back ? y : y - r) / 12);
      let t = 0.42 + (rib === 0 ? 0.16 : rib === 2 ? -0.14 : 0) + sideLight + (hash2(Math.floor(x / 24), sheet, seed) - 0.5) * 0.08;
      if ((back ? y : y - r) % 12 === 11) t -= 0.12;
      c = ramp(roofPal, t);
      const rust = Math.max(0, fbm(x * 0.2, y * 0.06, seed + 3) - 0.55) * (0.5 + fr);
      if (rust > 0) c = mix(c, ramp(EP.rust, 0.4 + rib * 0.1), Math.min(0.7, rust * 2.2));
    } else {
      const course = roofKind === 'slate' ? 2 : 3, tw = roofKind === 'slate' ? 4 : 5;
      const ry = back ? y : (d - 1 - y);                       // courses counted from each eave
      const ci = Math.floor(ry / course), cy = ry % course;
      const off = (ci % 2) * Math.floor(tw / 2);
      const ti = Math.floor((x + off) / tw);
      let t = 0.4 + sideLight + (hash2(ti, ci, seed) - 0.5) * 0.16 + (fbm(x * 0.06, y * 0.1, seed) - 0.5) * 0.1;
      if (cy === course - 1) t += back ? -0.06 : 0.07;          // lit butt edge of each course
      if (cy === 0) t -= 0.12;                                 // shadow under the course above
      if ((x + off) % tw === 0) t -= 0.07;                     // joint
      c = ramp(roofPal, t);
      if (hash2(x, y, seed + 7) > 0.97 && !snow) c = mix(c, ramp(EP.moss, 0.6), 0.5); // lichen
    }
    // ridge cap and eaves
    if (roofKind !== 'flat' && (y === r || y === r - 1)) { c = ramp(roofPal, y === r - 1 ? 0.62 : 0.5); ny = y === r - 1 ? -0.1 : 0.2; z = H + ridgeH; }
    if (roofKind !== 'flat' && y === 0) c = shade(c, 0.7);
    // verge boards on the gable ends
    if (roofKind !== 'flat' && (x === 0 || x === w - 1)) { c = ramp(trimPal, x === 0 ? 0.5 : 0.2); m = MAT.WOOD; }
    // rain sheen on the front slope: soft diagonal streaks
    if (!snow && roofKind !== 'flat' && !back && ((x * 2 + y * 3 + Math.floor(hash2(Math.floor(x / 7), 0, seed) * 9)) % 23 === 0)) c = shade(c, 1.18);
    if (snow) {
      const n = fbm(x * 0.12, y * 0.2, seed + 9);
      // an even, unbroken blanket. Bases sit mid-step in the 6-tone ramp (steps at .1/.3/.5/.7): a base on a step
      // boundary lets the faint fbm flip pixels between two tones in hard islands, which read as camouflage blotches
      const bare = false;
      if (!bare) {
        c = ramp(EP.snow, (back ? 0.4 : 0.6) + (n - 0.5) * 0.07 + (back ? 0 : (y - r) / Math.max(1, d - r) * 0.05) + (y === r - 1 ? 0.4 : 0) - (y === 0 ? 0.2 : 0) - (x === w - 1 ? 0.12 : 0) + (hash2(x, y, seed + 12) > 0.985 ? 0.2 : 0));
        m = MAT.SNOW;
      } else c = shade(c, 0.9);
    }
    // gutter along the front eave
    if (y === d - 1 && roofKind !== 'flat') { c = ramp(PAL.metal, 0.5 + (x % 16 === 0 ? -0.2 : 0)); m = MAT.METAL; ny = 0.6; z = H; if (snow) { c = ramp(EP.snow, 0.75); m = MAT.SNOW; } }
    sp.set(x, y, c, z, m, 0, ny);
  }
  // chimney on the back slope
  if (opts.chimney && r >= 5) {
    const cw = 8, cx0 = Math.floor(w * 0.22 + hash2(seed, 2, 3) * 10), top = Math.max(0, r - 9);
    for (let y = top; y < r + 1; y++) for (let x = cx0; x < cx0 + cw; x++) {
      const face = y >= top + 3, u = x - cx0;
      let c;
      if (!face) c = (u === 0 || u === cw - 1 || y === top) ? ramp(EP.stone, 0.6) : (u > 1 && u < cw - 2 && y === top + 1) ? C('#0c0a0a') : ramp(EP.stone, 0.3);
      else { const row = y - top - 3; c = ramp(wallPal, ((u + (row % 2) * 2) % 4 === 0 || row % 2 === 1) ? 0.14 : 0.42 - (u === cw - 1 ? 0.12 : 0) + (u === 0 ? 0.1 : 0)); }
      if (snow && !face && !(u > 1 && u < cw - 2 && y === top + 1)) c = ramp(EP.snow, 0.6);
      sp.set(x, y, c, Math.min(63, H + ridgeH + 9 - (face ? y - top - 3 : 0)), MAT.MATTE, u === 0 ? -0.3 : u === cw - 1 ? 0.3 : 0, face ? 0.9 : 0);
    }
  }

  // ---------------- facade ----------------
  const wins = opts.windows || [];
  const doors = opts.doors || [];
  const pipes = w > 40 ? [2, w - 3] : [];
  const streakCols = new Map(); // window-sill rain streaks: column -> [zTop, len]
  for (const wd of wins) for (let x = wd.x; x < wd.x + wd.w; x++) if (hash2(x, wd.z, seed + 5) > 0.55) streakCols.set(x, [wd.z - 1, 4 + Math.floor(hash2(x, 1, seed) * 8)]);
  const inRect = (x, z, o) => x >= o.x && x < o.x + o.w && z >= o.z && z < o.z + o.h;
  for (let v = 0; v < H; v++) for (let x = 0; x < w; x++) {
    const z = H - v - 0.5;
    let c, m = MAT.MATTE, glow = null, nx = 0, ny = 0.95;
    // wall material
    if (wallKind === 'brick') {
      const row = Math.floor(z / 3), off = row % 2 ? 3 : 0;
      const bi = Math.floor((x + off) / 6);
      c = ramp(wallPal, 0.38 + (hash2(bi, row, seed) - 0.5) * 0.3 + (hash2(bi, row, seed + 1) > 0.93 ? -0.18 : 0));
      if (Math.floor(z) % 3 === 0) c = mix(ramp(wallPal, 0.12), C('#3a3632'), 0.3);
      else if ((x + off) % 6 === 0) c = mix(ramp(wallPal, 0.15), C('#3a3632'), 0.25);
      else if (Math.floor(z) % 3 === 2) c = shade(c, 1.08);
      if (x < 3 || x >= w - 3) { c = shade(c, x < 3 ? 1.1 : 0.85); nx = x < 3 ? -0.3 : 0.3; } // corner pilasters
    } else if (wallKind === 'board') {
      const pz = Math.floor(z) % 3;
      let t = 0.42 + (hash2(Math.floor(z / 3), Math.floor((x + Math.floor(z / 3) * 17) / 40), seed) - 0.5) * 0.12 + (hash2(x, Math.floor(z / 3), seed + 2) - 0.5) * 0.05;
      if (pz === 2) t += 0.1; else if (pz === 0) t -= 0.16;
      c = ramp(wallPal, t); m = MAT.WOOD;
      if (x < 2 || x >= w - 2) c = ramp(trimPal, x < 2 ? 0.5 : 0.25);
    } else if (wallKind === 'metal') {
      const rib = x % 4;
      c = ramp(wallPal, 0.4 + (rib === 0 ? 0.14 : rib === 3 ? -0.12 : 0) + (x % 24 === 0 ? -0.15 : 0) + (fbm(x * 0.05, z * 0.1, seed) - 0.5) * 0.12); m = MAT.METAL;
      const rust = Math.max(0, fbm(x * 0.4, z * 0.05, seed + 4) - 0.6);
      if (rust > 0) c = mix(c, ramp(EP.rust, 0.4), Math.min(0.6, rust * 3));
    } else if (wallKind === 'concrete') {
      const px = x % 24, pz = Math.floor(z) % 12;
      c = ramp(wallPal, 0.42 + (fbm(x * 0.08, z * 0.08, seed) - 0.5) * 0.16 + (hash2(Math.floor(x / 24), Math.floor(z / 12), seed) - 0.5) * 0.08 + (hash2(x, Math.floor(z), seed) - 0.5) * 0.05);
      if (px === 0 || pz === 0) c = ramp(wallPal, 0.12); else if (px === 1 || pz === 11) c = shade(c, 1.1);
      if ((px === 4 || px === 20) && (pz === 3 || pz === 9)) c = ramp(wallPal, 0.15);
      const drip = Math.max(0, fbm(x * 0.5, z * 0.03, seed + 6) - 0.58) * (z / H);
      if (drip > 0) c = shade(c, 1 - drip * 1.5);
    } else {
      c = ramp(wallPal, 0.42 + (fbm(x * 0.05, z * 0.1, seed) - 0.5) * 0.25 + (hash2(x, Math.floor(z), seed) - 0.5) * 0.04);
      if (x % 24 === 0) c = ramp(wallPal, 0.22);
    }
    // grime / rain streaks from the eaves and under sills
    if (z > H * 0.55 && hash2(x, 3, seed + 9) > 0.86 && z > H - 6 - hash2(x, 4, seed) * 10) c = shade(c, 0.86);
    const st = streakCols.get(x); if (st && z < st[0] && z > st[0] - st[1]) c = shade(c, 0.88);
    // cornice / eave band
    const top = H - z;
    if (roofKind === 'flat') {
      if (top < 1) c = ramp(trimPal, 0.6); else if (top < 3) c = ramp(trimPal, 0.35); else if (top < 4) c = shade(c, 0.7);
    } else {
      if (top < 1.5) c = shade(ramp(trimPal, 0.2), 0.7);            // soffit in shadow
      else if (top < 2.5) c = ramp(trimPal, 0.55);                  // fascia highlight
      else if (top < 3.5) c = ramp(trimPal, 0.35);
      else if (top < 5) c = shade(c, 0.72);                         // drop shadow under the eaves
    }
    // plinth
    if (z < 3) { c = ramp(EP.stone, z < 1 ? 0.18 : z < 2 ? 0.3 : 0.5); m = MAT.WET; }
    // downpipes
    for (const px of pipes) if (x === px || x === px + 1) { if (top > 1.5) { c = ramp(PAL.metal, x === px ? 0.5 : 0.22); m = MAT.METAL; nx = x === px ? -0.4 : 0.4; if (Math.floor(z) % 12 === 0) c = ramp(PAL.metal, 0.7); } }
    // windows: frame, glass, mullion/transom, sill, lintel
    for (const wd of wins) {
      if (x >= wd.x - 1 && x <= wd.x + wd.w && z >= wd.z - 1 && z < wd.z) { c = ramp(trimPal, 0.6); m = MAT.WET; ny = 0.3; }       // sill
      if (x >= wd.x && x < wd.x + wd.w && z >= wd.z + wd.h && z < wd.z + wd.h + 1.5) { c = wallKind === 'brick' ? ramp(wallPal, 0.2 + ((x - wd.x) % 2) * 0.12) : ramp(trimPal, 0.3); } // lintel
      if (inRect(x, z, wd)) {
        const u = x - wd.x, vz = z - wd.z, mid = Math.floor(wd.w / 2), tr = Math.floor(wd.h * 0.65);
        const frame = u === 0 || u === wd.w - 1 || vz < 1 || vz >= wd.h - 1;
        const bar = u === mid || Math.floor(vz) === tr;
        if (frame || bar) { c = ramp(trimPal, frame && (u === 0 || vz >= wd.h - 1) ? 0.45 : 0.25); m = MAT.WOOD; }
        else if (wd.lit) {
          const col = C(wd.col || '#ffd08a');
          c = mix(col, C('#a8602e'), 0.15 + (1 - vz / wd.h) * 0.45);
          if (u === 1 || u === wd.w - 2) c = mix(c, C('#8a3a24'), 0.45);           // curtains
          if ((u === 2 || u === wd.w - 3) && hash2(u, Math.floor(vz), seed) > 0.5) c = mix(c, C('#8a3a24'), 0.25);
          glow = wd.col || '#ffbe6a'; m = MAT.GLASS;
        } else {
          c = mix(C('#0e141c'), C('#1e2a38'), vz / wd.h);
          if (Math.abs((u - vz * 0.6) - wd.w * 0.3) < 1.2) c = mix(c, C('#5a6a7e'), 0.45); // reflection streak
          m = MAT.GLASS;
        }
      }
    }
    // doors
    for (const dr of doors) {
      if (x >= dr.x - 1 && x <= dr.x + dr.w && z < 1) { c = ramp(EP.stone, 0.55); m = MAT.WET; } // step
      if (x >= dr.x && x < dr.x + dr.w && z < dr.h && z >= 1) {
        const u = x - dr.x, wide = dr.w >= 30;
        const archTop = wide ? dr.h - 4 + Math.round(Math.sqrt(Math.max(0, 1 - ((u - dr.w / 2 + 0.5) / (dr.w / 2)) ** 2)) * 4) : dr.h;
        if (z >= archTop) continue;
        const frame = u === 0 || u === dr.w - 1 || z >= archTop - 1;
        if (dr.open) {
          c = mix(C('#06070a'), C('#1a1612'), Math.max(0, 1 - z / dr.h) * 0.8);
          if (z < 3) c = mix(c, C('#2a2218'), 0.5);
        } else if (dr.lit) {
          c = mix(C('#ffd08a'), C('#9a5e30'), 0.2 + (1 - z / dr.h) * 0.5); glow = '#ffb860'; m = MAT.GLASS;
          if (wide && (u % 13 === 0)) c = ramp(trimPal, 0.25), glow = null, m = MAT.WOOD;      // glazed screen mullions
          if (z < 4) c = mix(c, C('#6a4a2a'), 0.5);
        } else {
          const half = u < dr.w / 2 ? u : dr.w - 1 - u, panel = half >= 2 && half <= Math.floor(dr.w / 2) - 2 && ((z > 3 && z < dr.h * 0.45) || (z > dr.h * 0.55 && z < dr.h - 3));
          c = ramp(PAL.wood, panel ? 0.25 : 0.4); m = MAT.WOOD;
          if (panel && (Math.floor(z) === Math.floor(dr.h * 0.45) - 1 || half === Math.floor(dr.w / 2) - 2)) c = ramp(PAL.wood, 0.5);
          if (u === dr.w - 3 && Math.floor(z) === Math.floor(dr.h * 0.5)) { c = C('#c8a050'); m = MAT.METAL; }
        }
        if (frame) { c = ramp(trimPal, u === 0 ? 0.5 : 0.25); m = MAT.WOOD; glow = null; }
      }
    }
    // icicles under a snowy gutter
    if (snow && top < 4 && hash2(x, 7, seed) > 0.8 && top < 1 + hash2(x, 8, seed) * 3) { c = C('#c8dcef'); m = MAT.GLASS; }
    sp.set(x, d + v, c, z, m, nx, ny);
    if (glow) sp.glow(x, d + v, glow, 0.85);
  }
  // sign board on the fascia
  if (opts.sign) {
    const tw = measure(opts.sign), tx = Math.floor((w - tw) / 2);
    for (let y = d + 1; y < d + 10; y++) for (let x = tx - 3; x < tx + tw + 3; x++) {
      const edge = y === d + 1 || y === d + 9 || x === tx - 3 || x === tx + tw + 2;
      sp.set(x, y, edge ? ramp(trimPal, 0.5) : C('#16130f'), H - (y - d), MAT.WOOD, 0, 0.95);
    }
    paintText(sp, opts.sign, tx, d + 2, C(opts.signCol || '#f0e6c8'), H - 3, MAT.UNLIT, opts.signCol || '#f0d8a0', 0.7);
  }
  void R;
  sp.anchor = { x: 0, y: d + H };
  return sp;
}

export function canopyRoof(w, d, seed, opts = {}) {
  const lit = opts.lamp ?? true, worn = !!opts.worn, endL = !!opts.endL, endR = !!opts.endR;
  // Glazed platform canopy seen from above at night: wet, dark glass that picks up the lamps beneath it, with
  // rain running down toward the gutter. A main truss over each pillar, light glazing bars between, a ridge and a
  // gutter, and the pendant lamps showing through as warm glows. The bars are kept close in tone to the glass so
  // the roof reads as one surface over the platform instead of a cage. Below the gutter hangs a painted timber
  // valance of pointed boards (the classic station fringe), which catches the pendants' light from underneath.
  // endL/endR close the run with a heavier hipped end frame.
  const VAL = 7;                                             // valance depth below the fascia
  const sp = new Sprite(w, d + 3 + VAL);
  const ridge = Math.floor(d / 2), lampX = 48, lampY = 46;
  const cream = (t) => ramp(PAL.cream, t);
  for (let y = 0; y < d + 3 + VAL; y++) for (let x = 0; x < w; x++) {
    if (y >= d + 3) {
      // valance: boards 4px wide with a pointed (dagger) tip, a dark joint between boards
      const k = y - d - 3, u = x % 4, tip = u === 1 || u === 2 ? VAL - 1 : VAL - 3;
      if (k >= tip) continue;
      if (worn && hash2(x >> 2, 0, seed + 9) > 0.86 && k > 1) continue;            // a few boards broken off
      let t = u === 3 ? 0.1 : u === 0 ? 0.38 : 0.55 - k * 0.03;                  // joint, shaded side, face
      if (k === tip - 1) t -= 0.08;
      let c = cream(Math.max(0, t));
      if (worn) c = mix(c, C('#3e3c26'), 0.35 + fbm(x * 0.2, k * 0.3, seed + 4) * 0.3);
      sp.set(x, y, c, 45 - k, MAT.WOOD, u === 3 ? 0.4 : 0, 0.95);
      continue;
    }
    if (y >= d) {                                            // fascia over the gutter, with a cream bead along its top
      sp.set(x, y, y === d ? cream(0.32) : ramp(PAL.livery, 0.3 - (y - d) * 0.08), 46, y === d ? MAT.WOOD : MAT.METAL, 0, y === d ? 0.2 : 0.95);
      continue;
    }
    const tx = ((x - 45) % 96 + 96) % 96;                    // the main truss sits over the pillar (x 45..50)
    const endBeam = (endL && x < 4) || (endR && x >= w - 4);
    if (tx < 5 || y < 2 || y >= d - 2 || endBeam) {          // trusses, back beam, gutter, end frames
      const edge = tx === 0 || tx === 4 || y === 0 || y === d - 1 || (endL && x === 0) || (endR && x === w - 1);
      const lightSide = tx === 1 || (endL && x === 1) || (endR && x === w - 3);
      sp.set(x, y, ramp(PAL.metal, edge ? 0.18 : 0.36 + (lightSide ? 0.14 : 0)), 46, MAT.METAL, lightSide ? -0.4 : 0, y >= d - 2 ? 0.6 : -0.2, 235);
      continue;
    }
    if (y === ridge || y === ridge + 1) { sp.set(x, y, ramp(PAL.metal, y === ridge ? 0.42 : 0.2), 46, MAT.METAL, 0, y === ridge ? -0.4 : 0.4, 220); continue; }
    if (x % 16 === 13) { sp.set(x, y, ramp(PAL.metal, 0.3), 46, MAT.METAL, -0.2, 0, 150); continue; }   // glazing bars
    // glass: dark slate with a soft cloudy sheen and faint rain rivulets running south toward the gutter
    const sheen = fbm(x * 0.05, y * 0.09, seed);
    const riv = hash2(x, 7, seed) > 0.84 && hash2(x, Math.floor((y + hash2(x, 3, seed) * 40) / 9), seed) > 0.45;
    let c = mix(C('#1c2530'), C('#3c4854'), sheen * 0.8 + (y > d - 10 ? 0.15 : 0));
    let al = 120 + Math.round(sheen * 50);
    if (worn) {
      // years of grime and leaf litter: an olive film thickening toward the gutter, and one pane gone
      const pane = Math.floor(x / 16), half = y < ridge ? 0 : 1;
      if (hash2(pane, half, seed + 7) > 0.86) continue;
      const grime = fbm(x * 0.12, y * 0.12, seed + 3) * 0.7 + (y > d - 14 ? 0.35 : 0);
      c = mix(c, C('#3e3c26'), Math.min(0.75, grime)); al = Math.min(235, al + Math.round(grime * 60));
    }
    if (riv) { c = mix(c, C('#7c8c9c'), 0.22); al += 20; }
    sp.set(x, y, c, 46, MAT.GLASS, 0, riv ? 0.3 : 0, al);
  }
  // pendant lamps hanging under the glass: a warm glow with a dark housing ring
  for (let y = lampY - 3; y <= lampY + 3; y++) for (let x = lampX - 4; x <= lampX + 4; x++) {
    const r = Math.hypot((x - lampX) * 0.8, y - lampY);
    if (r < 2.2) { sp.set(x, y, lit ? C('#fff0c8') : ramp(PAL.metal, 0.4), 46, MAT.METAL, 0, 0, 255); if (lit) sp.glow(x, y, C('#ffd89a'), 1.0); }
    else if (r < 3.4) { sp.set(x, y, ramp(PAL.metal, 0.15), 46, MAT.METAL, 0, 0, 255); if (lit) sp.glow(x, y, C('#a06a30'), 0.5); }
  }
  sp.anchor = { x: 0, y: d + 46 };
  return sp;
}

export function fence(len = 32, snow = false) {
  const sp = new Sprite(len, 12);
  for (let x = 0; x < len; x++) {
    const pu = x % 16, post = pu < 2;
    for (let y = 0; y < 12; y++) {
      const z = 12 - y;
      if (post) { const cap = y === 0; sp.set(x, y, ramp(PAL.metal, cap ? 0.7 : pu === 0 ? 0.5 : 0.22), z, MAT.METAL, pu === 0 ? -0.4 : 0.4, cap ? 0 : 0.7); }
      else if (y === 2 || y === 6) sp.set(x, y, ramp(PAL.metal, 0.58), z, MAT.METAL, 0, 0.2);
      else if (y === 3 || y === 7) sp.set(x, y, ramp(PAL.metal, 0.22), z, MAT.METAL, 0, 0.9);
      else if (y > 2 && y < 11 && (x + y) % 4 === 0 && !post) sp.set(x, y, ramp(PAL.metal, 0.32), z, MAT.METAL, 0, 0.8); // wire mesh
      if (snow && (y === 1 || y === 5) && hash2(x, y, 3) > 0.35) sp.set(x, y, ramp(EP.snow, 0.7), z, MAT.SNOW);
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
  for (let y = 10; y < h; y++) { sp.set(3, y, ramp(PAL.metal, 0.48), h - y, MAT.METAL, -0.3, 0.6); sp.set(4, y, ramp(PAL.metal, 0.22), h - y, MAT.METAL, 0.3, 0.6); if (y % 6 === 0) { sp.set(2, y, ramp(PAL.metal, 0.4), h - y, MAT.METAL); sp.set(5, y, ramp(PAL.metal, 0.2), h - y, MAT.METAL); } }
  // rounded backplate
  for (let y = 0; y < 11; y++) for (let x = 1; x < 7; x++) { if ((y === 0 || y === 10) && (x === 1 || x === 6)) continue; sp.set(x, y, ramp(PAL.metal, x === 1 || y === 0 ? 0.22 : 0.1), h - y, MAT.METAL, (x - 3.5) * 0.15, 0.9); }
  const lamp = (yy, col, on) => {
    sp.set(2, yy - 1, ramp(PAL.metal, 0.35), h - yy + 1, MAT.METAL, 0, 0.2); sp.set(3, yy - 1, ramp(PAL.metal, 0.35), h - yy + 1, MAT.METAL, 0, 0.2); sp.set(4, yy - 1, ramp(PAL.metal, 0.35), h - yy + 1, MAT.METAL, 0, 0.2); sp.set(5, yy - 1, ramp(PAL.metal, 0.25), h - yy + 1, MAT.METAL, 0, 0.2); // hood
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) { sp.set(3 + dx, yy + dy, on ? (dx + dy === 0 ? shade(C(col), 1.2) : C(col)) : shade(C(col), 0.22), h - yy, MAT.UNLIT); if (on) sp.glow(3 + dx, yy + dy, col, 1.3); }
  };
  lamp(2, '#ff4a3a', state === 'red');
  lamp(6, '#5aff9a', state === 'green');
  sp.anchor = { x: 4, y: h };
  return sp;
}

export function shed(w, d, H, opts) { return building(w, d, H, opts); }

// Waiting-room interior floor + small furniture are composed from tiles & props in the location builders.
export function crate(seed) {
  const sp = new Sprite(12, 20);
  const W = (t) => ramp(PAL.woodLight, t);
  sp.box(0, 0, 12, 8, 12, (u, v) => (u === 0 || v === 0 ? W(0.5) : u === 11 || v === 7 ? W(0.22) : (v % 3 === 0 ? W(0.3) : W(0.48 + (hash2(u, v, seed) - 0.5) * 0.08))),
    (u, v) => (u === 0 ? W(0.4) : u === 11 ? W(0.18) : (v === 0 || v === 11) ? W(0.36) : Math.abs(u - v) < 1 ? W(0.48) : (v % 4 === 0 ? W(0.22) : W(0.36 + (hash2(u, v, seed + 1) - 0.5) * 0.06))), MAT.WOOD);
  sp.anchor = { x: 0, y: 20 };
  return sp;
}
export function barrel() {
  const sp = new Sprite(10, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 10; x++) {
    const top = y < 5;
    if (top) { const d = ((x - 4.5) / 5) ** 2 + ((y - 2.5) / 2.5) ** 2; if (d > 1) continue; const rim = d > 0.6; sp.set(x, y, ramp(EP.rust, rim ? 0.75 - x * 0.04 : 0.3 + (hash2(x, y, 2) - 0.5) * 0.1), 12, MAT.METAL, 0, rim ? 0.2 : 0); if (!rim && x === 6 && y === 2) sp.set(x, y, C('#1a1410'), 12, MAT.METAL); }
    else { if (x === 0 || x === 9) continue; const hoop = y === 6 || y === 10 || y === 14; sp.set(x, y, ramp(EP.rust, (hoop ? 0.55 : 0.32) + (x < 3 ? 0.2 : x > 6 ? -0.12 : 0.05) + (hash2(x, y, 4) > 0.85 ? -0.1 : 0)), 16 - y, MAT.METAL, (x - 4.5) / 5, 0.7); }
  }
  sp.anchor = { x: 0, y: 16 };
  return sp;
}
// Lattice radio mast: two tapering legs with K-bracing, a dipole crossarm, a small dish, a whip and a red
// obstruction light on top, standing on a concrete pad. 20 x (h+2), anchor (10, h+1).
export function mast(h = 60) {
  const sp = new Sprite(20, h + 2);
  const M = (t) => ramp(PAL.metal, t);
  const half = (y) => 1.5 + (y / h) * 7.5;
  for (let y = 4; y < h; y++) {
    const hw = half(y), z = h - y;
    const L = Math.round(10 - hw), R = Math.round(9 + hw);
    sp.set(L, y, M(0.62), z, MAT.METAL, -0.5, 0.6); sp.set(R, y, M(0.3), z, MAT.METAL, 0.5, 0.6);
    // K-bracing: panels every 7 rows, diagonals from each leg to the centre
    const p = (y - 4) % 7, f = p / 7;
    if (p === 0) for (let x = L; x <= R; x++) sp.set(x, y, M(0.45), z, MAT.METAL, 0, 0.7);
    const dl = Math.round(L + (10 - L) * f), dr = Math.round(R - (R - 9) * f);
    sp.set(dl, y, M(0.5), z, MAT.METAL, -0.2, 0.7); sp.set(dr, y, M(0.26), z, MAT.METAL, 0.2, 0.7);
  }
  // crossarm with dipoles, a dish on the left, a whip on top
  for (let x = 3; x < 17; x++) sp.set(x, 7, M(x < 10 ? 0.6 : 0.35), h - 7, MAT.METAL, 0, 0.5);
  for (const x of [3, 6, 13, 16]) for (let y = 4; y < 11; y++) sp.set(x, y, M(0.5), h - y, MAT.METAL);
  for (let y = 15; y < 22; y++) for (let x = 3; x < 8; x++) { const r = Math.hypot(x - 5, (y - 18) * 0.8); if (r < 2.6) sp.set(x, y, r < 1 ? M(0.3) : ramp(['#8a8e90', '#a8acae', '#c8ccce'], 0.8 - r * 0.25), h - y, MAT.METAL, -0.6, 0.3); }
  for (let y = 1; y < 4; y++) sp.set(10, y, M(0.5), h - y, MAT.METAL);
  sp.set(10, 0, C('#ff3a2a'), h, MAT.UNLIT); sp.glow(10, 0, '#ff3a2a', 1.5);
  sp.set(9, 1, C('#7a1a14'), h - 1, MAT.UNLIT); sp.set(11, 1, C('#7a1a14'), h - 1, MAT.UNLIT);
  // concrete pad
  for (let y = h - 2; y < h + 2; y++) for (let x = 0; x < 20; x++) sp.set(x, y, ramp(EP.stone, y === h - 2 ? 0.62 : 0.4 - (x / 20) * 0.15), h + 1 - y, MAT.WET, 0, y === h - 2 ? 0 : 0.9);
  sp.anchor = { x: 10, y: h + 1 };
  return sp;
}

// ---------------------------------------------------------------------------------------------
// A piece of place set down in the remembered landscape (Act 5): a slab of platform, an old paved square, a strip
// of pavement at a bus stop. Drawn as one ground-layer sprite at exact pixel bounds instead of 32px ground cells,
// so it reads as a deliberate fragment: rounded corners, an edge worn ragged where the grass has crept over it,
// loose crumbs just outside, and a darker face on the south edge where it stands a little proud of the ground.
// kind: 'platform' (flagstones with a coping and safety line along the south edge), 'paving' (old square setts),
// 'pavement' (concrete slabs with a kerb).
export function fragmentGround(w, h, kind, seed = 1) {
  const sp = new Sprite(w, h);
  const wear = kind === 'paving' ? 7 : 4, rad = 5;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    // distance inside a rounded rectangle
    const qx = Math.max(rad - x, x - (w - 1 - rad), 0), qy = Math.max(rad - y, y - (h - 1 - rad), 0);
    const d = qx || qy ? rad - Math.hypot(qx, qy) : Math.min(x, y, w - 1 - x, h - 1 - y);
    const n = vnoise(x * 0.18, y * 0.18, seed) * 0.7 + hash2(x, y, seed + 1) * 0.3;
    if (d < wear * n) continue;                                  // worn away: the ground beneath shows through
    let c, m = MAT.WET, z = 0.3, ny = 0.05;
    if (kind === 'platform') {
      const row = Math.floor(y / 16), off = row % 2 ? 16 : 0, u = (x + off) % 32, v = y % 16;
      let t = 0.26 + hash2(Math.floor((x + off) / 32), row, seed + 2) * 0.14 + (fbm(x * 0.1, y * 0.1, seed) - 0.5) * 0.14;
      if (u === 0 || v === 0) t = 0.14; else if (v === 1) t += 0.05;
      c = ramp(EP.stone, t);
      if (y >= h - 8 && y < h - 6) c = C(x % 4 < 2 ? '#a48a3a' : '#94792e');            // safety line, faded
      else if (y >= h - 4) { c = ramp(EP.stone, y === h - 4 ? 0.62 : 0.4); ny = y === h - 4 ? -0.4 : 0.3; }   // coping
    } else if (kind === 'paving') {
      const u = x % 12, v = y % 9, id = hash2(Math.floor(x / 12) + (Math.floor(y / 9) % 2) * 7, Math.floor(y / 9), seed + 3);
      let t = 0.22 + id * 0.18 + (hash2(x, y, seed) - 0.5) * 0.06;
      if (u === 0 || v === 0) { t = 0.08; z = 0; } else if (u === 1 || v === 1) t += 0.06;
      c = ramp(EP.stone, t);
      const moss = fbm(x * 0.09, y * 0.09, seed + 4);
      if ((u === 0 || v === 0) && moss > 0.5) { c = ramp(EP.moss, 0.3 + moss * 0.4); m = MAT.FOLIAGE; }
    } else {
      const u = x % 24; let t = 0.36 + (fbm(x * 0.08, y * 0.08, seed) - 0.5) * 0.12 + (hash2(x, y, seed) - 0.5) * 0.05;
      if (u === 0 || y === 0) t = 0.2;
      c = ramp(EP.stone, t);
      if (y >= h - 4) { c = ramp(EP.stone, y === h - 4 ? 0.66 : 0.42); ny = y === h - 4 ? -0.4 : 0.4; }    // kerb
    }
    // soften toward the worn edge, and shade the south face
    if (d < wear * n + 1.5) c = shade(c, 0.82);
    if (y >= h - 2) c = shade(c, 0.7);
    sp.set(x, y, c, z, m, 0, ny);
  }
  // crumbs and chips just inside the worn margin
  for (let i = 0; i < (w + h) / 6; i++) {
    const x = Math.floor(hash2(i, 1, seed + 9) * w), y = Math.floor(hash2(i, 2, seed + 9) * h);
    if (!sp.has(x, y) && (x < wear + 3 || y < wear + 3 || x > w - wear - 4 || y > h - wear - 4)) sp.set(x, y, ramp(EP.stone, 0.3 + hash2(i, 3, seed) * 0.2), 0.4, MAT.WET, -0.2, 0.2);
  }
  sp.anchor = { x: 0, y: h };
  return sp;
}

// Worn earth footpath along a polyline (points in sprite pixels). Packed damp earth with cinder flecks, two faint
// tread lines, ragged grassy margins, and puddles in the low spots that mirror the lamps and the dusk sky.
// Laid on the ground layer; anchor bottom-left, so place it at (originX, originY + h).
export function earthPath(w, h, pts, o = {}) {
  const seed = o.seed ?? 1, W0 = o.width ?? 6, puddles = o.puddles ?? 0.3;
  const sp = new Sprite(w, h);
  // distance to the polyline and the along-path coordinate
  const segs = [];
  let acc = 0;
  for (let i = 0; i + 1 < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], L = Math.hypot(bx - ax, by - ay); segs.push({ ax, ay, bx, by, L, s0: acc }); acc += L; }
  const near = (x, y) => {
    let best = 1e9, s = 0, side = 0;
    for (const g of segs) {
      const t = Math.max(0, Math.min(1, ((x - g.ax) * (g.bx - g.ax) + (y - g.ay) * (g.by - g.ay)) / (g.L * g.L)));
      const px = g.ax + (g.bx - g.ax) * t, py = g.ay + (g.by - g.ay) * t, d = Math.hypot(x - px, y - py);
      if (d < best) { best = d; s = g.s0 + t * g.L; side = (x - px) * -(g.by - g.ay) + (y - py) * (g.bx - g.ax) > 0 ? 1 : -1; }
    }
    return [best, s, side];
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [d, s, side] = near(x, y);
    const halfW = W0 * (0.75 + vnoise(s * 0.03, 0, seed) * 0.5);
    const edge = halfW + (vnoise(x * 0.35, y * 0.35, seed + 1) - 0.5) * 3 + (hash2(x, y, seed + 2) - 0.5) * 1.5;
    if (d > edge) continue;
    const k = d / Math.max(halfW, 1);
    // puddle: low spots along the centre
    const pv = vnoise(s * 0.06, side * 0.3, seed + 3) + (vnoise(x * 0.2, y * 0.3, seed + 4) - 0.5) * 0.35;
    if (puddles > 0 && pv > 1 - puddles && k < 0.75) {
      const rim = pv < 1 - puddles + 0.05;
      sp.set(x, y, rim ? ramp(EP.soil, 0.2) : mix(C('#46484f'), C('#6e6a6c'), Math.min(1, Math.max(0, (vnoise(x * 0.15, y * 0.4, seed + 14) - 0.3))) )   /* dusk sky in the water */, 0, rim ? MAT.WET : MAT.WATER, 0, 0);
      continue;
    }
    let t = 0.55 + (fbm(x * 0.12, y * 0.12, seed + 6) - 0.5) * 0.3 + (hash2(x, y, seed + 7) - 0.5) * 0.12;
    if (Math.abs(k - 0.4) < 0.1 && hash2(Math.floor(s / 3), side, seed + 8) > 0.35) t -= 0.12;   // tread lines
    if (k > 0.8) t -= 0.12;                                                                       // margin, shaded
    let c = mix(ramp(EP.needle, t * 0.9), ramp(EP.stone, t), 0.45);                              // packed, trodden pale
    const f = hash2(x, y, seed + 9);
    if (f > 0.9) c = ramp(EP.ballast, 0.2 + hash2(x, y, seed + 10) * 0.6);                        // cinders
    else if (f < 0.04) c = ramp(EP.stone, 0.6);                                                   // pebble
    if (k > 0.7 && hash2(x, y, seed + 11) > 0.6) c = ramp(EP.grass, 0.3 + hash2(x, y, seed + 12) * 0.4);   // grass creeping in
    sp.set(x, y, c, 0.2, f > 0.9 ? MAT.WET : MAT.MATTE, (hash2(x, y, seed + 13) - 0.5) * 0.3, 0.15);
  }
  sp.anchor = { x: 0, y: h };
  return sp;
}

// A clump of rough grass gone to seed: blades leaning with the wind, a few pale seed heads, the odd dock leaf or
// yellow ragwort flower. ~12x12, anchor at the clump's base.
export function seedTuft(seed = 1) {
  const W = 13, H = 13, sp = new Sprite(W, H), R = (i) => hash2(i, seed, 77);
  const n = 7 + Math.floor(R(0) * 5);
  for (let k = 0; k < n; k++) {
    const bx = 6 + Math.round((R(k + 1) - 0.5) * 8), len = 4 + Math.floor(R(k + 20) * 6), lean = (R(k + 40) - 0.35) * 0.6;
    for (let j = 0; j < len; j++) {
      const x = Math.round(bx + lean * j), y = H - 1 - j, t = j / len;
      sp.set(x, y, ramp(EP.grass, 0.35 + t * 0.5 + R(k * 7 + j) * 0.08), j, MAT.FOLIAGE, lean * 0.6, 0.2);
      if (j === len - 1 && R(k + 60) > 0.55) { sp.set(x, y - 1, C(R(k + 80) > 0.5 ? '#c8bc94' : '#b0a47c'), j + 1, MAT.FOLIAGE, 0, -0.2); sp.set(x + (lean > 0 ? 1 : -1), y - 1, C('#9a8e68'), j + 1, MAT.FOLIAGE, 0, 0); }
    }
  }
  if (R(99) > 0.6) for (const [x, y] of [[4, 11], [5, 11], [4, 10], [3, 11]]) sp.set(x, y, ramp(EP.moss, 0.6), 1, MAT.FOLIAGE, -0.3, 0.3);   // dock leaf
  if (R(98) > 0.7) { sp.set(8, 4, C('#d8b030'), 8, MAT.FOLIAGE); sp.set(9, 4, C('#e8c440'), 8, MAT.FOLIAGE); sp.set(8, 3, C('#c09a28'), 9, MAT.FOLIAGE); }   // ragwort
  sp.anchor = { x: 6, y: H };
  return sp;
}
