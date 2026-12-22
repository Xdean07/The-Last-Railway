// ACT 5 — The Final Junction: the remembered landscape, the Concourse, parting with Mara, the last departure.
import { SEAT, SEAT_SHOT, spawn, actor, seatPlayer, standPlayer } from './common.js';
import { CRUISE } from './act0.js';
import { warmRide } from './act4.js';
import { spawnMara } from './act2.js';
import { buildConcourse } from '../world/locations.js';
import { Loc } from '../world/loc.js';
import { CabPanel, DepartPanel, PlatformPanel } from '../game/puzzles.js';
import { pathBrain, faceTo } from '../game/npc.js';
import { ANCHORS, UNITS, TOTAL, unitWindows } from '../world/train.js';
import { BODY_D, WALL_T } from '../world/consts.js';
import { CHUNK } from '../world/world.js';

const CAB = UNITS[4];
const DESK = ANCHORS['cab.controls'];
const MARA_SEAT = ANCHORS['coach.main.seat.mara'];

function* mara(g, text, o) { yield* g.say('Mara', text, o); }
function* eli(g, text, o) { yield* g.say('Eli', text, o); }

function envTick(g) {
  const want = g.player.parent !== 'world' ? 'warmStill' : (g.flags.outEnv || 'concourse');
  if (g.envName !== want) g.setEnv(want, 1.8);
}

// rain running down the inside view of the north windows, though it is dry outside (it was raining at Graybridge)
function windowRain(dl, cam, g) {
  const t = g.world.trains.main, time = g.world.time;
  if (!g.flags.windowRain) return;
  const k = Math.min(1, g.flags.windowRain);
  for (const u of UNITS) {
    for (const w of unitWindows(u)) {
      const gx = t.x + u.x + w.x - cam.x, gy = t.y0 + WALL_T - cam.y;
      if (gx > cam.w + 4 || gx + w.w < -4) continue;
      for (let i = 0; i < 4; i++) {
        const h = Math.sin(i * 12.9898 + u.x * 0.37 + w.x * 0.11) * 43758.5453;
        const fx = h - Math.floor(h), sp = 0.12 + fx * 0.1;
        const ph = (time * sp + fx * 7) % 1;
        const x = Math.round(gx + 2 + fx * (w.w - 4)), zTop = 25, zBot = 11;
        const z = zTop - ph * (zTop - zBot), len = 2 + Math.round(fx * 3);
        dl.fx.push([x, gy - z - len, x, gy - z, 0.62, 0.7, 0.85, 0.55 * k]);
        if (i < 2) dl.fx.push([x + 3, gy - zBot - 1 - (i * 5 + Math.round(fx * 9)) % 12, x + 3, gy - zBot - (i * 5 + Math.round(fx * 9)) % 12, 0.7, 0.78, 0.9, 0.4 * k]);
      }
    }
  }
}

// Fragments of Eli's and Mara's own places, set beside the line where they cannot be. The remembered biome
// (world.js) supplies the recurring lamp with its waiting figure every six chunks and the Graybridge pieces;
// this adds Mara's bus stop and a pair of signals that both claim to be L17.
const FIG_CYCLE = 6 * CHUNK;
export function figureXs(fromX, n) {
  const out = []; let ci = Math.ceil(fromX / CHUNK); while (((ci % 6) + 6) % 6 !== 0) ci++;
  for (let k = 0; k < n; k++) out.push((ci + k * 6) * CHUNK + 128);
  return out;
}
function placeMemory(g, fromX) {
  const marks = { lamps: figureXs(fromX, 8).map(x => ({ x, y: 96 })) };
  g.extraDraw = (dl, cam) => windowRain(dl, cam, g);
  return marks;
}
function addBusStop(g, busX) {
  const bus = new Loc('memory.bus', busX - 40, busX + 90, { y0: 80, y1: 140 });
  bus.prop('mem.ground.busstop', busX - 28, 134, { layer: 'ground' });   // a strip of pavement and kerb under the stop
  bus.prop('sign.busstop', busX, 104, { ay: 11 + 30 }); bus.prop('cc.bench', busX + 20, 122);
  bus.light(busX + 40, 108, 34, 90, [0.85, 0.9, 1.0], 0.8, { haze: 0.15 });
  // Nell's drawing, life size: the two of them under the sign, green coat and yellow coat, facing out like a picture,
  // and an enormous warm sun that is shining although it is raining
  const sun = bus.light(busX + 4, 96, 70, 240, [1.0, 0.84, 0.46], 0, { haze: 0.12 });
  g.world.addLocation(bus);
  spawn(g, 'mem.mara', 'mara', 'world', busX + 12, 112, { dir: 'down' });
  spawn(g, 'mem.nell', 'child', 'world', busX + 3, 113, { dir: 'down' });
  return { x: busX, sun };
}
// Linden, years ago: Grandpa on the platform with his own lamp, and Eli at six holding his hand. He is the
// figure who has been waiting under every lamp along this line.
function addLindenMemory(g, x) {
  const L = new Loc('memory.linden', x - 70, x + 70, { y0: 70, y1: 130 });
  L.prop('mem.ground.linden', x - 75, 120, { layer: 'ground' });   // a worn slab of platform, set into the grass
  L.prop('sign.lindenpost', x - 56, 98, { ay: 41 });
  L.prop('lamp.station', x + 30, 94); L.light(x + 30, 95, 40, 120, [1.0, 0.76, 0.46], 0.55, { haze: 0.12 });
  L.prop('bench', x + 48, 92);
  g.world.addLocation(L);
  const gp = spawn(g, 'mem.grandpa', 'grandpa', 'world', x, 104, { dir: 'left' });
  gp.lantern = { on: true, r: 130, i: 0.95, haze: 0.14 };   // a soft pool with little veil, so both faces read inside the glow
  spawn(g, 'mem.eli', 'eliYoung', 'world', x - 9, 106, { dir: 'left' });
  return x;
}
function clearMemories(g) { for (const id of ['mem.mara', 'mem.nell', 'mem.grandpa', 'mem.eli']) g.actors = g.actors.filter(a => a.id !== id); }
function addSignalPair(g, sigX) {
  const sig = new Loc('memory.sig', sigX - 20, sigX + 70, { y0: 56, y1: 80 });
  for (const dx of [0, 40]) { sig.prop('signal.green', sigX + dx, 70, { ay: 40 }); sig.light(sigX + dx, 72, 30, 80, [0.3, 1, 0.55], 0.9, { haze: 0.2 }); }
  g.world.addLocation(sig);
  return sigX;
}

// ------------------------------------------------------------------ F01 The remembered landscape
const F01 = {
  setup(g) {
    warmRide(g, 100000, { speed: CRUISE });
    spawnMara(g, 'main', DESK.x - 2, 32, { dir: 'up', pose: 'operate' });
    const p = g.player; p.parent = 'main'; p.x = CAB.x - 260; p.y = 36; p.dir = 'up';
    g.setEnv('warmStill', 0.01);
  },
  *run(g) {
    const p = g.player, t = g.train, w = g.world, m = actor(g, 'mara');
    g.flags.outEnv = 'remembered';
    g.sceneTick = envTick;
    w.setBiomeFrom(t.x + 300, 'remembered');
    g.audio?.music('discovery', 8);
    const marks = placeMemory(g, t.x + TOTAL + 600);
    g.flags.windowRain = 0;
    // played straight on from L04, Eli is still at the desk: Mara takes over, and he steps back to the windows
    if (m.pose !== 'operate') {
      g.lock('handover');
      yield* g.say('Mara', 'My turn. Go and look out. You keep staring past me anyway.', { color: 'mara', gap: 0.2 });
      const step = pathBrain([{ parent: 'main', x: DESK.x - 20, y: 36 }, { parent: 'main', x: CAB.x + 30, y: 36, dir: 'up' }], { speed: 40 });
      let stepped = false;
      g.sceneTick = (g) => { envTick(g); if (!stepped) step(g, p, 1 / 60); };
      m.brain = pathBrain([{ parent: 'main', x: DESK.x - 12, y: 38 }, { parent: 'main', x: DESK.x - 2, y: 32, dir: 'up' }], { speed: 36, onDone: (a) => { a.brain = null; a.pose = 'operate'; a.dir = 'up'; } });
      yield () => m.pose === 'operate' || m.brain == null;
      stepped = true; g.sceneTick = envTick; p.pose = 'idle';
      g.unlock('handover');
    }
    g.setObjective('Ride on to the Concourse', ['Mara is driving. Look out of the windows.']);
    // the waiting figure under its lamp recurs; each line waits for the next one to come into view
    const mid = () => t.x + TOTAL * 0.5;
    // ease the train down so that it is at walking pace when the middle of the train reaches x
    const easeTo = function* (x, vmin) { while (mid() < x) { t.target = Math.max(vmin, Math.min(CRUISE, vmin + (x - mid()) * 0.34)); yield null; } t.target = vmin; };
    const nextLamp = () => marks.lamps.find(l => l.x > mid() + 160);
    let L0 = nextLamp();
    yield () => mid() > L0.x - 170;
    yield* eli(g, "That's the lamp outside our house. On Fenn Road. I'd know it anywhere.", { gap: 0.6 });
    yield 2.0;
    yield* eli(g, 'And that... that was Graybridge. Bits of it. In the middle of the trees.', { gap: 0.6 });
    // rain begins in the glass, though nothing falls outside
    for (let k = 0; k < 120; k++) { g.flags.windowRain = k / 120; yield null; }
    const L1 = nextLamp();
    yield () => mid() > L1.x - 170;
    yield* eli(g, 'That man. Under the lamp.', { gap: 0.3 });
    yield* g.say('Mara', 'Same man. Same lamp.', { color: 'mara', gap: 0.6 });
    // Mara's own place, half a cycle on (placed out of view ahead)
    const bus = addBusStop(g, Math.max(L1.x + FIG_CYCLE * 0.5, t.x + TOTAL + 400)), busX = bus.x;
    // Mara eases off to look, nearly to a walk, and the view holds on the stop as the train drifts by
    yield* easeTo(busX - 150, 14);
    g.lock('memory');
    g.focusOn({ parent: 'world', x: busX + 10, y: 58 }, { speed: 0.6 });
    yield 1.2;
    yield* g.say('Mara', "That's my bus stop. Outside our building. We painted that bench.", { color: 'mara', gap: 0.8 });
    yield* g.say('Mara', "...That's us.", { color: 'mara', gap: 0.6 });
    yield* eli(g, 'Green coat. Yellow coat.', { gap: 0.4 });
    yield* g.say('Mara', "It's her drawing. She drew us exactly like that.", { color: 'mara', gap: 0.3 });
    for (let k = 0; k < 150; k++) { bus.sun.i = 2.2 * (k / 150) ** 1.5; yield null; }
    yield* g.say('Mara', 'Even the sun. Enormous.', { color: 'mara', gap: 0.6 });
    yield* g.say('Mara', "And it's raining in the windows. Look. It isn't raining out there.", { color: 'mara' });
    yield* eli(g, 'It was raining at Graybridge when I got on.');
    yield* g.say('Mara', 'It was raining when I left, too.', { color: 'mara', gap: 0.8 });
    g.facts.add('memory_anomalies_seen');
    g.release(); g.unlock('memory');
    t.target = CRUISE;
    for (let k = 0; k < 120; k++) { bus.sun.i = 2.2 * (1 - k / 120); yield null; }
    bus.sun.i = 0;
    g.actors = g.actors.filter(a => a.id !== 'mem.mara' && a.id !== 'mem.nell');
    const sigX = addSignalPair(g, t.x + TOTAL + 700);
    yield () => mid() > sigX - 380;
    yield* g.say('Mara', 'Two signals. Both showing L17.', { color: 'mara' });
    yield* eli(g, "Ours is the one the desk set: the diamond, to the Concourse. Don't follow the scenery.");
    yield* g.say('Mara', 'Staying on the desk route.', { color: 'mara', gap: 0.6 });
    yield () => mid() > sigX + 300;
    // the last lamp along the line: the waiting figure, seen properly at last
    const memX = addLindenMemory(g, t.x + TOTAL + 900);
    yield* easeTo(memX - 40, 10);
    g.lock('memory');
    g.focusOn({ parent: 'world', x: memX - 20, y: 60 }, { speed: 0.6 });
    yield 1.6;
    // they turn to watch the train go by, as if it were the one they came to meet
    for (const id of ['mem.grandpa', 'mem.eli']) { const a = actor(g, id); if (a) a.dir = 'up'; }
    yield* eli(g, '...Grandpa.', { gap: 1.0 });
    yield* g.say('Mara', 'The man under the lamp?', { color: 'mara', gap: 0.6 });
    yield* eli(g, 'It was him. Every time.', { gap: 0.8 });
    if (g.choices?.farLamp) yield* eli(g, 'Even the one out past the yard, in the snow.', { gap: 0.8 });
    yield* eli(g, "That's Linden. I was six. He brought his own lamp to the platform, even though the platform had lights.");
    yield* g.say('Mara', 'Why?', { color: 'mara', gap: 0.4 });
    yield* eli(g, "So I'd see him first.", { gap: 1.2 });
    yield* eli(g, "I'd forgotten that.", { gap: 0.6 });
    yield* g.say('Mara', "You hadn't. It's right there.", { color: 'mara', gap: 0.8 });
    g.facts.add('lamp_memory');
    g.release(); g.unlock('memory');
    t.target = CRUISE;
    yield () => t.x > memX + 300;
    clearMemories(g);
    // the light ahead: Eli brings the train in
    for (let k = 0; k < 90; k++) { g.flags.windowRain = 1 - k / 90; yield null; }
    g.flags.windowRain = 0;
    w.setBiomeFrom(t.x + TOTAL + 1400, 'concourse');
    yield* g.say('Mara', "There's a light ahead. A big one. Will you take her in? I want to look.", { color: 'mara' });
    m.pose = 'idle';
    m.brain = pathBrain([{ parent: 'main', x: DESK.x - 10, y: 40 }, { parent: 'main', x: CAB.x + 20, y: 44, dir: 'right' }], { speed: 36 });
    g.setObjective('Bring the train in to the Concourse', ['The driving desk is in the cab: throttle off, then the brake to service.']);
    let braking = false, doors = false, loc = null;
    g.addInteract({ id: 'desk', parent: 'main', x: DESK.x, y: 24, r: 14, z: 18, label: 'Driving desk', enabled: () => !doors && !(braking && t.speed > 0), act: (g) => {
      g.overlay.panel = new CabPanel(g, { throttle: 1, ahead: braking ? 'LINE AHEAD: CONCOURSE' : 'LINE AHEAD: CONCOURSE', onBrake: () => { braking = true; }, onDoors: () => { doors = true; } });
    } });
    yield () => braking;
    t.decel = 20;
    loc = placeConcourse(g, t.x + t.speed * t.speed / (2 * t.decel * 0.9) + 500);
    t.cruise = t.speed; t.stopAt = loc.trainRear;
    let stopped = false; t.onStop = () => { stopped = true; t.cruise = null; t.decel = 34; };
    g.flags.outEnv = 'concourse';
    g.audio?.music('concourse', 6);
    // the camera reaches ahead to the terminal as it rises out of the dark
    g.focusOn({ parent: 'main', x: TOTAL + 160, y: 120 }, { speed: 0.5 });
    yield () => stopped;
    g.audio?.sfx('brakes'); g.release();
    g.facts.add('concourse_stopped');
    g.setObjective('Release the doors', ['Driving desk: DOORS.']);
    yield () => doors;
    g.removeInteract('desk'); g.clearObjective();
    g.setDoorsS(true);
    g.extraDraw = null;
  },
};

export function placeConcourse(g, rearX) {
  const loc = buildConcourse(rearX - 200);
  const w = g.world;
  w.addLocation(loc); g.loc.concourse = loc;
  w.setBiomeFrom(loc.x0 - 1400, 'concourse');
  w.track2 = [[loc.x0 - 6000, loc.x1 + 12000]];
  // Mara's train waits dark at the island platform
  const mt = w.trains.mara;
  mt.visible = true; mt.x = loc.maraRear; mt.prevX = mt.x; mt.speed = 0; mt.target = 0;
  for (const k in mt.power) mt.power[k] = 0.12;
  mt.windowsLit = false;
  for (const d in mt.doors) { if (d.endsWith('.S')) { mt.doors[d].open = 0; mt.doors[d].target = 0; } }
  return loc;
}

export function concourseStopped(g, rearX = 120000) {
  warmRide(g, rearX, { speed: 0 });
  const t = g.train; t.speed = 0; t.target = 0;
  const loc = placeConcourse(g, rearX);
  for (const id of ['door.v1.S', 'door.v2.S']) { t.doors[id].open = 1; t.doors[id].target = 1; }
  return loc;
}

function routesSet(g) {
  const w = g.world, mt = w.trains.mara;
  w.flags.ccSet = true; if (w.flags.ccSetT == null) w.flags.ccSetT = w.time;
  for (const k in mt.power) mt.power[k] = 1;
  mt.windowsLit = true; mt.power.heater = 1;
}

// ------------------------------------------------------------------ F02 Concourse and last route
const F02 = {
  setup(g) {
    concourseStopped(g);
    const p = g.player; p.parent = 'main'; p.x = 688; p.y = 46; p.dir = 'down';
    spawnMara(g, 'main', 670, 44, { dir: 'down' });
    g.setEnv('warmStill', 0.01);
  },
  *run(g) {
    const p = g.player, w = g.world, t = g.train, loc = g.loc.concourse, m = actor(g, 'mara');
    g.flags.outEnv = 'concourse';
    g.sceneTick = envTick;
    m.brain = pathBrain([{ parent: 'main', x: 688, y: 40 }, { parent: 'main', x: 688, y: 60 }, { parent: 'world', x: t.x + 688, y: 70 }, { parent: 'world', x: t.x + 650, y: 96, dir: 'down' }], { speed: 34 });
    g.setObjective('Step out onto the Concourse', ['The doors are open.']);
    yield () => p.parent === 'world' && p.y > 50;
    g.clearObjective();
    g.director.directed++;
    g.focusOn({ x: t.x + 650, y: 200 }, { speed: 0.6 });
    yield 2.4;
    yield* mara(g, "It's enormous.", { gap: 0.8 });
    yield* eli(g, 'And quiet. Like a station after the last train.');
    yield* mara(g, 'My ticket says Marsh End to Halewood. No platform on it. Yours?');
    yield* eli(g, 'Graybridge to Linden. Platform two, at Graybridge.');
    g.release(); g.director.directed--;
    g.setObjective('Set both trains\' routes at the route console', ['The departures board lists two platforms for each train.', 'The track diagram beside the board shows which way each platform faces.', "Your ticket runs Graybridge → Linden. Mara's runs Marsh End → Halewood. Trains leave the way their platform faces."]);
    m.brain = pathBrain([{ parent: 'world', x: loc.console.x + 30, y: loc.console.y - 6, dir: 'left' }], { speed: 30 });
    g.addInteract({ id: 'cc.board', x: loc.boardAnchor.x, y: loc.boardAnchor.y, r: 26, z: 40, label: 'Departures', act: (g) => g.card('CONCOURSE  DEPARTURES', ['20:17  ♦ L17  LINDEN ........ PLATFORM 3  ◀', '20:17  ♦ L17  LINDEN ........ PLATFORM 4  ▶', '18:06  △ H06  HALEWOOD ...... PLATFORM 2  ◀', '18:06  △ H06  HALEWOOD ...... PLATFORM 5  ▶', '23:05  ○ N2   NORTH COAST ... ——', '', 'The listings flicker. Each one says: ARRIVAL NOT OBSERVED.']) });
    g.addInteract({ id: 'cc.diagram', x: loc.diagramAt.x, y: loc.diagramAt.y, r: 18, z: 28, label: 'Track diagram', act: (g) => g.card('TRACK DIAGRAM', ['◀ WEST   platforms 2 and 3', '         back toward GRAYBRIDGE · MARSH END', '', '▶ EAST   platforms 4 and 5', '         on toward LINDEN · HALEWOOD', '', 'Trains leave in the direction their platform faces.']) });
    g.addInteract({ id: 'cc.mara', x: 0, y: 0, r: 0, label: '', enabled: () => false, act: () => { } });
    let set = false;
    g.addInteract({ id: 'cc.console', x: loc.console.x, y: loc.console.y, r: 14, z: 18, label: 'Route console', enabled: () => !set, act: (g) => {
      g.overlay.panel = new PlatformPanel({
        legend: ['♦ L17  GRAYBRIDGE → LINDEN    (your ticket)', '△ H06  MARSH END → HALEWOOD   (Mara\'s ticket)'],
        rows: [
          { label: '♦ L17', options: [{ label: 'PLATFORM 3 ◀', ok: false, desc: 'Faces west.', wrong: 'Platform 3 faces west, back toward Graybridge. Your ticket runs Graybridge → Linden.' }, { label: 'PLATFORM 4 ▶', ok: true, desc: 'Faces east.' }] },
          { label: '△ H06', options: [{ label: 'PLATFORM 2 ◀', ok: false, desc: 'Faces west.', wrong: "Platform 2 faces west, back toward Marsh End. Mara's ticket runs Marsh End → Halewood." }, { label: 'PLATFORM 5 ▶', ok: true, desc: 'Faces east.' }] },
        ],
        hint: '(The track diagram by the board: east is onward, west is back.)',
        success: 'Routes set. Signals clearing: ♦ L17 → LINDEN from 4, △ H06 → HALEWOOD from 5.',
        onSolve: () => { set = true; },
      });
    } });
    yield () => set;
    g.removeInteract('cc.console'); g.clearObjective();
    routesSet(g);
    g.facts.add('linden_route_selected'); g.facts.add('mara_route_selected');
    g.director.directed++; g.lock('signals');
    g.audio?.sfx('signal_chime');
    yield 0.6;
    // a cut out to the throat of the station: the signals clear one after another ahead of both trains
    g.setFade(1, 0.45); yield 0.5;
    g.focusOn({ x: loc.signalX + 230, y: -30 }); g.snapCamera();
    w.flags.ccSetT = w.time + 0.6;
    g.setFade(0, 0.6);
    yield 5.2;
    g.setFade(1, 0.45); yield 0.5;
    g.focusOn({ x: t.x + 660, y: 60 }); g.snapCamera();
    g.setFade(0, 0.6);
    yield 1.4;
    g.facts.add('arrival_display_set');
    faceTo(m, w.trains.mara.x + 400, -100);
    yield* mara(g, "Halewood. Eighteen-oh-six. That's mine.", { gap: 0.6 });
    yield* eli(g, 'Linden, twenty-seventeen. One minute.', { gap: 0.4 });
    g.unlock('signals'); g.director.directed--;
    g.release();
  },
};

// ------------------------------------------------------------------ F03 Parting
const F03 = {
  setup(g) {
    const loc = concourseStopped(g);
    routesSet(g);
    g.world.flags.ccSetT = -100;
    const p = g.player; p.parent = 'world'; p.x = loc.console.x - 20; p.y = loc.console.y - 10; p.dir = 'right';
    spawnMara(g, 'world', loc.console.x + 30, loc.console.y - 6, { dir: 'left' });
    g.setEnv('concourse', 0.01);
  },
  *run(g) {
    const p = g.player, w = g.world, t = g.train, loc = g.loc.concourse, m = actor(g, 'mara'), mt = w.trains.mara;
    g.flags.outEnv = 'concourse';
    g.sceneTick = envTick;
    const spot = { x: mt.x + 660, y: -52 };
    yield* mara(g, "Walk me to my train?", { gap: 0.2 });
    g.setObjective('Walk Mara to her train', ['Just ahead of your train there is a boarded crossing to the island platform.', "Mara's train is on the far side of the island, platform 5."]);
    // she leads, but walks *with* him: if Eli falls behind she stops and waits, so the walk stays a two-shot
    const lead = pathBrain([{ parent: 'world', x: m.x, y: 222 }, { x: loc.crossing.x, y: 222 }, { x: loc.crossing.x, y: -52 }, { x: spot.x, y: spot.y, dir: 'up' }], { speed: 36 });
    m.brain = (g, a, dt) => {
      if (a.parent === 'world' && p.parent === 'world' && Math.hypot(p.x - a.x, p.y - a.y) > 64 && Math.hypot(a.x - spot.x, a.y - spot.y) > 4) { a.pose = 'idle'; a.speed = 0; faceTo(a, p.x, p.y); return; }
      lead(g, a, dt);
    };
    // an intimate pool of lamplight by her door
    loc.lights.push({ x: spot.x - 12, y: -66, z: 30, r: 96, c: [1.0, 0.74, 0.46], i: 1.5, haze: 0.25 });
    yield () => p.parent === 'world' && p.y < -36 && Math.hypot(p.x - spot.x, p.y - spot.y) < 80 && Math.hypot(m.x - spot.x, m.y - spot.y) < 30;
    g.clearObjective();
    g.director.directed++; g.lock('parting');
    mt.doors['door.v2.S'].target = 1;
    g.audio?.sfx('door_open', { volume: 0.5 });
    g.setEnv('parting', 4);
    g.focusOn({ x: spot.x - 10, y: spot.y - 20 }, { speed: 0.7 });
    g.audio?.music('farewell', 6);
    faceTo(m, p.x, p.y); faceTo(p, m.x, m.y);
    yield 1.6;
    yield* mara(g, 'You know, if I wake up and forget all of this…', { gap: 0.8 });
    yield* eli(g, 'You found your way here.', { gap: 0.8 });
    yield* mara(g, "What if it wasn't real?", { gap: 1.0 });
    yield* eli(g, "I don't think that makes it nothing.", { gap: 2.0 });
    yield* mara(g, "I hope he's there.", { gap: 0.8 });
    yield* eli(g, 'Me too.', { gap: 1.4 });
    // a small figure inside her train, at the window by the door; Mara looks up
    let child = 0;
    g.extraDraw = (dl, cam) => {
      if (!mt.visible) return;
      const wx = mt.x + 610, gy = mt.y0 + BODY_D + 4;
      dl.put('ch.child.sit.side', Math.round(wx), gy - 20, cam, { ax: 8, ay: 12, fw: 16, ch: 10, sort: gy + 0.5, tint: [0.05, 0.045, 0.06], alpha: 0.9 * child });
    };
    for (let k = 0; k < 90; k++) { child = k / 90; yield null; }
    m.dir = 'up';
    g.focusOn({ x: mt.x + 620, y: -110 }, { speed: 0.5 });
    yield 3.0;
    g.focusOn({ x: spot.x - 10, y: spot.y + 40 }, { speed: 0.6 });   // characters high in frame, above the choice
    yield 1.6;
    const knowsNell = (g.choices.maraTalks || []).includes('nell');
    const c = yield* g.choose([knowsNell ? 'Tell her to show Nell the drawing' : 'Tell her to show her daughter the drawing', 'Just say goodbye']);
    faceTo(m, p.x, p.y);
    if (c === 0) {
      g.choices.parting = 'drawing';
      yield* eli(g, knowsNell ? 'Show Nell the drawing. Tell her it got you here.' : 'Show her the drawing. Tell her it got you here.');
      yield* mara(g, '...I will.', { gap: 0.8 });
    } else {
      g.choices.parting = 'goodbye';
      yield* eli(g, 'Goodbye, Mara.');
      yield* mara(g, 'Goodbye, Eli. Thank you for coming back for me.', { gap: 0.8 });
    }
    // she boards; the door closes; her train goes, and the player may watch it all the way
    m.brain = pathBrain([{ x: mt.x + 688, y: -60 }, { parent: 'mara', x: 688, y: 50 }, { parent: 'mara', x: 640, y: 40, do: (a) => { a.hidden = true; } }], { speed: 30 });
    yield () => m.hidden || m.parent === 'mara';
    yield 1.2;
    mt.doors['door.v2.S'].target = 0;
    g.audio?.sfx('door_close', { volume: 0.5 });
    yield 1.6;
    g.unlock('parting'); g.director.directed--;
    g.release();
    g.audio?.sfx('departure_bell', { volume: 0.6 });
    mt.accel = 9; mt.target = 150;
    g.facts.add('mara_departed');
    yield () => mt.x > loc.x1 + 1200 || mt.speed > 140;
    yield 2.0;
    g.extraDraw = null;
    despawnMara(g);
    yield () => mt.x > p.x + 1400;
    mt.visible = false;
    g.setEnv('concourse', 5);
  },
};

function despawnMara(g) { g.actors = g.actors.filter(a => a.id !== 'mara'); }

// ------------------------------------------------------------------ F04 The last departure
const F04 = {
  setup(g) {
    const loc = concourseStopped(g);
    routesSet(g); g.world.flags.ccSetT = -100;
    g.world.trains.mara.visible = false;
    const p = g.player; p.parent = 'world'; p.x = loc.maraRear + 620; p.y = -52; p.dir = 'down';
    g.setEnv('concourse', 0.01);
  },
  *run(g) {
    const p = g.player, w = g.world, t = g.train, loc = g.loc.concourse;
    g.flags.outEnv = 'concourse';
    g.sceneTick = envTick;
    if (!t.extraProps.some(e => e.id === 'cup2')) t.extraProps.push({ id: 'cup2', key: 'prop.cup', x: 124, y: 16, onTop: 12 });
    g.setObjective('Return to your train', ['Back across the boarded crossing ahead of your train, then in through an open door.']);
    yield () => p.parent === 'main';
    g.setObjective('Depart', ['Driving desk in the cab: doors, brake, throttle.']);
    let departed = false;
    g.addInteract({ id: 'desk', parent: 'main', x: DESK.x, y: 24, r: 14, z: 18, label: 'Driving desk', enabled: () => !departed, act: (g) => {
      g.overlay.panel = new DepartPanel(g, { onDepart: () => { departed = true; } });
    } });
    yield () => departed;
    g.removeInteract('desk');
    t.accel = 8; t.target = CRUISE;
    g.audio?.music('warm_theme', 6);
    // the walk back through the carriage: nobody speaks
    g.setObjective('Go back to your seat', ['Coach A, seat 23: the window seat at the third table.']);
    g.facts.add('final_departure');
    w.setBiomeFrom(t.x + TOTAL + 2400, 'liminal');
    let seated = false;
    g.addInteract({ id: 'seat23', parent: 'main', x: SEAT.x + 2, y: 32, r: 14, z: 20, label: 'Sit (seat 23)', act: () => { seated = true; } });
    yield () => seated;
    g.removeInteract('seat23'); g.clearObjective();
    g.director.directed++; g.lock('final');
    seatPlayer(g);
    g.focusOn(SEAT_SHOT, { speed: 0.8 });
    yield 2.0;
    p.pose = 'sitphone';
    g.phoneForced = true;
    w.phoneTime = '20:16'; w.phoneMessages = []; w.phoneFooter = null;
    yield 3.0;
    g.phoneForced = false; p.pose = 'sit';
    // the tunnel; the wheels settle back into their ordinary rhythm
    w.setBiomeFrom(t.x + 900, 'tunnel');
    yield () => w.biomeAt(t.x + 200) === 'tunnel';
    g.facts.add('final_tunnel_entered');
    g.setEnv('tunnel', 3);
    g.audio?.setWheelMode('normal');
    g.audio?.music('none', 6);
    yield 2.5;
    p.pose = 'sleep';
    yield 2.0;
    g.setFade(1, 3.5);
    yield 4.0;
    g.facts.add('liminal_journey_complete');
    g.unlock('final'); g.director.directed--;
  },
};

export const SCENES = { F01, F02, F03, F04 };
