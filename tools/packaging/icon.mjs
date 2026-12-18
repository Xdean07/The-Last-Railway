// Original procedural pixel-art icon: a warmly lit train window with a hanging lamp, on a dark blue night.
// The art is drawn on a small pixel grid (16 or 32) and scaled up with nearest neighbour, so every size stays crisp.
import { encodePNG } from './png.mjs';

const hex = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16), 255];
const C = {
  clear: [0, 0, 0, 0], edge: hex('#243466'), sky0: hex('#142047'), sky1: hex('#0b1229'), star: hex('#c9d6ff'), starDim: hex('#5d6fa8'),
  halo: hex('#2c2a4f'), frame: hex('#3d2516'), frameHi: hex('#6a4127'), sill: hex('#8a5a34'), coach: hex('#4a1e22'), coachHi: hex('#6b2b2c'),
  pane0: hex('#ffd982'), pane1: hex('#f7a845'), pane2: hex('#e07a2e'), lamp: hex('#fff6d2'), lampRim: hex('#ffe9a0'), cord: hex('#7a4a22'),
  rain: hex('#ffc56a'),
};

/** Returns RGBA pixels of the icon drawn on an n x n grid (n = 16 or 32). */
export function drawGrid(n) {
  const px = new Uint8Array(n * n * 4);
  const s = n / 32; // design units are a 32 grid
  const set = (x, y, c) => { if (x < 0 || y < 0 || x >= n || y >= n) return; px.set(c, (y * n + x) * 4); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    // rounded square background
    const u = (x + 0.5) / s, v = (y + 0.5) / s; // in 0..32
    const r = 6, dx = Math.max(r - u, u - (32 - r), 0), dy = Math.max(r - v, v - (32 - r), 0);
    const d = Math.hypot(dx, dy);
    if (d > r) continue;
    const onEdge = d > r - 1.2 / s * 0.9 || x === 0 || y === 0 || x === n - 1 || y === n - 1;
    let c = v < 16 ? C.sky0 : C.sky1;
    if (onEdge) c = C.edge;
    // coach body band at the bottom
    if (!onEdge && v > 25) c = v < 26.5 ? C.coachHi : C.coach;
    // window glow halo
    const wx0 = 8, wx1 = 24, wy0 = 6, wy1 = 22;
    const ox = Math.max(wx0 - u, u - wx1, 0), oy = Math.max(wy0 - v, v - wy1, 0);
    if (!onEdge && v <= 25 && Math.hypot(ox, oy) < 2.2 && Math.hypot(ox, oy) > 0) c = C.halo;
    // window frame + pane
    if (u >= wx0 && u <= wx1 && v >= wy0 && v <= wy1) {
      const inner = u >= wx0 + 2 && u <= wx1 - 2 && v >= wy0 + 2 && v <= wy1 - 2;
      if (!inner) c = (v < wy0 + 1 || u < wx0 + 1) ? C.frameHi : C.frame;
      else {
        const t = (v - (wy0 + 2)) / (wy1 - wy0 - 4);
        c = t < 0.4 ? C.pane0 : t < 0.75 ? C.pane1 : C.pane2;
        if (Math.abs(v - 10.5) < 0.5 && s >= 1) c = C.frame; // transom bar (32 grid only)
      }
    }
    // sill
    if (u >= 6 && u <= 26 && v > 22 && v <= 24) c = v <= 23 ? C.sill : C.frame;
    set(x, y, c);
  }
  // lamp hanging in the window: cord + bulb (+ rain streak flecks on the glass at 32)
  if (n >= 32) {
    for (let y = 11; y <= 13; y++) set(16, y, C.cord);
    for (const [x, y] of [[15, 14], [16, 14], [17, 14], [14, 15], [15, 15], [16, 15], [17, 15], [18, 15], [15, 16], [16, 16], [17, 16]]) set(x, y, C.lamp);
    for (const [x, y] of [[14, 14], [18, 14], [14, 16], [18, 16], [16, 17]]) set(x, y, C.lampRim);
    for (const [x, y] of [[11, 13], [12, 15], [20, 12], [21, 14], [12, 18], [21, 18], [19, 19]]) set(x, y, C.rain);
    for (const [x, y, b] of [[4, 6, 1], [27, 4, 1], [29, 10, 0], [3, 15, 0], [26, 1 + 1, 0], [6, 2, 0]]) set(x, y, b ? C.star : C.starDim);
  } else { // small grids: details designed on 16, mapped to n
    const k = n / 16, at = (x, y, c) => set(Math.round(x * k), Math.round(y * k), c);
    const c0 = Math.round(7 * k), c1 = Math.round(9 * k) - 1, r0 = Math.round(6 * k), r1 = Math.round(8 * k) - 1;
    for (let y = Math.round(5 * k); y < r0; y++) set(Math.round(8 * k), y, C.cord);
    for (let y = r0; y <= r1; y++) for (let x = c0; x <= c1; x++) set(x, y, C.lamp);
    at(2, 3, C.star); at(13, 2, C.starDim);
  }
  return px;
}

function scale(src, n, k) {
  const m = n * k, out = new Uint8Array(m * m * 4);
  for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) out.set(src.subarray(((y / k | 0) * n + (x / k | 0)) * 4, ((y / k | 0) * n + (x / k | 0)) * 4 + 4), (y * m + x) * 4);
  return out;
}

export const ICON_SIZES = [16, 24, 32, 48, 64, 128, 256];

/** PNG buffer for one size: multiples of 32 scale the 32 grid, multiples of 16 the 16 grid, 24 is drawn natively. */
export function iconPNG(size) {
  if (size % 32 === 0) return encodePNG(size, size, scale(drawGrid(32), 32, size / 32));
  if (size % 16 === 0) return encodePNG(size, size, scale(drawGrid(16), 16, size / 16));
  return encodePNG(size, size, drawGrid(size));
}

/** ICO file containing PNG-compressed images for every size. */
export function buildICO(sizes = ICON_SIZES) {
  const imgs = sizes.map((s) => ({ s, png: iconPNG(s) }));
  const head = Buffer.alloc(6 + 16 * imgs.length);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(imgs.length, 4);
  let off = head.length;
  imgs.forEach(({ s, png }, i) => {
    const e = 6 + i * 16;
    head[e] = s >= 256 ? 0 : s; head[e + 1] = s >= 256 ? 0 : s; head[e + 2] = 0; head[e + 3] = 0;
    head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6); head.writeUInt32LE(png.length, e + 8); head.writeUInt32LE(off, e + 12);
    off += png.length;
  });
  return Buffer.concat([head, ...imgs.map((i) => i.png)]);
}
