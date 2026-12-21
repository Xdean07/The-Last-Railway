// World: continuous rail corridor with streamed scenery chunks, authored locations,
// trains with local frames, and the per-frame draw collection for the renderer.
import { UNITS, TOTAL, DOORS, buildTrainLayout, buildTrainColliders, buildTrainLights, buildTrainOccluders, unitWindows, ROOF_LO, ROOF_TOP } from './train.js';
import { BODY_D, WALL_T, WALL_H, ROOF_H, TRACK_OFFSET } from './consts.js';
import { hash2, RNG, vnoise } from '../core/rng.js';
import { clamp } from '../core/math.js';

export const CHUNK = 256;
export const TRACK_Y = 0;            // main line centre (world y)
export const TRACK2_Y = -104;        // parallel line centre

export class Train {
  constructor(id, trackY = TRACK_Y) {
    this.id = id;
    this.trackY = trackY;
    this.x = 0; this.prevX = 0;
    this.speed = 0; this.target = 0; this.accel = 26; this.decel = 34;
    this.viewInside = 0;   // seen from outside: 0 = closed, toward 1 = roof lifted (set by scenes)
    this.layout = buildTrainLayout();
    this.colliders = buildTrainColliders(this.layout);
    this.lights = buildTrainLights();
    this.occ = buildTrainOccluders();
    this.doors = {}; for (const d of DOORS) this.doors[d.id] = { open: d.side === 'E' ? 1 : 0, locked: false, target: d.side === 'E' ? 1 : 0 };
    this.power = { coachA: 1, vest1: 1, coachB: 1, vest2: 1, cab: 1, head: 1, indicator: 0, heater: 0 };
    this.flicker = {};
    this.visible = true;
    this.hiddenProps = new Set();
    this.extraProps = [];    // dynamic props placed in train (e.g., blanket, cup, lamp upgrade)
    this.windowsLit = true;
    this.stopAt = null;      // {x, cb}: brake to stop with rear x at this value
  }
  get y0() { return this.trackY - TRACK_OFFSET; }
  toWorld(lx, ly) { return [this.x + lx, this.y0 + ly]; }
  toLocal(wx, wy) { return [wx - this.x, wy - this.y0]; }
  update(dt) {
    this.prevX = this.x;
    if (this.stopAt != null) {
      // constant-deceleration stop planning: v^2 = 2 a d
      const d = this.stopAt - this.x;
      if (d <= 0.5) { this.x = Math.max(this.x, this.stopAt - 0.0); this.speed = 0; this.target = 0; const cb = this.onStop; this.stopAt = null; this.onStop = null; if (cb) cb(); return; }
      const vmax = Math.sqrt(2 * this.decel * 0.9 * d);
      this.target = Math.min(this.cruise ?? this.target, vmax, this.cap ?? 1e9);
      if (this.target < 6 && d > 0.5) this.target = Math.max(this.target, Math.min(6, d * 2));
    }
    const a = this.target > this.speed ? this.accel : this.decel;
    if (this.speed < this.target) this.speed = Math.min(this.target, this.speed + a * dt);
    else this.speed = Math.max(this.target, this.speed - a * dt);
    this.x += this.speed * dt;
  }
  doorOpenAmount(id) { return this.doors[id] ? this.doors[id].open : 1; }
}

export class World {
  constructor(atlas) {
    this.atlas = atlas;
    this.trains = { main: new Train('main'), echo: new Train('echo', TRACK2_Y), mara: new Train('mara', TRACK2_Y) };
    this.trains.echo.visible = false; this.trains.mara.visible = false;
    this.locations = [];
    this.biomes = [{ x0: -1e9, biome: 'suburb' }];
    this.chunks = new Map();
    this.time = 0;
    this.insideFade = 1;
    this.roofFadeCenter = null;
    this.flags = {};
    this.track2 = [];             // [x0,x1] spans where the second track exists
    this.env = null;
  }
  addLocation(loc) { this.locations.push(loc); this.chunks.clear(); return loc; }
  removeLocation(id) { this.locations = this.locations.filter(l => l.id !== id); this.chunks.clear(); }
  location(id) { return this.locations.find(l => l.id === id); }
  setBiomeFrom(x0, biome) {
    this.biomes = this.biomes.filter(b => b.x0 < x0);
    this.biomes.push({ x0, biome });
    for (const [k, c] of this.chunks) if (c.x1 > x0) this.chunks.delete(k);
  }
  biomeAt(x) { let b = this.biomes[0].biome; for (const s of this.biomes) if (x >= s.x0) b = s.biome; return b; }
  hasTrack2(x) { return this.track2.some(([a, b]) => x >= a && x < b); }
  locationAt(x, y) { for (const l of this.locations) if (x >= l.x0 && x < l.x1 && (l.y0 == null || (y >= l.y0 && y < l.y1))) return l; return null; }

  // ---- streamed scenery ----
  chunk(ci) {
    const biome = this.biomeAt(ci * CHUNK + CHUNK / 2);
    const key = ci + ':' + biome;
    let c = this.chunks.get(key);
    if (c) return c;
    c = genChunk(this, ci, biome);
    this.chunks.set(key, c);
    if (this.chunks.size > 80) { // evict far chunks
      const keys = [...this.chunks.keys()];
      for (let i = 0; i < 20; i++) this.chunks.delete(keys[i]);
    }
    return c;
  }
}

// Deterministic scenery for a chunk; avoids authored location footprints.
function genChunk(world, ci, biome) {
  const x0 = ci * CHUNK, x1 = x0 + CHUNK;
  const props = [], lights = [], occ = [];
  const R = new RNG(ci * 7919 + biome.length * 31 + 5);
  const blocked = (x, y, pad = 0) => {
    if (Math.abs(y - TRACK_Y) < 50 + pad) return true;
    if (world.hasTrack2(x) && Math.abs(y - TRACK2_Y) < 50 + pad) return true;
    for (const l of world.locations) if (x >= l.x0 - pad && x < l.x1 + pad && (l.y0 == null || (y >= l.y0 - pad && y < l.y1 + pad))) return true;
    return false;
  };
  const snow = biome === 'snow' || biome === 'yard';
  // snow on a tree or bush follows the ground under it, so the snowline blend carries into the scenery
  const snowAt = (x, y) => { const k = groundKey(world, x, y); return k ? k.includes('snow') : snow; };
  const addTree = (x, y) => { if (blocked(x, y, 10)) return; const i = R.int(0, 5); props.push({ key: (snowAt(x, y) ? 'pine.snow.' : 'pine.') + i, x, y, sort: y }); occ.push({ x: x - 7, y: y - 5, w: 14, h: 10, top: 44, round: true }); };
  const under = (x, y) => {
    if (blocked(x, y, 2)) return;
    const r = R.next();
    const k = snowAt(x, y) ? (r < 0.5 ? 'bush.snow.' : 'rock.snow.') + R.int(0, 2) : (r < 0.5 ? 'fern.' : r < 0.78 ? 'bush.' : 'rock.') + R.int(0, 2);
    props.push({ key: k, x, y, sort: y });
  };
  if (biome === 'forest' || biome === 'liminal') {
    // Dense dark forest beside the line: a near band that reads from the train, a far band behind it,
    // undergrowth along the cess, and the odd clearing on one side so it never becomes a wall.
    // Budget: <= 24 trees + 10 undergrowth + pole (~35 props per chunk, cap 45).
    const clearSide = hash2(ci, 21, 7) > 0.75 ? (hash2(ci, 22, 7) > 0.5 ? 1 : -1) : 0;
    const clearX = x0 + 50 + hash2(ci, 23, 7) * 156;
    const inClear = (x, side) => clearSide === side && Math.abs(x - clearX) < 64;
    for (const side of [-1, 1]) {
      for (let k = 0; k < 7; k++) {                               // near band ~62..140, canopies touching
        const x = Math.round(x0 + (k + R.range(0.1, 0.9)) * CHUNK / 7), y = Math.round(side * R.range(64, 140));
        if (!inClear(x, side)) addTree(x, y);
      }
      for (let k = 0; k < 5; k++) {                               // far band beyond
        const x = Math.round(x0 + (k + R.range(0, 1)) * CHUNK / 5), y = Math.round(side * R.range(152, 330));
        if (!inClear(x, side) || Math.abs(y) > 230) addTree(x, y);
      }
    }
    for (let i = 0; i < 8; i++) { const side = R.chance(0.5) ? -1 : 1; under(Math.round(x0 + R.range(0, CHUNK)), Math.round(side * R.range(54, 150))); }
    if (clearSide) for (let i = 0; i < 2; i++) under(Math.round(clearX + R.range(-40, 40)), Math.round(clearSide * R.range(80, 130)));
  }
  if (biome === 'snow') {
    for (let i = 0; i < 10; i++) {
      const side = R.chance(0.5) ? -1 : 1;
      const y = side < 0 ? R.range(-330, -64) : R.range(62, 330);
      addTree(Math.round(x0 + R.range(0, CHUNK)), Math.round(y));
    }
    for (let i = 0; i < 6; i++) under(Math.round(x0 + R.range(0, CHUNK)), Math.round(R.chance(0.5) ? R.range(-200, -56) : R.range(52, 200)));
  }
  if (biome === 'remembered') {
    // Act 5: places from Eli's own life, set calmly among the trees. A six-chunk cycle:
    //   0  the waiting figure under the same station lamp (fixed spot, pose and light every time)
    //   2  a fragment of Graybridge alone in the trees (facade / bench / timetable, in turn)
    //   4  a suburb house with warm windows
    const k = ((ci % 6) + 6) % 6;
    const FIG_X = x0 + 128, FIG_Y = 96;
    const keepClear = (x, y) => (k === 0 && y > 0 && Math.abs(x - FIG_X) < 60) || ((k === 2 || k === 4) && y < 0 && Math.abs(x - (x0 + 120)) < 80);
    for (const side of [-1, 1]) {
      for (let j = 0; j < 3; j++) { const x = Math.round(x0 + (j + R.range(0.15, 0.85)) * CHUNK / 3), y = Math.round(side * R.range(70, 140)); if (!keepClear(x, y)) addTree(x, y); }
      for (let j = 0; j < 4; j++) { const x = Math.round(x0 + (j + R.range(0, 1)) * CHUNK / 4), y = Math.round(side * R.range(160, 320)); addTree(x, y); }
    }
    for (let i = 0; i < 4; i++) { const x = Math.round(x0 + R.range(0, CHUNK)), y = Math.round((R.chance(0.5) ? -1 : 1) * R.range(56, 140)); if (!keepClear(x, y)) under(x, y); }
    if (k === 0 && !blocked(FIG_X, FIG_Y)) {
      props.push({ key: 'mem.ground.square', x: FIG_X - 62, y: FIG_Y + 50, layer: 'ground' });   // old setts under the lamp
      props.push({ key: 'lamp.station', x: FIG_X - 12, y: FIG_Y - 2, sort: FIG_Y - 2 });
      lights.push({ x: FIG_X - 12, y: FIG_Y - 1, z: 40, r: 150, c: [1.0, 0.76, 0.46], i: 1.15, haze: 0.1 });
      props.push({ key: 'fig.waiting', x: FIG_X, y: FIG_Y, sort: FIG_Y });
      occ.push({ x: FIG_X - 6, y: FIG_Y - 4, w: 12, h: 6, top: 26, round: true }); // also keeps the lamp's haze off the figure, so it stays a silhouette
    }
    if (k === 2) {
      const which = ((Math.floor(ci / 6) % 3) + 3) % 3, fx = x0 + 84;
      if (which === 0 && !blocked(fx, -84, 4)) {
        props.push({ key: 'mem.facade', x: fx, y: -84, sort: -84 }); occ.push({ x: fx, y: -98, w: 72, h: 14, top: 42 });
        lights.push({ x: fx + 50, y: -80, z: 14, r: 70, c: [1.0, 0.72, 0.42], i: 0.7, haze: 0.06 });
      } else if (which === 1 && !blocked(fx + 20, -78, 4)) {
        props.push({ key: 'bench', x: fx + 20, y: -78, sort: -78 });
        props.push({ key: 'lamp.station', x: fx + 56, y: -82, sort: -82 });
        lights.push({ x: fx + 56, y: -81, z: 40, r: 130, c: [1.0, 0.76, 0.46], i: 0.95, haze: 0.18 });
      } else if (which === 2 && !blocked(fx + 24, -80, 4)) {
        props.push({ key: 'mem.timetable', x: fx + 24, y: -80, sort: -80 });
        lights.push({ x: fx + 44, y: -78, z: 30, r: 60, c: [1.0, 0.8, 0.5], i: 0.6, haze: 0.08 });
      }
    }
    if (k === 4) {
      const hx = x0 + 86, hy = -84;
      if (!blocked(hx, hy - 30, 20) && !blocked(hx + 70, hy, 20)) {
        props.push({ key: 'house.suburb', x: hx, y: hy, sort: hy }); occ.push({ x: hx, y: hy - 40, w: 70, h: 40, top: 34 });
        lights.push({ x: hx + 16, y: hy + 6, z: 16, r: 64, c: [1.0, 0.7, 0.4], i: 0.75, haze: 0.06 });
      }
    }
  }
  if (biome === 'suburb') {
    // houses with lit windows south & north, street lamps
    for (let i = 0; i < 2; i++) {
      const x = Math.round(x0 + 20 + i * 120 + R.range(0, 30)), y = R.chance(0.5) ? -150 - R.int(0, 40) : 170 + R.int(0, 40);
      if (blocked(x, y - 30, 20) || blocked(x + 70, y, 20)) continue;
      props.push({ key: R.chance(0.6) ? 'house.suburb' : 'house.suburb2', x, y, sort: y });
      occ.push({ x, y: y - 40, w: 70, h: 40, top: 34 });
      if (R.chance(0.7)) lights.push({ x: x + 16, y: y + 6, z: 16, r: 60, c: [1.0, 0.7, 0.4], i: 0.6, haze: 0.05 });
    }
    if (ci % 2 === 0) {
      const y = R.chance(0.5) ? -80 : 84;
      const x = x0 + 100;
      if (!blocked(x, y, 4)) { props.push({ key: 'lamp.station', x, y, sort: y }); lights.push({ x, y: y + 1, z: 40, r: 120, c: [1.0, 0.75, 0.45], i: 1.0, haze: 0.16 }); }
    }
    for (let i = 0; i < 4; i++) { const x = Math.round(x0 + R.range(0, CHUNK)), y = Math.round(R.chance(0.5) ? R.range(-130, -60) : R.range(60, 140)); if (!blocked(x, y, 6)) addTree(x, y); }
  }
  if (biome === 'field') {
    for (let i = 0; i < 2; i++) { const x = Math.round(x0 + R.range(0, CHUNK)), y = Math.round(R.chance(0.5) ? R.range(-260, -120) : R.range(140, 260)); addTree(x, y); }
    if (ci % 3 === 0) { const x = x0 + 40, y = 120; if (!blocked(x, y)) { props.push({ key: 'house.suburb', x, y: y + 40, sort: y + 40 }); lights.push({ x: x + 16, y: y + 46, z: 16, r: 70, c: [1, 0.7, 0.4], i: 0.7, haze: 0.06 }); } }
  }
  // telegraph poles along the north side (rhythm cue for speed)
  if (biome !== 'tunnel' && biome !== 'concourse' && biome !== 'void') {
    const px = x0 + 64 + (ci % 2) * 128;
    if (!blocked(px, -58)) { props.push({ key: 'pole', x: px, y: -58, sort: -58 }); occ.push({ x: px - 2, y: -60, w: 4, h: 4, top: 54 }); }
    if (biome === 'liminal' || biome === 'snow') {
      if (hash2(ci, 4, 11) > 0.72 && !blocked(x0 + 180, 70)) { const lx = x0 + 180; props.push({ key: biome === 'snow' ? 'lamp.cold' : 'lamp.station', x: lx, y: 70, sort: 70 }); lights.push({ x: lx, y: 71, z: 40, r: 150, c: biome === 'snow' ? [0.7, 0.85, 1.0] : [1.0, 0.78, 0.5], i: 1.0, haze: 0.2 }); }
      if (hash2(ci, 5, 13) > 0.8 && !blocked(x0 + 40, -76)) { const lx = x0 + 40; props.push({ key: 'lamp.station', x: lx, y: -74, sort: -74 }); lights.push({ x: lx, y: -73, z: 40, r: 150, c: [1.0, 0.78, 0.5], i: 0.95, haze: 0.2 }); }
    }
  }
  if (biome === 'tunnel') {
    for (let x = x0; x < x1; x += 64) {
      props.push({ key: 'tunnel.wall', x, y: -44, sort: -44 });
      props.push({ key: 'tunnel.sill', x, y: 60, sort: 60 });   // cut away (the camera looks north through it)
    }
    occ.push({ x: x0, y: -60, w: CHUNK, h: 16, top: 60 });
    occ.push({ x: x0, y: 44, w: CHUNK, h: 16, top: 60 });
    occ.push({ x: x0, y: -44, w: CHUNK, h: 88, top: 64, lo: 0, hi: 56, vol: true });
    const lx = x0 + 128;
    props.push({ key: 'tunnel.lamp', x: lx, y: -43, sort: -43 });
    lights.push({ x: lx, y: -41, z: 30, r: 120, c: [1.0, 0.7, 0.35], i: 1.1, haze: 0.18 });
    // a dimmer, cooler service light on the south wall every other chunk, staggered against the north lamps, so
    // the floor and wall below the coach read as a tunnel and not as a black void
    if (ci % 2 === 0) lights.push({ x: x0, y: 56, z: 22, r: 96, c: [0.62, 0.72, 0.85], i: 0.55, haze: 0.1 });
  }
  return { ci, x0, x1, biome, props, lights, occ };
}

const NATURAL = new Set(['forest', 'liminal', 'snow', 'yard', 'field', 'remembered']);
// Between two natural biomes the ground changes over a wide band instead of at one x: patches of the next biome
// (snow, say) appear in noise-shaped blobs that grow denser across the band, the way a snowline looks. The fringes in
// collectGround then soften every 32px cell edge.
const BLEND_R = 420;
function naturalBlend(world, wx, wy) {
  const b = world.biomeAt(wx);
  if (!NATURAL.has(b)) return b;
  const bl = world.biomeAt(wx - BLEND_R), br = world.biomeAt(wx + BLEND_R);
  if (bl === br) return b;
  let x0 = null;
  for (const s of world.biomes) if (s.x0 > wx - BLEND_R && s.x0 <= wx + BLEND_R) { x0 = s.x0; break; }
  if (x0 == null || !NATURAL.has(bl) || !NATURAL.has(br)) return b;
  const t = (wx - x0) / BLEND_R;                       // -1 .. 1 across the band
  // on the track bed the patches are finer (more per-segment chance), so bare and snowy sleepers interleave across
  // the band instead of changing at one place
  const bedK = Math.abs(wy - TRACK_Y) < 64 || Math.abs(wy - TRACK2_Y) < 64 ? 0.6 : 0.25;
  const n = vnoise(wx / 90, wy / 64, 63) * (1 - bedK) + hash2(Math.floor(wx / 32), Math.floor(wy / 32), 64) * bedK;
  return n > 0.5 - t * 0.62 ? br : bl;
}
export function groundKey(world, wx, wy) {
  const loc = world.locationAt(wx, wy);
  if (loc && loc.groundAt) { const k = loc.groundAt(wx, wy); if (k) return k; }
  const b = naturalBlend(world, wx, wy);
  const v = Math.floor(hash2(Math.floor(wx / 64), Math.floor(wy / 64), 77) * 4);
  // the track bed is 64px wide, widening to 128px in places so the verge isn't a ruled line
  const bed = 48 + (hash2(Math.floor(wx / 32), 5, 41) > 0.62 ? 16 : 0);
  if (Math.abs(wy - TRACK_Y) < bed || (world.hasTrack2(wx) && Math.abs(wy - TRACK2_Y) < bed)) return (b === 'snow' || b === 'yard' ? 't.dirtsnow.' : 't.ballast.') + v;
  switch (b) {
    case 'snow': case 'yard': return 't.snow.' + v;
    case 'tunnel': return 't.ballast.' + v;
    case 'suburb': return (Math.abs(wy) > 230 ? 't.asphalt.' : 't.grass.') + v;
    case 'field': return 't.grass.' + v;
    case 'concourse': return 't.marble.' + v;
    case 'remembered': {
      // forest floor and lawn, and the odd paved lot (rectangular, like the real thing). The worn square under the
      // waiting figure's lamp is a ground-layer sprite placed in genChunk.
      if (Math.abs(wy) > 150 && hash2(Math.floor(wx / 128), Math.floor(wy / 96), 94) < 0.12) return 't.asphalt.' + v;
      // mostly soft meadow, with leaf litter in ragged, wandering patches: two octaves on rotated axes, so the
      // patch edges don't run along the noise lattice as long straight lines (art-thread change)
      const rx = wx * 0.8 + wy * 0.6, ry = wy * 0.8 - wx * 0.6;
      const n = vnoise(rx / 170, ry / 120, 91) * 0.7 + vnoise(rx / 46, ry / 38, 92) * 0.3;
      return (n > 0.6 ? 't.forest.' : 't.grass.') + v;
    }
    case 'void': return 't.ballast.' + v;
    default: return 't.forest.' + v;
  }
}
export { UNITS, TOTAL, DOORS, unitWindows, ROOF_LO, ROOF_TOP };
