// Authored locations along the line. Station layouts share structure so the opening and the
// reunion can reuse the same composition (Graybridge vs Linden).
import { Loc } from './loc.js';
import { TRACK_Y, TRACK2_Y } from './world.js';
import { TOTAL } from './train.js';
import { vnoise } from '../core/rng.js';

const WARM = [1.0, 0.74, 0.44], COOL = [0.7, 0.82, 1.0], AMBER = [1.0, 0.62, 0.3];

export function hhmm(world) { return world.clock || '19:41'; }

// ---------------------------------------------------------------- Ordinary station (Graybridge / Linden)
export function buildOrdinaryStation(id, x0, opts = {}) {
  const L = new Loc(id, x0 - 100, x0 + 1600, { y0: -400, y1: 600 });
  const house = opts.house || 'gb.house';
  L.trainRear = x0 + 200;
  // ground
  L.region(x0 - 100, 36, 1700, 200, 'pl');
  L.region(x0 - 100, 236, 1700, 140, 't.asphalt');
  L.region(x0 - 100, 376, 1700, 300, 't.grass');
  L.regions = L.regions.map(r => r.tile === 'pl' ? { ...r, tile: 't.platform' } : r);
  for (let x = x0 - 100; x < x0 + 1600; x += 32) L.decal('t.pedge', x, 36);
  // platform edge guard (only when no train stands here)
  L.block(x0 - 100, 26, 1700, 10, 0, { edge: true });
  L.trainHere = (w) => { const t = w.trains.main; return t.visible && t.speed === 0 && t.x > x0 - 400 && t.x < x0 + 1400; };
  // station house with central passage to the street
  const hx = x0 + 300, hy = 196;
  L.prop(house, hx, hy + 40, { layer: (w) => L.inPassage ? 'fwd' : undefined, alpha: (w) => L.inPassage ? 0.5 : 1, hole: true });
  L.block(hx, hy, 84, 40, 44); L.block(hx + 136, hy, 84, 40, 44);
  L.occlude(hx + 84, hy, 52, 40, 44, { lo: 0, hi: 28 });
  L.roof(hx, hy, 220, 40);
  L.passage = { x: hx + 84, y: hy - 4, w: 52, h: 48 };
  // entrance spill: the lamp stands back inside the passage, so the doorway itself shapes what falls on the street
  // (jambs cut its sides, the centre mullion throws a dark stripe down the middle of the pool)
  L.light(hx + 110, hy + 28, 22, 124, WARM, 1.9, { haze: 0.22, core: 34 });
  L.occlude(hx + 109, hy + 40, 2, 2, 30);
  L.light(hx + 110, hy + 10, 26, 70, WARM, 1.2, { haze: 0.12 });
  for (const wx of [hx + 21, hx + 45, hx + 157, hx + 181]) L.light(wx, hy + 44, 18, 60, WARM, 0.9, { haze: 0.06 });
  // canopy
  const cx0 = x0 + 180;
  for (let i = 0; i < 10; i++) {
    const sx = cx0 + i * 96;
    L.prop(i === 0 ? 'gb.canopy.l' : i === 9 ? 'gb.canopy.r' : 'gb.canopy', sx, 54 + 98, { layer: 'fwd', hole: true, lm: 0.55, sort: 400, alpha: (w) => 1 - 0.55 * (w.viewInside || 0) });   // eased when looking into the train
    L.prop('pillar.br', sx + 45, 152);
    L.block(sx + 45, 146, 6, 6, 46);
    L.light(sx + 48, 100, 42, 104, WARM, 1.3, { haze: 0.2 });   // pools under each pendant, with dimmer gaps between
    L.occlude(sx, 54, 96, 98, 49, { lo: 0, hi: 46, vol: true });
  }
  L.roof(cx0, 54, 960, 98);
  // clock hanging from the canopy edge
  L.clockProp = L.prop((w) => `clock.${w.clockText || '19:41'}${w.clockSec != null ? ':' + w.clockSec : ''}`, x0 + 560, 150, { ax: 7, ay: 15 + 30 });
  L.clockAnchor = { x: x0 + 560, y: 150 };
  // signage & board
  L.prop(opts.sign || 'sign.graybridge', x0 + 657, 156, { ay: 11 + 46, layer: 'fwd', sort: 401 });   // hangs from the canopy's front edge: drawn over the roof and pillars
  L.prop('sign.p2', x0 + 426, 150, { ay: 11 + 26 });
  L.prop(opts.board || 'gb.board', x0 + 260, 186, { ay: 37 + 24 });
  L.block(x0 + 262, 180, 70, 6, 0);
  L.boardAnchor = { x: x0 + 296, y: 190 };
  // furniture
  for (const bx of [x0 + 760, x0 + 950, x0 + 1100]) { L.prop('bench', bx, 182); L.block(bx, 172, 26, 10, 12); }
  L.prop('gb.kiosk', x0 + 1200, 170); L.block(x0 + 1200, 148, 40, 22, 24);
  L.light(x0 + 1220, 176, 14, 60, [1.0, 0.85, 0.6], 1.0, { haze: 0.1 });
  // lamp standards on the open platform past each end of the canopy (clear of the train's doors), so the
  // uncovered ends don't fall away into black; flagged art-thread placement
  for (const lx of [x0 + 30, x0 + 1290, x0 + 1470]) { L.prop('lamp.station', lx, 76); L.block(lx - 2, 72, 4, 4, 42); L.light(lx, 77, 56, 150, WARM, 1.1, { haze: 0.2, skip: 5 }); }   // skip: the post doesn't shadow its own lamp
  // street lamps
  for (const lx of [x0 + 150, x0 + 640, x0 + 1000, x0 + 1380]) { L.prop('lamp.station', lx, 262); L.block(lx - 2, 258, 4, 4, 42); L.light(lx, 263, 56, 150, WARM, 1.2, { haze: 0.2 }); }   // light well above the post top, so the post doesn't shadow its own pool
  L.prop('sign.exit', x0 + 395, 178, { ay: 11 + 30, layer: 'fwd', sort: 401 });   // hangs in front of the station-house roof instead of half behind it
  // houses beyond the street
  for (let i = 0; i < 8; i++) { const hxx = x0 - 60 + i * 210; L.prop(i % 2 ? 'house.suburb' : 'house.suburb2', hxx, 470); L.block(hxx, 430, 70, 40, 34); L.light(hxx + 16, 476, 16, 60, WARM, 0.8, { haze: 0.05 }); }
  if (id === 'graybridge') forecourt(L, x0);
  L.surface = (x, y) => (y > 236 ? 'stone' : 'stone');
  L.update = (g) => {
    const p = g.player;
    L.inPassage = p.parent === 'world' && p.x > L.passage.x - 10 && p.x < L.passage.x + L.passage.w + 10 && p.y > L.passage.y && p.y < L.passage.y + L.passage.h + 4;
  };
  return L;
}

// The street in front of Graybridge (P01), the first playable moment: a paved forecourt with a kerb, a wet road
// with a zebra crossing leading to the entrance, bollards, a taxi waiting on the rank and a lit bus shelter on the
// far pavement. Art pass: colliders stay off the start-to-passage line (x 360..540) and the passers-by's paths
// (diagonal from (640,520) to the passage; far pavement y 372..380).
function forecourt(L, x0) {
  L.region(x0 - 100, 236, 1700, 52, 't.platform');               // forecourt paving (cells 224..288)
  L.region(x0 - 100, 352, 1700, 24, 't.concrete');               // far pavement
  for (let x = x0 - 100; x < x0 + 1600; x += 32) { L.decal('fc.kerb', x, 282); L.decal('fc.kerbtop', x, 352); }
  for (let k = 0; k < 5; k++) L.decal('fc.zebra', x0 + 398, 294 + k * 12);   // the crossing, straight to the door
  for (let x = x0 - 96; x < x0 + 1600; x += 64) if (x < x0 + 370 || x > x0 + 470) L.decal('fc.dash', x, 319);
  for (const bx of [140, 180, 220, 260, 300, 340, 560, 600, 680, 720, 760, 800, 840]) {
    L.prop('fc.bollard', x0 + bx, 284); L.block(x0 + bx - 2, 281, 4, 3, 12);
  }
  // the taxi rank, west of the entrance
  L.prop('fc.taxisign', x0 + 214, 280, { ay: 41 }); L.block(x0 + 213, 277, 3, 3, 30);
  L.prop('fc.taxi', x0 + 168, 330); L.block(x0 + 148, 314, 40, 16, 14);
  L.light(x0 + 168, 318, 20, 34, [1.0, 0.8, 0.35], 0.35, { haze: 0.05 });     // the roof sign's glow on the wet road
  L.light(x0 + 196, 326, 5, 46, [1.0, 0.92, 0.75], 0.45, { haze: 0.08 });     // sidelights on the kerb
  // bus shelter on the far pavement, east of the crossing
  L.prop('fc.shelter', x0 + 740, 372); L.block(x0 + 740, 362, 46, 8, 26);
  L.light(x0 + 778, 376, 14, 56, [0.95, 0.82, 0.66], 0.35, { haze: 0.06 });      // advert panel
  L.prop('sign.busstop', x0 + 800, 368, { ay: 41 }); L.block(x0 + 799, 365, 3, 3, 30);
}

// ---------------------------------------------------------------- Ashfield Junction
export function buildAshfield(x0) {
  const L = new Loc('ashfield', x0 - 100, x0 + 1500, { y0: -400, y1: 600 });
  L.trainRear = x0 + 200;
  L.region(x0 - 100, 36, 1600, 170, 't.platform');
  // forest floor with mossy grass clearings in soft patches (the ground blend rounds their edges)
  // a junction gone to seed: cinder and ballast spilled along the fence, rough grass, and dark woodland floor
  // breaking in from the south in ragged patches (the ground blend rounds their edges)
  L.region(x0 - 100, 206, 1600, 360, (wx, wy) => {
    const v = ((Math.floor(wx / 64) * 7 + Math.floor(wy / 64) * 13) % 4 + 4) % 4;
    if (wy < 226 + vnoise(wx / 40, 0, 23) * 26) return 't.ballast.' + v;
    const n = vnoise(wx / 110, wy / 70, 17) * 0.7 + vnoise(wx / 40, wy / 30, 19) * 0.3 - (wy - 230) / 900;
    return (n > 0.3 ? 't.grass.' : 't.forest.') + v;
  });
  // worn footpaths (ground-layer sprites, no colliders): the desire line along the fence, and one into the woods
  L.prop('af.path.fence', x0 + 100, 208 + 44, { layer: 'ground' });
  L.prop('af.path.woods', x0 + 430, 220 + 280, { layer: 'ground' });
  for (let x = x0 - 100; x < x0 + 1500; x += 32) L.decal('t.pedge', x, 36);
  L.trainHere = (w) => { const t = w.trains.main; return t.speed === 0 && t.x > x0 - 400 && t.x < x0 + 1300; };
  L.block(x0 - 100, 26, 1600, 10, 0, { edge: true });
  L.block(x0 - 100, 206, 1600, 6, 0);   // platform back fence line
  for (let x = x0 - 100; x < x0 + 1500; x += 32) L.prop('fence', x, 210);
  // station house (closed, one window faintly lit)
  L.prop('af.house', x0 + 260, 196); L.block(x0 + 260, 160, 150, 36, 40);
  L.prop('af.tallies', x0 + 260, 196, { sort: 196.5 });   // scratched into the waiting-room wall (J01 'Marks on the wall')
  L.tallies = { x: x0 + 404, y: 200 };   // looked at from the platform end of the house, beside the payphone
  L.light(x0 + 392, 200, 18, 50, [0.9, 0.85, 0.6], 0.5, { haze: 0.05 });
  // canopy over central platform, worn: some lamps out
  for (let i = 0; i < 6; i++) {
    const sx = x0 + 440 + i * 96;
    L.prop(i === 0 ? 'af.canopy.l' : i === 5 ? 'af.canopy.r' : i === 2 ? 'af.canopy.out' : 'af.canopy', sx, 54 + 98, { layer: 'fwd', hole: true, lm: 0.55, sort: 400, alpha: (w) => 1 - 0.55 * (w.viewInside || 0) });   // worn glass; dark pendants where the lamps are out
    L.prop('pillar.br', sx + 45, 152); L.block(sx + 45, 146, 6, 6, 46);
    L.occlude(sx, 54, 96, 98, 49, { lo: 0, hi: 46, vol: true });
    if (i !== 2 && i !== 5) L.light(sx + 48, 100, 42, 140, [1.0, 0.7, 0.38], i === 4 ? 0.7 : 1.15, { haze: 0.28, flick: i === 4 });
  }
  L.roof(x0 + 440, 54, 576, 98);
  L.clockAnchor = { x: x0 + 720, y: 150 };
  L.prop((w) => `clock.20:16:${w.ashClockSec ?? 0}`, x0 + 720, 150, { ax: 7, ay: 45 });
  L.prop('sign.ashfield', x0 + 520, 156, { ay: 11 + 36, layer: 'fwd', sort: 401 });
  L.prop('af.board', x0 + 860, 186, { ay: 37 + 24 }); L.block(x0 + 862, 180, 70, 6, 0);
  L.boardAnchor = { x: x0 + 896, y: 190 };
  // small things on the platform: a payphone by the house, a bench with an umbrella, the notice case
  L.prop('af.payphone', x0 + 432, 174); L.block(x0 + 427, 168, 10, 6, 30);   // faces the platform: Eli stands in front
  L.light(x0 + 432, 178, 10, 26, [0.5, 1.0, 0.6], 0.35, { haze: 0.02 });
  L.payphone = { x: x0 + 432, y: 180 };
  L.prop('bench', x0 + 640, 186); L.block(x0 + 640, 176, 26, 10, 12);
  L.prop('prop.umbrella', x0 + 664, 184, { sort: 187 });
  L.umbrella = { x: x0 + 655, y: 190 };
  L.prop('ld.notice', x0 + 790, 174); L.block(x0 + 786, 170, 8, 4, 30);
  L.notice = { x: x0 + 790, y: 180 };
  // maintenance shed with warm room (south-east), open door
  const sx = x0 + 1080, sy = 300;
  L.prop('af.shed', sx, sy);
  L.block(sx, sy - 44, 38, 44, 36); L.block(sx + 58, sy - 44, 38, 44, 36); L.occlude(sx + 38, sy - 44, 20, 44, 36, { lo: 0, hi: 24 });
  L.roof(sx, sy - 44, 96, 44);
  L.light(sx + 48, sy + 14, 18, 120, [1.0, 0.66, 0.34], 1.8, { haze: 0.25 });
  L.light(sx + 22, sy + 4, 16, 50, [1.0, 0.7, 0.4], 0.9); L.light(sx + 74, sy + 4, 16, 50, [1.0, 0.7, 0.4], 0.9);
  // path from platform to shed through a gap in the fence
  L.colliders = L.colliders.filter(c => !(c.y === 206 && c.h === 6));
  L.block(x0 - 100, 206, 1150, 6, 0); L.block(x0 + 1110, 206, 390, 6, 0);
  L.props = L.props.filter(p => !(p.key === 'fence' && p.x >= x0 + 1050 && p.x < x0 + 1110));
  L.region(x0 + 1040, 206, 140, 100, 't.dirtsnow');
  L.region(x0 + 1040, 206, 140, 100, 't.ballast');
  // signal cabinet + diagram + lever frame (route puzzle) near the west end
  L.cab = { x: x0 + 140, y: 120 };
  L.prop('af.cabinet', x0 + 130, 128); L.block(x0 + 130, 122, 18, 6, 24);
  L.prop('af.diagram', x0 + 190, 140); L.block(x0 + 188, 136, 4, 4, 0);
  L.diagram = { x: x0 + 190, y: 142 };
  L.prop('af.lever', x0 + 60, 120); L.block(x0 + 60, 114, 14, 6, 12);
  L.lever = { x: x0 + 67, y: 124 };
  L.prop((w) => w.flags?.ashSignal === 'green' ? 'signal.green' : 'signal.red', x0 + 1460, -46, { ay: 40 });
  L.light(x0 + 1460, -44, 34, 70, [1, 0.25, 0.2], 0.8, { haze: 0.2, k: (w) => w.flags?.ashSignal === 'green' ? 0 : 1 });
  L.light(x0 + 1460, -44, 30, 70, [0.3, 1, 0.55], 0.8, { haze: 0.2, k: (w) => w.flags?.ashSignal === 'green' ? 1 : 0 });
  // distant unused lamps across the second track
  for (const lx of [x0 + 300, x0 + 900]) { L.prop('lamp.station', lx, -150); L.light(lx, -149, 40, 140, [1.0, 0.72, 0.4], 0.7, { haze: 0.25 }); }
  for (let i = 0; i < 6; i++) L.prop('bush.' + (i % 3), x0 + 80 + i * 230, 240 + (i % 2) * 40);
  // undergrowth across the dark ground south of the fence, kept off the shed path: ferns, stones and the odd bush
  // so the wide forest floor has texture at gameplay zoom (art pass 2; props only, no colliders)
  for (let i = 0; i < 34; i++) {
    const h1 = Math.abs(Math.sin(i * 12.9898 + 3.1) * 43758.5453) % 1, h2 = Math.abs(Math.sin(i * 78.233 + 1.7) * 24634.6345) % 1;
    const ux = x0 - 60 + h1 * 1520, uy = 232 + h2 * 320;
    if (ux > x0 + 1020 && ux < x0 + 1200 && uy < 330) continue;
    L.prop((i % 5 === 0 ? 'rock.' : i % 3 === 0 ? 'bush.' : 'fern.') + (i % 3), Math.round(ux), Math.round(uy));
  }
  // seeding grass clumps: thick along the fence foot and the path margins, scattered across the rest
  const pathPts = [[1110, 224], [900, 232], [700, 226], [500, 236], [300, 230], [120, 238], [600, 232], [570, 300], [530, 380], [480, 490]];
  const segD = (ux, uy, [ax, ay], [bx, by]) => { const L2 = (bx - ax) ** 2 + (by - ay) ** 2, t = Math.max(0, Math.min(1, ((ux - ax) * (bx - ax) + (uy - ay) * (by - ay)) / L2)); return Math.hypot(ux - ax - t * (bx - ax), uy - ay - t * (by - ay)); };
  const nearPath = (ux, uy) => pathPts.some((p, i) => i + 1 < pathPts.length && i !== 5 && segD(ux, uy, p, pathPts[i + 1]) < 11);
  for (let i = 0; i < 150; i++) {
    const h1 = Math.abs(Math.sin(i * 91.7 + 0.3) * 43758.5453) % 1, h2 = Math.abs(Math.sin(i * 17.3 + 2.9) * 24634.6345) % 1;
    const ux = -80 + h1 * 1560, uy = i < 60 ? 214 + h2 * 16 : 232 + h2 * 330;
    if (ux > 1020 && ux < 1200 && uy < 330) continue;   // keep the shed yard and its door clear
    if (nearPath(ux, uy)) continue;
    L.prop('af.tuft.' + (i % 6), x0 + Math.round(ux), Math.round(uy));
  }
  L.surface = (x, y) => (y < 206 ? 'stone' : 'gravel');
  return L;
}

// ---------------------------------------------------------------- North Yard (snow)
export function buildNorthYard(x0) {
  const L = new Loc('yard', x0 - 100, x0 + 1700, { y0: -460, y1: 700 });
  L.trainRear = x0 + 200;
  L.region(x0 - 100, 36, 1800, 60, 't.concrete');
  L.region(x0 - 100, 96, 1800, 500, 't.snow');
  L.region(x0 + 262, 300, 196, 80, 't.concrete');   // swept pad in front of the workshop
  L.trainHere = (w) => { const t = w.trains.main; return t.speed === 0 && t.x > x0 - 400 && t.x < x0 + 1500; };
  // platform edge with a boarded foot crossing beyond the train's front (to the observation barrier)
  L.block(x0 - 100, 26, 1250, 10, 0, { edge: true });
  L.block(x0 + 1190, 26, 510, 10, 0, { edge: true });
  for (let x = x0 - 100; x < x0 + 1700; x += 32) if (x < x0 + 1140 || x >= x0 + 1190) L.decal('t.pedge', x, 36);
  L.prop('ny.crossing', x0 + 1142, 36, { layer: 'ground' });   // boarded, snow-dusted plank crossing (was a bare concrete pad)
  L.crossing = { x: x0 + 1170, y: 0 };
  for (let x = x0 - 100; x < x0 + 1280; x += 32) L.prop('fence.snow', x, -80);
  L.block(x0 - 100, -86, 1380, 6, 0);
  L.block(x0 - 100, -86, 6, 112, 0);
  L.block(x0 + 1700, -86, 6, 112, 0);
  // workshop (generator inside), store with locker/lift, observation barrier at the far east
  const wx = x0 + 260, wy = 300;
  L.prop('ny.workshop', wx, wy);
  L.block(wx, wy - 60, 84, 60, 46); L.block(wx + 118, wy - 60, 82, 60, 46); L.occlude(wx + 84, wy - 60, 34, 60, 46, { lo: 0, hi: 30 });
  L.roof(wx, wy - 60, 200, 60);
  L.light(wx + 100, wy + 16, 18, 150, [1.0, 0.62, 0.3], 1.4, { haze: 0.3 });
  L.light(wx + 26, wy + 6, 20, 70, [1.0, 0.62, 0.3], 0.9);
  // workshop interior is entered through the open door: interior room south of facade (open-air yard pad behind)
  L.genAnchor = { x: wx + 100, y: wy + 40 };
  L.prop('ny.generator', wx + 86, wy + 48); L.block(wx + 86, wy + 32, 28, 16, 18);
  L.light(wx + 100, wy + 60, 20, 90, [1.0, 0.5, 0.2], 0.0, { k: (w) => w.flags?.genOn ? 1.2 : 0, haze: 0.2 });
  L.prop('ny.shelf', wx + 20, wy + 54); L.block(wx + 20, wy + 46, 30, 8, 24);
  L.prop('ny.manual', wx + 30, wy + 49, { sort: wy + 56 });
  L.manual = { x: wx + 35, y: wy + 56 };
  // storage + locker lift
  const sx = x0 + 760, sy = 300;
  L.prop('ny.store', sx, sy); L.block(sx, sy - 40, 50, 40, 34); L.block(sx + 70, sy - 40, 20, 40, 34);
  L.roof(sx, sy - 40, 90, 40);
  L.light(sx + 16, sy + 6, 16, 80, [1.0, 0.6, 0.28], 0.9, { haze: 0.12 });   // the store's lit window spilling onto the snow
  L.prop('ny.locker', sx + 30, sy + 60); L.block(sx + 30, sy + 46, 26, 14, 30);
  L.locker = { x: sx + 43, y: sy + 64 };
  L.light(sx + 60, sy + 4, 30, 110, [0.7, 0.82, 1.0], 0.0, { k: (w) => w.flags?.genOn ? 1.2 : 0.0, haze: 0.25 });
  // supplies
  L.supplies = [{ id: 'battery', x: wx + 160, y: wy + 30 }, { id: 'wrap', x: sx + 80, y: sy + 30 }, { id: 'lamp', x: wx + 40, y: wy + 70 }];
  // parked wagon (abandoned compartment)
  L.prop('ny.wagon', x0 + 1100, 230); L.block(x0 + 1100, 160, 160, 70, 26);
  L.oldTicket = { x: x0 + 1180, y: 240 };
  // observation barrier and second track (duplicate train passes there)
  for (let x = x0 + 1280; x < x0 + 1700; x += 32) { L.prop('ny.barrier', x, -70); }
  L.block(x0 + 1280, -76, 420, 6, 0);
  L.observe = { x: x0 + 1480, y: -56 };
  L.region(x0 + 1260, -90, 440, 54, 't.dirtsnow');
  // cold lamps
  // sodium yard lamps: warm orange pools on blue snow
  for (const lx of [x0 + 120, x0 + 620, x0 + 1060, x0 + 1520]) { L.prop('lamp.sodium', lx, 110); L.block(lx - 2, 106, 4, 4, 38); L.light(lx, 111, 44, 150, [1.0, 0.6, 0.26], 1.15, { haze: 0.3, skip: 7 }); }
  // yard clutter (art pass): drums by the workshop, a sleeper stack by the store, a buried siding closed by a
  // buffer stop, drifts banked against the fronts, and footprints from the platform to the workshop door
  L.prop('ny.drums', wx - 36, wy + 2); L.block(wx - 36, wy - 8, 30, 10, 16);
  L.prop('ny.sleepers', sx - 64, sy - 2); L.block(sx - 64, sy - 10, 44, 8, 16);
  L.prop('ny.buffer', x0 + 520, 200); L.block(x0 + 520, 190, 30, 10, 18);   // a buffer stop where an old siding ended, its rails long buried
  // the buried sidings themselves: one runs from that buffer stop east toward the parked wagon, a second crosses
  // the open yard south of the water tower; only rail heads, snow ridges and sleeper ends show (art pass, placement)
  L.prop('ny.siding.a', x0 + 540, 205, { layer: 'ground' });
  L.prop('ny.siding.b', x0 + 480, 470, { layer: 'ground' });
  // its points lever, and a sodium lamp left burning over it: a warm pool in the open middle of the yard
  L.prop('ny.lever', x0 + 740, 448); L.block(x0 + 740, 442, 16, 6, 10);
  L.prop('lamp.sodium', x0 + 690, 420); L.block(x0 + 688, 416, 4, 4, 38); L.light(x0 + 690, 421, 44, 160, [1.0, 0.6, 0.26], 1.45, { haze: 0.3, skip: 7, shadow: false });
  L.prop('ny.drift.0', wx + 2, wy + 12, { layer: 'ground' }); L.prop('ny.drift.1', wx + 122, wy + 12, { layer: 'ground' });
  L.prop('ny.drift.2', sx - 104, sy + 12, { layer: 'ground' });
  L.prop('ny.prints', x0 + 300, 74 + 230, { layer: 'ground' });
  L.prop('ny.prints.store', x0 + 740, 96 + 280, { layer: 'ground' });
  // water tower out in the yard, south-east of the store (off the act 3 routes); colliders on its footings only
  L.prop('ny.tower', x0 + 1000, 430); L.block(x0 + 978, 424, 8, 6, 30); L.block(x0 + 1016, 424, 8, 6, 30);
  L.light(x0 + 1026, 438, 62, 130, [1.0, 0.6, 0.26], 0.8, { haze: 0.2 });   // a work lamp on the ladder leg
  L.prop('sign.northyard', x0 + 600, 120, { ay: 11 + 30 });
  L.surface = (x, y) => (y < 96 ? 'stone' : 'snow');
  return L;
}

// ---------------------------------------------------------------- Listening Post (Signal Station 7)
// A concrete signal station south of a fog-bound platform. The building is a cutaway: while Eli is inside,
// its shell turns translucent around him and the lit service room shows through. Front door faces south
// (camera side), reached by a path round the east end; a side service door (east wall) opens later.
export function buildListening(x0) {
  const L = new Loc('listening', x0 - 100, x0 + 1400, { y0: -500, y1: 600 });
  L.trainRear = x0 + 200;
  L.region(x0 - 100, 36, 1500, 80, 't.concrete');
  L.region(x0 - 100, 116, 1500, 480, 't.forest');
  L.trainHere = (w) => { const t = w.trains.main; return t.speed === 0 && t.x > x0 - 400 && t.x < x0 + 1200; };
  L.block(x0 - 100, 26, 1500, 10, 0, { edge: true });
  for (let x = x0 - 100; x < x0 + 1400; x += 32) L.decal('t.pedge', x, 36);
  const bx = x0 + 560, by = 160, BW = 180, BD = 70;
  L.building = { x: bx, y: by, w: BW, h: BD };
  // paths: platform -> east side -> front apron; west path for the back door shortcut
  L.region(bx + BW, 116, 50, BD + 70, 't.concrete');
  L.region(bx - 20, by + BD, BW + 70, 40, 't.concrete');
  L.region(bx + 8, by + 8, BW - 16, BD - 14, 't.floorboard');
    L.inside = false;
  const inRoom = (p) => p.parent === 'world' && p.x > bx + 4 && p.x < bx + BW - 4 && p.y > by + 4 && p.y < by + BD;
  L.update = (g) => { L.inside = inRoom(g.player); };
  L.prop('lp.building', bx, by + BD, { visible: () => !L.inside });
  // cutaway interior shell (only while inside)
  const shown = () => L.inside;
  L.prop('lp.in.nwall', bx, by + 6, { visible: shown, sort: by + 6 });
  L.prop('lp.in.side', bx, by + BD, { visible: shown });
  L.prop('lp.in.side', bx + BW - 8, by + BD, { visible: shown });
  L.prop('lp.in.swall', bx, by + BD, { visible: shown });
  L.prop('lp.in.swall', bx + 104, by + BD, { visible: shown });
  // shell: north wall, side walls (east one with a bolted service door, gap y+20..y+44), front wall with the main door
  L.block(bx, by, BW, 8, 56);
  L.block(bx, by, 8, BD, 56);
  L.block(bx + BW - 8, by, 8, 20, 56); L.block(bx + BW - 8, by + 44, 8, BD - 44, 56);
  L.block(bx + BW - 8, by + 20, 8, 24, 0, { when: (w) => !w.flags.lpBackDoor, id: 'lpBackDoor' });
  L.block(bx, by + BD - 8, 76, 8, 56); L.block(bx + 104, by + BD - 8, 76, 8, 56);
  L.occlude(bx, by, BW, BD, 60, { lo: 0, hi: 52, vol: true });
  L.roof(bx, by, BW, BD);
  L.doorAt = { x: bx + 90, y: by + BD + 6 };
  L.backDoor = { x: bx + BW - 4, y: by + 32 };
  // interior, against the north wall (facing the camera): breaker cabinet, route map, receiver, three terminals
  const iy = by + 8;
  L.prop('lp.cabinet', bx + 12, iy + 10); L.block(bx + 12, iy, 14, 10, 30);
  L.cabinet = { x: bx + 19, y: iy + 18 };
  L.prop('lp.map', bx + 32, iy + 1, { sort: iy + 0.5 });
  L.mapAt = { x: bx + 52, y: iy + 16 };
  L.prop('lp.receiver', bx + 74, iy + 8); L.block(bx + 74, iy, 34, 8, 16);
  L.receiver = { x: bx + 91, y: iy + 16 };
  L.terminals = [];
  for (let i = 0; i < 3; i++) {
    const tx = bx + 112 + i * 18;
    L.prop('lp.terminal', tx, iy + 8); L.block(tx, iy, 16, 8, 20);
    L.terminals.push({ x: tx + 8, y: iy + 16 });
  }
  L.prop('lp.desk', bx + 12, by + BD - 9); L.block(bx + 12, by + BD - 23, 48, 14, 14);
  L.logbook = { x: bx + 36, y: by + BD - 28 };
  // interior light: a cold strip (needs power) and a small warm desk lamp that is always on
  L.light(bx + 100, by + 34, 46, 150, [0.72, 0.96, 0.9], 1.0, { k: (w) => (w.flags.lpPower ? 1.7 : 0.12), haze: 0.12 });
  L.light(bx + 40, by + 46, 22, 70, [1.0, 0.7, 0.4], 1.1, { haze: 0.1 });
  L.light(bx + 91, iy + 14, 16, 34, [0.5, 1.0, 0.7], 0.0, { k: (w) => (w.flags.lpTuned ? 1.4 : w.flags.lpPower ? 0.6 : 0) });
  // outside: door lamp, mast with its red light, platform lamps, sign, a few pines around the clearing
  L.light(bx + 90, by + BD + 18, 30, 96, [1.0, 0.7, 0.4], 1.15, { haze: 0.22 });
  L.prop('mast', x0 + 960, 236); L.block(x0 + 954, 232, 12, 6, 70);
  L.mast = { x: x0 + 960, y: 236 };
  L.light(x0 + 960, 170, 70, 70, [1, 0.2, 0.15], 0.9, { haze: 0.35 });
  L.prop('sign.listening', x0 + 420, 112, { ay: 11 + 30 });
  for (const lx of [x0 + 120, x0 + 520, x0 + 860, x0 + 1240]) { L.prop('lamp.cold', lx, 110); L.block(lx - 2, 106, 4, 4, 30); L.light(lx, 111, 40, 126, [0.6, 0.9, 0.85], 1.05, { haze: 0.22 }); }
  const pines = [[x0 - 40, 200], [x0 + 60, 290], [x0 + 180, 220], [x0 + 300, 330], [x0 + 410, 250], [x0 + 470, 380], [x0 + 470, 300], [x0 + 780, 350], [x0 + 1020, 330], [x0 + 1100, 210], [x0 + 1200, 300], [x0 + 1320, 230], [x0 + 520, 470], [x0 + 900, 440], [x0 + 200, 430],
    [x0 - 60, -200], [x0 + 140, -160], [x0 + 380, -240], [x0 + 620, -180], [x0 + 860, -220], [x0 + 1080, -170], [x0 + 1300, -230]];
  pines.forEach(([x, y], i) => { L.prop('pine.' + (i % 6), x, y); L.occlude(x - 7, y - 5, 14, 10, 44, { round: true }); });
  L.surface = (x, y) => (x > bx + 8 && x < bx + BW - 8 && y > by + 8 && y < by + BD ? 'wood' : 'stone');
  return L;
}

// ---------------------------------------------------------------- Concourse (two tracks, the last junction)
// South concourse (platform 4, main track) with the board, route console and columns. An island platform
// between the tracks (platform 5, track 2) holds Mara's train, standing east of Eli's so the island stays in
// view (nothing tall south of it), reached by a boarded crossing just ahead of Eli's train.
export function buildConcourse(x0) {
  const X1 = x0 + 2700;
  const L = new Loc('concourse', x0 - 300, X1, { y0: -620, y1: 700 });
  L.trainRear = x0 + 200;
  L.maraRear = x0 + 1110;
  const CX0 = x0 + 1030, CX1 = x0 + 1090;
  L.crossing = { x: (CX0 + CX1) / 2, y: 0 };
  L.region(x0 - 300, 36, X1 - x0 + 300, 430, 't.marble');
  L.region(x0 - 300, -68, X1 - x0 + 300, 32, 't.marble');
  L.region(CX0, -40, CX1 - CX0, 80, 't.concrete');
  L.trainHere = () => true;
  // south platform edge (opens at the train's doors) with the crossing gap
  L.block(x0 - 300, 26, CX0 - x0 + 300, 10, 0, { edge: true });
  L.block(CX1, 26, X1 - CX1, 10, 0, { edge: true });
  for (let x = x0 - 300; x < X1; x += 32) if (x + 32 <= CX0 || x >= CX1) L.decal('t.pedge', x, 36);
  // island: south edge with the crossing gap, north edge opening at Mara's doors
  L.block(x0 - 300, -40, CX0 - x0 + 300, 6, 0); L.block(CX1, -40, X1 - CX1, 6, 0);
  L.block(x0 - 300, -74, X1 - x0 + 300, 6, 0, { edge: true, track: TRACK2_Y });
  L.block(x0 - 306, -80, 6, 560, 0); L.block(X1, -80, 6, 560, 0);
  // columns and warm pools
  for (let i = 0; i < 19; i++) {
    const cx = x0 - 160 + i * 150;
    L.prop('cc.column', cx, 180); L.block(cx, 170, 14, 10, 70);
    L.prop('cc.column', cx + 40, 420); L.block(cx + 40, 410, 14, 10, 70);
    // brass uplighters at the column feet wash the fluted marble from below (small, unshadowed): the columns read as
    // stone rising into the dark vault instead of black slabs between the pools (art pass)
    L.light(cx + 7, 190, 16, 76, [1.0, 0.7, 0.42], 0.8, { haze: 0, shadow: false }); L.light(cx + 47, 430, 16, 76, [1.0, 0.7, 0.42], 0.8, { haze: 0, shadow: false });
    const px_ = cx + 75 - x0;
    if (!(px_ > 430 && px_ < 545) && !(px_ > 680 && px_ < 845)) L.prop('cc.pendant', cx + 75, 290);   // each warm pool hangs from a visible corona (not over the console desk or the board)
    L.light(cx + 75, 290, 56, 150, [1.0, 0.72, 0.42], i % 3 === 1 ? 1.65 : 1.2, { haze: 0.2, core: 46 });   // hot centres on the polished marble, the hall falling away into dusk between them
  }
  // the first sight from the train: brass three-globe standards along the arrival platform, so the walk off the
  // train is under lamplight and the marble shines back (small bases, kept clear of the console, board and signs)
  for (let i = 0; i < 19; i++) {
    const lx = x0 - 160 + i * 150 + 7, rel = lx - x0;   // in line with the columns, between the hanging coronas
    if ([300, 560, 640].some((sx) => Math.abs(rel - sx) < 45)) continue;   // the platform, concourse and destination signs stand there
    L.prop('cc.lamp', lx, 116); L.block(lx - 3, 112, 6, 4, 40);
    L.light(lx, 112, 50, 130, [1.0, 0.76, 0.48], 0.9, { haze: 0.16, skip: 5 });   // skip: the standard doesn't shadow its own globes
  }
  // floor inlays: verde bands framing the walk between the column rows, compass medallions in the bright pools
  for (let x = x0 - 300; x < X1; x += 32) { L.decal('cc.band', x, 194); L.decal('cc.band', x, 398); }
  for (let i = 1; i < 19; i += 3) if (i !== 4) L.decal('cc.medal', x0 - 160 + i * 150 + 75 - 36 + (i === 7 ? 56 : 0), 290 - 36 + (i === 7 ? 30 : 0));
  // island lamps
  for (let i = 0; i < 11; i++) L.light(x0 - 100 + i * 260, -52, 36, 110, [1.0, 0.76, 0.5], 0.9, { haze: 0.3 });
  // board, track diagram, route console, benches
  L.prop('cc.board', x0 + 700, 300, { ay: 48 + 30 }); L.block(x0 + 700, 296, 120, 6, 0);
  L.boardAnchor = { x: x0 + 760, y: 308 };
  L.prop('cc.diagram', x0 + 900, 300, { ay: 11 + 26 }); L.block(x0 + 896, 296, 8, 6, 0);
  L.diagramAt = { x: x0 + 900, y: 308 };
  L.prop('lp.desk', x0 + 470, 250); L.block(x0 + 470, 236, 48, 14, 14);
  L.console = { x: x0 + 494, y: 230 };
  L.light(x0 + 494, 240, 22, 60, [1.0, 0.8, 0.5], 0.9, { haze: 0.1 });
  for (const bxx of [x0 + 260, x0 + 1160, x0 + 1460, x0 + 1960]) { L.prop('cc.bench', bxx, 330); L.block(bxx, 322, 40, 8, 10); }
  // things left behind by people who have just gone (sprite-only, no colliders, clear of the walk lines): a cup by
  // a bench end, a suitcase standing alone, a newspaper on the marble, a dropped glove near the crossing
  L.prop('prop.cup', x0 + 1204, 334);
  L.prop('prop.suitcase', x0 + 1440, 320);   // at the pool's edge by the bench, so it catches the light
  L.prop('cc.newspaper', x0 + 1252, 302, { layer: 'ground' });
  L.prop('prop.glove', x0 + 1184, 140);
  // the parting walk's floor (F03 framing, south of the console, off the console-to-crossing walk line; sprite-only,
  // no colliders): a porter's trolley with one case left at the edge of a pool, a dropped ticket, and a few shallow
  // spills where the vault leaks, each under a pendant so it catches and streaks its light (art pass)
  L.prop('cc.trolley', x0 + 528, 334);
  L.prop('prop.ticket', x0 + 450, 300, { layer: 'ground' });
  for (const [px, py, k] of [[x0 + 336, 300, 2], [x0 + 386, 318, 1], [x0 + 636, 304, 0], [x0 + 676, 324, 1]]) L.prop('cc.spill.' + k, px, py, { layer: 'ground' });
  // the hanging signs sit in the gaps between the north column row (columns at x0+290, 440, 590, 740), so no column
  // stands in front of a sign's lettering (flagged art-thread placement)
  L.prop('sign.concourse', x0 + 490, 150, { ay: 11 + 36 });
  L.prop('sign.plat4', x0 + 330, 140, { ay: 11 + 26 });
  L.prop('sign.plat5', L.maraRear + 300, -44, { ay: 11 + 26 });
  // destination indicators (blank until the routes are set)
  L.prop((w) => (w.flags.ccSet ? 'cc.dest.linden' : 'cc.dest.blank'), x0 + 622, 130, { ay: 11 + 34, emis: 1.2 });
  L.prop((w) => (w.flags.ccSet ? 'cc.dest.halewood' : 'cc.dest.blank'), L.maraRear + 520, -44, { ay: 11 + 34, emis: 1.2 });
  // successive signals ahead of both trains: they clear one after another once the routes are set
  L.signalX = L.maraRear + 860;
  for (let i = 0; i < 8; i++) {
    const sx = L.signalX + i * 90, t0 = i * 0.45;
    const on = (w) => (w.flags.ccSetT != null && w.time - w.flags.ccSetT > t0);
    L.prop((w) => (on(w) ? 'signal.green' : 'signal.red'), sx, -46, { ay: 40 });
    L.light(sx, -44, 32, 70, [1, 0.25, 0.2], 0.7, { haze: 0.2, k: (w) => (on(w) ? 0 : 1) });
    L.light(sx, -44, 30, 80, [0.3, 1, 0.55], 0.9, { haze: 0.25, k: (w) => (on(w) ? 1 : 0) });
  }
  L.prop('cc.arch', x0 + 2300, 470);
  L.surface = () => 'stone';
  return L;
}

// Fenwick (L05): the stop before Linden, out of the fog. Eli's train stands at the south face of an island platform;
// on the far face (track 2) stands the lit duplicate train, the 19:42 as it was. Reached by a boarded crossing just
// ahead of Eli's train, as at the Concourse. Small, rural, wet: the rain at the real 20:03 Fenwick bleeds through.
export function buildFenwick(x0) {
  const X1 = x0 + 1900;
  const L = new Loc('fenwick', x0 - 300, X1, { y0: -560, y1: 420 });
  L.trainRear = x0 + 200;
  L.echoRear = x0 + 200;            // the duplicate stands alongside, coach A beside coach A
  const CX0 = x0 + 1030, CX1 = x0 + 1090;
  L.crossing = { x: (CX0 + CX1) / 2, y: 0 };
  L.region(x0 - 300, 36, X1 - x0 + 300, 150, 't.platform');
  L.region(x0 - 300, -68, X1 - x0 + 300, 32, 't.platform');
  L.region(CX0, -40, CX1 - CX0, 80, 't.concrete');
  L.region(x0 - 300, 186, X1 - x0 + 300, 240, 't.grass');
  L.trainHere = () => true;
  // south platform edge (opens at the train's doors) with the crossing gap; a fence behind the platform
  L.block(x0 - 300, 26, CX0 - x0 + 300, 10, 0, { edge: true });
  L.block(CX1, 26, X1 - CX1, 10, 0, { edge: true });
  for (let x = x0 - 300; x < X1; x += 32) { if (x + 32 <= CX0 || x >= CX1) L.decal('t.pedge', x, 36); }
  L.block(x0 - 300, 180, X1 - x0 + 300, 6, 18);
  // island: south edge with the crossing gap, north edge opening at the duplicate's doors
  L.block(x0 - 300, -40, CX0 - x0 + 300, 6, 0); L.block(CX1, -40, X1 - CX1, 6, 0);
  L.block(x0 - 300, -74, X1 - x0 + 300, 6, 0, { edge: true, track: TRACK2_Y });
  L.block(x0 - 306, -80, 6, 270, 0); L.block(X1, -80, 6, 270, 0);
  // lamps: a few on the south platform, more along the island, each a small pool in the wet
  for (let i = 0; i < 6; i++) { const lx = x0 + 40 + i * 300; L.prop('lamp.station', lx, 150); L.block(lx - 2, 146, 4, 4, 40); L.light(lx, 146, 44, 110, WARM, 1.0, { haze: 0.28, skip: 5 }); }
  // island lamps (art pass): slim posts on the island's centre line, each over its own pool on the wet stone
  for (let i = 0; i < 8; i++) { const lx = x0 - 120 + i * 260; if (Math.abs(lx - (CX0 + CX1) / 2) < 60) continue; L.prop('lamp.station', lx, -56); L.block(lx - 2, -60, 4, 4, 40); L.light(lx, -55, 40, 124, WARM, 1.15, { haze: 0.3, skip: 5 }); }
  const fwh = (a, b, c) => { const v = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return v - Math.floor(v); };
  // puddles on the island and the south platform: dark water that mirrors the lit windows and lamps above
  for (let i = 0; i < 16; i++) { const px = x0 - 260 + i * 131 + Math.floor(fwh(i, 3, 41) * 60); L.prop('fw.puddle.' + (i % 3), px, -58 + Math.floor(fwh(i, 4, 41) * 14), { layer: 'ground' }); }
  for (let i = 0; i < 12; i++) { const px = x0 - 220 + i * 173 + Math.floor(fwh(i, 5, 41) * 70); L.prop('fw.puddle.' + ((i + 1) % 3), px, 60 + Math.floor(fwh(i, 6, 41) * 90), { layer: 'ground' }); }
  // stair head at the island's east end: the way down under the lines, where the nurse goes home
  L.prop('fw.stairs', x0 + 1504, -40); L.block(x0 + 1504, -62, 64, 22, 9);
  L.light(x0 + 1540, -51, 3, 64, [1.0, 0.7, 0.42], 1.7, { haze: 0.22, shadow: false });   // warm light rising from the subway below: the way home
  L.prop('sign.fenwick', x0 + 1240, -48);
  L.prop('sign.fenwick', x0 + 652, 140);   // beside the platform lamp, which lights it
  L.light(x0 + 1272, -50, 40, 46, WARM, 0.9, { haze: 0.1, shadow: false });   // the island board's own hooded lamp (small, unshadowed)
  for (const bx of [x0 + 300, x0 + 900]) { L.prop('cc.bench', bx, 120); L.block(bx, 112, 40, 8, 10); }
  return L;
}
