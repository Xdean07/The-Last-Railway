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
  return loc;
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
    const leave = (id, delay, pts) => { const a = actor(g, id); if (!a) return; a.brain = null; setTimeoutSim(g, delay, () => { a.seated = false; a.sortBias = 0; a.brain = pathBrain(pts.concat([{ parent: 'main', x: DOOR_V1 + 8, y: 36 }, { parent: 'main', x: DOOR_V1 + 8, y: 66 }, { parent: 'world', x: t.x + DOOR_V1 + 8, y: 70 }, { parent: 'world', x: t.x + DOOR_V1 + 60 + delay * 20, y: 120, do: (b) => { b.hidden = true; } }]), { speed: 30 }); }); };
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
    g.focusOn({ parent: 'main', x: SEAT_SHOT.x, y: SEAT_SHOT.y }, { speed: 0.4 });
    yield 3.4;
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
