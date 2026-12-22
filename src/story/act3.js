// ACT 3 — The Cold Mile: heater failure, North Yard, the passing duplicate, warmth restored.
import { Loc } from '../world/loc.js';
import { SEAT, SEAT_SHOT, spawn, actor, seatPlayer, standPlayer, announce } from './common.js';
import { CRUISE, tableProps } from './act0.js';
import { liminalRide, giveFlashlight } from './act1.js';
import { spawnMara, maraFollow, maraSit } from './act2.js';
import { buildNorthYard } from '../world/locations.js';
import { PowerPanel, CabPanel, DepartPanel, GeneratorPanel, InstallPanel } from '../game/puzzles.js';
import { Survival } from '../game/survival.js';
import { pathBrain, faceTo } from '../game/npc.js';
import { ANCHORS, UNITS, TOTAL } from '../world/train.js';
import { BODY_D } from '../world/consts.js';
import { TRACK2_Y } from '../world/world.js';

const HEATER = ANCHORS['coach.B.heater'];
function* mara(g, text, o) { yield* g.say('Mara', text, o); }
function* eli(g, text, o) { yield* g.say('Eli', text, o); }
function* radio(g, text, o) { g.radioStatic = 0.5; yield* g.say('Radio', text, { color: 'radio', italic: true, ...o }); g.radioStatic = 0; }

// in-train vs outside environment for the cold stretch
function coldEnvTick(g) {
  const inside = g.player.parent !== 'world';
  const want = g.flags.heaterOK ? (inside ? 'restored' : 'cold') : inside ? 'coldInside' : 'cold';
  if (g.envName !== want) g.setEnv(want, 1.6);
}

export function coldRide(g, trainX, opts = {}) {
  liminalRide(g, trainX, opts);
  const w = g.world;
  w.setBiomeFrom(trainX - 3000, 'snow');
  const t = g.train; t.power.coachB = 0.55; t.power.vest2 = 0.6; t.power.cab = 0.8;
  giveFlashlight(g); g.give('ticket'); g.give('mara_radio');
}

export function placeYard(g, rearX) {
  const loc = buildNorthYard(rearX - 200);
  g.world.addLocation(loc); g.loc.yard = loc;
  g.world.setBiomeFrom(loc.x0 - 2600, 'yard');
  g.world.setBiomeFrom(loc.x1 + 3000, 'snow');
  g.world.track2 = [[loc.x0 - 4000, loc.x1 + 6000]];
  return loc;
}

export function yardStopped(g, rearX = 60000) {
  coldRide(g, rearX, { speed: 0 });
  const t = g.train; t.speed = 0; t.target = 0;
  const loc = placeYard(g, rearX);
  for (const id of ['door.v1.S', 'door.v2.S']) { t.doors[id].open = 1; t.doors[id].target = 1; }
  g.flags.heaterFailed = true; g.flags.emergencyHeat = true; t.power.heater = 0.35;
  return loc;
}

function warmSources(g, loc) {
  return [
    { x: loc.genAnchor.x, y: loc.genAnchor.y + 10, r: 64, k: 0.06, on: (g) => g.world.flags.genOn },
    { x: g.train.x + 688, y: 46, r: 26, k: 0.02 },
    { x: g.train.x + 336, y: 46, r: 26, k: 0.02 },
  ];
}

// the optional brass lamp from North Yard, set down by the coach B galley (persists as a choice)
export function placeBrassLamp(g) {
  const t = g.world.trains.main;
  if (g.flags.lampPlaced) return;
  g.flags.lampPlaced = true; g.choices.lampPlaced = true;
  t.extraProps.push({ id: 'lampUp', key: 'lampUpgrade', x: UNITS[2].x + 258, y: 52, emis: 1.4 });
  t.extraLights = (t.extraLights || []).concat([{ x: UNITS[2].x + 262, y: 50, z: 12, r: 70, c: [1.0, 0.7, 0.35], i: 1.6, haze: 0.08 }]);
}

// ------------------------------------------------------------------ C01 Weather and heat failure
const C01 = {
  setup(g) {
    coldRide(g, 42000, { speed: CRUISE });
    seatPlayer(g);
    spawnMara(g, 'main', 0, 0); maraSit(g);
    g.train.extraProps.push({ id: 'cup2', key: 'prop.cup', x: 124, y: 16, onTop: 12 });
    g.setEnv('ashfield', 0.01);
    g.focusOn(SEAT_SHOT);
  },
  *run(g) {
    const p = g.player, t = g.train, w = g.world, m = actor(g, 'mara');
    // weather turns: rain to sleet to snow while the train runs on (continuous, no cut)
    w.setBiomeFrom(t.x + 900, 'snow');
    g.setEnv('coldInside', 24);
    g.audio?.music('cold', 8);
    g.facts.add('route_to_yard');
    yield 10;
    g.heaterHum = 0.4;
    yield 3;
    g.audio?.sfx('breaker', { volume: 0.5 });
    g.heaterHum = 0; t.power.heater = 0;
    yield 2.5;
    yield* mara(g, 'Is it getting colder in here?', { gap: 0.6 });
    yield* eli(g, 'The heater went quiet just now.');
    g.flags.heaterFailed = true; g.facts.add('heater_failed');
    g.release(); if (p.seated) standPlayer(g);
    g.sceneTick = coldEnvTick;
    g.survival = new Survival({ warmth: 0.9 });
    g.setObjective('Check the heater', ['The heater is in the service compartment at the far end of coach B.', 'Go east through the vestibule; the heater is under the window past the partition.']);
    let inspected = false, emergency = false, blanket = false;
    g.addInteract({ id: 'heater', parent: 'main', x: HEATER.x, y: 22, r: 14, z: 14, label: 'Heater', act: (g) => g.director.run('heaterInspect', (function* () {
      g.lock('h');
      yield* g.cardWait('HEATER  COACH B', ['Service plate: REGULATOR MODULE — FAULT.', 'The module is seized; its contacts are blackened.', '', 'Replace with type HR-2, marked ✱ in a square.', '', 'EMERGENCY HEAT: limited output, for use until repair.']);
      inspected = true; g.unlock('h');
    })()) });
    yield () => inspected;
    // Mara joins; emergency heat; blanket
    m.seated = false; m.sortBias = 0;
    m.brain = pathBrain([{ parent: 'main', x: m.x, y: 36 }, { parent: 'main', x: HEATER.x - 18, y: 36, dir: 'right' }], { speed: 44 });
    g.setObjective('Switch on the emergency heat', ['Use the heater again: emergency heat.']);
    g.removeInteract('heater');
    g.addInteract({ id: 'eheat', parent: 'main', x: HEATER.x, y: 22, r: 14, z: 14, label: 'Emergency heat', enabled: () => !emergency, act: (g) => { emergency = true; g.flags.emergencyHeat = true; t.power.heater = 0.35; g.heaterHum = 0.2; g.audio?.sfx('switch'); g.facts.add('emergency_heat'); } });
    yield () => emergency;
    yield* mara(g, "That's barely a candle. It'll keep the frost off the inside of the windows, maybe.");
    g.setObjective('Find something warm for Mara', ['The tall locker in coach B, beside the bench, holds spare blankets.']);
    g.addInteract({ id: 'locker', parent: 'main', x: UNITS[2].x + 296, y: 44, r: 14, z: 20, label: 'Locker', enabled: () => !blanket, act: (g) => { blanket = true; g.give('blanket', 'Blanket'); } });
    yield () => blanket;
    g.director.directed++; g.lock('blanket');
    m.brain = null; faceTo(m, p.x, p.y); faceTo(p, m.x, m.y);
    yield* eli(g, 'Here. Staff blanket. Very glamorous.');
    yield* mara(g, "...Thanks. I'll lay my gloves on the heater, see if it does anything.", { gap: 0.4 });
    g.inv.delete('blanket');
    g.unlock('blanket'); g.director.directed--;
    // the radio names North Yard
    yield 1.0;
    g.radioStatic = 0.6;
    yield* radio(g, '...North Yard, depot four... stores open... heating spares on the shelf... anyone on this channel...');
    yield* mara(g, "North Yard. That's where the route goes. They'll have a regulator.");
    g.setObjective('Stop at North Yard', ['Drive from the cab at the front: throttle off, then brake to service.']);
    let braking = false, doors = false;
    g.addInteract({ id: 'desk', parent: 'main', x: ANCHORS['cab.controls'].x, y: 24, r: 14, z: 18, label: 'Driving desk', enabled: () => !doors && !(braking && t.speed > 0), act: (g) => {
      g.overlay.panel = new CabPanel(g, { throttle: 1, ahead: braking ? 'LINE AHEAD: DEPOT 4' : 'LINE AHEAD: SNOW', onBrake: () => { braking = true; }, onDoors: () => { doors = true; } });
    } });
    yield () => braking;
    t.decel = 22;
    const loc = placeYard(g, t.x + t.speed * t.speed / (2 * t.decel * 0.9) + 600);
    t.cruise = t.speed; t.stopAt = loc.trainRear;
    let stopped = false; t.onStop = () => { stopped = true; t.cruise = null; t.decel = 34; };
    g.focusOn({ parent: 'main', x: TOTAL + 100, y: 40 }, { speed: 0.9 });
    yield () => stopped;
    g.audio?.sfx('brakes'); g.release();
    g.facts.add('yard_stopped');
    g.setObjective('Release the doors', ['Driving desk: DOORS.']);
    yield () => doors;
    g.removeInteract('desk');
    g.setDoorsS(true);
  },
};

// ------------------------------------------------------------------ C02 North Yard: recover parts
const C02 = {
  setup(g) {
    yardStopped(g);
    spawnMara(g, 'main', 690, 40, { dir: 'down' });
    const p = g.player; p.parent = 'main'; p.x = 700; p.y = 52; p.dir = 'down';
    g.setEnv('coldInside', 0.01);
  },
  *run(g) {
    const p = g.player, t = g.train, w = g.world, loc = g.loc.yard, m = actor(g, 'mara');
    g.sceneTick = coldEnvTick;
    if (!g.survival) g.survival = new Survival({ warmth: 0.85 });
    g.survival.sources = warmSources(g, loc);
    // Mara stays aboard by agreement, keeping the emergency heat going
    m.brain = pathBrain([{ parent: 'main', x: 690, y: 40, dir: 'down' }], { speed: 40 });
    g.director.directed++; g.lock('plan');
    g.focusOn({ actor: p, dy: -10 });
    yield 0.6;
    faceTo(m, p.x, p.y); faceTo(p, m.x, m.y);
    yield* mara(g, "I'll stay and keep the heat on, or there won't be a train to come back to.");
    g.give('battery2', 'Spare battery'); g.give('handradio', 'Handheld radio');
    yield* mara(g, 'Spare battery for your torch. And take the little radio. Come back when you have it, okay?');
    yield* eli(g, 'I will.');
    g.choices.leftRadio = true;
    // the emergency heat has had time to work while they talked: he goes out warm, never straight back
    g.survival.warmth = Math.max(g.survival.warmth, 0.9);
    g.unlock('plan'); g.director.directed--; g.release();
    g.setObjective('Find an HR-2 heat regulator', ['The workshop is the big building south of the platform.', 'Read the manual on the workshop shelf before starting the generator.']);
    // workshop: manual and generator; store: lift power; locker: the module
    let manual = false, liftPowered = false, got = false;
    g.addInteract({ id: 'manual', x: loc.manual.x, y: loc.manual.y + 6, r: 16, z: 10, label: 'Service manual', act: (g) => { manual = true; g.card('DEPOT 4  SERVICE MANUAL', ['GENERATOR, COLD START', '1. PRIMER: press twice (no more, or it floods).', '2. CHOKE: ON.', '3. START.', '4. When running, CHOKE: OFF.', '', 'STORES LIFT: supplied from the generator, branch B of the store panel.', 'Spares: HR-2 heat regulators, locker 3 (✱).'], { paper: true }); } });
    g.addInteract({ id: 'gen', x: loc.genAnchor.x, y: loc.genAnchor.y + 4, r: 18, z: 16, label: 'Generator', enabled: () => !w.flags.genOn, act: (g) => {
      g.overlay.panel = new GeneratorPanel({ onSolve: () => { w.flags.genOn = true; g.facts.add('generator_on'); } });
    } });
    const store = { x: loc.locker.x + 40, y: loc.locker.y - 20 };
    g.addInteract({ id: 'storepanel', x: loc.locker.x + 30, y: loc.locker.y - 24, r: 16, z: 20, label: 'Store panel', enabled: () => !liftPowered, act: (g) => {
      if (!w.flags.genOn) { g.bark('Eli', 'Dead. Nothing feeds it. The generator, maybe.'); return; }
      g.overlay.panel = new PowerPanel({ title: 'STORE PANEL  DEPOT 4', legend: ['Branches: A YARD LAMPS   B STORES LIFT   C WORKSHOP HEAT'], branches: [{ label: 'A', wrong: 'The yard lamps flare brighter. The locker lift does not move.' }, { label: 'B' }, { label: 'C', wrong: 'A heater in the workshop ticks. The locker lift does not move.' }], correct: 1, success: 'Lamp B green. Behind the locker doors, a lift whines upward.', onSolve: () => { liftPowered = true; } });
    } });
    g.addInteract({ id: 'locker', x: loc.locker.x, y: loc.locker.y + 2, r: 16, z: 20, label: 'Parts locker', enabled: () => !got, act: (g) => g.director.run('locker', (function* () {
      if (!liftPowered) { g.bark('Eli', "Locked to a lift that isn't moving. It needs power."); return; }
      g.lock('locker');
      yield* g.say('Eli', 'Three trays of parts. Labels half worn off.', { gap: 0.2 });
      while (true) {
        const c = yield* g.choose(['HR-2   ✱ in a square', 'SR-4   ○ in a circle', 'LR-1   △ in a triangle', 'Leave it']);
        if (c === 0) { got = true; g.give('module', 'HR-2 regulator'); break; }
        if (c === 3) break;
        yield* g.say('Eli', c === 1 ? "A signal relay. Not what the heater plate said." : "A lamp regulator. The plate said ✱.", { gap: 0.1 });
      }
      g.unlock('locker');
    })()) });
    // optional finds: supplies and the abandoned compartment
    for (const s of loc.supplies) g.addInteract({ id: 'sup.' + s.id, x: s.x, y: s.y, r: 14, z: 10, label: { battery: 'Batteries', wrap: 'Insulating wrap', lamp: 'Old brass lamp' }[s.id], enabled: () => !g.has(s.id), act: (g) => { g.give(s.id, { battery: 'Batteries', wrap: 'Insulating wrap (slows the cold)', lamp: 'Brass lamp' }[s.id]); if (s.id === 'battery') g.flashMul = 1.25; } });
    towerLookout(g, loc);
    g.addInteract({ id: 'oldticket', x: loc.oldTicket.x, y: loc.oldTicket.y, r: 16, z: 14, label: 'Abandoned compartment', act: (g) => g.card('AN OLD TICKET', ['Under the seat, a ticket faded almost white.', '', 'ROUTE L17   GRAYBRIDGE → LINDEN', 'COACH A, SEAT 23', '', 'The date has been rubbed away.'], { paper: true }) });
    yield () => got;
    g.facts.add('module_acquired'); g.facts.add('mara_waits_aboard');
  },
};

// Optional, while Eli is out in the yard: climb the water tower and look east along the line. Far past the end of the
// yard there is one lamp lit, and someone standing under it: the waiting figure the remembered landscape returns to.
function towerLookout(g, loc) {
  const w = g.world, p = g.player, yx0 = loc.x0 + 100;
  const tx = yx0 + 1000, ty = 436, fx = loc.x1 + 900, fy = 250;
  const far = new Loc('c.farlamp', fx - 40, fx + 260, { y0: fy - 30, y1: fy + 20 });
  far.prop('lamp.station', fx - 12, fy - 2);
  // art: a warm amber pool with a strong halo in the falling snow (the only warm thing in the whole view), the post
  // not shadowing its own lamp, and a single line of footprints coming in from the east to where the figure stands
  far.light(fx - 12, fy - 1, 44, 170, [1.0, 0.58, 0.3], 1.1, { haze: 0.5, skip: 4 });
  far.prop('c.far.prints', fx + 4, fy + 6, { layer: 'ground' });
  far.prop('fig.waiting', fx, fy); far.occlude(fx - 6, fy - 4, 12, 6, 26, { round: true });
  w.addLocation(far);
  g.addInteract({ id: 'ny.tower', x: tx, y: ty, r: 20, z: 12, label: 'Climb the water tower',
    enabled: () => !g.flags.towerLooked && (g.sceneId === 'C02' || g.sceneId === 'C03') && !g.locks.size && !g.overlay.panel,
    act: (g) => g.director.run('ny.tower', (function* () {
      g.flags.towerLooked = true; g.lock('tower'); g.director.directed++;
      g.audio?.sfx('footstep', { surface: 'metal', volume: 0.5 });
      g.setFade(1, 0.5); yield 0.6;
      p.hidden = true;
      g.focusOn({ x: tx, y: ty - 70 }); g.snapCamera?.();
      g.setFade(0, 0.8); yield 1.0;
      yield* eli(g, 'You can see the whole line from up here.', { gap: 0.4 });
      g.focusOn({ x: fx, y: fy - 30 }, { speed: 0.35 });
      yield 5.5;
      yield* eli(g, 'There. Right out past the yard.', { gap: 0.6 });
      yield* eli(g, 'One lamp, lit. Someone standing under it.', { gap: 1.0 });
      yield* eli(g, 'Waiting for a train, I suppose.', { gap: 1.2 });
      g.choices.farLamp = true;
      g.setFade(1, 0.6); yield 0.7;
      p.hidden = false; g.release(); g.snapCamera?.();
      g.setFade(0, 0.8); yield 0.6;
      g.director.directed--; g.unlock('tower');
    })()) });
}

// ------------------------------------------------------------------ C03 The passing duplicate
const C03 = {
  setup(g) {
    const loc = yardStopped(g);
    spawnMara(g, 'main', 690, 40, { dir: 'down' });
    g.give('module'); g.give('handradio');
    const p = g.player; p.parent = 'world'; p.x = loc.locker.x; p.y = loc.locker.y + 16; p.dir = 'up';
    g.setEnv('cold', 0.01);
    g.survival = new Survival({ warmth: 0.8 });
  },
  *run(g) {
    const p = g.player, w = g.world, loc = g.loc.yard, echo = w.trains.echo;
    g.sceneTick = coldEnvTick;
    if (!g.survival) g.survival = new Survival({ warmth: 0.8 });
    g.survival.sources = warmSources(g, loc);
    yield 1.5;
    g.audio?.sfx('whistle_distant');
    yield 1.0;
    yield* eli(g, 'A whistle? Out here?', { gap: 0.3 });
    g.setObjective('Look at the far track', ['There is a boarded crossing past the front of the train.', 'The viewing point is at the fence beyond it, on the far side of the tracks.']);
    // trigger waits until the player stands somewhere the pass can be staged safely
    yield () => p.parent === 'world' && p.y < -40 && p.x > loc.x0 + 1250 && !g.overlay.panel;
    g.clearObjective();
    g.director.directed++; g.lock('echo');
    p.dir = 'up';
    echo.visible = true; echo.x = p.x - 1500; echo.prevX = echo.x; echo.speed = 210; echo.target = 210; echo.windowsLit = true;
    echo.power = { ...g.train.power }; echo.doors['door.A.E'].locked = false;
    g.audio?.setWheelMode('double');
    g.focusOn({ x: p.x, y: -90 }, { speed: 0.8 });
    // the silhouette behind a window of the duplicate coach: the same seat
    g.extraDraw = (dl, cam) => {
      if (!echo.visible) return;
      const wx = echo.x + 112, gy = echo.y0 + BODY_D + 4;
      const k = Math.abs(wx - p.x) < 220 ? 1 : 0;
      if (k) dl.put('ch.eli.sit.side', Math.round(wx), gy - 21, cam, { ax: 8, ay: 12, fw: 16, ch: 11, sort: gy + 0.5, tint: [0.05, 0.045, 0.06], alpha: 0.92 });
    };
    yield () => echo.x > p.x + 700;
    g.extraDraw = null; echo.visible = false;
    g.audio?.setWheelMode('liminal');
    g.release();
    yield 1.4;
    const radio = (text, o = {}) => g.say('Mara', text, { color: 'mara', italic: true, edge: '#4a5a6a', ...o });
    yield* radio('Did you find it?');
    yield 1.2;
    yield* eli(g, '...Yeah. I found it.', { gap: 0.6 });
    yield* eli(g, 'Mara, a train just went past. On the other line.');
    yield* radio('A train? Which way?', { gap: 0.4 });
    yield* eli(g, 'Our way. Coach A, all lit up.', { gap: 0.4 });
    yield* eli(g, 'Someone was asleep in my seat.', { gap: 1.2 });
    yield* radio('...', { gap: 0.8 });
    yield* radio("Come back and tell me where it's warm. Please.");
    yield* eli(g, 'Coming back.');
    g.unlock('echo'); g.director.directed--;
    g.facts.add('duplicate_seen');
    // optional: something from the passing train, lying in the snow where it went by
    const sx = p.x + 22, sy = p.y + 6, met = g.choices.met || {};
    let found = false;
    const sk = new Loc('c03.sketch', sx - 6, sx + 6, { y0: sy - 4, y1: sy + 4 });
    sk.prop('prop.sketch', sx, sy, { sort: sy - 3 });
    const glint = sk.light(sx, sy, 6, 26, [0.85, 0.9, 1.0], 0.5, { haze: 0 });
    w.addLocation(sk);
    g.addInteract({ id: 'c03.sketch', x: sx, y: sy, r: 16, z: 4, label: 'Paper in the snow', enabled: () => !found && !g.locks.size, act: (g) => g.director.run('c03.sketch', (function* () {
      found = true; g.lock('sketch'); g.audio?.sfx('pickup'); glint.i = 0;
      w.removeLocation('c03.sketch');
      yield* g.cardWait('A SHEET OF SKETCHBOOK PAPER', ['Soft pencil, damp at one corner. It is not even cold.', 'Coach A in the rain, every seat filled in.', 'At the third table, by the window: a boy, asleep.', '', 'In the margin, very small: still asleep at Fenwick.'], { paper: true });
      yield* eli(g, met.p4 ? "It's from the sketchbook. The student in coach A." : 'Somebody on that train was drawing.', { gap: 0.6 });
      yield* eli(g, "Fenwick. That's the stop before Linden.", { gap: 0.8 });
      g.choices.sketchFound = true;
      g.unlock('sketch');
    })()) });
    g.setObjective('Go back to the train', ['Back over the crossing, before the cold gets in.']);
    yield () => p.parent !== 'world' || p.y > -30;
    g.removeInteract('c03.sketch'); w.removeLocation('c03.sketch'); g.clearObjective();
  },
};

// ------------------------------------------------------------------ C04 Home in the cold
const C04 = {
  setup(g) {
    yardStopped(g);
    spawnMara(g, 'main', 690, 40, { dir: 'down' });
    g.give('module'); g.give('handradio');
    const p = g.player; p.parent = 'main'; p.x = 688; p.y = 50; p.dir = 'left';
    g.setEnv('coldInside', 0.01);
    g.survival = new Survival({ warmth: 0.7 });
  },
  *run(g) {
    const p = g.player, t = g.train, w = g.world, m = actor(g, 'mara');
    g.sceneTick = coldEnvTick;
    if (!g.survival) g.survival = new Survival({ warmth: 0.7 });
    if (g.loc.yard) g.survival.sources = warmSources(g, g.loc.yard);
    g.setObjective('Install the regulator', ['Back aboard: the heater is in coach B, by the window past the partition.']);
    m.brain = pathBrain([{ parent: 'main', x: m.x, y: 36 }, { parent: 'main', x: HEATER.x - 20, y: 36, dir: 'right' }], { speed: 40 });
    let done = false;
    g.addInteract({ id: 'install', parent: 'main', x: HEATER.x, y: 22, r: 14, z: 14, label: 'Heater', enabled: () => !done, act: (g) => { g.overlay.panel = new InstallPanel({ onSolve: () => { done = true; } }); } });
    yield () => done;
    g.inv.delete('module'); g.removeInteract('install'); g.clearObjective();
    g.director.directed++; g.lock('warm');
    // Mara switches off the emergency heat as the real heater takes over
    yield* mara(g, 'Emergency off... now.');
    g.audio?.sfx('switch');
    g.flags.heaterOK = true; g.flags.emergencyHeat = false; t.power.heater = 1; g.heaterHum = 1;
    t.power.coachB = 1; t.power.vest2 = 1; t.power.cab = 1;
    t.sweep = UNITS[2].x + 200;
    g.focusOn({ parent: 'main', x: HEATER.x, y: 34 }, { speed: 1.4 });
    for (let k = 0; k < 120; k++) { t.sweep += 5; yield null; }
    t.sweep = null;
    g.setEnv('restored', 4);
    g.audio?.music('warm_theme', 6);
    yield 1.5;
    if (g.survival) g.survival.warmth = Math.max(g.survival.warmth, 0.8);
    yield* mara(g, "I kept thinking I'd hear the door open.", { gap: 0.6 });
    yield* eli(g, "I said I'd come back.", { gap: 1.0 });
    yield* mara(g, '...You did.', { gap: 0.6 });
    g.facts.add('heater_repaired'); g.facts.add('trust_moment');
    g.unlock('warm'); g.director.directed--;
    g.release();
    // optional: the drawing; optional: the brass lamp on its anchor
    let asked = false, talked = false;
    g.setObjective('Talk to Mara when you are ready to go on', ['Mara is by the heater in coach B.']);
    g.addInteract({ id: 'talkMara', parent: 'main', x: m.x, y: m.y, r: 18, z: 26, label: 'Talk to Mara', act: (g) => g.director.run('talkMara', (function* () {
      g.lock('d');
      const opts = asked ? ["Let's get going."] : ['Can I see the drawing properly?', "Let's get going."];
      const c = yield* g.choose(opts);
      if (!asked && c === 0) {
        asked = true;
        yield* eli(g, "The drawing. Can I see it properly?");
        yield* g.cardWait("MARA'S DRAWING", ['Two figures under a bus-stop sign. The small one is holding the tall one\'s hand.', 'The sun is enormous. It is raining anyway.', '', 'MUM + ME'], { paper: true });
        yield* mara(g, "She says the bus stop is the best place in the world, because something good always comes.");
        yield* mara(g, "Even when it's late.");
        g.choices.drawingTalk = true;
      } else talked = true;
      g.unlock('d');
    })()) });
    // optional: the galley flask, still warm somehow; tea for two (P03's "Still too hot." comes back)
    g.addInteract({ id: 'tea', parent: 'main', x: UNITS[2].x + 264, y: 24, r: 18, z: 18, label: 'Flask', enabled: () => !g.choices.c04tea, act: (g) => g.director.run('tea', (function* () {
      g.lock('tea'); g.choices.c04tea = true;
      yield* eli(g, "There's tea in the flask. Still warm, somehow.");
      yield* mara(g, "Somehow is how everything works here.", { gap: 0.4 });
      g.audio?.sfx('tea_pour'); yield 1.6;
      faceTo(p, m.x, m.y);
      yield* eli(g, 'Still too hot.', { gap: 0.6 });
      yield* mara(g, 'You sound like Nell. She blows on everything. Even ice cream.', { gap: 0.3 });
      yield* eli(g, '...Does it help?');
      yield* mara(g, 'She says so.', { gap: 0.6 });
      g.unlock('tea');
    })()) });
    if (g.has('lamp')) g.addInteract({ id: 'placeLamp', parent: 'main', x: ANCHORS['coach.B.galley'].x - 4, y: 44, r: 16, z: 16, label: 'Set the brass lamp down', enabled: () => !g.flags.lampPlaced, act: (g) => {
      g.inv.delete('lamp'); g.audio?.sfx('item_insert');
      placeBrassLamp(g);
      g.bark('Mara', 'Oh, that is much better.');
    } });
    yield () => talked;
    g.removeInteract('talkMara'); g.removeInteract('tea'); g.clearObjective();
    yield* mara(g, "I'll drive. You showed me how. Doors, brake, throttle, yes?");
    m.brain = pathBrain([{ parent: 'main', x: m.x, y: 36 }, { parent: 'main', x: ANCHORS['cab.controls'].x - 2, y: 32, dir: 'up', do: (a) => { a.pose = 'operate'; } }], { speed: 46 });
    yield () => m.pose === 'operate';
    g.setDoorsS(false);
    yield 1.4;
    g.audio?.sfx('lever');
    t.accel = 10; t.target = CRUISE;
    m.pose = 'idle';
    g.facts.add('train_departed_yard');
    yield 2.0;
  },
};

export const SCENES = { C01, C02, C03, C04 };
