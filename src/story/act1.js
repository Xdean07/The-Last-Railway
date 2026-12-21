// ACT 1 — The Empty Carriage: waking alone, emergency power, the driverless cab, the first stop.
import { SEAT, SEAT_SHOT, spawn, actor, seatPlayer, standPlayer, announce, trainLightsAll } from './common.js';
import { CRUISE, tableProps } from './act0.js';
import { buildAshfield } from '../world/locations.js';
import { PowerPanel, CabPanel } from '../game/puzzles.js';
import { ANCHORS, TOTAL, UNITS } from '../world/train.js';

// Liminal travelling state shared by E-scenes (and setups).
export function liminalRide(g, trainX, opts = {}) {
  const w = g.world, t = g.train;
  w.setBiomeFrom(-1e9, 'forest');
  if (opts.tunnelTo) { w.setBiomeFrom(trainX - 2000, 'tunnel'); w.setBiomeFrom(opts.tunnelTo, 'liminal'); }
  else w.setBiomeFrom(trainX - 4000, 'liminal');
  t.x = trainX; t.prevX = trainX; t.speed = opts.speed ?? CRUISE; t.target = t.speed; t.accel = 18;
  t.doors['door.v2.S'].locked = false;
  w.phoneTime = '20:16'; w.phoneSignal = false; w.phoneMessages = [];
  w.phoneFooter = null;
  tableProps(g);
  g.audio?.setWheelMode('liminal');
}

export function giveFlashlight(g, on = false) { g.player.flashlight = { on, k: 1.2 }; g.give('flashlight'); }

export function placeAshfield(g, rearX) {
  const loc = buildAshfield(rearX - 200);
  g.world.addLocation(loc); g.loc.ashfield = loc;
  g.world.flags.ashSignal = 'red';
  // the station clock: seconds run 00..59 and fall back without the minute ever turning
  g.world.ashClockSec = 0;
  loc.update = ((prev) => (g2, dt) => { prev && prev(g2, dt); g2.world.ashClockSec = Math.floor(g2.simTime) % 60; })(loc.update);
  return loc;
}

// ------------------------------------------------------------------ E01 The wrong silence
const E01 = {
  selfFade: true,
  setup(g) {
    liminalRide(g, 11000, { tunnelTo: 13200 });
    seatPlayer(g); g.player.pose = 'sleep';
    g.setEnv('tunnel', 0.01);
    g.focusOn({ ...SEAT_SHOT, x: SEAT.x + 10, y: 26 });
    g.fade = 1;
    g.facts.add('ticket_seen'); g.give('ticket');
  },
  *run(g) {
    const p = g.player, t = g.train, w = g.world;
    g.crowd = 0;   // Graybridge's murmur stays behind in the waking world
    g.director.directed++;
    g.lock('wake'); g.fade = 1; g.setFade(1, 0.01);
    // the world quietly changes while the screen is black
    for (const id of ['p2', 'p3', 'p4', 'p5', 'conductor', 'p1', 'child', 'gb.w1', 'gb.w2']) g.actors = g.actors.filter(a => a.id !== id);
    w.locations = w.locations.filter(l => l.id !== 'graybridge'); w.chunks.clear();
    if (w.biomeAt(t.x) !== 'tunnel' && w.biomeAt(t.x) !== 'liminal') { w.setBiomeFrom(t.x - 400, 'tunnel'); w.setBiomeFrom(t.x + 2400, 'liminal'); }
    w.phoneTime = '20:16'; w.phoneSignal = false; w.phoneMessages = [];
    g.audio?.music('none', 1); g.audio?.setWheelMode('liminal');
    seatPlayer(g); p.pose = 'sleep';
    g.focusOn({ ...SEAT_SHOT, x: SEAT.x + 10, y: 26 }); g.snapCamera();
    g.setEnv('tunnel', 0.01);
    yield 2.2;
    g.setEnv('awake', 7);
    g.setFade(0, 4);
    g.focusOn(SEAT_SHOT, { speed: 0.35 });
    yield 4.5;
    p.pose = 'sit'; p.dir = 'right';
    yield 1.2;
    t.flicker.coachA = { base: 1, th: 1.35, amp: -0.55 };
    yield 0.8;
    p.dir = 'down'; yield 0.9; p.dir = 'right'; yield 0.6;
    yield* g.say('Eli', '...Hm?', { gap: 0.6 });
    p.dir = 'down';
    yield* g.say('Eli', 'Hello?', { gap: 1.4 });
    // the phone: time and no signal
    p.pose = 'sitphone';
    g.phoneForced = true;
    yield 1.6;
    yield* g.say('Eli', "Eight-sixteen. I should be nearly there.", { gap: 0.4 });
    w.phoneFooter = 'Calling Grandpa...';
    g.audio?.sfx('phone_vibrate', { volume: 0.4 });
    yield 2.4;
    w.phoneFooter = 'Call failed. No network.';
    g.audio?.sfx('phone_call_end');
    yield 1.4;
    yield* g.say('Eli', 'Come on...', { gap: 0.5 });
    g.phoneForced = false; w.phoneFooter = null;
    p.pose = 'sit';
    g.director.directed--;
    g.unlock('wake'); g.release();
    g.facts.add('liminal_awake'); g.facts.add('clock_2016');
    g.setObjective('Find someone', ['Stand up and look around the carriage.', 'The door to the next carriage is at the east (right) end.']);
    // interactions (the coach's small finds belong to the Empty Carriage only; they don't linger into later acts)
    const inE = () => (g.sceneId || '').startsWith('E');
    g.addInteract({ id: 'seat', parent: 'main', x: SEAT.x + 2, y: 24, r: 10, z: 20, priority: 3, label: () => (p.seated ? 'Stand up' : 'Sit'), act: () => { if (p.seated) standPlayer(g); else seatPlayer(g); } });
    g.addInteract({ id: 'cup', parent: 'main', x: 118, y: 22, r: 9, z: 22, label: 'Tea', enabled: inE, act: (g) => g.bark('Eli', "Still warm. How long was I out?") });
    g.addInteract({ id: 'paper', parent: 'main', x: 112, y: 25, r: 9, z: 22, label: 'Newspaper', enabled: inE, act: (g) => g.card('THE GRAYBRIDGE EVENING POST', ['RAIN TO CONTINUE THROUGH THE WEEKEND', '', 'The same page. Folded where you left it.'], { paper: true }) });
    let doorTried = false;
    g.addInteract({ id: 'doorAE', parent: 'main', x: 304, y: 36, r: 12, z: 22, label: 'Door', enabled: () => t.doors['door.A.E'].locked, act: (g) => { doorTried = true; g.audio?.sfx('door_locked'); g.bark('Eli', "It won't open. No power to the release?"); } });
    t.doors['door.A.E'].locked = true;
    // other seats: nobody
    let empties = 0;
    // each seat keeps one thing its passenger had; what Eli makes of it depends on whether they spoke
    const met = (g.choices.met || {});
    const finds = {
      48: () => g.card('A HOSPITAL PASS', ['On a lanyard, tucked down the side of the seat.', '', 'WARD 6   NIGHT STAFF', '', met.p2 ? '"Wake me at Fenwick." Nobody woke her. Nobody was here to.' : 'Whoever sat here would not get far without it.'], { paper: true }),
      185: () => g.card('THE EVENING POST, FOLDED TO THE CROSSWORD', ['14 across: "A place between two others" (7).', '', 'Filled in, in pencil, in careful capitals:', '', 'L I M I N A L', '', met.p3 ? 'He said he would have it by Linden.' : 'The rest of the grid is empty.'], { paper: true }),
      168: () => g.card('A SKETCHBOOK, OPEN', ['Coach A in soft pencil, rain drawn as long slanting strokes on the windows.', 'Every seat is filled in: a nurse, an old man with a newspaper, someone asleep across the aisle.', '', 'And at the third table, by the window: a boy, asleep.', '', met.p4 ? '"You will be. Everyone is, on this line."' : 'The drawing is very good. It is also, somehow, of now.'], { paper: true }),
      225: () => g.bark('Eli', met.p5 ? 'His ticket. It finally fell out. Linden. He was going the whole way.' : 'A ticket on the floor. Graybridge to Linden.'),
    };
    for (const [sx, sy] of [[48, 57], [185, 18], [225, 57], [168, 57]]) g.addInteract({ id: 'empty' + sx, parent: 'main', x: sx, y: sy < 30 ? 32 : 42, r: 10, z: 18, label: 'Empty seat', enabled: inE, act: (g) => {
      const first = ++empties === 1;
      if (first) g.bark('Eli', 'There was someone here. There was someone in every one of these.');
      g.director.run('find' + sx, (function* () { if (first) yield 1.6; finds[sx](); })());
    } });
    // emergency cabinet (south wall, east end): flashlight
    t.power.indicator = 1;
    let gotLight = false;
    g.addInteract({ id: 'emerg', parent: 'main', x: ANCHORS['coach.service.emerg'].x, y: 48, r: 14, z: 16, label: 'Emergency cabinet', act: (g) => {
      gotLight = true; g.audio?.sfx('pickup'); giveFlashlight(g);
      g.card('EMERGENCY CABINET', ['A torch on a charging clip, fully charged.', '', `Flashlight: press [${g.input.label('light')}] to switch it on or off.`]);
    } });
    // optional: the window reflection shows a lit lamp where the lamp is dark (unconfirmed, quiet)
    g.addInteract({ id: 'window', parent: 'main', x: 200, y: 24, r: 10, z: 22, label: 'Window', enabled: () => inE() && !p.seated, act: (g) => g.bark('Eli', 'Trees. Just trees, and my own reflection.') });
    yield () => gotLight;
    g.removeInteract('emerg'); g.clearObjective();
    yield () => !g.overlay.card;
  },
};

// ------------------------------------------------------------------ E02 Emergency power
const E02 = {
  setup(g) {
    liminalRide(g, 16000);
    g.setEnv('awake', 0.01);
    const p = g.player; p.parent = 'main'; p.x = 262; p.y = 40; p.dir = 'right';
    giveFlashlight(g); g.train.doors['door.A.E'].locked = true;
    g.facts.add('ticket_seen'); g.give('ticket');
  },
  *run(g) {
    const p = g.player, t = g.train;
    t.doors['door.A.E'].locked = true;
    yield 1.2;
    // the lights fail
    t.flicker.coachA = { base: 1, th: 0.2, amp: -0.9 };
    g.audio?.sfx('relay_click');
    yield 1.4;
    trainLightsAll(g, 0); t.power.indicator = 1; t.flicker.coachA = null;
    g.audio?.sfx('breaker');
    g.setEnv('dark', 0.6);
    p.flashlight.on = true;
    yield 0.8;
    yield* g.say('Eli', 'Great.', { gap: 0.3 });
    g.overlay.toast(`[${g.input.label('light')}] Flashlight`, 4);
    g.setObjective('Restore power to the door', ['The service panel is on the north wall by the end door.', 'The card beside the panel says which branch feeds the door.']);
    let solved = false;
    g.addInteract({ id: 'card', parent: 'main', x: 262, y: 26, r: 10, z: 24, label: 'Instruction card', act: (g) => g.card('EMERGENCY SUPPLY — COACH A', ['If saloon lighting fails, emergency supply may be routed by staff.', '', '1. Close the ISOLATOR.', '2. Select ONE branch:', '     I    saloon lighting', '     II   heating', '     III  door release + emergency lamps', '3. Press ENGAGE. Green lamp = supply live.'], { paper: true }) });
    g.addInteract({ id: 'panel', parent: 'main', x: ANCHORS['coach.service.panel'].x, y: 26, r: 12, z: 22, label: 'Service panel', enabled: () => !solved, act: (g) => {
      g.overlay.panel = new PowerPanel({
        title: 'EMERGENCY SUPPLY  COACH A', legend: ['Branches marked I, II, III. The card beside the panel says what each one feeds.'],
        branches: [{ label: 'I', wrong: 'Lamp I glows amber. A ceiling lamp buzzes and dies. The door stays shut.' }, { label: 'II', wrong: 'Lamp II glows amber. Somewhere a heater ticks. The door stays shut.' }, { label: 'III' }],
        correct: 2, hint: 'The card next to the panel lists the branches.', success: 'Lamp III green. Relay holds.',
        onSolve: () => { solved = true; },
      });
    } });
    yield () => solved;
    g.removeInteract('panel'); g.removeInteract('card'); g.clearObjective();
    // light propagates along the train; the camera follows it, control remains
    g.director.directed++;
    t.power.indicator = 0;
    trainLightsAll(g, 1); t.power.coachB = 0.55; t.power.vest2 = 0.6; t.power.cab = 0.8;
    t.sweep = 0;
    g.setEnv('awake', 3);
    const sweepShot = { parent: 'main', x: 60, y: 34 };
    g.focusOn(sweepShot, { speed: 2.5 });
    for (let k = 0; k < 140; k++) { t.sweep = k * 2.6; sweepShot.x = Math.max(60, Math.min(300, t.sweep)); g.cam.shot = { ...sweepShot }; yield null; if (k % 20 === 0) g.audio?.sfx('relay_click', { volume: 0.3 }); }
    t.sweep = null;
    t.doors['door.A.E'].locked = false;
    g.audio?.sfx('door_open');
    g.release();
    yield 1.0;
    g.audio?.sfx('announcement_chime');
    yield* announce(g, 'We apologize for the delay. Your arrival has not yet occurred.');
    yield 0.6;
    yield* g.say('Eli', "That doesn't make any sense.");
    g.facts.add('emergency_door_powered'); g.facts.add('announcement_seed');
    g.director.directed--;
  },
};

// ------------------------------------------------------------------ E03 Driverless locomotive
const E03 = {
  setup(g) {
    liminalRide(g, 22000);
    g.setEnv('awake', 0.01);
    const t = g.train; t.power.coachB = 0.55; t.power.vest2 = 0.6; t.power.cab = 0.8;
    const p = g.player; p.parent = 'main'; p.x = 300; p.y = 36; p.dir = 'right';
    giveFlashlight(g);
    g.facts.add('ticket_seen'); g.give('ticket');
  },
  *run(g) {
    const p = g.player, t = g.train, w = g.world;
    g.setObjective('Find the driver', ['Keep going east through the next carriage.', 'The driving cab is at the very front of the train.']);
    t.flicker.coachB = { base: 1, th: 1.1, amp: -0.5 };
    const cab = UNITS.find(u => u.id === 'cab');
    // art: put the log on top of the wall cabinet (cab.panel, CAB.x+20, 22 high) and the cap on a hook by the partition
    const tp = g.train.extraProps;
    if (!tp.some(e => e.id === 'cab.logbook')) tp.push({ id: 'cab.logbook', key: 'prop.log', x: cab.x + 22, y: 12, onTop: 22, ax: 0, ay: 6 });
    if (!tp.some(e => e.id === 'cab.capHook')) tp.push({ id: 'cab.capHook', key: 'prop.cap', x: cab.x + 8, y: 10, onTop: 14, ax: 0, ay: 7, sortBias: 0.2 });
    yield () => p.parent === 'main' && p.x > cab.x + 14;
    g.director.directed++;
    g.lock('cab');
    g.focusOn({ parent: 'main', x: cab.x + 60, y: 34 }, { speed: 1.6 });
    yield 1.4;
    yield* g.say('Eli', 'Hello? Is anyone driving this?', { gap: 0.8 });
    yield* g.say('Eli', '...Nobody.', { gap: 0.5 });
    g.release(); g.unlock('cab');
    g.director.directed--;
    g.facts.add('cab_discovered');
    g.setObjective('Stop the train', ['The driving desk is under the front windows.', 'The card on the desk: throttle OFF first, then brake to SERVICE.']);
    let radioTried = false;
    g.addInteract({ id: 'radio', parent: 'main', x: ANCHORS['cab.radio'].x, y: 24, r: 10, z: 20, label: 'Radio', act: (g) => g.director.run('radio', (function* () {
      radioTried = true; g.lock('radio'); g.radioStatic = 1;
      yield* g.say('Eli', 'Hello? Control? Anyone? The driver is... there is no driver.');
      yield 1.2;
      yield* g.say('Radio', '(static)', { color: 'radio', italic: true });
      g.radioStatic = 0; g.unlock('radio');
    })()) });
    // optional: what the driver left behind
    g.addInteract({ id: 'cab.log', parent: 'main', x: cab.x + 28, y: 20, r: 12, z: 18, label: "Driver's log", act: (g) => g.director.run('cab.log', (function* () {
      g.lock('log');
      yield* g.cardWait("DRIVER'S LOG  ·  L17", ['19:42  dep GRAYBRIDGE  plat 2   right time', '19:51  MARROW HILL', '20:03  FENWICK', '20:16', '', 'Nothing after it. The pencil is still in the spine.'], { paper: true });
      yield* g.say('Eli', 'Twenty-sixteen. And then nothing.', { gap: 0.4 });
      g.unlock('log');
    })()) });
    g.addInteract({ id: 'cab.cap', parent: 'main', x: cab.x + 12, y: 22, r: 12, z: 20, label: "Driver's cap", act: (g) => g.bark('Eli', "His cap's still on the hook. Still wet from the rain at Graybridge.") });
    let braking = false, doorsReleased = false;
    const openDesk = () => {
      g.overlay.panel = new CabPanel(g, {
        throttle: 2, ahead: braking ? 'LINE AHEAD: PLATFORM' : 'LINE AHEAD: CLEAR',
        onBrake: (g) => { braking = true; },
        onDoors: (g) => { doorsReleased = true; },
      });
    };
    g.addInteract({ id: 'desk', parent: 'main', x: ANCHORS['cab.controls'].x, y: 24, r: 14, z: 18, label: 'Driving desk', enabled: () => !doorsReleased && !(braking && t.speed > 0), act: openDesk });
    yield () => braking;
    g.clearObjective();
    // plan a platform-aligned stop: a station materialises far enough ahead to stop gently
    t.decel = 22;
    const dist = t.speed * t.speed / (2 * t.decel * 0.9) + 700;
    const loc = placeAshfield(g, t.x + dist);
    t.cruise = t.speed; t.stopAt = loc.trainRear;
    let stopped = false;
    t.onStop = () => { stopped = true; t.cruise = null; t.decel = 34; };
    g.director.directed++;
    yield 1.2;
    // reveal: camera reaches just past the cab toward the approaching platform lights
    g.focusOn({ parent: 'main', x: TOTAL + 110, y: 40 }, { speed: 0.9 });
    yield () => loc.x0 + 700 - (t.x + TOTAL) < 900;
    yield () => (loc.x0 + 1460) - (t.x + TOTAL) < 700 || stopped;
    w.flags.ashSignal = 'green'; g.audio?.sfx('signal_chime');
    yield () => stopped;
    g.audio?.sfx('brakes');
    yield 1.2;
    g.release();
    yield* g.say('Eli', "A station. That's not on my ticket.");
    g.director.directed--;
    g.facts.add('ashfield_stopped');
    g.setObjective('Release the doors', ['Use the driving desk again: DOORS.']);
    yield () => doorsReleased;
    g.removeInteract('desk'); g.removeInteract('radio'); g.removeInteract('cab.log'); g.removeInteract('cab.cap');
    g.setDoorsS(true);
    g.setObjective('Find out where you are', ['The doors are open. Step out onto the platform.']);
    yield 0.5;
  },
};

export const SCENES = { E01, E02, E03 };
