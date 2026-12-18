// Pixel painter: authors albedo + height/material/normal + emissive in lockstep.
// Every sprite in the game is drawn by original code in this module family.
import { hexToRgb, clamp } from '../core/math.js';
import { hash2, fbm, vnoise } from '../core/rng.js';

export const MAT = { MATTE: 0, WOOD: 1, METAL: 2, WET: 3, GLASS: 4, FABRIC: 5, CHAR: 6, WATER: 7, SNOW: 8, FOLIAGE: 9, UNLIT: 10 };

export const C = (h) => (typeof h === 'string' ? hexToRgb(h) : h);
export const shade = (c, k) => [clamp(c[0] * k, 0, 255), clamp(c[1] * k, 0, 255), clamp(c[2] * k, 0, 255)];
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const add = (a, k) => [clamp(a[0] + k, 0, 255), clamp(a[1] + k, 0, 255), clamp(a[2] + k, 0, 255)];
// pick from a ramp (array of colors) by t in [0,1]
export function ramp(r, t) { const i = clamp(Math.round(t * (r.length - 1)), 0, r.length - 1); return C(r[i]); }

export class Sprite {
  constructor(w, h, name = '') {
    this.w = w; this.h = h; this.name = name;
    this.alb = new Uint8ClampedArray(w * h * 4);
    this.dat = new Uint8ClampedArray(w * h * 4);
    this.emi = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) { this.dat[i * 4 + 2] = 128; this.dat[i * 4 + 3] = 128; }
    this.anchor = { x: 0, y: h }; // foot anchor in sprite px
  }
  in(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  // set a pixel: color, height (px), material, normal (nx, ny screen-space: +y = facing camera/south)
  set(x, y, c, h = 0, m = 0, nx = 0, ny = 0, a = 255) {
    x |= 0; y |= 0;
    if (!this.in(x, y)) return;
    const i = (y * this.w + x) * 4;
    c = C(c);
    this.alb[i] = c[0]; this.alb[i + 1] = c[1]; this.alb[i + 2] = c[2]; this.alb[i + 3] = a;
    this.dat[i] = clamp(h, 0, 63.9) / 64 * 255; this.dat[i + 1] = m;
    this.dat[i + 2] = clamp(nx, -1, 1) * 127.5 + 127.5; this.dat[i + 3] = clamp(ny, -1, 1) * 127.5 + 127.5;
  }
  glow(x, y, c, k = 1) {
    x |= 0; y |= 0; if (!this.in(x, y)) return;
    const i = (y * this.w + x) * 4; c = C(c);
    this.emi[i] = clamp(c[0] * k, 0, 255); this.emi[i + 1] = clamp(c[1] * k, 0, 255); this.emi[i + 2] = clamp(c[2] * k, 0, 255); this.emi[i + 3] = 255;
  }
  get(x, y) { const i = (y * this.w + x) * 4; return [this.alb[i], this.alb[i + 1], this.alb[i + 2], this.alb[i + 3]]; }
  height(x, y) { return this.dat[(y * this.w + x) * 4] / 255 * 64; }
  has(x, y) { return this.in(x, y) && this.alb[(y * this.w + x) * 4 + 3] > 0; }
  clear(x, y) { if (!this.in(x, y)) return; const i = (y * this.w + x) * 4; this.alb[i + 3] = 0; this.emi[i + 3] = 0; }
  // fill rect with function(u,v,x,y)->color
  fill(x0, y0, w, h, col, hgt = 0, m = 0, nx = 0, ny = 0) {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const c = typeof col === 'function' ? col(x - x0, y - y0, x, y) : col;
      if (c == null) continue;
      const hh = typeof hgt === 'function' ? hgt(x - x0, y - y0) : hgt;
      this.set(x, y, c, hh, m, nx, ny);
    }
  }
  // outline any opaque pixels' outer edge with a dark color (1px), only on transparent neighbors
  outline(col, mode = 'all') {
    const w = this.w, h = this.h, src = new Uint8ClampedArray(this.alb);
    const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && src[(y * w + x) * 4 + 3] > 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (op(x, y)) continue;
      const n = op(x - 1, y) || op(x + 1, y) || op(x, y - 1) || op(x, y + 1);
      if (!n) continue;
      if (mode === 'bottom' && !op(x, y - 1)) continue;
      // use height of neighbour
      let hh = 0;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (op(x + dx, y + dy)) hh = Math.max(hh, this.height(x + dx, y + dy));
      const i = (y * w + x) * 4;
      const m = this.dat[((y - 1 >= 0 && op(x, y - 1) ? (y - 1) * w + x : y * w + x)) * 4 + 1];
      this.set(x, y, col, hh, m || 0, 0, 0.2);
    }
  }
  // 2.5D box: footprint (fx, fd) at sprite x0; height h. top drawn first (rows 0..fd-1), front face below.
  // topCol(u,v) / frontCol(u,v); returns rows used = fd + h.
  box(x0, y0, fw, fd, h, topCol, frontCol, m = 0, opts = {}) {
    // top face
    for (let v = 0; v < fd; v++) for (let u = 0; u < fw; u++) {
      const c = topCol(u, v);
      if (c) this.set(x0 + u, y0 + v, c, h, opts.topMat ?? m, 0, 0);
    }
    // front face
    for (let v = 0; v < h; v++) for (let u = 0; u < fw; u++) {
      const c = frontCol(u, v);
      if (c) this.set(x0 + u, y0 + fd + v, c, h - v - 0.5, opts.frontMat ?? m, 0, 0.92);
    }
  }
}

// noise-driven mottling helper
export function mottle(base, x, y, seed, amt = 0.08, scale = 0.35) {
  const n = fbm(x * scale, y * scale, seed, 3) - 0.5;
  const r = hash2(x, y, seed + 7) - 0.5;
  return shade(base, 1 + n * amt * 2 + r * amt * 0.6);
}
export { hash2, fbm, vnoise };

// Atlas: shelf-packs sprites into three canvases.
export class Atlas {
  constructor(size = 2048) {
    this.size = size;
    this.sprites = new Map();
    this.list = [];
  }
  add(name, sp) { sp.name = name; this.sprites.set(name, sp); this.list.push(sp); return sp; }
  get(name) { const s = this.sprites.get(name); if (!s) throw new Error('Missing sprite ' + name); return s; }
  pack() {
    const S = this.size;
    const sorted = [...this.list].sort((a, b) => b.h - a.h);
    let x = 1, y = 1, rowH = 0, W = S;
    for (const sp of sorted) {
      if (sp.w + 2 > W) throw new Error('Sprite too wide ' + sp.name);
      if (x + sp.w + 1 > W) { x = 1; y += rowH + 2; rowH = 0; }
      sp.u = x; sp.v = y;
      x += sp.w + 2; rowH = Math.max(rowH, sp.h);
    }
    const H = Math.max(256, 1 << Math.ceil(Math.log2(y + rowH + 2)));
    if (H > 8192) throw new Error('Atlas overflow');
    const ia = new ImageData(W, H), id = new ImageData(W, H), ie = new ImageData(W, H);
    for (let i = 0; i < W * H; i++) { id.data[i * 4 + 2] = 128; id.data[i * 4 + 3] = 128; }
    for (const sp of sorted) {
      for (let yy = 0; yy < sp.h; yy++) {
        const di = ((sp.v + yy) * W + sp.u) * 4, si = yy * sp.w * 4, n = sp.w * 4;
        ia.data.set(sp.alb.subarray(si, si + n), di);
        id.data.set(sp.dat.subarray(si, si + n), di);
        ie.data.set(sp.emi.subarray(si, si + n), di);
      }
    }
    // Raw ImageData uploads keep data-channel alpha (normal.y) unpremultiplied.
    this.alb = ia; this.dat = id; this.emi = ie; this.W = W; this.H = H;
    return this;
  }
}
