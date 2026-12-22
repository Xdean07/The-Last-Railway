// Per-frame draw collection: turns world + entities into renderer sprite/light/occluder lists.
import { UNITS, TOTAL, DOORS, unitWindows, ROOF_LO, ROOF_TOP } from './train.js';
import { BODY_D, WALL_T, WALL_H, ROOF_H } from './consts.js';
import { CHUNK, TRACK_Y, TRACK2_Y, groundKey } from './world.js';
import { FW, FH } from '../art/chars.js';
import { MAT } from '../art/painter.js';

export class DrawList {
  constructor(atlas) { this.atlas = atlas; this.reset(); }
  reset() { this.ground = []; this.sorted = []; this.fwd = []; this.lights = []; this.occ = []; this.fx = []; this.post = []; }
  spr(key, sx, sy, o = {}) {
    const s = this.atlas.sprites.get(key);
    if (!s) { if (!this._warned) { console.warn('missing sprite', key); this._warned = true; } return null; }
    const fu = o.frame ? o.frame * (o.fw || s.w) : 0;
    const w = o.fw || s.w, h = s.h;
    return { x: Math.round(sx), y: Math.round(sy), w: o.cw ?? w, h: o.ch ?? h, u: s.u + fu + (o.cu || 0), v: s.v + (o.cv || 0), uw: o.cw ?? w, vh: o.ch ?? h, tint: o.tint, alpha: o.alpha, emis: o.emis, flip: o.flip, zb: o.zb, mat: o.mat, zs: o.zs, lm: o.lm, hole: o.hole, sort: o.sort ?? 0, ord: o.ord ?? 0 };
  }
  // place by ground anchor
  put(key, gx, gy, cam, o = {}) {
    const s = this.atlas.sprites.get(key);
    if (!s) return null;
    const ax = o.ax ?? s.anchor.x, ay = o.ay ?? s.anchor.y;
    const r = this.spr(key, gx - ax - cam.x, gy - ay - cam.y, o);
    if (!r) return null;
    r.sort = o.sort ?? gy;
    if (r.x > cam.w + 4 || r.y > cam.h + 4 || r.x + r.w < -4 || r.y + r.h < -4) return null;
    (o.layer === 'ground' ? this.ground : o.layer === 'fwd' ? this.fwd : this.sorted).push(r);
    return r;
  }
  light(L, cam, ox = 0, oy = 0, k = 1) {
    if (k <= 0.001) return;
    const x = L.x + ox - cam.x, y = L.y + oy - cam.y;
    if (x < -L.r || x > cam.w + L.r || y < -L.r - 70 || y > cam.h + L.r) return;
    this.lights.push({ x, y, z: L.z, r: L.r, c: L.c, i: (L.i ?? 1) * k, cone: L.cone, haze: L.haze, shadow: L.shadow, steps: L.steps, skip: L.skip, core: L.core });
  }
  occluder(O, cam, ox = 0, oy = 0) {
    this.occ.push({ x: O.x + ox - cam.x, y: O.y + oy - cam.y, w: O.w, h: O.h, top: O.top, lo: O.lo || 0, hi: O.hi || 0, round: O.round, vol: O.vol });
  }
  frame(env, cam, time) {
    this.sorted.sort((a, b) => a.sort - b.sort || a.ord - b.ord || a.x - b.x);
    // volumes first so solids overwrite them
    this.occ.sort((a, b) => (b.vol ? 1 : 0) - (a.vol ? 1 : 0));
    this.fwd.sort((a, b) => a.sort - b.sort);
    return { sprites: this.ground.concat(this.sorted), fwd: this.fwd, lights: this.lights, occluders: this.occ, fx: this.fx, env, cam, time };
  }
}

// Natural grounds that blend into each other; a higher number lies over a lower one.
const FAM_PRI = { ballast: 1, forest: 2, grass: 3, dirtsnow: 4, snow: 5 };

export function collectGround(dl, world, cam) {
  const G = 64;
  const tx0 = Math.floor(cam.x / G) - 1, tx1 = Math.floor((cam.x + cam.w) / G) + 1;
  const ty0 = Math.floor(cam.y / G) - 1, ty1 = Math.floor((cam.y + cam.h + 70) / G) + 1;
  // Each 32px cell takes its key from its centre. Natural grounds (FAM_PRI) also look at the cell's four corners:
  // where those differ, the cell shows the lowest family's tile with each higher family laid over it through an
  // organic mask (t.bl.<family>.<corner bits>), so seams between biomes and verges never read as straight steps.
  // Authored grounds (platforms, paving, floors) keep their exact 32px edges.
  const cx0 = tx0 * 2, cy0 = ty0 * 2, cw = (tx1 - tx0 + 1) * 2, ch = (ty1 - ty0 + 1) * 2;
  const corner = new Array((cw + 1) * (ch + 1));
  for (let j = 0; j <= ch; j++) for (let i = 0; i <= cw; i++) corner[j * (cw + 1) + i] = groundKey(world, (cx0 + i) * 32, (cy0 + j) * 32);
  const fam = (k) => { if (!k) return null; const a = k.indexOf('.', 2); return a < 0 ? null : k.slice(2, a); };
  const fams = [];
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
    const cx = cx0 + i, cy = cy0 + j, qx = ((cx % 2) + 2) % 2, qy = ((cy % 2) + 2) % 2;
    const sx = cx * 32 - cam.x, sy = cy * 32 - cam.y, o = { cu: qx * 32, cv: qy * 32, cw: 32, ch: 32 };
    const k = groundKey(world, cx * 32 + 16, cy * 32 + 16);
    if (!k) continue;
    const kf = fam(k);
    if (FAM_PRI[kf] == null) { const r = dl.spr(k, sx, sy, o); if (r) dl.ground.push(r); continue; }
    const ck = [corner[j * (cw + 1) + i], corner[j * (cw + 1) + i + 1], corner[(j + 1) * (cw + 1) + i], corner[(j + 1) * (cw + 1) + i + 1]];
    const cf = ck.map(c => { const f = fam(c); return FAM_PRI[f] == null ? kf : f; });
    fams.length = 0; for (const f of cf) if (!fams.includes(f)) fams.push(f);
    if (fams.length === 1) { const r = dl.spr(fams[0] === kf ? k : `t.${fams[0]}.0`, sx, sy, o); if (r) dl.ground.push(r); continue; }
    fams.sort((a, b) => FAM_PRI[a] - FAM_PRI[b]);
    const base = fams[0] === kf ? k : (ck.find(c => fam(c) === fams[0]) || `t.${fams[0]}.0`);
    const r = dl.spr(base, sx, sy, o); if (r) dl.ground.push(r);
    for (let n = 1; n < fams.length; n++) {
      let bits = 0;
      for (let c = 0; c < 4; c++) if (FAM_PRI[cf[c]] >= FAM_PRI[fams[n]]) bits |= 1 << c;
      if (!bits) continue;
      const f = dl.spr(bits === 15 ? (ck.find(c => fam(c) === fams[n]) || `t.${fams[n]}.0`) : `t.bl.${fams[n]}.${bits}`, sx, sy, o);
      if (f) dl.ground.push(f);
    }
  }
  // rails
  // rails take their snow from the ground under them, so where the bed blends between snowy and bare the rails
  // change in the same patches instead of at one straight x
  const snowy = (x, y) => {
    const k = groundKey(world, x + 16, y);
    if (k && /^t\.(dirtsnow|snow|ballast|grass|forest)\./.test(k)) return k.includes('snow');
    const b = world.biomeAt(x); return b === 'snow' || b === 'yard';   // authored ground: go by the biome
  };
  for (let tx = Math.floor(cam.x / 32) - 1; tx <= Math.floor((cam.x + cam.w) / 32) + 1; tx++) {
    const x = tx * 32;
    for (const ty of [TRACK_Y, TRACK2_Y]) {
      if (ty === TRACK2_Y && !world.hasTrack2(x + 16)) continue;
      if (ty - 13 >= cam.y + cam.h + 40 || ty + 13 <= cam.y - 40) continue;
      const here = snowy(x, ty);
      const r = dl.spr(here ? 't.tracksnow' : 't.track', x - cam.x, ty - 13 - cam.y); if (r) dl.ground.push(r);
      if (here) continue;
      // a bare segment beside a snowy one takes a ragged tongue of snow from that side
      for (const [dx, side] of [[-32, 'L'], [32, 'R']]) if (snowy(x + dx, ty)) { const f = dl.spr(`t.tracksnow.${side}`, x - cam.x, ty - 13 - cam.y); if (f) dl.ground.push(f); }
    }
  }
  // location ground decals (platform edges etc.)
  for (const loc of world.locations) {
    if (loc.x1 < cam.x - 64 || loc.x0 > cam.x + cam.w + 64) continue;
    if (loc.decals) for (const d of loc.decals) {
      if (d.x > cam.x + cam.w || d.x + 64 < cam.x) continue;
      const r = dl.spr(d.key, d.x - cam.x, d.y - cam.y, d.o || {});
      if (r) dl.ground.push(r);
    }
  }
}

export function collectScenery(dl, world, cam) {
  // moonlight (env.moon): a far, high, wide light that stands in for a directional one. Everything tall throws a
  // long soft shadow across the ground away from it, and the ground falls off gently toward the far side, so open
  // country reads as lit by the sky instead of by a flat ambient wash.
  const moon = world.env?.moon;
  if (moon && (moon.i ?? 1) > 0.01) {
    const a = moon.dir ?? -2.3, D = 1100;
    dl.lights.push({ x: cam.w * 0.5 + Math.cos(a) * D, y: cam.h * 0.5 + Math.sin(a) * D, z: moon.z ?? 720, r: 4200, c: moon.c, i: moon.i ?? 1, haze: 0, steps: 48 });
  }
  const c0 = Math.floor((cam.x - 160) / CHUNK), c1 = Math.floor((cam.x + cam.w + 160) / CHUNK);
  for (let ci = c0; ci <= c1; ci++) {
    const c = world.chunk(ci);
    for (const p of c.props) dl.put(p.key, p.x, p.y, cam, { sort: p.sort, layer: p.layer });
    for (const L of c.lights) dl.light(L, cam, 0, 0, world.env?.sceneryLights ?? 1);
    for (const O of c.occ) dl.occluder(O, cam);
  }
  for (const loc of world.locations) {
    if (loc.x1 < cam.x - 200 || loc.x0 > cam.x + cam.w + 200) continue;
    for (const p of loc.props) {
      if (p.hidden || (p.visible && !p.visible(world))) continue;
      const key = typeof p.key === 'function' ? p.key(world) : p.key;
      if (!key) continue;
      dl.put(key, p.x, p.y, cam, { sort: p.sort ?? p.y, emis: typeof p.emis === 'function' ? p.emis(world) : p.emis, layer: typeof p.layer === 'function' ? p.layer(world) : p.layer, alpha: typeof p.alpha === 'function' ? p.alpha(world) : p.alpha, ord: p.ord, flip: p.flip, lm: p.lm, hole: p.hole, ax: p.ax, ay: p.ay });
    }
    for (const L of loc.lights) {
      const k = typeof L.k === 'function' ? L.k(world) : (L.k ?? 1);
      dl.light(L, cam, 0, 0, k);
    }
    for (const O of loc.occ) if (!O.when || O.when(world)) dl.occluder(O, cam);
    if (loc.collect) loc.collect(dl, world, cam);
  }
}

function flick(train, group, t) {
  const f = train.flicker[group];
  if (!f) return 1;
  // deterministic flicker pattern tied to time
  const n = Math.sin(t * 37.0) * Math.sin(t * 13.3 + 1.7) + Math.sin(t * 5.1);
  return f.base + (n > f.th ? f.amp : 0);
}

export function collectTrain(dl, world, train, cam, opts = {}) {
  if (!train.visible) return;
  const tx = Math.round(train.x), ty = train.y0;
  if (tx + TOTAL < cam.x - 64 || tx > cam.x + cam.w + 64) return;
  const inside = opts.inside ?? world.insideFade;   // 1 = player inside this train
  const t = world.time;
  // floors (ground layer, after rails)
  for (const u of UNITS) {
    const key = `tr.floor.${u.kind}`;
    const s = dl.atlas.sprites.get(key);
    const fx = u.kind === 'vest' ? 0 : 8;
    const r = dl.spr(key, tx + u.x + fx - cam.x, ty + WALL_T - cam.y);
    if (r) dl.ground.push(r);
  }
  // north walls
  for (const u of UNITS) dl.put(`tr.nwall.${u.kind}`, tx + u.x, ty + WALL_T, cam, { ax: 0, sort: ty + WALL_T, emis: train.sweep != null && u.x + 40 > train.sweep ? 0 : lampK(train, u.kind === 'cab' ? 'cab' : u.id, t) });
  // end walls (caps)
  const ends = [{ x: 0, k: 'tr.endsolid' }, { x: UNITS[0].len - WALL_T, k: 'tr.end' }, { x: UNITS[2].x, k: 'tr.end' }, { x: UNITS[2].x + UNITS[2].len - WALL_T, k: 'tr.end' }, { x: UNITS[4].x, k: 'tr.end' }, { x: TOTAL - WALL_T, k: 'tr.endsolid' }];
  for (const e of ends) dl.put(e.k, tx + e.x, ty + BODY_D, cam, { ax: 0, sort: ty + BODY_D - 0.5, ord: -1 });
  // furniture
  for (const p of train.layout) {
    if (p.kind === 'anchor' || train.hiddenProps.has(p.id)) continue;
    let key = p.kind, gy = ty + p.y + p.fd, gx = tx + p.x;
    const o = { ax: 0, sort: gy };
    if (key === 'thermos') {
      o.zb = p.onTop; gy = ty + p.y + p.fd; o.sort = gy + 0.1; dl.put('prop.thermos', gx, gy - p.onTop, cam, { ...o, ax: 0, ay: 8 });
      // tea being poured (the scene holds its 'tea' lock): a thin wisp of steam curls up off the flask and thins out
      if (opts.steam && p.id === 'coachB.kettle') for (let i = 0; i < 5; i++) {
        const ph = (world.time * 0.55 + i / 5) % 1, rise = ph * 16;
        dl.put('tr.steam', gx + 2 + Math.sin(world.time * 2.1 + i * 1.7 + ph * 5) * (1 + ph * 2.5), gy - p.onTop - 8 - rise, cam, { ax: 2, ay: 2, layer: 'fwd', sort: gy + 0.2, alpha: Math.sin(ph * Math.PI) * 0.8, lm: 0.7, emis: 0.12 });
      }
      continue;
    }
    if (p.wallMounted) { o.sort = p.south ? ty + BODY_D - WALL_T - 0.1 : ty + WALL_T + 0.1; }
    dl.put(key, gx, gy, cam, o);
    if (p.kind === 'table' && p.id.match(/coachA\.table\.n[135]$|coachB\.table\.n1$/)) {
      dl.put('tlamp', gx + 3, gy - 12 - 1, cam, { ax: 0, ay: 10, sort: gy + 0.05, emis: lampK(train, p.id.startsWith('coachA') ? 'coachA' : 'coachB', t) });
    }
  }
  for (const p of train.extraProps) {
    if (p.hidden) continue;
    const key = typeof p.key === 'function' ? p.key(world) : p.key;
    const lift = p.onTop || 0;
    dl.put(key, tx + p.x, ty + p.y - lift, cam, { sort: ty + p.y + (p.sortBias ?? (lift ? 0.1 : 0)), zb: lift || p.zb, emis: typeof p.emis === 'function' ? p.emis(world) : p.emis, ax: p.ax, ay: p.ay, flip: p.flip, alpha: p.alpha });
  }
  for (const L of train.extraLights || []) { const k = typeof L.k === 'function' ? L.k(world) : (L.k ?? 1); dl.light(L, cam, tx, ty, k); }
  // south wall: cut when inside, exterior when outside (cross-fade with forward pass)
  for (const u of UNITS) {
    const gy = ty + BODY_D;
    if (inside >= 0.5) dl.put(`tr.scut.${u.kind}`, tx + u.x, gy, cam, { ax: 0, sort: gy });
    const extKey = train.windowsLit ? `tr.sext.${u.kind}` : `tr.sextdark.${u.kind}`;
    if (inside < 0.5) dl.put(extKey, tx + u.x, gy + 4, cam, { ax: 0, sort: gy, emis: lampK(train, u.id, t) });
    else if (inside < 0.999) dl.put(extKey, tx + u.x, gy + 4, cam, { ax: 0, sort: gy, layer: 'fwd', alpha: 1 - inside, emis: lampK(train, u.id, t) });
    // roof
    const ra = 1 - inside;
    if (ra > 0.001) dl.put(`tr.roof.${u.kind}`, tx + u.x, ty + BODY_D - ROOF_H, cam, { ax: 0, ay: BODY_D, sort: gy + 1, layer: ra >= 0.999 ? undefined : 'fwd', alpha: ra, lm: 0.12 });   // fading roof: not lit by the lamps beneath it
  }
  // a train the player is outside, opened by a scene (viewInside), is seen through rainy glass: a translucent veil
  // over each unit's projected box. The player's own empty train reads colder and dimmer than a lit stranger.
  const veil = train.viewInside || 0;
  if (veil > 0.01) {
    // the player's own train is opened only because it stands between camera and player: its veil stops at the
    // north wall so the ground behind it (and the player) stays clear
    const cold = train.id === 'main', VH = cold ? BODY_D - WALL_T : BODY_D + ROOF_TOP;
    for (const u of UNITS) for (let x = 0; x < u.len; x += 128) dl.put('tr.veil', tx + u.x + x, ty + BODY_D, cam, { ax: 0, ay: VH, cw: Math.min(128, u.len - x), ch: VH, cv: 112 - VH, layer: 'fwd', sort: ty + BODY_D + 2, alpha: Math.min(1, veil * (cold ? 1.5 : 1.1)), tint: cold ? [0.16, 0.2, 0.32] : undefined, emis: 0 });
  }
  // panes a scene keeps fogged thick (train-local seat points): over the veil, and drawn whatever its amount
  for (const f of train.fogPanes || []) dl.put('tr.fogpane', tx + f.x, ty + f.y, cam, { ax: 17, ay: 30, layer: 'fwd', sort: ty + BODY_D + 3, alpha: f.a ?? 1, emis: 0 });
  // lights
  const moon = world.env?.moon;
  for (const L of train.lights) {
    let k = train.power[L.group] ?? 1;
    // a coach with its lamps out under a moonlit sky: each north window lets in a faint cold wash instead, so the
    // seats and aisle keep their shapes in the dark (small and unshadowed; the flashlight still owns the scene)
    if (moon && L.id && L.id.includes('.spillN') && k < 1) {
      const mk = (1 - Math.max(0, k)) * (moon.i ?? 1);
      if (mk > 0.01) dl.light({ x: L.x, y: L.y + 6, z: 26, r: 70, c: moon.c, i: 1.3 * mk, haze: 0, shadow: false }, cam, tx, ty, 1);
    }
    if (k <= 0) continue;
    if (train.sweep != null && L.group !== 'head' && L.x > train.sweep) continue;
    if (train.lampOff && train.lampOff.has(L.id)) continue;
    k *= flick(train, L.group, t);
    // a train standing at a platform dips its headlight; the beam opens to full as it gets under way
    if (L.cone && L.group === 'head') k *= 0.45 + 0.55 * Math.min(1, Math.abs(train.speed || 0) / 10);
    // seen from outside through the veil, the player's own empty train goes dim and cold beside the lit stranger
    // light budget behind the veil: the rain on the glass hides fine shadow detail, so lamps there march a short,
    // coarse shadow (the seat-back shadows that give the coach its depth stay; their edges were never going to read)
    if (veil > 0.01 && L.group !== 'head') {
      if (train.id === 'main' && L.id && L.id.includes('spillN')) continue;   // too faint to see once the coach is dimmed
      const cheap = { ...L, steps: 4, haze: 0 };                                // no lamp haze is visible through the veil
      if (train.id === 'main') cheap.c = [L.c[0] * (1 - 0.5 * veil), L.c[1] * (1 - 0.3 * veil), L.c[2]];
      dl.light(cheap, cam, tx, ty, train.id === 'main' ? k * (1 - 0.55 * veil) : k); continue;
    }
    dl.light(L, cam, tx, ty, k);
  }
  // occluders
  for (const O of train.occ) {
    if (O.door) {
      const d = DOORS.find(dd => dd.side === 'E' && Math.abs(dd.x - O.x) < 2);
      if (d && train.doors[d.id].open < 0.5) { dl.occluder({ ...O, lo: 0, hi: 0 }, cam, tx, ty); continue; }
    }
    dl.occluder(O, cam, tx, ty);
  }
  for (const d of DOORS.filter(d => d.side === 'S')) {
    if (train.doors[d.id].open > 0.5) dl.occluder({ x: d.x, y: BODY_D - WALL_T, w: d.w, h: WALL_T, top: ROOF_TOP, lo: 0, hi: 28 }, cam, tx, ty);
  }
  for (const p of train.layout) {
    if (p.kind.startsWith('seat') || p.kind === 'table' || p.kind === 'heater' || p.kind === 'locker' || p.kind === 'counter' || p.kind === 'console' || p.kind === 'bench.in') {
      dl.occluder({ x: p.x + 1, y: p.y + 1, w: p.fw - 2, h: p.fd - 2, top: ROOF_TOP, lo: p.h, hi: ROOF_LO }, cam, tx, ty);
    }
  }
}

function lampK(train, group, t) { const k = train.power[group] ?? 1; return Math.max(0, k * flick(train, group, t)); }

export function collectActor(dl, world, a, cam) {
  if (a.hidden) return;
  const [wx, wy] = a.worldPos(world);
  const key = `ch.${a.cast}.${a.pose}.${a.dir === 'left' || a.dir === 'right' ? 'side' : a.dir}`;
  const s = dl.atlas.sprites.get(key);
  if (!s) return;
  const frames = s.w / FW;
  const f = Math.floor(a.frame) % frames;
  dl.put(key, Math.round(wx), Math.round(wy), cam, { ax: 8, ay: FH - 1, fw: FW, frame: f, flip: a.dir === 'left', sort: wy + (a.sortBias || 0), alpha: a.alpha, tint: a.tint });
  // occluder (soft round), inside roofed train adds roof band
  const inTrain = a.parent !== 'world';
  const top = a.pose === 'sit' || a.pose === 'sleep' || a.pose === 'sitphone' ? 18 : 22;
  dl.occluder({ x: wx - 4, y: wy - 3, w: 8, h: 6, top: inTrain ? ROOF_TOP : top, lo: inTrain ? top : 0, hi: inTrain ? ROOF_LO : 0, round: true }, cam);
  // carried light (flashlight cone)
  if (a.flashlight && a.flashlight.on) {
    const ang = { right: 0, left: Math.PI, up: -Math.PI / 2, down: Math.PI / 2 }[a.dir] ?? 0;
    dl.light({ x: wx + Math.cos(ang) * 4, y: wy + Math.sin(ang) * 2, z: 12, r: 150, c: [0.95, 0.95, 0.85], i: a.flashlight.k ?? 1.2, cone: { dir: ang, outer: 0.5, inner: 0.22 }, haze: 0.14, skip: 9 }, cam);
  }
  // carried lantern: a warm omni pool at hand height, with a gentle flame flicker
  if (a.lantern && a.lantern.on !== false) {
    const side = a.dir === 'left' ? -5 : 5, fl = 1 + Math.sin(world.time * 11 + a.x * 0.1) * 0.04 + Math.sin(world.time * 23) * 0.03;
    dl.light({ x: wx + side, y: wy + 1, z: 10, r: a.lantern.r ?? 110, c: a.lantern.c ?? [1.0, 0.68, 0.36], i: (a.lantern.i ?? 1.15) * fl, haze: a.lantern.haze ?? 0.18, skip: 11 }, cam);   // shadowed by everyone but the carrier (skip), so the people and things around a lantern throw soft shadows away from it
    dl.put('prop.lantern', Math.round(wx + side), Math.round(wy + 1), cam, { sort: wy + 0.6, emis: 1.6, ay: 19 });
  }
}
