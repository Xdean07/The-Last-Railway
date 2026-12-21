// Campaign runner: scene chain, canonical scene setups (for checkpoints and chapter replay), saves.
// Each scene module exports { setup(g), *run(g) }. setup() rebuilds the exact legitimate state a
// player would have on entering that scene; run() is a director generator. When run() finishes, the
// scene's guarantees become facts, a checkpoint is written if required, and the next scene starts.
import { SCENE_TABLE } from './scenes_data.js';
import { World } from '../world/world.js';
import { Actor } from '../game/actor.js';
import { writeSave, writeProgress, readProgress } from './save.js';
import * as A0 from './act0.js';
import * as A1 from './act1.js';
import * as A2 from './act2.js';
import * as A3 from './act3.js';
import * as A4 from './act4.js';
import * as A5 from './act5.js';
import * as A6 from './act6.js';
import { maraTalk, MARA_TALK_SCENES } from './mara_talk.js';

export const SCENES = Object.fromEntries(SCENE_TABLE.map(s => [s.id, s]));
const MODS = { ...A0.SCENES, ...A1.SCENES, ...A2.SCENES, ...A3.SCENES, ...A4.SCENES, ...A5.SCENES, ...A6.SCENES };

export const CHAPTERS = [
  { id: 'P01', title: "I'll Be There Soon" },
  { id: 'E01', title: 'The Empty Carriage' },
  { id: 'J01', title: 'No Scheduled Arrival' },
  { id: 'C01', title: 'The Cold Mile' },
  { id: 'L01', title: 'Between Departures' },
  { id: 'F01', title: 'The Final Junction' },
  { id: 'R01', title: 'Right on Time' },
];

const ORDER = SCENE_TABLE.map(s => s.id);
export function factsBefore(id) {
  const f = new Set();
  for (const s of SCENE_TABLE) { if (s.id === id) break; for (const x of s.guarantees) f.add(x); }
  return f;
}

// Clear all transient play state and build a fresh world.
export function resetForScene(g) {
  g.director.stopAll();
  g.crowd = 0;
  g.world = new World(g.atlas);
  g.loc = {};
  g.player = new Actor('eli', 'eli', { parent: 'world' });
  g.actors = [g.player];
  g.interactables = [];
  g.extraColliders = null; g.extraDraw = null; g.survival = null; g.onTick = null; g.sceneTick = null;
  g.locks.clear();
  const ov = g.overlay; ov.caption = null; ov.card = null; ov.panel = null; ov.choice = null; ov.phone = null; ov.prompt = null; ov.hint = null; ov.objective = null;
  g.objective = null; g.phoneOpen = false; g.phoneForced = false; g.phoneAllowed = true;
  g.cam.shot = null; g.cam.shake = 0; g.cam.lead = 0;
  g.noSprint = false; g.forceInside = null; g.flashMul = 1; g.heaterHum = 0; g.radioStatic = 0; g.holeR = null;
  g.inv = new Set(); g.flags = {};
}

export function startScene(g, id, opts = {}) {
  resetForScene(g);
  g.facts = factsBefore(id);
  if (opts.choices) g.choices = { ...opts.choices }; else g.choices = g.choices || {};
  g.mode = 'play'; g.paused = false;
  const mod = MODS[id];
  mod.setup(g);
  g.snapCamera();
  if (opts.fadeIn !== false && !mod.selfFade) { g.fade = 1; g.setFade(0, 1.6); }
  runScene(g, id);
}

function runScene(g, id) {
  g.sceneId = id;
  if (MARA_TALK_SCENES.has(id)) maraTalk(g);
  const sc = SCENES[id], mod = MODS[id];
  g.director.run('scene:' + id, mod.run(g), {
    main: true,
    onDone: () => {
      for (const f of sc.guarantees) g.facts.add(f);
      markProgress(g, id);
      if (!sc.next) return;
      if (sc.checkpoint_after) g.saveCheckpoint(sc.next);
      // a scene that begins in a new place (freshStart) is entered through its own setup, as from a checkpoint;
      // the previous scene has already faded to black
      if (MODS[sc.next].freshStart) startScene(g, sc.next, { choices: g.choices, fadeIn: false });
      else runScene(g, sc.next);
    },
  });
}

export async function markProgress(g, id) {
  const p = (await readProgress()) || {};
  const i = ORDER.indexOf(id);
  if ((p.furthest ?? -1) < i) p.furthest = i;
  if (id === 'R03') p.completed = true;
  g.progress = p;
  writeProgress(p);
}

export function installSaving(g) {
  g.saveCheckpoint = (sceneId) => {
    g.lastCheckpoint = sceneId;
    writeSave({ scene: sceneId, choices: g.choices || {}, facts: [...g.facts] });
    g.overlay.toast('Progress saved', 2);
  };
}
export { ORDER };
