// ACT 0 — I'll Be There Soon: Graybridge platform, the phone call, boarding, departure, sleep.
import { buildOrdinaryStation } from '../world/locations.js';
import { SEAT, SEAT_SHOT, spawn, despawn, actor, sitNPC, seatPlayer, standPlayer, announce, setClock } from './common.js';
import { pathBrain, faceTo } from '../game/npc.js';
import { ANCHORS } from '../world/train.js';

export const CRUISE = 190;
const GB = 0;                 // Graybridge origin (x0)
const DOOR_V1 = 528;          // world x of the first exterior door (train rear at 200)

// The original seat composition, reused at P03, E01, R01 and R03.
export function tableProps(g, opts = {}) {
  const t = g.train;
  t.extraProps = t.extraProps.filter(p => !p.tableSet);
  t.extraProps.push({ id: 'cup', key: 'prop.cup', x: 117, y: 16, onTop: 12, tableSet: true });
  t.extraProps.push({ id: 'paper', key: 'prop.paper', x: 112, y: 19, onTop: 12, tableSet: true });
  if (opts.bag !== false) t.extraProps.push({ id: 'bag', key: 'prop.bag', x: 120, y: 30, tableSet: true, sortBias: -2 });
}

export function graybridgeWorld(g) {
  const w = g.world;
  g.crowd = 0.3;   // an ordinary evening: a few people in the hall and on the street
  w.setBiomeFrom(-1e9, 'suburb'); w.setBiomeFrom(3500, 'field'); w.setBiomeFrom(6500, 'forest');
  const loc = buildOrdinaryStation('graybridge', GB, { sign: 'sign.graybridge', board: 'gb.board' });
  w.addLocation(loc); g.loc.graybridge = loc;
  const t = g.train; t.x = loc.trainRear; t.prevX = t.x; t.speed = 0; t.target = 0;
  t.doors['door.v2.S'].locked = true;
  setClock(g, '19:41', 0);
  w.phoneTime = '19:41'; w.phoneSignal = true; w.phoneMessages = [];
  g.setEnv('station', 0.01);
  tableProps(g);
  // board + clock inspection (optional)
  g.addInteract({ id: 'gb.board', x: loc.boardAnchor.x, y: loc.boardAnchor.y + 4, r: 22, label: 'Read departures', act: (g) => g.card('DEPARTURES — PLATFORM 2', ['19:42  L17  LINDEN ........ PLATFORM 2  ON TIME', '19:55  R4   MARSH END ..... PLATFORM 1', '20:10  N2   NORTH COAST ... PLATFORM 3', '', 'L17 calls at Marrow Hill, Fenwick and Linden.']) });
  forecourtLife(g);
  g.addInteract({ id: 'gb.clock', x: loc.clockAnchor.x, y: loc.clockAnchor.y + 6, r: 18, label: 'Look at the clock', act: (g) => g.bark('Eli', `${g.world.clockText}. Plenty of time.`) });
  return loc;
}

// An ordinary evening on the street outside: someone hurrying in for a train, someone walking home along the
// pavement. They loop out of sight, so the forecourt is never quite empty.
export const FORECOURT_IDS = ['gb.w1', 'gb.w2'];
function forecourtLife(g) {
  const loop = (pts, wait, speed) => { let go = null, t = wait * 0.5; return (g, a, dt) => {
    if (!go) { a.hidden = true; t += dt; if (t < wait) return; t = 0; a.hidden = false; a.x = pts[0].x; a.y = pts[0].y; go = pathBrain(pts.slice(1), { speed, onDone: () => { go = null; } }); }
    go?.(g, a, dt);
  }; };
  // in through the passage for the 19:55
  spawn(g, 'gb.w1', 'pass1', 'world', 640, 520, { brain: loop([{ x: 640, y: 520 }, { x: 470, y: 300 }, { x: 420, y: 250 }, { x: 418, y: 214 }, { x: 418, y: 190 }], 14, 42) });
  // home along the far pavement, west to east, unhurried
  spawn(g, 'gb.w2', 'pass2', 'world', -120, 372, { brain: loop([{ x: -120, y: 372 }, { x: 980, y: 380 }], 9, 22) });
}

// station clock seconds: tick normally but never roll past the departure minute before departure
function clockTick(g) {
  const w = g.world;
  if (w.clockText === '19:41') w.clockSec = Math.min(57, Math.floor(g.simTime * 0.5) + 12);
  else if (w.clockText === '19:42') w.clockSec = Math.min(59, Math.floor(g.simTime - (g._depT || 0)));
}

export function passengers(g) {
  sitNPC(g, 'p2', 'p2', 48, 57, 'left');
  sitNPC(g, 'p3', 'p3', 185, 18, 'right');
  sitNPC(g, 'p5', 'p5', 225, 57, 'right');
  actor(g, 'p5').sleepy = true;
}

function phoneLine(speaker) { return { color: speaker.toLowerCase(), edge: '#4a5a6a' }; }
function* grandpa(g, text, o = {}) { g.audio?.phoneVoice(true, 'phone'); yield* g.say('Grandpa', text, { ...phoneLine('grandpa'), ...o }); g.audio?.phoneVoice(false); }
function* eli(g, text, o = {}) { yield* g.say('Eli', text, o); }

// ------------------------------------------------------------------ P01 Ordinary station
const P01 = {
  selfFade: true,
  setup(g) {
    const loc = graybridgeWorld(g);
    passengers(g);
    spawn(g, 'conductor', 'conductor', 'world', DOOR_V1 + 8, 46, { dir: 'down' });
    spawn(g, 'p1', 'p1', 'world', 780, 166, { dir: 'left' });
    spawn(g, 'child', 'child', 'world', 798, 170, { dir: 'left' });
    spawn(g, 'p4', 'p4', 'world', 300, 300, { dir: 'right' });
    const p = g.player; p.parent = 'world'; p.x = 410; p.y = 318; p.dir = 'up'; p.pose = 'phone'; p.phone = true;
    g.extraColliders = [{ x: DOOR_V1 - 6, y: 36, w: 28, h: 12, id: 'conductorBlock' }];
    g.focusOn({ x: loc.clockAnchor.x, y: loc.clockAnchor.y - 40 });
    g.music = 'none';
  },
  *run(g) {
    const loc = g.loc.graybridge, p = g.player;
    g.sceneTick = clockTick;
    g.director.directed++;
    g.lock('intro'); g.fade = 1; g.setFade(0, 3.5);
    g.audio?.music('none');
    yield 2.0;
    g.audio?.announcement(3);
    yield* g.say('', 'Platform four: the next service is delayed by approximately five minutes.', { color: 'pa', italic: true, edge: '#3a3226', gap: 0.4 });
    // pan down past the canopy to Eli on the street
    g.focusOn({ x: 420, y: 250 }, { speed: 0.7 });
    yield 2.6;
    g.focusOn({ actor: p, dy: -16 }, { speed: 1.2 });
    yield 1.0;
    yield* grandpa(g, "You're at the station, then?");
    yield* eli(g, 'Yeah. Just made it.');
    yield* grandpa(g, "Just made it, he says. You'd be late to your own birthday.");
    yield* g.say('Eli', 'I know, I know.', { italic: false, gap: 0.2 });
    g.director.directed--;
    g.unlock('intro'); g.release();
    g.setObjective('Walk to platform 2', ['The station entrance is straight ahead (north).', 'Walk up through the doorway in the station house.']);
    g.facts.add('phone_call_started');
    // p4 heads for the platform too
    actor(g, 'p4').brain = pathBrain([{ x: 410, y: 300 }, { x: 410, y: 180 }, { x: 600, y: 120, wait: 1.5 }], { speed: 34 });
    // the call continues as Eli walks: lines wait for natural triggers, never block movement
    yield () => p.y < 250 || g.simTime > 60;
    yield 0.5;
    yield* grandpa(g, "No rush now. I'll be there. Same place as always.");
    yield* eli(g, 'By the entrance?');
    yield () => p.y < 200;
    yield* grandpa(g, "That's the one. And don't buy dinner; I've got plenty.");
    yield* eli(g, "Wouldn't dream of it.");
  },
};

// ------------------------------------------------------------------ P02 Ticket and boarding
const P02 = {
  setup(g) {
    graybridgeWorld(g);
    passengers(g);
    spawn(g, 'conductor', 'conductor', 'world', DOOR_V1 + 8, 46, { dir: 'down' });
    spawn(g, 'p1', 'p1', 'world', 780, 166, { dir: 'left' });
    spawn(g, 'child', 'child', 'world', 798, 170, { dir: 'left' });
    spawn(g, 'p4', 'p4', 'world', 600, 120, { dir: 'up' });
    const p = g.player; p.x = 420; p.y = 160; p.dir = 'up'; p.pose = 'phone'; p.phone = true;
    g.extraColliders = [{ x: DOOR_V1 - 6, y: 36, w: 28, h: 12, id: 'conductorBlock' }];
    g.sceneTick = clockTick;
  },
  *run(g) {
    const p = g.player, t = g.train, cond = actor(g, 'conductor');
    g.sceneTick = clockTick;
    yield () => p.y < 200 || p.parent !== 'world';
    yield 0.6;
    g.audio?.sfx('announcement_chime');
    yield* announce(g, 'The 7:42 service to Linden is ready for boarding on platform two.');
    // doors open: reframe on the waiting train for a moment, control stays with the player
    g.setDoorsS(true);
    g.focusOn({ x: DOOR_V1 + 40, y: 30 }, { speed: 1.4 });
    yield 2.6;
    g.release();
    g.setObjective('Show your ticket to the conductor', ['The conductor is standing at the open door.']);
    // p4 boards ahead of Eli (through the real doorway)
    actor(g, 'p4').brain = pathBrain([
      { x: DOOR_V1 + 8, y: 60 }, { x: DOOR_V1 + 8, y: 40 },
      { parent: 'main', x: 336, y: 52 }, { parent: 'main', x: 336, y: 36 }, { parent: 'main', x: 290, y: 36 }, { parent: 'main', x: 175, y: 36 },
      { parent: 'main', x: 168, y: 57, do: (a) => { a.seated = true; a.pose = 'sit'; a.dir = 'left'; a.sortBias = 6; } },
    ], { speed: 32 });
    let ticketShown = false;
    g.addInteract({
      id: 'conductor', x: DOOR_V1 + 8, y: 52, r: 22, z: 26, label: 'Talk to the conductor', enabled: () => !ticketShown,
      act: (g) => g.director.run('ticket', (function* () {
        g.lock('ticket'); faceTo(cond, p.x, p.y);
        yield* g.say('Conductor', 'Evening. Ticket, please.');
        yield* eli(g, 'Sorry, one sec, Grandpa.');
        yield* g.cardWait('TICKET', ['ROUTE L17', 'GRAYBRIDGE  →  LINDEN', '', 'DEPARTS 19:42      ARRIVES 20:17', 'PLATFORM 2      COACH A, SEAT 23', '', 'Single. Valid today only.'], { paper: true });
        g.facts.add('ticket_seen'); g.give('ticket');
        yield* g.say('Conductor', 'Coach A, on your left. Mind the step.');
        ticketShown = true;
        g.extraColliders = null;
        cond.brain = pathBrain([{ x: DOOR_V1 + 30, y: 50, dir: 'left' }], { speed: 30 });
        g.unlock('ticket');
        yield 0.4;
        yield* grandpa(g, "Is that the conductor? Tell him you're my grandson. He'll know.");
        yield* eli(g, "He won't know, Grandpa.");
      })()),
    });
    yield () => ticketShown;
    g.setObjective('Find your seat: coach A, seat 23', ['Step through the open door, then go left (west) into coach A.', 'Seat 23 is the window seat at the third table on the north side.']);
    // seat
    let seated = false;
    g.addInteract({ id: 'seat23', parent: 'main', x: SEAT.x + 2, y: 32, r: 14, z: 20, label: 'Sit (seat 23)', act: () => { seated = true; } });
    yield () => seated;
    g.removeInteract('seat23'); g.clearObjective();
    g.director.directed++;
    g.lock('depart');
    seatPlayer(g); p.pose = 'sitphone';
    g.focusOn(SEAT_SHOT, { speed: 1.4 });
    yield 0.8;
    yield* grandpa(g, 'Got a seat?');
    yield* eli(g, 'Window seat. Coach A.');
    // conductor boards and closes the doors before departure (visible through the open door)
    cond.brain = pathBrain([{ x: DOOR_V1 + 8, y: 50 }, { x: DOOR_V1 + 8, y: 40 }, { parent: 'main', x: 336, y: 50 }, { parent: 'main', x: 336, y: 36 }, { parent: 'main', x: 420, y: 36 }, { parent: 'main', x: 520, y: 36, do: (a) => { a.hidden = true; } }], { speed: 36 });
    yield* grandpa(g, "Good. Get some rest, it's been a long day for you.");
    g.audio?.sfx('departure_bell');
    yield 1.2;
    g.setDoorsS(false);
    yield 1.4;
    // the required beat: the train starts moving as the last word lands
    yield* g.say('Eli', "Alright, Grandpa, I'll be there soon!", { gap: 0 });
    g.audio?.sfx('phone_call_end');
    g.facts.add('farewell_spoken');
    p.phone = false; p.pose = 'sit';
    t.accel = 10; t.target = CRUISE;
    g.world.clockText = '19:42'; g._depT = g.simTime; g.world.phoneTime = '19:42';
    g.audio?.music('warm_theme', 6);
    despawn(g, 'conductor');
    yield 3.0;
    g.facts.add('train_departed');
    g.unlock('depart');
    g.director.directed--;
  },
};

// ------------------------------------------------------------------ P03 The ordinary journey
const P03 = {
  setup(g) {
    graybridgeWorld(g);
    passengers(g);
    sitNPC(g, 'p4', 'p4', 168, 57, 'left');
    seatPlayer(g);
    const t = g.train; t.x = 900; t.prevX = t.x; t.speed = CRUISE; t.target = CRUISE;
    g.world.clockText = '19:42'; g.world.phoneTime = '19:43';
    g.setEnv('ordinaryRide', 0.01);
    g.focusOn(SEAT_SHOT, { speed: 2 });
    g.audio?.music('warm_theme', 2);
    g.facts.add('ticket_seen'); g.give('ticket');
  },
  *run(g) {
    const p = g.player, t = g.train, w = g.world;
    g.sceneTick = clockTick;
    t.accel = 10; if (t.target < CRUISE) t.target = CRUISE;
    g.setEnv('ordinaryRide', 6);
    g.release(); g.focusOn(SEAT_SHOT, { speed: 1.2 });
    w.phoneMessages = [{ from: 'Grandpa', text: "Kettle's on. See you at 8:17." }];
    g.audio?.sfx('phone_vibrate');
    yield 1.5;
    g.overlay.toast(`[${g.input.label('phone')}] Phone`, 4);
    // brief optional look around: Eli may stand; the journey eases him back to his seat
    let seated = true;
    g.addInteract({ id: 'stand', parent: 'main', x: SEAT.x + 2, y: 24, r: 10, z: 20, label: () => (p.seated ? 'Stand up' : 'Sit (seat 23)'), priority: 2, act: () => { if (p.seated) { standPlayer(g); g.release(); } else { seatPlayer(g); g.focusOn(SEAT_SHOT, { speed: 1.2 }); } } });
    g.addInteract({ id: 'paper', parent: 'main', x: 113, y: 24, r: 10, z: 22, label: 'Read the paper', enabled: () => p.seated, act: (g) => g.card('THE GRAYBRIDGE EVENING POST', ['RAIN TO CONTINUE THROUGH THE WEEKEND', '', 'Line works postponed again; commuters told to "allow extra time".', '', 'Crossword, 14 across: "A place between two others" (7).'], { paper: true }) });
    g.addInteract({ id: 'cup', parent: 'main', x: 118, y: 22, r: 8, z: 22, label: 'Tea', enabled: () => p.seated, act: (g) => g.bark('Eli', 'Still too hot.') });
    // the other passengers: small, ordinary conversations, all optional. What Eli learns here is what he finds
    // left on their seats when he wakes in the empty carriage.
    ridePassengerTalks(g);
    // phone time advances with the ordinary ride
    let lookT = 0;
    while (true) {
      const k = Math.floor((t.x - 900) / 2600);
      w.phoneTime = `19:${String(Math.min(59, 43 + k * 2)).padStart(2, '0')}`;
      if (!p.seated && !g.locks.size) { lookT += 1 / 60; if (lookT > 75) g.setObjective('Return to your seat', ['Seat 23 is the window seat at the third table.']); }
      if (p.seated && t.x > 7200) break;
      yield null;
    }
    g.removeInteract('stand'); g.removeInteract('paper'); g.removeInteract('cup');
    for (const id of ['talk.p2', 'talk.p3', 'talk.p4', 'talk.p5']) g.removeInteract(id);
    g.clearObjective();
    // drowsiness: head against the window, breathing slows, camera drifts closer
    g.director.directed++;
    g.lock('sleep'); g.phoneOpen = false;
    g.focusOn(SEAT_SHOT, { speed: 0.5 });
    // a tunnel ahead (placed relative to where the train is now so the moment is never missed)
    w.setBiomeFrom(t.x + 1500, 'tunnel');
    w.setBiomeFrom(t.x + 1500 + 3600, 'liminal');
    g.liminalFrom = t.x + 1500 + 3600;
    yield 2.5;
    p.pose = 'sleep'; p.frame = 0;
    g.focusOn({ ...SEAT_SHOT, x: SEAT.x + 10, y: 26 }, { speed: 0.25 });
    yield () => w.biomeAt(t.x + 500) === 'tunnel';
    g.setEnv('tunnel', 4);
    yield 2.2;
    g.setFade(1, 3.2);
    yield 3.6;
    g.facts.add('asleep_original');
    g.unlock('sleep');
    g.director.directed--;
  },
};

// P03: the people in coach A. Each talk runs once in full; afterwards a short line. Choices are remembered
// (g.choices.met) so the empty carriage can answer them.
function ridePassengerTalks(g) {
  const p = g.player;
  g.choices.met = g.choices.met || {};
  const met = g.choices.met;
  const talk = (id, x, y, label, lines, again) => g.addInteract({
    id: 'talk.' + id, parent: 'main', x, y, r: 16, z: 26, label, enabled: () => !p.seated && !g.locks.size,
    act: (g) => g.director.run('talk.' + id, (function* () {
      const a = actor(g, id); g.lock('talk');
      if (a) faceTo(a, p.x, p.y); faceTo(p, a ? a.x : x, a ? a.y : y);
      if (met[id]) yield* again(g); else { met[id] = true; yield* lines(g); }
      g.unlock('talk');
    })()),
  });
  // p2: a nurse going home from a late shift
  talk('p2', 48, 40, 'Talk', function* (g) {
    yield* g.say('Nurse', 'You look like you\'re off somewhere nice.');
    yield* g.say('Eli', 'My grandpa\'s. Linden. He\'ll be at the station with an umbrella he won\'t use.');
    yield* g.say('Nurse', 'Twelve hours on the ward. I\'ll be asleep before Fenwick.', { gap: 0.3 });
    yield* g.say('Nurse', 'If I start snoring, kick my bag. Gently.');
  }, function* (g) { yield* g.say('Nurse', 'Fenwick. Wake me at Fenwick.'); });
  // p3: an old man and the crossword; 14 across is the one he can't get
  talk('p3', 185, 34, 'Talk', function* (g) {
    yield* g.say('Old man', 'Fourteen across. "A place between two others." Seven letters.');
    const c = yield* g.choose(['"Halfway"?', '"Midpoint"?', 'No idea, sorry.']);
    if (c === 0) yield* g.say('Old man', 'Seven letters, I said. Halfway\'s seven... no. Doesn\'t cross with "lamp".');
    else if (c === 1) yield* g.say('Old man', 'That\'s eight. You young people and your extra letters.');
    else yield* g.say('Old man', 'Nor have I. Forty years of these and one word gets me every time.');
    yield* g.say('Old man', 'I\'ll have it by Linden. I always do.', { gap: 0.3 });
    g.choices.crossword = c;
  }, function* (g) { yield* g.say('Old man', 'Still seven letters. Still between two others.'); });
  // p4: a student drawing the carriage, rain on the window
  talk('p4', 168, 40, 'Talk', function* (g) {
    yield* g.say('Student', 'Don\'t move. You\'re in it.');
    yield* g.say('Eli', 'In what?');
    yield* g.say('Student', 'The drawing. Coach A, everyone, the rain. You were asleep in it a second ago, so I drew you asleep.');
    yield* g.say('Eli', 'I wasn\'t asleep.');
    yield* g.say('Student', 'You will be. Everyone is, on this line.', { gap: 0.3 });
  }, function* (g) { yield* g.say('Student', 'Nearly done. Sit back down, you\'re ruining the composition.'); });
  // p5: asleep. Nothing to say; a ticket half out of his pocket
  talk('p5', 225, 40, 'Look', function* (g) {
    yield* g.say('Eli', 'Fast asleep. His ticket\'s about to fall out.', { gap: 0.2 });
    yield* g.say('Eli', 'Linden too. At least someone else is going the whole way.');
  }, function* (g) { yield* g.say('Eli', 'Still asleep. Lucky.'); });
}

export const SCENES = { P01, P02, P03 };
