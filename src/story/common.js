// Shared scene helpers: actors, seating, announcements, phone, checkpoints.
import { Actor } from '../game/actor.js';
import { ANCHORS } from '../world/train.js';
import { BODY_D } from '../world/consts.js';
import { seatedBrain } from '../game/npc.js';

export const SEAT = ANCHORS['coach.main.seat.original'];
export const SEAT_SHOT = { parent: 'main', x: SEAT.x + 34, y: 30 };   // the four-times-repeated composition

export function spawn(g, id, cast, parent, x, y, opts = {}) {
  let a = g.actors.find(a => a.id === id);
  if (!a) { a = new Actor(id, cast, { parent }); g.actors.push(a); }
  a.parent = parent; a.x = x; a.y = y; a.dir = opts.dir || 'down'; a.pose = opts.pose || 'idle';
  a.brain = opts.brain || null; a.seated = !!opts.seated; a.sortBias = opts.sortBias || 0; a.hidden = false; a.alpha = 1; a.scripted = false;
  if (opts.seated) { a.sortBias = 6; a.pose = opts.pose || 'sit'; }
  return a;
}
export function despawn(g, id) { g.actors = g.actors.filter(a => a.id !== id); }
export function actor(g, id) { return g.actors.find(a => a.id === id); }

export function sitNPC(g, id, cast, sx, sy, face) { return spawn(g, id, cast, 'main', sx, sy, { seated: true, dir: face, brain: seatedBrain(face) }); }

export function seatPlayer(g, anchor = SEAT, pose = 'sit') {
  const p = g.player;
  if (p.parent !== 'main') p.setParent(g.world, 'main');
  p.x = anchor.x; p.y = anchor.y; p.dir = anchor.face || 'right'; p.pose = pose; p.seated = true; p.sortBias = 6; p.speed = 0;
}
export function standPlayer(g) { const p = g.player; if (!p.seated) return; p.seated = false; p.sortBias = 0; p.y = 36; p.pose = 'idle'; p.dir = 'down'; }

export function* announce(g, text, opts = {}) {
  g.audio?.announcement(Math.max(2.5, text.length / 14));
  yield 0.9;
  yield* g.say('Announcement', text, { color: 'pa', italic: false, ...opts });
}

export function phoneTime(g) { return g.world.phoneTime || '20:16'; }

export function setClock(g, text, sec = null) { g.world.clockText = text; g.world.clockSec = sec; }

export function checkpoint(g, id) { g.saveCheckpoint && g.saveCheckpoint(id); }

export function trainLightsAll(g, k) { const t = g.world.trains.main; for (const key of ['coachA', 'vest1', 'coachB', 'vest2', 'cab']) t.power[key] = k; }
