// Rain / snow / dust FX in world space, excluded under roofs. Deterministic per time.
import { hash2 } from '../core/rng.js';

export function weatherFx(dl, world, cam, t, w, roofed) {
  if (!w || (!w.rain && !w.snow && !w.motes)) return;
  const out = dl.fx;
  if (w.rain > 0) {
    const n = Math.floor(w.rain * 700);
    const fallSpeed = 260, zTop = 90;
    const wind = w.windX ?? -14;
    for (let i = 0; i < n; i++) {
      const period = zTop / fallSpeed + hash2(i, 1, 3) * 0.1;
      const phase = (t / period + hash2(i, 2, 3)) % 1;
      const cycle = Math.floor(t / period + hash2(i, 2, 3));
      const gx = cam.x - 40 + hash2(i, cycle, 5) * (cam.w + 80);
      const gy = cam.y - 20 + hash2(i, cycle, 6) * (cam.h + 120);
      const z = zTop * (1 - phase);
      if (roofed(gx, gy) || roofed(gx, gy - z)) continue;
      const sx = gx - cam.x + wind * (1 - phase) * 0.6, sy = gy - cam.y - z;
      const len = 7;
      if (z > 1.5) out.push([sx, sy - len, sx + wind * 0.05, sy, 0.55, 0.62, 0.75, 1.0]);
      else out.push([sx - 1.5, sy, sx + 1.5, sy, 0.6, 0.65, 0.75, 1.0]); // splash
    }
  }
  if (w.snow > 0) {
    const n = Math.floor(w.snow * 500);
    for (let i = 0; i < n; i++) {
      const period = 3.2 + hash2(i, 1, 7) * 2;
      const ph = (t / period + hash2(i, 2, 7)) % 1;
      const cyc = Math.floor(t / period + hash2(i, 2, 7));
      const gx = cam.x - 60 + hash2(i, cyc, 8) * (cam.w + 120) + Math.sin(t * 1.3 + i) * 6 + (w.windX ?? -20) * ph;
      const gy = cam.y - 20 + hash2(i, cyc, 9) * (cam.h + 120);
      const z = 70 * (1 - ph);
      if (roofed(gx, gy) || roofed(gx, gy - z)) continue;
      const sx = gx - cam.x, sy = gy - cam.y - z;
      const s = hash2(i, 3, 7) > 0.7 ? 2 : 1.2;
      out.push([sx, sy, sx + s, sy + 0.01, 0.9, 0.95, 1.0, s]);
    }
  }
  if (w.motes > 0) {
    const n = Math.floor(w.motes * 120);
    for (let i = 0; i < n; i++) {
      const gx = cam.x + ((hash2(i, 1, 2) * cam.w + t * 3 * (hash2(i, 3, 2) - 0.5)) % cam.w + cam.w) % cam.w;
      const gy = cam.y + ((hash2(i, 4, 2) * cam.h + t * 2) % cam.h);
      const sx = gx - cam.x, sy = gy - cam.y - 10 - 8 * Math.sin(t * 0.5 + i);
      out.push([sx, sy, sx + 1, sy + 0.01, 0.5, 0.45, 0.35, 1]);
    }
  }
}
