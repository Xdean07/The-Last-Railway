// ACT 4 — Between Departures: an impossible broadcast, the Listening Post, "Still waiting for you",
// and the departure transmission. The railway is named for what it is: a liminal space.
import { spawn, actor, seatPlayer, standPlayer } from './common.js';
import { CRUISE } from './act0.js';
import { liminalRide, giveFlashlight } from './act1.js';
import { spawnMara, maraFollow } from './act2.js';
import { placeBrassLamp } from './act3.js';
import { buildListening, buildFenwick } from '../world/locations.js';
import { BODY_D } from '../world/consts.js';
import { SEAT } from './common.js';
import { PowerPanel, ReceiverPanel, RoutePanel, DepartPanel } from '../game/puzzles.js';
import { pathBrain, faceTo } from '../game/npc.js';
import { ANCHORS, UNITS, TOTAL } from '../world/train.js';
import { COL } from '../ui/overlay.js';

const CAB = UNITS[4];
const DESK = ANCHORS['cab.controls'];
const RADIO = ANCHORS['cab.radio'];

function* mara(g, text, o) { yield* g.say('Mara', text, o); }
function* eli(g, text, o) { yield* g.say('Eli', text, o); }
// Grandpa's voice from the Graybridge call, replayed through a radio channel
function* grandpaRadio(g, text, o = {}) {
  g.radioStatic = 0.25; g.audio?.phoneVoice(true, 'radio');
  yield* g.say('Grandpa', text, { color: 'grandpa', italic: true, edge: '#3a5a52', ...o });
  g.audio?.phoneVoice(false); g.radioStatic = 0.08;
}
function* maraRadio(g, text, o = {}) { g.audio?.phoneVoice(true, 'radio'); yield* g.say('Mara', text, { color: 'mara', italic: true, edge: '#3a5a52', ...o }); g.audio?.phoneVoice(false); }

// inside the warm train vs out in the Listening Post's rain and fog
function envTick(g) {
  const want = g.player.parent !== 'world' ? 'warmRain' : g.loc.fenwick ? 'fenwick' : 'listening';   // Fenwick has its own outdoor grade (art pass)
  if (g.envName !== want) g.setEnv(want, 1.8);
}

// Canonical state after North Yard: heater repaired, coach warm, Mara aboard, running on into fog.
export function warmRide(g, trainX, opts = {}) {
  liminalRide(g, trainX, opts);
  const w = g.world, t = g.train;
  w.setBiomeFrom(trainX - 6000, 'snow');
  w.setBiomeFrom(trainX - 1200, 'liminal');
  for (const k of ['coachA', 'vest1', 'coachB', 'vest2', 'cab']) t.power[k] = 1;
  t.power.heater = 1; g.heaterHum = 0.8;
  g.flags.heaterOK = true;
  giveFlashlight(g); g.give('ticket'); g.give('mara_radio'); g.give('handradio');
  if (g.choices?.lampPlaced) placeBrassLamp(g);
}

export function placeListening(g, rearX) {
  const loc = buildListening(rearX - 200);
  g.world.addLocation(loc); g.loc.listening = loc;
  g.world.setBiomeFrom(loc.x0 - 2400, 'liminal');
  return loc;
}

export function listeningStopped(g, rearX = 90000) {
  warmRide(g, rearX, { speed: 0 });
  const t = g.train; t.speed = 0; t.target = 0;
  const loc = placeListening(g, rearX);
  for (const id of ['door.v1.S', 'door.v2.S']) { t.doors[id].open = 1; t.doors[id].target = 1; }
  return loc;
}

// the replayable broadcast at the cab radio (and on the handheld): Grandpa's half of the call, Eli's half missing
function addRadioReplay(g) {
  g.addInteract({ id: 'radioReplay', parent: 'main', x: RADIO.x, y: 24, r: 12, z: 16, label: 'Radio: play it again', priority: -2,
    enabled: () => !g.director.directed && !g.locks.size,
    act: (g) => g.director.run('replay', (function* () {
      g.lock('replay');
      g.audio?.sfx('switch');
      yield 0.5;
      yield* grandpaRadio(g, "You're at the station, then?");
      yield 1.6;
      yield* grandpaRadio(g, "Just made it, he says. You'd be late to your own birthday.");
      g.radioStatic = 0.6; yield 0.5; g.radioStatic = 0;
      g.unlock('replay');
    })()) });
}

// ------------------------------------------------------------------ L01 An impossible broadcast
const L01 = {
  setup(g) {
    warmRide(g, 80000, { speed: CRUISE });
    spawnMara(g, 'main', DESK.x - 2, 32, { dir: 'up', pose: 'operate' });
    const p = g.player; p.parent = 'main'; p.x = CAB.x + 30; p.y = 44; p.dir = 'right';
    g.setEnv('warmRain', 0.01);
  },
  *run(g) {
    const p = g.player, t = g.train, w = g.world, m = actor(g, 'mara');
    g.survival = null;   // the cold ended with the heater: no thermometer, no draining warmth from here on
    g.sceneTick = envTick;
    if (m) { m.parent = 'main'; m.brain = null; m.x = DESK.x - 2; m.y = 32; m.dir = 'up'; m.pose = 'operate'; m.seated = false; }
    g.audio?.music('none', 4);
    // the snow thins behind them; rain and pine dark ahead
    w.setBiomeFrom(t.x + 1400, 'liminal');
    yield 5.0;
    // static rises out of the wheel noise
    for (let k = 0; k < 60; k++) { g.radioStatic = k / 60 * 0.6; yield null; }
    g.director.directed++; g.lock('broadcast');
    if (p.seated) standPlayer(g);
    faceTo(p, RADIO.x, 24);
    g.focusOn({ parent: 'main', x: RADIO.x - 20, y: 34 }, { speed: 1.2 });
    yield 0.8;
    yield* grandpaRadio(g, "You're at the station, then?");
    // the silence where Eli's own answer was
    p.dir = 'up';
    yield 2.0;
    yield* grandpaRadio(g, "Just made it, he says. You'd be late to your own birthday.");
    g.radioStatic = 0.8; yield 0.35; g.radioStatic = 0.05;
    yield 1.4;
    yield* eli(g, '...Grandpa?', { gap: 1.0 });
    m.pose = 'idle'; faceTo(m, p.x, p.y);
    yield* mara(g, 'Who was that?');
    yield* eli(g, "My grandpa. That's what he said on the phone, back at Graybridge. Word for word.");
    yield* mara(g, 'Somebody recorded your phone call?');
    yield* eli(g, 'It cut off. He said something after that. It just... stopped.');
    g.facts.add('grandpa_recording_heard');
    // the source: a red light high in the fog ahead, getting stronger
    const loc = placeListening(g, t.x + 2600);
    yield* mara(g, "It came in clearer, just before it cut. Like we were getting closer to something.");
    yield* mara(g, "I'm easing off. Let's see what's out there.", { gap: 0.2 });
    m.dir = 'up'; m.pose = 'operate'; g.audio?.sfx('lever');
    t.decel = 16; t.target = 80;
    g.focusOn({ parent: 'main', x: TOTAL + 150, y: 186 }, { speed: 0.7 });
    yield () => loc.mast.x - (t.x + TOTAL) < 520;
    // Mara starts braking as soon as she sees it; the talk carries on while the train slows
    t.decel = 18; t.cruise = t.speed; t.stopAt = loc.trainRear;
    let stopped = false; t.onStop = () => { stopped = true; t.cruise = null; t.decel = 34; };
    g.audio?.sfx('lever');
    yield* mara(g, 'There. A mast, with a light on top. And a building under it.', { gap: 0.4 });
    yield* eli(g, 'If that voice came from anywhere, it came from there.');
    yield* mara(g, "Then that's where we stop.", { gap: 0.2 });
    g.unlock('broadcast'); g.director.directed--;
    // the radio strengthens as the station approaches; it can be replayed meanwhile
    addRadioReplay(g);
    g.sceneTick = (g) => { envTick(g); const d = Math.abs(t.x + TOTAL - loc.mast.x); g.radioStatic = g.locks.has('replay') ? g.radioStatic : Math.max(0, 0.35 - d / 9000); };
    g.release();
    yield () => stopped;
    g.sceneTick = envTick; g.radioStatic = 0;
    g.audio?.sfx('brakes');
    g.audio?.music('unease', 6);
    yield 1.2;
    g.director.directed++;
    g.focusOn({ x: loc.building.x + 90, y: loc.building.y + 40 }, { speed: 0.6 });
    yield 2.6;
    m.pose = 'idle';
    yield* mara(g, 'Signal Station Seven. Doors are open.');
    g.setDoorsS(true);
    g.release(); g.director.directed--;
    g.facts.add('listening_post_stopped');
    g.setObjective('Go into the signal station', ['Step out onto the platform.', 'The way in is round the east end of the building; the door faces south, under the lamp.']);
    maraFollow(g);
    yield () => loc.inside;
  },
};

// ------------------------------------------------------------------ L02 Tuning the Listening Post
const CHANNELS = [
  { ch: 1, strength: 0.08 }, { ch: 3, strength: 0.22 }, { ch: 4, strength: 0.12 }, { ch: 6, strength: 0.26 }, { ch: 8, strength: 0.1 },
  { ch: 2, strength: 0.72, tag: 'CH 2 · △ H06 · 14 OCT', color: COL.pa, text: 'Halewood, eighteen-oh-six, platform three. Passengers for Halewood, your train is now approaching.', wrong: 'MATCH refused: CH 2 carries route △ H06. This train reports L17.' },
  { ch: 5, strength: 0.55, tag: 'CH 5 · ○ N2 · 2 MAR', color: COL.unknown, text: "It's Tuesday, I think. My watch says ten past eight. It has said so for a while now. Nobody seems worried.", wrong: 'MATCH refused: CH 5 carries route ○ N2. This train reports L17.' },
  { ch: 7, strength: 0.95, tag: 'CH 7 · ♦ L17 · UNKNOWN RECORDING · NO DATE', color: COL.eli, text: "Keep the lamp on; we're leaving now." },
];

function lpInteracts(g, loc, st) {
  g.addInteract({ id: 'lp.map', x: loc.mapAt.x, y: loc.mapAt.y, r: 18, z: 26, label: 'Wall map', act: (g) => g.card('LINE MAP  SIGNAL STATION 7', ['♦  L17   GRAYBRIDGE — LINDEN', '△  H06   MARSH END — HALEWOOD', '○  N2    GRAYBRIDGE — NORTH COAST', '', 'All three lines are drawn through this station.', 'Further on, they are pencilled into one point: CONCOURSE?']) });
  const TERM = [['△', 'CH 2'], ['○', 'CH 5'], ['♦', 'CH 7']];
  loc.terminals.forEach((tp, i) => g.addInteract({ id: 'lp.term' + i, x: tp.x, y: tp.y, r: 10, z: 22, label: `Terminal ${i + 1}`, act: (g) => {
    if (!g.world.flags.lpPower) { g.bark('Eli', 'The screen is dark.'); return; }
    g.card(`TERMINAL ${i + 1}`, [`ROUTE SYMBOL   ${TERM[i][0]}`, `CARRIER        ${TERM[i][1]}`, 'LAST ARRIVAL   NOT OBSERVED', '', 'Listening.']);
    st.termsRead.add(i);
  } }));
}

const L02 = {
  setup(g) {
    const loc = listeningStopped(g);
    const b = loc.building;
    const p = g.player; p.parent = 'world'; p.x = b.x + 90; p.y = b.y + 54; p.dir = 'up';
    spawnMara(g, 'world', b.x + 74, b.y + 58, { dir: 'up' });
    g.setEnv('listening', 0.01);
  },
  *run(g) {
    const p = g.player, w = g.world, loc = g.loc.listening, m = actor(g, 'mara');
    g.sceneTick = envTick;
    loc.update(g);
    const st = { termsRead: new Set() };
    lpInteracts(g, loc, st);
    m.brain = null; m.scripted = true;
    m.brain = pathBrain([{ x: loc.building.x + 60, y: loc.building.y + 40, dir: 'up' }], { speed: 30 });
    yield 1.0;
    yield* mara(g, 'Someone worked here.', { gap: 0.4 });
    yield* eli(g, "Or a long time ago, and nothing's moved.");
    g.audio?.music('discovery', 6);
    // 1) power
    g.setObjective('Get the receiver working', ['The consoles are dead. There is a breaker cabinet in the west corner.', 'Breaker: close the isolator, pick the branch that feeds the receiver console, then engage.']);
    let powered = false;
    g.addInteract({ id: 'lp.cab', x: loc.cabinet.x, y: loc.cabinet.y, r: 12, z: 24, label: 'Breaker cabinet', enabled: () => !powered, act: (g) => {
      g.overlay.panel = new PowerPanel({ title: 'DISTRIBUTION  STATION 7', legend: ['A  LIGHTING (on emergency feed)', 'B  RX CONSOLE / TERMINALS', 'C  MAST HEATER'],
        branches: [{ label: 'A', desc: 'Lighting.', wrong: 'The lighting is already on its emergency feed. The consoles stay dark.' }, { label: 'B', desc: 'Receiver console.' }, { label: 'C', desc: 'Mast heater.', wrong: 'Somewhere up the mast a heater ticks. Nothing in this room changes.' }],
        correct: 1, success: 'Relay holds. Fans spin up; the consoles wake.', hint: '(The receiver is RX: branch B.)', onSolve: () => { powered = true; } });
    } });
    g.addInteract({ id: 'lp.rx', x: loc.receiver.x, y: loc.receiver.y, r: 12, z: 18, label: 'Receiver', enabled: () => !powered, act: (g) => g.bark('Eli', 'Dead. No power to the console.') });
    yield () => powered;
    g.removeInteract('lp.cab'); g.removeInteract('lp.rx');
    w.flags.lpPower = true; g.audio?.sfx('relay_click');
    g.radioStatic = 0.15;
    yield 0.8;
    yield* mara(g, 'Three screens. They each show one of those symbols.');
    if (!m.brain || m.pose !== 'walk') faceTo(m, loc.mapAt.x, loc.mapAt.y - 10);
    yield* mara(g, "Same symbols as on my map. I never knew what they meant.");
    // 2) the receiver
    g.setObjective("Find this train's recording", ['Each terminal shows a route symbol and the channel it is listening to.', 'The wall map says which symbol is which line. Your ticket says L17.', 'Tune the receiver to the channel for ♦ L17, listen, then MATCH.']);
    let tuned = false, futureHeard = false, saidH06 = false;
    g.addInteract({ id: 'lp.rx2', x: loc.receiver.x, y: loc.receiver.y, r: 12, z: 18, label: 'Receiver', enabled: () => !tuned, act: (g) => {
      g.overlay.panel = new ReceiverPanel({ channels: CHANNELS, correct: 7, start: 1,
        hint: '(Terminal 3 shows ♦. On the map, ♦ is L17: the line on your ticket.)',
        success: 'MATCHED TO ROUTE ♦ L17. Log unlocked.',
        onListen: (g, ch) => { if (ch === 7) futureHeard = true; },
        onWrong: (g, ch) => { if (ch === 2 && !saidH06) { saidH06 = true; g.bark('Mara', "Halewood... that's my line. That's my train."); } },
        onSolve: () => { tuned = true; } });
    } });
    yield () => tuned;
    g.removeInteract('lp.rx2');
    w.flags.lpTuned = true; g.radioStatic = 0;
    g.facts.add('receiver_tuned');
    g.director.directed++; g.lock('voice');
    faceTo(m, p.x, p.y); faceTo(p, m.x, m.y);
    yield 0.8;
    yield* eli(g, "...That's my voice.", { gap: 0.8 });
    yield* mara(g, 'It sounds like you.');
    yield* eli(g, "I've never said that. I haven't even got a lamp.", { gap: 0.6 });
    yield* mara(g, 'Maybe it is someone who sounds like you.', { gap: 0.5 });
    yield* eli(g, '...Maybe.', { gap: 0.8 });
    g.facts.add('future_line_heard');
    // 3) the log prints
    g.audio?.sfx('relay_click');
    yield* g.cardWait('ROUTE LOG  STATION 7', ['L17  GRAYBRIDGE 19:42 → LINDEN 20:17', '        ARRIVAL NOT OBSERVED', 'H06  MARSH END 17:40 → HALEWOOD 18:06', '        ARRIVAL NOT OBSERVED', 'N2   GRAYBRIDGE 20:10 → NORTH COAST 23:05', '        ARRIVAL NOT OBSERVED', '... 211 further entries, all the same ...', '', 'OPEN ROUTES INTERSECT AT:  CONCOURSE']);
    yield* mara(g, "Not observed. None of them. Not mine, not yours.");
    g.unlock('voice'); g.director.directed--;
    // 4) the logbook: the essential lines, optional full page
    g.setObjective('Read the logbook on the desk', ['The desk is in the south-west corner of the room.']);
    let read = false;
    g.addInteract({ id: 'lp.log', x: loc.logbook.x, y: loc.logbook.y, r: 14, z: 14, label: 'Logbook', act: (g) => g.director.run('logbook', (function* () {
      g.lock('log');
      yield* g.cardWait('LOGBOOK  (last entry, unsigned)', ['Different travellers, same railway. Our clocks disagree.', 'Each remains before the arrival they expect.', '', 'I believe this is a liminal space: the interval between', 'leaving and arriving, made into a place.', '', 'The Concourse appears when a route can be identified.', 'I cannot promise what lies beyond it.'], { paper: true });
      if (!read) {
        read = true;
        const c = yield* g.choose(['Read the rest of the page', 'Close the logbook']);
        if (c === 0) {
          g.choices.logbookFull = true;
          yield* g.cardWait('LOGBOOK  (the rest of the page)', ['The mast hears trains that are not on any timetable.', 'One traveller, sometimes two. Never in danger. Only between.', '', 'I stopped winding my watch some time ago. It does not seem to mind.', '', 'The trains go on to the Concourse once somebody aboard', 'knows where they are going. Knowing seems to be the ticket.', '', 'If you are reading this, I hope you know where you are going.'], { paper: true });
        }
      }
      g.unlock('log');
    })()) });
    yield () => read && !g.locks.has('log');
    g.clearObjective();
    g.director.directed++; g.lock('truth');
    faceTo(p, m.x, m.y); faceTo(m, p.x, p.y);
    yield* eli(g, 'A liminal space.', { gap: 0.6 });
    yield* mara(g, 'Between leaving and arriving.');
    yield* eli(g, "So we haven't arrived. Either of us.", { gap: 0.5 });
    g.facts.add('liminal_truth_known'); g.facts.add('concourse_route_known');
    g.unlock('truth'); g.director.directed--;
  },
};

// ------------------------------------------------------------------ L03 Still waiting
const L03 = {
  setup(g) {
    const loc = listeningStopped(g);
    const b = loc.building;
    g.world.flags.lpPower = true; g.world.flags.lpTuned = true;
    const p = g.player; p.parent = 'world'; p.x = b.x + 40; p.y = b.y + 38; p.dir = 'right';
    spawnMara(g, 'world', b.x + 62, b.y + 38, { dir: 'left' });
    g.setEnv('listening', 0.01);
  },
  *run(g) {
    const p = g.player, w = g.world, loc = g.loc.listening, m = actor(g, 'mara');
    g.sceneTick = envTick;
    loc.update(g);
    m.brain = null;
    g.director.directed++; g.lock('waiting');
    // the room goes quiet; the receiver's carrier drops away
    w.flags.lpTuned = false; g.radioStatic = 0;
    g.audio?.music('none', 3);
    yield 2.4;
    // an ordinary, small vibration
    g.audio?.sfx('phone_vibrate', { volume: 0.35 });
    yield 1.0;
    p.pose = 'phone'; p.phone = true; p.dir = 'down';
    w.phoneSignal = false; w.phoneMessages = [{ from: 'Grandpa', text: 'Still waiting for you.' }];
    w.phoneFooter = 'No network';
    g.phoneForced = true;
    g.focusOn({ actor: p, dy: -10 }, { speed: 0.9 });
    yield 3.0;
    yield* eli(g, "He can't have been waiting all this time.", { gap: 0.9 });
    faceTo(m, p.x, p.y);
    yield* mara(g, "Maybe he hasn't.", { gap: 1.2 });
    g.facts.add('grandpa_message');
    // phone and ticket, side by side
    yield* g.cardWait('PHONE  ·  TICKET', ['PHONE     20:16     no network', '', 'TICKET    ROUTE L17', '          ARRIVES 20:17'], { paper: true });
    g.phoneForced = false;
    yield* eli(g, "One minute. It's still one minute.", { gap: 1.0 });
    m.pose = 'idle'; m.dir = 'down';
    yield 1.4;
    yield* mara(g, 'Mine says five past six.', { gap: 0.6 });
    yield* mara(g, 'My train was the six-oh-six.', { gap: 1.0 });
    faceTo(m, p.x, p.y); faceTo(p, m.x, m.y);
    p.pose = 'idle'; p.phone = false;
    yield* eli(g, 'One minute.');
    yield* mara(g, '...One minute.', { gap: 1.0 });
    yield* eli(g, 'The Concourse, then.');
    yield* mara(g, "It's not a promise.");
    yield* eli(g, "No. But it's somewhere to go.", { gap: 0.4 });
    g.audio?.music('warm_theme', 8);
    g.facts.add('one_minute_understood');
    g.unlock('waiting'); g.director.directed--;
    g.release();
  },
};

// ------------------------------------------------------------------ L04 Departure transmission
const L04 = {
  setup(g) {
    const loc = listeningStopped(g);
    const b = loc.building;
    g.world.flags.lpPower = true;
    const p = g.player; p.parent = 'world'; p.x = b.x + 120; p.y = b.y + 38; p.dir = 'up';
    spawnMara(g, 'world', b.x + 100, b.y + 40, { dir: 'up' });
    g.setEnv('listening', 0.01);
  },
  *run(g) {
    const p = g.player, w = g.world, t = g.train, loc = g.loc.listening, m = actor(g, 'mara');
    g.sceneTick = envTick;
    loc.update(g);
    // the back door opens onto the platform: the short way back
    w.flags.lpBackDoor = true;
    g.audio?.sfx('door_open');
    m.lantern = { on: true };
    yield* mara(g, "There's a side door by the terminals. It comes out right by the platform.");
    yield* mara(g, "I'll take this lantern. The points past the front of the train are hand-thrown, like at Ashfield. I'll set them; you set the desk.");
    // Mara heads out through the back door to the points beyond the cab
    const pointsX = t.x + TOTAL + 150;
    m.brain = pathBrain([{ x: loc.backDoor.x - 20, y: loc.backDoor.y }, { x: loc.backDoor.x + 24, y: loc.backDoor.y }, { x: loc.backDoor.x + 24, y: 100 }, { x: pointsX - 40, y: 80 }, { x: pointsX, y: 60, dir: 'up' }], { speed: 40 });
    g.setObjective('Set the route at the driving desk', ['The side door in the east wall, past the terminals, is open now.', 'Board the train and go to the cab at the front.', 'The route log said where every open route meets.']);
    let routeSet = false;
    g.addInteract({ id: 'desk', parent: 'main', x: DESK.x, y: 24, r: 14, z: 18, label: 'Driving desk', enabled: () => !routeSet, act: (g) => {
      g.overlay.panel = new RoutePanel({
        title: 'DRIVING DESK  ROUTE SETTING',
        legend: ['TRAIN REPORTS:  L17'],
        lines: [{ id: 'L17', label: '♦ L17' }, { id: 'H06', label: '△ H06' }, { id: 'N2', label: '○ N2' }],
        dests: [{ id: 'LINDEN', label: 'LINDEN' }, { id: 'NORTH YARD', label: 'NORTH YARD' }, { id: 'CONCOURSE', label: 'CONCOURSE' }],
        check: (L, D) => {
          if (L.id !== 'L17') return `Refused: TRAIN REPORTS L17. Line ${L.label} is another train's route.`;
          if (D.id === 'LINDEN') return 'LINDEN: NO PATH FROM THIS POSITION. ARRIVAL NOT OBSERVED.';
          if (D.id === 'NORTH YARD') return 'NORTH YARD lies behind the train. The desk will not route backwards.';
          return null;
        },
        hint: '(The route log: every open route meets at the Concourse.)',
        success: 'ROUTE SET: ♦ L17 → CONCOURSE. Points ahead: hand-operated.',
        onSolve: () => { routeSet = true; },
      });
    } });
    yield () => routeSet;
    g.removeInteract('desk'); g.clearObjective();
    // out in the fog, Mara at the points (she set off first; wait for her if the player was quicker)
    let waited = 0;
    yield () => (waited += 1 / 60) > 20 || Math.hypot(m.x - pointsX, m.y - 60) < 6;
    if (Math.hypot(m.x - pointsX, m.y - 60) >= 6 && !g.onScreen(m, 40)) { m.parent = 'world'; m.x = pointsX; m.y = 60; }
    m.brain = null; m.dir = 'up';
    g.director.directed++; g.lock('points');
    yield 1.0;
    g.radioStatic = 0.2;
    yield* maraRadio(g, "Route's showing on the lamp here. Throwing the points.");
    g.audio?.sfx('points_turn');
    yield 1.2;
    yield* maraRadio(g, "Done. It's thick out here. I can hardly see the train.");
    g.radioStatic = 0;
    g.unlock('points'); g.director.directed--;
    // the player keys the radio: Eli's line, said naturally
    g.setObjective('Answer Mara on the radio', ['The cab radio is just right of the desk.']);
    let spoke = false;
    g.addInteract({ id: 'radioTalk', parent: 'main', x: RADIO.x, y: 24, r: 12, z: 16, label: 'Radio: answer Mara', act: () => { spoke = true; } });
    yield () => spoke;
    g.removeInteract('radioTalk'); g.clearObjective();
    g.director.directed++; g.lock('transmit');
    p.dir = 'up';
    g.audio?.sfx('switch');
    yield 0.4;
    yield* eli(g, "Keep the lamp on; we're leaving now.", { gap: 0 });
    g.facts.add('future_line_spoken');
    // the pause: long enough to recognise it, nobody says what it was
    g.audio?.music('none', 0.6);
    g.radioStatic = 0.12;
    g.focusOn({ x: pointsX - 30, y: 60 }, { speed: 0.9 });
    yield 3.6;
    g.radioStatic = 0;
    yield* maraRadio(g, '...I see you. Coming back.', { gap: 0.4 });
    // Mara walks back along the platform, a small warm light in the fog
    m.brain = pathBrain([{ x: pointsX - 60, y: 70 }, { x: t.x + 688, y: 62 }, { x: t.x + 688, y: 40 }, { parent: 'main', x: 688, y: 50 }, { parent: 'main', x: 688, y: 38 }, { parent: 'main', x: DESK.x - 18, y: 38, dir: 'right' }], { speed: 34 });
    yield () => m.parent === 'main';
    g.release();
    m.lantern = null;
    g.unlock('transmit'); g.director.directed--;
    g.audio?.music('warm_theme', 6);
    // departure: the familiar three steps
    g.setObjective('Depart for the Concourse', ['Driving desk: doors, brake, throttle.']);
    let departed = false;
    g.addInteract({ id: 'desk2', parent: 'main', x: DESK.x, y: 24, r: 14, z: 18, label: 'Driving desk', enabled: () => !departed, act: (g) => {
      g.overlay.panel = new DepartPanel(g, { canClose: () => (m.parent !== 'main' ? "Mara isn't aboard yet." : null), onDepart: () => { departed = true; } });
    } });
    yield () => departed;
    g.removeInteract('desk2'); g.clearObjective();
    t.accel = 8; t.target = CRUISE;
    // a track ahead resolves out of the fog, lamps lighting one after another
    w.setBiomeFrom(t.x + TOTAL + 1600, 'liminal');
    g.focusOn({ parent: 'main', x: TOTAL + 120, y: 40 }, { speed: 0.6 });
    yield* mara(g, "There. The lamps are coming on ahead of us.", { gap: 0.6 });
    yield 3.0;
    g.release();
    g.facts.add('concourse_departure');
  },
};

// ------------------------------------------------------------------ L05 Fenwick
// The stop before Linden. On the other line stands the lit 19:42 as it was: the nurse who asked to be woken at
// Fenwick, the old man and his crossword, the student drawing, and someone asleep at the third table. Eli wakes the
// nurse, and she gets off, home. The sleeper is only ever a shape against the glass (the ending's reveal is R03's).
const FW_PAX = [['fw.p2', 'p2', 48, 57, 'left', 'sleep'], ['fw.p3', 'p3', 185, 18, 'right', 'sit'], ['fw.p4', 'p4', 168, 57, 'left', 'sit'], ['fw.p5', 'p5', 225, 57, 'right', 'sleep'], ['fw.eli', 'eli', SEAT.x, SEAT.y, 'right', 'sleep']];
function fenwickCleanup(g) {
  g.actors = g.actors.filter(a => !String(a.id).startsWith('fw.'));
  for (const id of ['fw.knock', 'fw.sleeper']) g.removeInteract(id);
  const e = g.world.trains.echo; e.visible = false; e.viewInside = 0; e.fogPanes = [];
}
const L05 = {
  setup(g) {
    warmRide(g, 96000, { speed: CRUISE });
    spawnMara(g, 'main', DESK.x - 2, 32, { dir: 'up', pose: 'operate' });
    const p = g.player; p.parent = 'main'; p.x = CAB.x + 30; p.y = 36; p.dir = 'up';
    g.setEnv('warmRain', 0.01);
  },
  *run(g) {
    const p = g.player, t = g.train, w = g.world, m = actor(g, 'mara');
    const met = g.choices.met || {};
    g.sceneTick = envTick;
    // played straight on from L04, Eli is still at the desk: Mara takes it, and he steps back
    if (m.pose !== 'operate') {
      g.lock('handover');
      yield* mara(g, 'My turn. You keep staring out of the side windows anyway.', { color: 'mara', gap: 0.2 });
      const step = pathBrain([{ parent: 'main', x: DESK.x - 20, y: 36 }, { parent: 'main', x: CAB.x + 30, y: 36, dir: 'up' }], { speed: 40 });
      let stepped = false;
      g.sceneTick = (g) => { envTick(g); if (!stepped) step(g, p, 1 / 60); };
      m.brain = pathBrain([{ parent: 'main', x: DESK.x - 12, y: 38 }, { parent: 'main', x: DESK.x - 2, y: 32, dir: 'up' }], { speed: 36, onDone: (a) => { a.brain = null; a.pose = 'operate'; a.dir = 'up'; } });
      yield () => m.pose === 'operate' || m.brain == null;
      stepped = true; g.sceneTick = envTick; p.pose = 'idle';
      g.unlock('handover');
    }
    if (g.loc.listening) { w.removeLocation('listening'); g.loc.listening = null; }
    // Fenwick out of the fog, far enough ahead to stop gently
    const loc = buildFenwick(Math.round(t.x + 2600) - 200);
    w.addLocation(loc); g.loc.fenwick = loc;
    const echo = w.trains.echo;
    echo.visible = true; echo.x = loc.echoRear; echo.prevX = echo.x; echo.speed = 0; echo.target = 0; echo.windowsLit = true;
    echo.power = { ...t.power }; echo.viewInside = 0; t.viewInside = 0;
    for (const id in echo.doors) { echo.doors[id].open = 0; echo.doors[id].target = 0; }
    for (const [id, cast, x, y, dir, pose] of FW_PAX) { const a = spawn(g, id, cast, 'echo', x, y, { seated: true, dir, pose }); a.sortBias = 6; }
    echo.fogPanes = [{ x: SEAT.x + 2, y: SEAT.y + 2 }];   // the third table's pane fogged thick: the sleeper stays a shape (art pass)
    // the train slows by itself
    yield 2.0;
    const stopX = loc.trainRear;
    let said = false;
    g.director.run('fw.brake', (function* () {
      while (stopX - t.x > 1.5) { t.target = Math.max(5, Math.min(CRUISE, (stopX - t.x) * 0.22)); yield null; }
      t.speed = 0; t.target = 0; t.x = stopX; t.prevX = stopX;
    })());
    yield* mara(g, "I'm not touching anything. It's slowing on its own.", { color: 'mara', gap: 0.6 });
    yield () => stopX - t.x < 700;
    yield* eli(g, 'A platform. Two lines.', { gap: 0.4 });
    yield () => t.speed === 0;
    g.audio?.sfx('brakes');
    yield 0.8;
    // the other line: coach A, lit, every seat as it was
    g.director.directed++; g.lock('fw.see');
    g.focusOn({ x: echo.x + 160, y: echo.y0 + 30 }, { speed: 0.8 });
    yield 1.6;
    yield* mara(g, "...There's a train on the other line.", { color: 'mara', gap: 0.6 });
    yield* eli(g, 'Coach A. All lit up. Like the one that passed me in the snow.', { gap: 0.4 });
    g.focusOn({ x: loc.x0 + 300 + 1240, y: -60 }, { speed: 0.9 });
    yield 1.4;
    yield* eli(g, 'Fenwick. The stop before Linden.', { gap: 0.8 });
    g.release(); g.unlock('fw.see'); g.director.directed--;
    for (const id of ['door.v1.S', 'door.v2.S']) { t.doors[id].locked = false; t.doors[id].target = 1; }
    yield* mara(g, "Go on. Doors are open. I'll keep us ready.", { color: 'mara' });
    g.setObjective('Look at the other train', ['Over the boards past the front of the train, onto the island platform.']);
    // seen from the island, the lit coach opens like a lantern (roof half-veiled, rain on the glass)
    const onIsland = () => p.parent === 'world' && p.y < -30 && p.y > -80;
    g.sceneTick = (g) => {
      envTick(g);
      const near = onIsland() && p.x > echo.x - 120 && p.x < echo.x + 900 ? 1 : 0;
      echo.viewInside += ((near * 0.72) - echo.viewInside) * Math.min(1, (1 / 60) * 2.2);
      // Eli's own train stands between the camera and the island: its roof fades while he is out there
      t.viewInside += ((onIsland() ? 0.62 : 0) - t.viewInside) * Math.min(1, (1 / 60) * 3);
    };
    yield () => onIsland();
    g.setObjective('Look at the other train', ['Walk along the lit windows.']);
    // the windows, one by one, as Eli passes them
    const ex = (x) => echo.x + x;
    let seenP3 = false, seenP4 = false;
    g.director.run('fw.windows', (function* () {
      while (g.sceneId === 'L05') {
        if (!seenP3 && onIsland() && Math.abs(p.x - ex(190)) < 40) { seenP3 = true; g.bark('Eli', g.facts.has('crossword_seen') || met.p3 ? 'The old man. He got fourteen across. He\'s still looking at it.' : 'An old man with a newspaper. Not reading it. Just holding it.'); }
        if (!seenP4 && onIsland() && Math.abs(p.x - ex(168)) < 30) {
          seenP4 = true;
          const st = actor(g, 'fw.p4'); if (st) st.dir = 'down';
          g.bark('Eli', g.choices.sketchFound ? "The student's looking right at me. There's a page torn out of the sketchbook." : "The student's looking right at me. Still drawing.");
        }
        yield 0.2;
      }
    })());
    // the nurse: "Wake me at Fenwick."
    let knocked = false;
    g.setObjective('Look at the other train', [met.p2 ? '"Wake me at Fenwick."' : 'Someone is asleep by the window at the end of the coach.']);
    g.addInteract({ id: 'fw.knock', x: () => ex(48), y: -50, r: 22, z: 20, label: 'Knock on the glass', enabled: () => !knocked && onIsland() && !g.locks.size, act: () => { knocked = true; } });
    yield () => knocked;
    g.removeInteract('fw.knock'); g.clearObjective();
    g.director.directed++; g.lock('fw.nurse');
    p.dir = 'up';
    g.audio?.sfx('knock');
    yield 0.6; g.audio?.sfx('knock'); yield 0.3; g.audio?.sfx('knock');
    yield 0.6;
    yield* eli(g, met.p2 ? 'Fenwick. You said to wake you at Fenwick.' : "Hey. It's Fenwick. Is this your stop?", { gap: 0.6 });
    const n = actor(g, 'fw.p2');
    n.pose = 'sit'; yield 0.8; n.dir = 'down'; yield 0.7;
    n.seated = false; n.sortBias = 0; n.pose = 'idle';
    const DOOR = 336;
    echo.doors['door.v1.S'].locked = false; echo.doors['door.v1.S'].target = 1;
    g.audio?.sfx('door_open');
    const outY = echo.y0 + BODY_D + 8;
    n.brain = pathBrain([{ parent: 'echo', x: 60, y: 40 }, { parent: 'echo', x: DOOR, y: 40 }, { parent: 'echo', x: DOOR, y: 60 }, { parent: 'world', x: echo.x + DOOR, y: outY },
      { parent: 'world', x: echo.x + DOOR + 18, y: -54, wait: 0.6, dir: 'left' }], { speed: 30 });
    g.focusOn({ x: echo.x + 200, y: -40 }, { speed: 0.9 });
    yield () => n.brain && n.parent === 'world' && Math.abs(n.y + 54) < 2;
    yield 0.4;
    yield* g.say('Nurse', 'Fenwick. Oh, thank God.', { gap: 0.4 });
    yield* g.say('Nurse', '...Hello? Somebody knocked.', { gap: 0.8 });
    n.dir = 'right'; yield 0.6;
    yield* g.say('Nurse', 'Well. Thank you, whoever you are.', { gap: 0.3 });
    echo.doors['door.v1.S'].target = 0; g.audio?.sfx('door_close');
    // she walks off along the island to the stair head; the camera goes a little way with her, then lets her go
    n.brain = pathBrain([{ parent: 'world', x: loc.x0 + 300 + 1500, y: -54 }], { speed: 40, onDone: (a) => { a.hidden = true; } });
    yield 0.6;
    g.focusOn({ actor: n, dx: 40, dy: -6 }, { speed: 0.5 });
    yield 4.0;
    yield* eli(g, 'She walked right past me.', { gap: 0.4 });
    g.focusOn({ x: loc.x0 + 300 + 1490, y: -60 }, { speed: 0.35 });
    yield () => n.hidden || n.x > loc.x0 + 300 + 1480;
    yield 1.2;
    g.focusOn({ x: p.x, y: -50 }, { speed: 0.8 });
    yield 1.4;
    g.choices.nurseWoken = true;
    g.release(); g.unlock('fw.nurse'); g.director.directed--;
    // the 19:42 leaves for Linden, calling at Linden only; the third table slides past
    yield 1.2;
    g.audio?.sfx('whistle_distant');
    yield* g.say('Announcement', 'The train at platform one is the nineteen forty-two to Linden. Calling at Linden only.', { italic: true, color: 'pa', gap: 0.6 });
    g.director.directed++; g.lock('fw.leave');
    p.dir = 'up';
    echo.accel = 3; echo.target = 40;
    const seatWX = () => echo.x + SEAT.x;
    g.focusOn({ x: p.x, y: -50 }, { speed: 0.6 });
    yield () => seatWX() > p.x - 40;
    yield* eli(g, "There's someone asleep at the third table.", { gap: 0.3 });
    yield* eli(g, 'In my seat.', { gap: 0.6 });
    const c = (yield* g.choose(['Knock on the glass.', 'Let him sleep.'])) === 0 ? 'knock' : 'let';
    g.choices.fenwickSleeper = c;
    if (c === 'knock') {
      g.audio?.sfx('knock'); yield 0.4; g.audio?.sfx('knock');
      yield 0.8;
      yield* eli(g, "He doesn't wake up.", { gap: 0.4 });
      yield* eli(g, 'Not yet.', { gap: 0.8 });
    } else {
      yield 0.8;
      yield* eli(g, 'Wake up at Linden. Please.', { gap: 0.8 });
    }
    echo.target = CRUISE; echo.accel = 10;
    g.focusOn({ x: p.x + 120, y: -60 }, { speed: 0.5 });
    yield () => echo.x > p.x + 600;
    yield 1.4;
    fenwickCleanup(g);
    g.release(); g.unlock('fw.leave'); g.director.directed--;
    g.sceneTick = (g) => { envTick(g); t.viewInside += ((onIsland() ? 0.62 : 0) - t.viewInside) * Math.min(1, (1 / 60) * 3); };
    g.setObjective('Back to the train', ['Mara is waiting at the desk.']);
    yield () => p.parent === 'main';
    g.clearObjective();
    g.sceneTick = envTick; t.viewInside = 0;
    yield 1.0;
    for (const id of ['door.v1.S', 'door.v2.S']) t.doors[id].target = 0;
    g.audio?.sfx('door_close');
    // Mara saw it all from the cab
    g.director.directed++; g.lock('fw.talk');
    yield () => p.y < 50;
    yield* mara(g, 'Was it you?', { color: 'mara', gap: 0.6 });
    yield* eli(g, 'Someone asleep. In my seat.', { gap: 0.8 });
    yield* mara(g, 'And the woman? I saw her get off.', { color: 'mara', gap: 0.4 });
    if (met.p2) yield* eli(g, 'She asked me to wake her at Fenwick. Back at the start. Nobody did.', { gap: 0.4 });
    else yield* eli(g, 'It was her stop. She was asleep.', { gap: 0.4 });
    yield* eli(g, 'So I did.', { gap: 0.6 });
    yield* mara(g, "Good. Somebody should get where they're going.", { color: 'mara', gap: 0.8 });
    g.unlock('fw.talk'); g.director.directed--;
    t.accel = 10; t.target = CRUISE;
    yield () => t.x > loc.x1 + 400;
    w.removeLocation('fenwick'); g.loc.fenwick = null;
    g.actors = g.actors.filter(a => a.id !== 'fw.p2');
    g.facts.add('fenwick_passed');
  },
};

export const SCENES = { L01, L02, L03, L04, L05 };
