// ACT 6 — Right on Time: the ordinary waking at Linden, the reunion, and the clock that goes back a minute.
// Played entirely sincerely until the last shot: no spooky effects before the clock turns.
import { SEAT, SEAT_SHOT, spawn, actor, seatPlayer, standPlayer, announce, setClock, sitNPC } from './common.js';
import { tableProps, passengers } from './act0.js';
import { buildOrdinaryStation } from '../world/locations.js';
import { pathBrain, faceTo } from '../game/npc.js';
import { Credits } from '../ui/credits.js';
import { ANCHORS, UNITS, TOTAL, DOORS } from '../world/train.js';

const DOOR_V1 = DOORS.find(d => d.id === 'door.v1.S').x;
const LINDEN_REAR = 140000;

function* eli(g, text, o) { yield* g.say('Eli', text, o); }
function* grandpa(g, text, o) { yield* g.say('Grandpa', text, o); }

// The ordinary world at Linden: same station plan as Graybridge, the passengers back in their seats,
// the original table, the ordinary wheel rhythm, a phone with signal. Nothing from the liminal journey.
export function lindenWorld(g, rearX = LINDEN_REAR) {
  const w = g.world, t = g.train;
  w.setBiomeFrom(-1e9, 'forest'); w.setBiomeFrom(rearX - 6000, 'field'); w.setBiomeFrom(rearX - 2600, 'suburb');
  const loc = buildOrdinaryStation('linden', rearX - 200, { sign: 'sign.linden', house: 'ld.house', board: 'ld.board' });
  const x0 = rearX - 200;
  // small-town touches (props from the location art)
  loc.prop('ld.planter', x0 + 860, 192); loc.block(x0 + 852, 186, 18, 8, 10);
  loc.prop('ld.planter', x0 + 1040, 192); loc.block(x0 + 1032, 186, 18, 8, 10);
  loc.prop('ld.notice', x0 + 640, 194, { ay: 30 });
  loc.prop('ld.bike', x0 + 560, 250);
  w.addLocation(loc); g.loc.linden = loc;
  for (const k in t.power) if (k !== 'indicator') t.power[k] = 1;
  t.power.heater = 0; g.heaterHum = 0;
  t.doors['door.v2.S'].locked = true;
  w.phoneTime = '20:17'; w.phoneSignal = true; w.phoneFooter = null;
  w.phoneMessages = [{ from: 'Grandpa', text: "Kettle's on. See you at 8:17." }];
  setClock(g, '20:17', 0);
  tableProps(g);
  g.audio?.setWheelMode('normal');
  g.crowd = 0.4;   // people meeting people off the last trains
  lindenLocals(g, x0);
  return loc;
}

// Linden is ordinary, and full: people meeting the last train, a conductor checking his watch. After a whole
// night of empty platforms, the point is simply that there are people here.
function lindenLocals(g, x0) {
  // a long hug, then off home together through the station house
  const px = x0 + 410;
  const hugThenGo = (delay, dx) => { let t = 0, go = null; return (g, a, dt) => {
    t += dt; if (t < delay) return;
    if (!go) { a.pose = 'idle'; go = pathBrain([{ parent: 'world', x: px + dx, y: 176 }, { parent: 'world', x: px + dx, y: 214 }, { parent: 'world', x: px + dx, y: 300 }], { speed: 26, onDone: (b) => { b.hidden = true; b.brain = null; } }); }
    go(g, a, dt);
  }; };
  spawn(g, 'ld.hugA', 'meet1', 'world', x0 + 918, 150, { dir: 'right', pose: 'hug', brain: hugThenGo(16, -6) });
  spawn(g, 'ld.hugB', 'meet2', 'world', x0 + 928, 151, { dir: 'left', pose: 'hug', brain: hugThenGo(16.4, 6) });
  spawn(g, 'ld.mum', 'meet3', 'world', x0 + 222, 112, { dir: 'up' });
  spawn(g, 'ld.kid', 'child', 'world', x0 + 212, 108, { dir: 'up' });
  spawn(g, 'ld.guard', 'conductor', 'world', x0 + 1068, 66, { dir: 'left' });
}

// clock seconds run normally at Linden (the minute is 20:17)
function lindenClock(g) { const w = g.world; if (w.clockText === '20:17' && !g.flags.clockHeld) w.clockSec = Math.min(59, Math.floor(g.simTime * 0.5) + 6); }

// ------------------------------------------------------------------ R01 Ordinary waking
const R01 = {
  selfFade: true,
  freshStart: true,   // Linden is a new world: F04 ends on black in the tunnel
  setup(g) {
    const loc = lindenWorld(g);
    const t = g.train;
    t.x = loc.trainRear - 700; t.prevX = t.x; t.speed = 70; t.target = 70; t.cruise = 70; t.decel = 14; t.stopAt = loc.trainRear;
    passengers(g);
    sitNPC(g, 'p4', 'p4', 168, 57, 'left');
    seatPlayer(g); g.player.pose = 'sleep';
    g.setEnv('linden', 0.01);
    g.focusOn({ ...SEAT_SHOT, x: SEAT.x + 10, y: 26 });
    g.fade = 1;
  },
  *run(g) {
    const p = g.player, t = g.train, w = g.world, loc = g.loc.linden;
    g.sceneTick = lindenClock;
    g.director.directed++; g.lock('wake');
    g.audio?.music('none', 0.5);
    let stopped = t.speed === 0;
    t.onStop = () => { stopped = true; t.cruise = null; t.decel = 34; };
    g.fade = 1; g.setFade(0, 3.5);
    g.focusOn({ ...SEAT_SHOT, x: SEAT.x + 10, y: 26 }); g.snapCamera();
    yield 2.5;
    g.focusOn(SEAT_SHOT, { speed: 0.35 });
    yield () => stopped;
    g.audio?.sfx('brakes', { volume: 0.5 });
    yield 0.8;
    g.audio?.sfx('announcement_chime');
    yield* announce(g, 'Linden. This train terminates here.');
    g.facts.add('ordinary_linden_arrival');
    yield 0.8;
    p.pose = 'sit'; p.dir = 'right';
    yield 1.4;
    p.dir = 'down'; yield 1.0; p.dir = 'right'; yield 0.6;
    // passengers gather themselves and go, ordinary and unhurried
    g.setDoorsS(true);
    const spots = platformSpots(loc);
    const leave = (id, delay, pts) => { const a = actor(g, id); if (!a) return; a.brain = null; setTimeoutSim(g, delay, () => {
      a.seated = false; a.sortBias = 0; const s = spots[id];
      const out = [{ parent: 'main', x: DOOR_V1 + 8, y: 36 }, { parent: 'main', x: DOOR_V1 + 8, y: 66 }, { parent: 'world', x: t.x + DOOR_V1 + 8, y: 76 }];
      const end = s ? [{ parent: 'world', x: s.x, y: s.y, dir: s.dir, do: (b) => { b.pose = 'idle'; b.brain = null; } }]
                    : [{ parent: 'world', x: loc.passage.x + 26, y: loc.passage.y + 10 }, { parent: 'world', x: loc.passage.x + 26, y: loc.passage.y + 90, do: (b) => { b.hidden = true; } }];
      a.brain = pathBrain(pts.concat(out, end), { speed: 30 });
    }); };
    leave('p3', 0.2, [{ parent: 'main', x: 185, y: 36 }]);
    leave('p4', 1.6, [{ parent: 'main', x: 168, y: 40 }, { parent: 'main', x: 180, y: 36 }]);
    leave('p2', 3.0, [{ parent: 'main', x: 48, y: 40 }, { parent: 'main', x: 60, y: 36 }]);
    leave('p5', 4.6, [{ parent: 'main', x: 225, y: 40 }, { parent: 'main', x: 230, y: 36 }]);
    // the phone: 20:17, signal
    p.pose = 'sitphone';
    g.phoneForced = true;
    yield 2.6;
    g.phoneForced = false;
    g.facts.add('clock_2017'); g.facts.add('apparent_awake');
    yield* eli(g, '...What a dream.', { gap: 1.2 });
    p.pose = 'sit';
    g.audio?.music('warm_theme', 6);
    g.unlock('wake'); g.director.directed--;
    g.release();
    // gather the bag, then off the train with everyone else
    let bag = false;
    g.addInteract({ id: 'bag', parent: 'main', x: 120, y: 30, r: 24, z: 12, label: 'Take your bag', priority: 3, enabled: () => !bag, act: (g) => {
      bag = true; g.audio?.sfx('pickup'); t.extraProps = t.extraProps.filter(e => e.id !== 'bag'); g.give('bag');
      if (p.seated) standPlayer(g);
    } });
    g.addInteract({ id: 'stand', parent: 'main', x: SEAT.x + 2, y: 24, r: 10, z: 20, label: 'Stand up', enabled: () => p.seated && bag, act: () => standPlayer(g) });
    g.setObjective('Get off the train', ['Take your bag from beside the seat.', 'The open door is just east of coach A, in the vestibule.']);
    yield () => p.parent === 'world' && p.y > 44;
    g.removeInteract('bag'); g.removeInteract('stand');
    g.clearObjective();
  },
};

// Where the passengers from coach A stand on Linden's platform: gathering bags, a coat, a last look at a
// drawing. The sleeper (p5) goes straight out through the passage: he was going the whole way.
function platformSpots(loc) {
  const px = loc.passage.x + 26;
  return { p2: { x: px + 30, y: 112, dir: 'left' }, p3: { x: px + 330, y: 118, dir: 'left' }, p4: { x: px + 190, y: 100, dir: 'down' } };
}
function lindenPassengers(g, loc) {
  const sp = platformSpots(loc);
  for (const id of ['p2', 'p3', 'p4']) if (!actor(g, id)) { const s = sp[id]; spawn(g, id, id, 'world', s.x, s.y, { dir: s.dir }); }
}
// Optional, before finding Grandpa: the same three people, awake on an ordinary platform. Each says one thing
// that is a little too close to Eli's night. Nobody makes anything of it.
function lindenTalks(g) {
  const p = g.player, met = g.choices.met || {};
  const talk = (id, label, lines) => g.addInteract({ id: 'ld.' + id, x: () => actor(g, id)?.x ?? 0, y: () => actor(g, id)?.y ?? 0, r: 18, z: 26, label,
    enabled: () => !!actor(g, id) && !actor(g, id).hidden && !actor(g, id).brain && !g.locks.size && !g.flags['ld.' + id],
    act: (g) => g.director.run('ld.' + id, (function* () { const a = actor(g, id); g.lock('ldtalk'); faceTo(a, p.x, p.y); faceTo(p, a.x, a.y); g.flags['ld.' + id] = true; yield* lines(g); g.unlock('ldtalk'); })()) });
  talk('p2', 'Talk', function* (g) {
    yield* g.say('Nurse', met.p2 ? 'I slept straight through Fenwick. Nobody kicked my bag.' : 'Slept the whole way. Missed my stop by three.');
    if (g.choices.nurseWoken) {
      // L05: in the night, Eli woke her at Fenwick and she got off
      yield* g.say('Nurse', 'Strangest thing. I dreamed somebody knocked on the window and told me it was my stop.', { gap: 0.4 });
      yield* g.say('Nurse', 'I even got off. Walked right out into the rain.', { gap: 0.6 });
      yield* g.say('Nurse', 'And then I woke up here.', { gap: 0.4 });
    } else yield* g.say('Nurse', 'Strangest thing. I dreamed the carriage was empty. Just the lights on, and the rain.', { gap: 0.4 });
    yield* g.say('Eli', '...Yeah. Strange.');
  });
  talk('p3', 'Talk', function* (g) {
    yield* g.say('Old man', 'Got it in the end. Fourteen across.');
    yield* g.say('Eli', 'What was it?');
    yield* g.say('Old man', '"Liminal." Seven letters. A place between two others.', { gap: 0.3 });
    yield* g.say('Old man', 'Funny word. Can\'t think where I picked it up.');
  });
  talk('p4', 'Talk', function* (g) {
    yield* g.say('Student', met.p4 ? 'Finished it. Look. You\'re still in it.' : 'Here, you\'re in this. Seat twenty-three, right?');
    yield* g.cardWait('THE FINISHED DRAWING', ['Coach A in the rain, soft pencil, every seat filled in.', 'A nurse. An old man with a newspaper. Someone asleep across the aisle.', '', 'At the third table, by the window: a boy, asleep.'], { paper: true });
    yield* g.say('Eli', 'I\'m awake, though.');
    yield* g.say('Student', 'Sure.', { gap: 0.5 });
  });
  talk('ld.guard', 'Talk to the guard', function* (g) {
    yield* g.say('Guard', 'Linden. End of the line, son. Mind how you go.');
    yield* g.say('Eli', 'Were you on this train? The whole way?');
    yield* g.say('Guard', 'From Graybridge. You slept like a stone. I let you be.', { gap: 0.4 });
    yield* g.say('Guard', 'Twenty-seventeen. On the dot, for once.', { gap: 0.6 });
  });
  talk('ld.mum', 'Talk', function* (g) {
    yield* g.say('Woman', 'Meeting her dad. He\'s on the next one, this one\'s too early for him.');
    yield* g.say('Girl', 'You were asleep. I saw you through the window.', { gap: 0.3 });
    yield* g.say('Eli', '...I was, yeah.', { gap: 0.6 });
  });
}

// small helper: run fn after `sec` seconds of simulation time
function setTimeoutSim(g, sec, fn) {
  const name = 'later' + (g._laterN = (g._laterN || 0) + 1);
  g.director.run(name, (function* () { yield sec; fn(); })());
}

// ------------------------------------------------------------------ R02 Reunion
function grandpaAtEntrance(g, loc) {
  // on the street side, in the warm spill of the entrance: Eli comes through the passage into his light
  const ex = loc.passage.x + 30, ey = loc.passage.y + 62;
  const gp = spawn(g, 'grandpa', 'grandpa', 'world', ex, ey, { dir: 'up' });
  gp.r = 4;
  return gp;
}

const R02 = {
  setup(g) {
    const loc = lindenWorld(g);
    const t = g.train; t.x = loc.trainRear; t.prevX = t.x; t.speed = 0; t.target = 0;
    for (const id of ['door.v1.S']) { t.doors[id].open = 1; t.doors[id].target = 1; }
    t.extraProps = t.extraProps.filter(e => e.id !== 'bag'); g.give('bag');
    const p = g.player; p.parent = 'world'; p.x = t.x + DOOR_V1 + 8; p.y = 60; p.dir = 'down';
    g.setEnv('linden', 0.01);
  },
  *run(g) {
    const p = g.player, t = g.train, w = g.world, loc = g.loc.linden;
    g.sceneTick = lindenClock;
    const gp = actor(g, 'grandpa') || grandpaAtEntrance(g, loc);
    lindenPassengers(g, loc);
    lindenTalks(g);
    g.setObjective('Find Grandpa', ['He said he would be by the entrance: go through the passage in the station house.']);
    // he is where he always is; he sees Eli first, smiles and waves
    const ps = loc.passage;
    yield () => (p.y > ps.y + 6 && p.x > ps.x - 4 && p.x < ps.x + ps.w + 4) || Math.hypot(p.x - gp.x, p.y - gp.y) < 90;
    g.clearObjective();
    faceTo(gp, p.x, p.y); gp.pose = 'wave';
    g.focusOn({ x: gp.x - 6, y: gp.y - 24 }, { speed: 0.8 });
    yield () => p.y > ps.y + 34 || Math.hypot(p.x - gp.x, p.y - gp.y) < 60;
    // Eli quickens his pace; the camera follows gently
    g.director.directed++; g.lock('reunion');
    const meet = { x: gp.x - 9, y: gp.y };
    const walk = pathBrain([{ x: meet.x - 20, y: meet.y }, { x: meet.x, y: meet.y, dir: 'right' }], { speed: 70 });
    g.sceneTick = (g) => { lindenClock(g); walk(g, p, 1 / 60); };
    g.focusOn({ x: gp.x - 4, y: gp.y - 14 }, { speed: 1.0 });
    yield () => Math.hypot(p.x - meet.x, p.y - meet.y) < 1.5;
    g.sceneTick = lindenClock;
    p.pose = 'idle'; p.dir = 'right'; gp.pose = 'idle'; gp.dir = 'left';
    g.unlock('reunion');
    // the hug is the player's to give
    let hugged = false;
    g.addInteract({ id: 'hug', x: gp.x, y: gp.y, r: 20, z: 28, label: 'Hug Grandpa', act: () => { hugged = true; } });
    yield () => hugged;
    g.removeInteract('hug');
    g.lock('reunion');
    p.x = gp.x - 7; p.dir = 'right'; p.pose = 'hug'; gp.dir = 'left'; gp.pose = 'hug';
    g.audio?.sfx('hug');
    g.audio?.music('reunion', 3);
    yield 1.6;
    yield* grandpa(g, 'There you are! Everything alright?', { gap: 0.4 });
    yield* eli(g, 'Yeah. Had the strangest dream.', { gap: 0.6 });
    p.pose = 'idle'; gp.pose = 'idle'; p.x = gp.x - 10;
    yield* grandpa(g, "Well, you're here now. That's what matters.", { gap: 0.8 });
    yield* eli(g, "See? Told you I'd be here soon.", { gap: 0.6 });
    g.facts.add('grandpa_reunited');
    yield* grandpa(g, 'Hungry? There\'s soup on, and I bought far too much bread.', { gap: 0.4 });
    yield* eli(g, 'Starving.', { gap: 0.8 });
    // before they go: the dream, told to Grandpa in pieces, as much or as little as the player likes
    const told = new Set();
    const topics = [
      { id: 'lamp', label: 'I dreamed you were waiting under a lamp.', *run() {
        yield* eli(g, 'I dreamed you were waiting under a lamp.', { gap: 0.3 });
        yield* grandpa(g, 'I usually am.', { gap: 0.4 });
        yield* grandpa(g, 'Brought my own, the first time. You were six. You\'d have walked straight past me.', { gap: 0.4 });
        if (g.choices.farLamp) {
          yield* eli(g, 'You were out in the snow, as well. Past a railway yard.');
          yield* grandpa(g, 'Snow? Here? Not in thirty years.', { gap: 0.3 });
          yield* grandpa(g, 'Still. I\'d have gone.', { gap: 0.6 });
        }
      } },
      { id: 'mara', label: 'I met someone going home to her daughter.', *run() {
        yield* eli(g, 'I met someone going home to her daughter.', { gap: 0.3 });
        yield* grandpa(g, 'In the dream?');
        yield* eli(g, 'Mara. She hadn\'t seen her in a long time. She was never late, she said.', { gap: 0.4 });
        yield* grandpa(g, 'Did she get there?');
        yield* eli(g, '...I think so. I hope so.', { gap: 0.6 });
        yield* grandpa(g, 'Then it was a good dream.', { gap: 0.6 });
      } },
      { id: 'nurse', label: 'I woke someone up at their stop.', when: () => g.choices.nurseWoken, *run() {
        yield* eli(g, 'I woke someone up at their stop.', { gap: 0.3 });
        yield* grandpa(g, 'Did you now.', { gap: 0.3 });
        yield* grandpa(g, 'That\'s a kindness, that. Nobody ever wakes you at your stop.', { gap: 0.6 });
      } },
    ];
    for (;;) {
      const open = topics.filter(t => !told.has(t.id) && (!t.when || t.when()));
      if (!open.length) break;
      const c = yield* g.choose(open.map(t => t.label).concat(["Let's go home."]));
      if (c >= open.length) break;
      told.add(open[c].id);
      yield* open[c].run();
    }
    g.choices.toldGrandpa = [...told];
    if (told.size) yield* grandpa(g, 'Tell me the rest over soup. Come on.', { gap: 0.6 });
    g.facts.add('apparent_relief');
    g.unlock('reunion'); g.director.directed--;
  },
};

// ------------------------------------------------------------------ R03 Still dreaming
const R03 = {
  setup(g) {
    const loc = lindenWorld(g);
    const t = g.train; t.x = loc.trainRear; t.prevX = t.x; t.speed = 0; t.target = 0;
    t.doors['door.v1.S'].open = 1; t.doors['door.v1.S'].target = 1;
    t.extraProps = t.extraProps.filter(e => e.id !== 'bag'); g.give('bag');
    const gp = grandpaAtEntrance(g, loc);
    const p = g.player; p.parent = 'world'; p.x = gp.x - 10; p.y = gp.y; p.dir = 'right'; gp.dir = 'left';
    g.setEnv('linden', 0.01);
  },
  *run(g) {
    const p = g.player, t = g.train, w = g.world, loc = g.loc.linden, gp = actor(g, 'grandpa');
    g.director.directed++; g.lock('ending');
    g.sceneTick = lindenClock;
    // they set off together through the entrance; the camera lets them go
    // ...down the street together, under the lamps, until the rain takes them
    const sx = gp.x, sy = gp.y;
    const out = (dx) => pathBrain([{ x: sx + 10 + dx, y: sy + 26 }, { x: sx + 120 + dx, y: sy + 44 }, { x: sx + 320 + dx, y: sy + 52, do: (a) => { a.hidden = true; } }], { speed: 26 });
    const pb = out(-11); gp.brain = out(0);
    g.sceneTick = (g) => { lindenClock(g); pb(g, p, 1 / 60); };
    g.focusOn({ x: sx + 90, y: sy - 10 }, { speed: 0.35 });
    yield 1.5;
    yield* grandpa(g, "Mind the puddle. They never fix that one.", { gap: 0.4 });
    yield () => p.hidden && gp.hidden;
    g.sceneTick = lindenClock;
    // hold on the station clock: the second hand runs up to the minute, and the minute goes back
    g.focusOn({ x: loc.clockAnchor.x, y: loc.clockAnchor.y - 30 }, { speed: 0.5 });
    g.flags.clockHeld = true;
    for (let s = Math.max(48, w.clockSec ?? 48); s <= 59; s++) { w.clockSec = s; yield 0.95; }
    g.audio?.sfx('clock_tick', { volume: 0.6 });
    setClock(g, '20:16', 0);
    g.crowd = 0;
    g.facts.add('clock_returns_2016');
    yield 1.6;
    // the displaced rhythm returns; the station loses its warmth by framing and dark, not by glitches
    g.audio?.setWheelMode('liminal');
    g.audio?.music('none', 3);
    g.setEnv('final', 6);
    let s16 = 0;
    g.sceneTick = (g) => { s16 += 1 / 60; w.clockSec = Math.min(59, Math.floor(s16)); };
    yield 2.4;
    // track back along the platform to the carriage, and in through the window to the original seat
    for (const a of g.actors) if (a !== p && a.id !== 'grandpa') a.hidden = true;
    t.extraProps = t.extraProps.filter(e => !e.tableSet); tableProps(g);
    const sleeper = spawn(g, 'eliSleep', 'eli', 'main', SEAT.x, SEAT.y, { dir: 'right', seated: true, pose: 'sleep' });
    sleeper.sortBias = 6;
    w.phoneTime = '20:16'; w.phoneSignal = false; w.phoneMessages = []; w.phoneFooter = null;
    g.focusOn({ x: t.x + 600, y: 60 }, { speed: 0.35 });
    yield 3.2;
    g.focusOn({ x: t.x + SEAT.x + 120, y: 30 }, { speed: 0.35 });
    yield 2.2;
    for (let k = 0; k <= 90; k++) { g.forceInside = k / 90; yield null; }
    g.focusOn({ parent: 'main', x: SEAT_SHOT.x, y: SEAT_SHOT.y }, { speed: 0.55 });
    yield 5.0;   // let the camera settle fully on P03's framing before anything else moves
    g.facts.add('sleeping_self_revealed');
    // the doors close; the train moves off as if the arrival had never happened
    g.setDoorsS(false);
    yield 2.0;
    g.phoneForced = true;
    yield 2.4;
    g.phoneForced = false;
    t.accel = 6; t.target = 60;
    yield 2.0;
    yield* announce(g, 'Your arrival has not yet occurred.');
    g.facts.add('still_dreaming_confirmed');
    yield 2.6;
    g.setFade(1, 1.4);
    yield 2.2;
    // credits on black, over a motif that never quite resolves
    g.audio?.music('still_dreaming', 2);
    g.facts.add('campaign_complete');
    let done = false;
    g.overlay.panel = new Credits({ fadeIn: 0.01, onDone: () => { done = true; } });
    g.setFade(0, 0.01);
    yield () => done || !g.overlay.panel;
    g.overlay.panel = null;
    g.unlock('ending'); g.director.directed--;
    g.forceInside = null;
    g.setFade(1, 0.01);
    yield 0.5;
    if (g.toTitle) g.toTitle();
  },
};

export const SCENES = { R01, R02, R03 };
