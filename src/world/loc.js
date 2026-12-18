// Location builder helper: authored props/lights/occluders/colliders/interactables in world coordinates.
export class Loc {
  constructor(id, x0, x1, opts = {}) {
    this.id = id; this.x0 = x0; this.x1 = x1; this.y0 = opts.y0 ?? null; this.y1 = opts.y1 ?? null;
    this.props = []; this.lights = []; this.occ = []; this.colliders = []; this.decals = []; this.interact = []; this.regions = [];
    this.roofs = []; // {x,y,w,h} rain-free zones
  }
  prop(key, x, y, o = {}) { const p = { key, x, y, ...o }; this.props.push(p); return p; }
  light(x, y, z, r, c, i = 1, o = {}) { const L = { x, y, z, r, c, i, haze: 0.15, ...o }; this.lights.push(L); return L; }
  block(x, y, w, h, top = 0, o = {}) { const c = { x, y, w, h, ...o }; this.colliders.push(c); if (top > 0) this.occ.push({ x, y, w, h, top, lo: o.lo || 0, hi: o.hi || 0, when: o.when }); return c; }
  occlude(x, y, w, h, top, o = {}) { this.occ.push({ x, y, w, h, top, ...o }); }
  decal(key, x, y, o = {}) { this.decals.push({ key, x, y, o }); }
  region(x, y, w, h, tile) { this.regions.push({ x, y, w, h, tile }); }
  roof(x, y, w, h) { this.roofs.push({ x, y, w, h }); }
  groundAt(wx, wy) {
    for (let i = this.regions.length - 1; i >= 0; i--) { const r = this.regions[i]; if (wx >= r.x && wx < r.x + r.w && wy >= r.y && wy < r.y + r.h) return typeof r.tile === 'function' ? r.tile(wx, wy) : r.tile + '.' + (((Math.floor(wx / 64) * 7 + Math.floor(wy / 64) * 13) % 4 + 4) % 4); }
    return null;
  }
  roofed(gx, gy) { for (const r of this.roofs) if (gx >= r.x && gx < r.x + r.w && gy >= r.y && gy < r.y + r.h) return true; return false; }
  on(id, x, y, label, act, o = {}) { const it = { id, x, y, label, act, parent: 'world', r: 18, ...o }; this.interact.push(it); return it; }
}
