// ACT 2 — No Scheduled Arrival: Ashfield Junction, meeting Mara, setting the route north.
import { SEAT, SEAT_SHOT, spawn, actor, seatPlayer, standPlayer, announce } from './common.js';
import { CRUISE } from './act0.js';
import { liminalRide, placeAshfield, giveFlashlight } from './act1.js';
import { PowerPanel, LeverPanel, DiagramPanel, DepartPanel } from '../game/puzzles.js';
import { followBrain, pathBrain, faceTo } from '../game/npc.js';
import { ANCHORS, UNITS, TOTAL } from '../world/train.js';

const MARA_SEAT = ANCHORS['coach.main.seat.mara'];

// Canonical "stopped at Ashfield" state.
export function ashfieldStopped(g, rearX = 30000) {
  liminalRide(g, rearX, { speed: 0 });
  const t = g.train; t.speed = 0; t.target = 0;
  const loc = placeAshfield(g, rearX);
  for (const id of ['door.v1.S', 'door.v2.S']) { t.doors[id].open = 1; t.doors[id].target = 1; }
  t.power.coachB = 0.55; t.power.vest2 = 0.6; t.power.cab = 0.8;
  giveFlashlight(g);
  g.give('ticket');
  return loc;
}

export function spawnMara(g, parent, x, y, opts = {}) {
  const m = spawn(g, 'mara', 'mara', parent, x, y, { dir: opts.dir || 'down', pose: opts.pose || 'idle', seated: opts.seated });
  m.r = 4;
  return m;
}
export function maraFollow(g) { const m = actor(g, 'mara'); if (m) { m.seated = false; m.scripted = false; m.sortBias = 0; m.brain = followBrain({ dist: 20 }); } return m; }
export function maraSit(g) {
  const m = actor(g, 'mara'); if (!m) return;
  if (m.parent !== 'main') m.setParent(g.world, 'main');
  m.x = MARA_SEAT.x; m.y = MARA_SEAT.y; m.dir = 'left'; m.seated = true; m.pose = 'sit'; m.sortBias = 6; m.brain = null;
}

function* mara(g, text, o) { yield* g.say('Mara', text, o); }
function* eli(g, text, o) { yield* g.say('Eli', text, o); }

function ashExtras(g, loc) {
  const x0 = loc.x0 + 100; // buildAshfield stores x0 - 100 as loc.x0
  g.addInteract({ id: 'af.board', x: loc.boardAnchor.x, y: loc.boardAnchor.y + 4, r: 22, label: 'Read departures', act: (g) => g.card('ASHFIELD JUNCTION  DEPARTURES', ['--:--  NORTH YARD ......... PLATFORM 1', '20:16  LINDEN ............. PLATFORM 2   ARRIVED', '18:06  HALEWOOD ........... PLATFORM 3', '??:??  CONCOURSE .......... -', '', 'Some of these trains have already arrived. None of them have left.']) });
  g.addInteract({ id: 'af.sign', x: x0 + 540, y: 156, r: 22, label: 'Station sign', act: (g) => g.bark('Eli', "Ashfield Junction. That's not a stop on the L17.") });
  // the payphone: Grandpa's number, and a recorded voice that has never heard of tonight
  let dialled = 0;
  g.addInteract({ id: 'af.phone', x: loc.payphone.x, y: loc.payphone.y, r: 16, z: 26, label: 'Payphone', act: (g) => g.director.run('payphone', (function* () {
    g.lock('payphone');
    if (dialled++ === 0) {
      yield* eli(g, "A payphone. With a dial tone. My phone's got nothing here.", { gap: 0.3 });
      yield* eli(g, "Grandpa's number. Worth a try.", { gap: 0.6 });
      g.audio?.sfx('relay_click'); yield 0.8;
      g.audio?.phoneVoice(true, 'phone');
      yield* g.say('Recorded voice', 'The number you are calling has not yet been connected.', { italic: true, color: 'pa' });
      yield* g.say('Recorded voice', 'Please hold. Your call is important. Your call has not yet been made.', { italic: true, color: 'pa' });
      g.audio?.phoneVoice(false);
      yield* eli(g, "Not yet. Everything here is 'not yet'.", { gap: 0.2 });
      g.choices.payphone = true;
    } else yield* eli(g, 'Same message. Not yet connected.');
    g.unlock('payphone');
  })()) });
  // the waiting-room wall by the payphone: tally marks (seen here, Eli can ask Mara about them in J02)
  if (loc.tallies) g.addInteract({ id: 'af.tallies', x: loc.tallies.x, y: loc.tallies.y, r: 18, z: 20, label: 'Marks on the wall', act: (g) => {
    g.choices = { ...(g.choices || {}), tallies: true };
    g.bark('Eli', "Tally marks. Hundreds of them. Someone's been counting something.");
  } });
  g.addInteract({ id: 'af.umbrella', x: loc.umbrella.x, y: loc.umbrella.y, r: 22, z: 14, label: 'Umbrella', act: (g) => g.bark('Eli', "A black umbrella, folded, bone dry. Grandpa's got one just like it. He never opens his either.") });
  g.addInteract({ id: 'af.notice', x: loc.notice.x, y: loc.notice.y, r: 22, z: 24, label: 'Notice case', act: (g) => g.card('NOTICES', ['Passengers are reminded that the times shown are times of departure.', 'Arrival cannot be guaranteed.', '', 'LOST PROPERTY', 'One (1) minute, mislaid between 20:16 and 20:17.', 'If found, please hand it in at the booking office.']) });
  g.addInteract({ id: 'af.clock', x: loc.clockAnchor.x, y: loc.clockAnchor.y + 30, r: 18, z: 40, label: 'Clock', act: (g) => g.bark('Eli', '20:16. The second hand gets to the top, and the minute just... doesn\'t.') });
}

// ------------------------------------------------------------------ J01 Ashfield Junction
const J01 = {
  setup(g) {
    ashfieldStopped(g);
    g.setEnv('awake', 0.01);
    const p = g.player; p.parent = 'main'; p.x = 688; p.y = 52; p.dir = 'down';
    g.facts.add('ticket_seen');
  },
  *run(g) {
    const p = g.player, w = g.world, loc = g.loc.ashfield, t = g.train;
    ashExtras(g, loc);
    g.sceneTick = (g) => { const d = Math.hypot(p.x - (loc.x0 + 1228), p.y - 320); g.radioStatic = p.parent === 'world' ? Math.max(0, 1 - d / 420) * 0.6 : 0; };
    g.setObjective('Find out where you are', ['The doors are open. Step out onto the platform.']);
    yield () => p.parent === 'world' && p.y > 40;
    g.setEnv('ashfield', 5);
    g.audio?.music('unease', 6);
    // the clock: noticed, not forced; the second hand runs to fifty-nine and falls back without the minute moving
    yield 0.8;
    g.director.directed++;
    g.lock('clock');
    const ca = loc.clockAnchor;
    g.focusOn({ x: ca.x, y: ca.y - 34 }, { speed: 1.2 });
    const tick = (s) => { w.ashClockOverride = s; g.audio?.sfx('clock_tick'); };
    loc.update = ((prev) => (g2, dt) => { prev && prev(g2, dt); if (w.ashClockOverride != null) w.ashClockSec = w.ashClockOverride; })(loc.update);
    yield 1.4; tick(56); yield 1; tick(57); yield 1; tick(58); yield 1; tick(59); yield 1.2; tick(0); yield 1.0;
    yield* eli(g, '...Fifty-nine. And back to zero.', { gap: 0.4 });
    tick(1); yield 1; w.ashClockOverride = null;
    yield* eli(g, 'Twenty-sixteen. Still.');
    g.facts.add('clock_reset_seen');
    g.release(); g.unlock('clock'); g.director.directed--;
    g.setObjective('Look around Ashfield', ['There is a warm light in a shed beyond the fence, east along the platform.', 'Go through the gap in the fence near the east end.']);
    yield () => p.parent === 'world' && Math.hypot(p.x - (loc.x0 + 1228), p.y - 300) < 170;
    g.facts.add('ashfield_explored');
  },
};

// ------------------------------------------------------------------ J02 Mara
function maraAtShed(g, loc) {
  const sx = loc.x0 + 1180; // shed origin (x0 + 1080)
  loc.prop('crate', sx + 72, 328); loc.block(sx + 64, 318, 16, 10, 0);
  const radio = loc.prop('prop.radio', sx + 70, 318, { sort: 329 });
  const m = spawnMara(g, 'world', sx + 62, 336, { dir: 'right', pose: 'operate' });
  return { m, radio, sx };
}
const J02 = {
  setup(g) {
    const loc = ashfieldStopped(g);
    g.setEnv('ashfield', 0.01);
    const p = g.player; p.parent = 'world'; p.x = loc.x0 + 1150; p.y = 240; p.dir = 'down';
    g.facts.add('ticket_seen');
  },
  *run(g) {
    const p = g.player, w = g.world, loc = g.loc.ashfield;
    const { m, radio, sx } = maraAtShed(g, loc);
    ashExtras(g, loc);
    g.sceneTick = (g) => { m.frame += 0; };
    g.setObjective('Find the source of the static', ['Follow the sound to the lit shed south of the platform.']);
    yield () => Math.hypot(p.x - m.x, p.y - m.y) < 46;
    g.clearObjective();
    g.director.directed++;
    g.lock('mara');
    g.radioStatic = 0.3;
    g.focusOn({ x: (p.x + m.x) / 2, y: (p.y + m.y) / 2 - 8 }, { speed: 1.4 });
    faceTo(p, m.x, m.y);
    yield 0.6;
    m.pose = 'idle'; faceTo(m, p.x, p.y);
    yield 0.4;
    yield* mara(g, "You're railway staff?");
    yield* eli(g, "No. I don't even know where I am.");
    yield* mara(g, 'Right. Another one, then.');
    yield* eli(g, 'Another what?');
    yield* mara(g, 'I got on a train. Fell asleep. Woke up here. Took different trains, came back to a place with a different name. Lost track of the days.');
    if (g.choices?.tallies) {
      // only if Eli looked at the waiting-room wall in J01
      const t = yield* g.choose(['"The marks on the waiting-room wall. Are they yours?"', 'Let it go.']);
      if (t === 0) {
        g.choices.tallyAsked = true;
        yield* eli(g, 'The marks on the waiting-room wall. Are they yours?');
        yield* mara(g, '...I stopped at a hundred. It seemed rude to keep going.', { gap: 0.6 });
      }
    }
    // she digs in her bag for a battery for the radio; a folded drawing comes out with it
    m.dir = 'down'; m.pose = 'operate';
    yield 1.0;
    g.audio?.sfx('pickup');
    yield* g.cardWait("MARA'S DRAWING", ['Folded many times, soft at the creases.', 'Two figures under a bus-stop sign: a tall one in a green coat, a small one in yellow. A huge sun, although it is raining in the picture.', '', 'Along the bottom, in crayon: MUM + ME.'], { paper: true });
    m.pose = 'idle'; faceTo(m, p.x, p.y);
    yield* eli(g, 'Did someone draw that for you?');
    yield* mara(g, "My daughter. I was on my way to her. She hates waiting, so I'm never late.", { gap: 0.6 });
    g.facts.add('mara_goal_known');
    yield* mara(g, '...Never.', { gap: 0.8 });
    yield* eli(g, 'I was supposed to be there at eight-seventeen.');
    m.pose = 'phone';
    yield* mara(g, "Six-oh-six for me. It hasn't moved.");
    m.pose = 'idle';
    yield* eli(g, "My phone's at eight-sixteen.");
    m.dir = 'up';
    yield 0.8;
    yield* mara(g, 'That clock says six-oh-five.', { gap: 0.6 });
    // Eli looks at the same clock: 20:16
    g.focusOn({ x: loc.clockAnchor.x, y: loc.clockAnchor.y - 34 }, { speed: 1.0 });
    yield 2.2;
    yield* eli(g, '...', { gap: 0.3 });
    g.focusOn({ x: (p.x + m.x) / 2, y: (p.y + m.y) / 2 - 8 }, { speed: 1.2 });
    yield 1.2;
    faceTo(m, p.x, p.y);
    g.facts.add('clocks_differ');
    yield* mara(g, "There's a map in the shed. A maintenance yard up the line, North Yard. Past that, some kind of listening post. Radio masts.");
    yield* mara(g, "The lines don't behave. You set off for one place and arrive somewhere else.");
    yield* eli(g, "There's a train. No driver, but it stops if I ask it nicely.");
    yield* mara(g, 'If the brakes work.', { gap: 0.4 });
    const c = yield* g.choose(['"They work. Mostly. I only tried them once."', '"Come with me. It beats waiting here."']);
    g.choices = { ...(g.choices || {}), maraTone: c ? 'friendly' : 'cautious' };
    if (c === 0) { yield* eli(g, 'They work. Mostly. I only tried them once.'); yield* mara(g, "Once is more than anyone's managed here. Fine."); }
    else { yield* eli(g, 'Come with me. It beats waiting here.'); yield* mara(g, "It does. I've done enough waiting for a lifetime."); }
    m.pose = 'operate'; yield 0.6; m.pose = 'idle';
    loc.props = loc.props.filter(pp => pp !== radio);
    g.give('mara_radio');
    yield* mara(g, "The signal's red, though. We'd need the route set north before anything moves. There's a lever frame at the west end.");
    g.facts.add('mara_met');
    g.radioStatic = 0;
    maraFollow(g);
    g.release(); g.unlock('mara'); g.director.directed--;
  },
};

// ------------------------------------------------------------------ J03 The junction
const J03 = {
  setup(g) {
    const loc = ashfieldStopped(g);
    g.setEnv('ashfield', 0.01);
    const p = g.player; p.parent = 'world'; p.x = loc.x0 + 1150; p.y = 300; p.dir = 'up';
    spawnMara(g, 'world', loc.x0 + 1170, 310); maraFollow(g);
    g.give('mara_radio'); g.facts.add('ticket_seen');
  },
  *run(g) {
    const p = g.player, w = g.world, loc = g.loc.ashfield, t = g.train, m = actor(g, 'mara');
    ashExtras(g, loc);
    w.flags.ashSignal = 'red';
    let powered = false, routed = false, diagramSeen = false;
    g.setObjective('Set the route north', ['The signal cabinet and lever frame are at the west end of the platform.', 'The cabinet powers the frame. The painted diagram shows where each line goes.']);
    g.addInteract({ id: 'af.cabinet', x: loc.cab.x, y: loc.cab.y + 10, r: 16, z: 22, label: 'Signal cabinet', enabled: () => !powered, act: (g) => {
      g.overlay.panel = new PowerPanel({
        title: 'SIGNAL CABINET  ASHFIELD', legend: ['Enamel plate: BRANCHES  1 PLATFORM LAMPS   2 POINTS + SIGNALS   3 WAITING-ROOM HEAT'],
        branches: [{ label: '1', wrong: 'Lamp 1 amber. The platform lamps brighten for a moment. The frame stays dead.' }, { label: '2' }, { label: '3', wrong: 'Lamp 3 amber. Somewhere a radiator knocks. The frame stays dead.' }],
        correct: 1, success: 'Lamp 2 green. Down the platform, the lever frame clunks.', onSolve: () => { powered = true; g.audio?.sfx('relay_click'); },
      });
    } });
    g.addInteract({ id: 'af.diagram', x: loc.diagram.x, y: loc.diagram.y, r: 16, z: 20, label: 'Route diagram', act: (g) => { diagramSeen = true; g.overlay.panel = new DiagramPanel(); } });
    g.addInteract({ id: 'af.lever', x: loc.lever.x, y: loc.lever.y, r: 16, z: 16, label: 'Lever frame', enabled: () => !routed, act: (g) => {
      g.overlay.panel = new LeverPanel({ powered,
        onWrong: (g, r, n) => { if (n >= 2 || r === 'loop') g.director.run('maraHint', (function* () { yield 0.4; if (r === 'loop') yield* mara(g, "That line curls round and comes straight back here. I've ridden it. Twice."); else yield* mara(g, "Not into the dead end. The diagram by the cabinet has the yard drawn going up and right, I think."); })()); },
        onSolve: () => { routed = true; },
      });
    } });
    yield () => powered;
    g.setObjective('Set the route north', ['Throw the points to make a line to North Yard, then pull the signal lever.', 'The painted diagram names each end of the line.']);
    yield () => routed;
    // the physical signal changes; points have turned
    g.director.directed++;
    g.focusOn({ x: loc.x0 + 100 + 1460, y: -40 }, { speed: 1.0 });
    yield 1.6;
    w.flags.ashSignal = 'green'; g.audio?.sfx('signal_chime');
    yield 1.6;
    g.release(); g.director.directed--;
    g.facts.add('route_puzzle_solved'); g.facts.add('route_to_yard');
    yield* mara(g, 'Green. I never saw it green before.');
    g.setObjective('Return to the train with Mara', ['Board through either open door. The driving cab is at the front (east).']);
    // departure readiness: both aboard, then the desk
    let departed = false;
    g.addInteract({ id: 'desk', parent: 'main', x: ANCHORS['cab.controls'].x, y: 24, r: 14, z: 18, label: 'Driving desk', enabled: () => !departed, act: (g) => {
      g.overlay.panel = new DepartPanel(g, { canClose: () => (m.parent !== 'main' ? 'Mara isn\'t aboard yet.' : null), onDepart: () => { departed = true; } });
    } });
    yield () => p.parent === 'main';
    g.setObjective('Drive to North Yard', ['Use the driving desk in the cab: doors, brake, throttle.']);
    yield () => departed;
    g.removeInteract('desk');
    g.facts.add('mara_aboard');
    t.accel = 10; t.target = CRUISE;
    g.audio?.setWheelMode('liminal');
    g.clearObjective();
    yield 1.5;
    // a short conversation en route; she heads back to the warm carriage
    yield* mara(g, "I'll sit in the carriage. It's warmer.");
    const mm = actor(g, 'mara');
    mm.brain = pathBrain([{ parent: 'main', x: mm.x, y: 36 }, { parent: 'main', x: 160, y: 36 }, { parent: 'main', x: MARA_SEAT.x + 4, y: 34, do: () => maraSit(g) }], { speed: 40 });
    g.setObjective('Sit with Mara', ['Your seat is across the table from hers in coach A.']);
    let sat = false;
    g.addInteract({ id: 'seat', parent: 'main', x: SEAT.x + 2, y: 32, r: 14, z: 20, label: 'Sit (seat 23)', act: () => { sat = true; } });
    yield () => sat;
    g.removeInteract('seat'); g.clearObjective();
    seatPlayer(g);
    yield () => mm.seated;
    g.director.directed++; g.lock('tea');
    g.focusOn(SEAT_SHOT, { speed: 1.2 });
    yield 1.0;
    yield* mara(g, 'Tea? I keep a flask. Old habit from the bus depot.', { gap: 0.4 });
    g.audio?.sfx('tea_pour');
    t.extraProps.push({ id: 'cup2', key: 'prop.cup', x: 124, y: 16, onTop: 12 });
    yield 1.0;
    yield* eli(g, 'Thanks.');
    yield* eli(g, "My grandpa will be standing by the entrance. Same spot every time, even if the train's an hour late.");
    yield* mara(g, 'Good man.', { gap: 0.6 });
    yield* mara(g, "Mine hates waiting. She counts the buses. If I'm one bus late, she tells me exactly how many she counted.");
    yield* eli(g, 'How many has she counted now?', { gap: 0.8 });
    yield* mara(g, "...Let's get there first.", { gap: 0.6 });
    g.unlock('tea'); g.director.directed--;
    g.facts.add('warmth_shared');
  },
};

export const SCENES = { J01, J02, J03 };
