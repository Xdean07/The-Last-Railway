// Full chain: title -> New journey -> P01 ... R03 -> credits -> title, in one continuous run (no scene
// jumps), stitched from the per-act golden paths with their waits kept. Records per scene: game seconds,
// wall seconds, update and frame cost, draw-list sizes, page errors, walk failures and wait timeouts, and
// keeps one screenshot per scene. If an act doesn't reach the scene the next act starts from, that is
// written into the report and the run jumps there (debug jump list) so the rest is still measured.
//
//   npm run build && node tools/play.mjs tests/chain.mjs --query=perf=10 --out=shots/chain
//
// Writes <out>/report.md, <out>/report.json, <out>/<scene>.png and every act screenshot in <out>/all/.
import fs from 'node:fs';
import path from 'node:path';
import prologue from './prologue.mjs';
import act1 from './act1.mjs';
import act2 from './act2.mjs';
import act3 from './act3.mjs';
import act4 from './act4.mjs';
import act5 from './act5.mjs';
import act6 from './act6.mjs';

const ACTS = [
  ['Prologue', prologue, 'P01', 'E01'], ['Act 1', act1, 'E01', 'J01'], ['Act 2', act2, 'J01', 'C01'], ['Act 3', act3, 'C01', 'L01'],
  ['Act 4', act4, 'L01', 'F01'], ['Act 5', act5, 'F01', 'R01'], ['Act 6', act6, 'R01', 'title'],
];
// --curious: also take the optional content, the way a curious player would (see DETOURS below)
const CURIOUS = process.argv.includes('--curious');
const SHOT_AFTER = 3; // game seconds into a scene before its screenshot is taken
// --read: a first-player readability pass. Each time a new objective (text and hints) is up and Eli is free, stand
// still and let the idle hint ladder run (hint 1 after 40 s, hint 2 after 75 s; the cold is paused meanwhile), with a
// shot at each step; and a shot of each puzzle panel the first time it opens. Written to <out>/read/ and read.json.
const READPASS = process.argv.includes('--read');

const argOut = process.argv.find((a) => a.startsWith('--out='));
const OUT = argOut ? argOut.slice(6) : 'shots/run';
const ALL = path.join(OUT, 'all');

export default async (api) => {
  fs.mkdirSync(ALL, { recursive: true });
  const t0 = Date.now();
  const perfOn = await api.eval(() => !!window.__perf);
  const scenes = new Map(); // id -> { id, wall0, wall1, errors: [], walks: [], waits: [], shot }
  const issues = [];
  let cur = null, act = null, nErr = 0;
  const where = () => api.eval(() => { const g = window.__game; return { id: g.sceneId || g.mode, simTime: g.simTime }; });
  const entry = (id) => { if (!scenes.has(id)) scenes.set(id, { id, act, wall0: Date.now(), wall1: Date.now(), enteredAt: null, errors: [], walks: [], waits: [], shot: null }); return scenes.get(id); };

  // after every api call: notice scene changes, attribute new page errors, take the scene's screenshot
  const check = async () => {
    const w = await where();
    let id = w.id;
    if (id === 'title' && scenes.size > 1) id = 'title (after)';
    const e = entry(id);
    if (cur !== id) {
      // act boundary (P->E, E->J, ...): snapshot the transient state on entry and again 5 s in, to spot leaks
      if (cur && /^[PEJCLFR]\d\d$/.test(cur) && /^[PEJCLFR]\d\d$/.test(id) && cur[0] !== id[0]) { e.leak = { from: cur, entry: await snap(), later: null }; e.leakAt = w.simTime + 5; }
      if (cur) { const prev = scenes.get(cur); prev.wall1 = Date.now(); if (!prev.shot && prev.lastActShot) prev.shot = prev.lastActShot; } cur = id; e.enteredAt ??= w.simTime; e.wall0 = Math.min(e.wall0, Date.now()); console.log(`[chain] ${act}: now in ${id} (${((Date.now() - t0) / 1000).toFixed(0)}s wall)`); }
    e.wall1 = Date.now();
    while (nErr < api.errors.length) e.errors.push(api.errors[nErr++]);
    if (e.leak && !e.leak.later && w.simTime >= e.leakAt) e.leak.later = await snap();
    if (!e.shot && w.simTime - e.enteredAt >= SHOT_AFTER) {
      e.shot = `${id.replace(/[^\w]+/g, '_')}.png`;
      await api.page.screenshot({ path: path.join(OUT, e.shot) });
    }
    await readable();
  };
  const S = () => api.state();
  // ---- --read: the idle hint ladder at each new objective, and each panel once
  const READS = [], readSeen = new Set(), panelSeen = new Set();
  const RD = path.join(OUT, 'read');
  let readBusy = false;
  const readable = async () => {
    if (!READPASS || readBusy) return;
    readBusy = true;
    try {
      const o = await api.page.evaluate(() => {
        const g = window.__game, ov = g.overlay;
        const panel = ov.panel ? (ov.panel.title || ov.panel.constructor?.name || 'panel') : null;
        if (!g.objective || g.mode !== 'play') return { panel };
        const free = g.controllable && !g.locks.size && !ov.caption && !ov.card && !ov.choice && !ov.panel && !(g.director.directed > 0) && !g.player.autoMove && !g.player.scripted;
        return { panel, free, scene: g.sceneId, text: g.objective.text, hints: g.objective.hints || [], seated: !!g.player.seated };
      });
      if (o.panel && !panelSeen.has(o.panel)) {
        panelSeen.add(o.panel); fs.mkdirSync(RD, { recursive: true });
        const f = `panel_${String(READS.length).padStart(2, '0')}_${String(o.panel).replace(/[^\w]+/g, '_').slice(0, 40)}.png`;
        await api.page.evaluate(() => window.__step(0)); await api.page.screenshot({ path: path.join(RD, f) });
        READS.push({ kind: 'panel', scene: cur, title: o.panel, shot: f });
      }
      if (!o.free) return;
      const key = o.scene + '|' + o.text + '|' + JSON.stringify(o.hints);
      if (readSeen.has(key)) return;
      readSeen.add(key); fs.mkdirSync(RD, { recursive: true });
      const n = String(READS.length).padStart(2, '0'), base = `obj_${n}_${o.scene}`;
      const rec = { kind: 'objective', scene: o.scene, text: o.text, hints: o.hints, seated: o.seated, shown: [], shots: [`${base}_0.png`], interrupted: null };
      await api.page.evaluate(() => { const g = window.__game; g.idleT = 0; g.hintLevel = 0; g.overlay.hint = null; if (g.overlay.objective) { g.overlay.objective.t = 0; g.overlay.objective.a = 1; } window.__step(0); });
      await api.page.screenshot({ path: path.join(RD, rec.shots[0]) });
      await api.page.evaluate(() => { const g = window.__game; if (g.survival && !g.__survUpd) { g.__survUpd = g.survival.update; g.survival.update = () => {}; } });
      let last = null;
      for (let t = 0; t < 80; t += 1) {
        const r = await api.page.evaluate((txt) => { window.__stepNR(60); const g = window.__game, ov = g.overlay;
          const stop = !g.objective || g.objective.text !== txt ? 'objective changed' : g.locks.size ? 'lock: ' + [...g.locks].join(',') : ov.card ? 'card' : ov.choice ? 'choice' : ov.panel ? 'panel' : null;   // a passing caption doesn't stop the ladder (nor the idle clock)
          return { hint: ov.hint?.text || null, idle: +g.idleT.toFixed(1), stop }; }, o.text);
        if (r.hint && r.hint !== last) {
          last = r.hint; const f = `${base}_${rec.shown.length + 1}.png`;
          await api.page.evaluate(() => window.__step(0)); await api.page.screenshot({ path: path.join(RD, f) });
          rec.shown.push({ at: t + 1, idle: r.idle, text: r.hint }); rec.shots.push(f);
        }
        if (r.stop) { rec.interrupted = `${r.stop} after ${t + 1} s`; break; }
        if (rec.shown.length >= Math.min(2, o.hints.length) && t >= 76) break;
      }
      await api.page.evaluate(() => { const g = window.__game; if (g.__survUpd) { g.survival.update = g.__survUpd; delete g.__survUpd; } g.idleT = 0; g.hintLevel = 0; g.overlay.hint = null; window.__step(0); });
      READS.push(rec);
      console.log(`[read] ${o.scene} "${o.text}" hints ${o.hints.length}, shown ${rec.shown.length}${rec.interrupted ? ' (' + rec.interrupted + ')' : ''}${o.seated ? ' (seated)' : ''}`);
    } finally { readBusy = false; }
  };
  // everything resetForScene() would clear, plus music and wheel mode, as plain values
  const snap = () => api.page.evaluate(() => {
    const g = window.__game, ov = g.overlay, eng = g.audio?.engine;
    const fn = (f) => (f ? String(f).replace(/\s+/g, ' ').slice(0, 70) : null);
    return {
      scene: g.sceneId, t: +g.simTime.toFixed(1), crowd: g.crowd || 0, survival: g.survival ? +g.survival.warmth.toFixed(2) : null,
      extraDraw: fn(g.extraDraw), extraColliders: g.extraColliders ? g.extraColliders.length ?? 1 : null, onTick: fn(g.onTick), sceneTick: fn(g.sceneTick),
      locks: [...g.locks], caption: ov.caption?.text?.slice(0, 40) || null, card: ov.card?.title || null, panel: ov.panel?.title || (ov.panel ? 'panel' : null), choice: !!ov.choice, phone: !!ov.phone,
      phoneForced: !!g.phoneForced, phoneAllowed: g.phoneAllowed !== false, camShot: !!g.cam.shot, noSprint: !!g.noSprint, forceInside: g.forceInside ?? null, flashMul: g.flashMul ?? 1,
      heaterHum: g.heaterHum || 0, radioStatic: g.radioStatic || 0, holeR: g.holeR ?? null, inv: [...(g.inv || [])], flags: Object.keys(g.flags || {}),
      interactables: g.interactables.map((i) => i.id), music: eng?._cueId ?? null, wheel: eng?.wheelMode ?? null, env: g.envName || null,
    };
  });
  // the act scripts' api: the same calls, watched
  const wrap = {
    ...api,
    goHomeAtOnce: !CURIOUS,   // R02's dream menu (tests/act6.mjs): the plain run says "Let's go home." at once, the curious one tells all
    step: async (n) => { await gate('step'); const r = await api.step(n); await check(); return r; },
    press: async (c, t) => { await gate('press'); const r = await api.press(c, t); await check(); return r; },
    eval: async (js) => { const r = await api.eval(js); await check(); return r; },
    // same as api.until, plus a check between chunks so the scene's screenshot lands on time in long waits
    async until(cond, max = 3600, chunk = 30) {
      await gate('until');
      let ok = false;
      for (let i = 0; i < max; i += chunk) {
        if (await api.page.evaluate(cond)) { ok = true; break; }
        await api.page.evaluate((n) => window.__stepNR(n), chunk);
        if (i % 60 === 0) await check();
      }
      await api.step(0); await check();
      if (!ok) { const st = await S(); console.log('TIMEOUT waiting for', cond.toString().slice(0, 120), JSON.stringify(st)); scenes.get(cur).waits.push({ cond: cond.toString().slice(0, 160), state: st }); }
      return ok;
    },
    // Like api.walk (same steering, same 6-tick steps), but it behaves like a player when the scene takes over:
    // it lets go of the keys when a card or a choice opens, or when a new lock holds for 2 s (a cutscene), and
    // the act carries on from there. A walk that simply can't arrive gives up after ~80 game seconds per point.
    async walk(points, max = 2400, quiet = false) {
      if (!quiet) await gate('walk');
      const r = await api.page.evaluate(async ({ points, max }) => {
        const g = window.__game, inp = g.input, keys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
        // a card the act has just dismissed can still be up for a frame or two: let it close before walking
        for (let i = 0; i < 30 && (g.overlay.card || g.overlay.choice); i += 2) window.__stepNR(2);
        const locks0 = new Set(g.locks); let held = 0;
        const release = () => { for (const k of keys) inp.virtual.delete(k); };
        for (const pt of points) {
          let ok = false;
          for (let i = 0; i < max && !ok; i += 6) {
            for (let k = 0; k < 8; k++) {
              if (g.overlay.card || g.overlay.choice) { release(); return { ok: false, why: 'card or choice opened' }; }
              held = [...g.locks].some((l) => !locks0.has(l)) ? held + 6 : 0;
              if (held >= 120) { release(); return { ok: false, why: `cutscene lock (${[...g.locks].join(',')})` }; }
              if (window.__walkStep(pt)) { ok = true; break; }
              window.__stepNR(6);
            }
            await null;
          }
          release(); window.__step(0);
          if (!ok) return { ok: false, why: 'did not arrive', pt };
        }
        window.__settle(); window.__step(0);
        return { ok: true };
      }, { points, max: Math.min(max, 600) });
      await check();
      if (!r.ok) {
        const st = await S();
        if (r.why === 'did not arrive' && quiet) return false;
        if (r.why === 'did not arrive') { console.log('WALK FAILED to', JSON.stringify(r.pt), JSON.stringify(st)); scenes.get(cur).walks.push({ points, state: st }); }
        else { console.log(`[chain] walk handed over (${r.why})`); scenes.get(cur).handovers = (scenes.get(cur).handovers || 0) + 1; }
      }
      return r.ok;
    },
    shot: async (name) => { await gate('shot'); await api.step(0); await api.page.screenshot({ path: path.join(ALL, `${name}.png`) }); scenes.get(cur).lastActShot = `all/${name}.png`; await check(); },
    tp: async (...a) => { const r = await api.tp(...a); await check(); return r; },
    face: (d) => api.face(d),
    hold: (c, o) => api.hold(c, o),
  };
  // ---- curious detours: run once per scene, at the first act step where the scene is ready for them
  const detours = [], detourRuns = [];
  let inDetour = false, detourScene = null;
  const G = (fn, ...a) => api.page.evaluate(fn, ...a);
  const sim = () => G(() => window.__game.simTime);
  // free: the exchange is over (no overlay, and no lock beyond the ones that were already held before it)
  const free = (locks0 = []) => G((l0) => { const g = window.__game; return ![...g.locks].some((l) => !l0.includes(l)) && !g.overlay.caption && !g.overlay.card && !g.overlay.choice && !g.overlay.panel; }, locks0);
  // walk to a spot, face the thing, check its prompt focuses, use it, and see the whole exchange through
  // stand may be a list of [stand, face] spots to try in turn (for someone who moves about, like Mara)
  async function visit(id, stand, face, tag = id) {
    const t0 = await sim(), note = [];
    const spots = Array.isArray(stand) ? stand : [[stand, face]];
    // someone who moves about may already be in reach (Eli seated at the desk with Mara beside him, say)
    let f = spots.length > 1 ? await G(() => window.__game.focus?.id ?? null) : null;
    if (f === id) note.push('in reach where Eli was');
    for (let si = 0; si < spots.length && f !== id; si++) {
      [stand, face] = spots[si];
      if (spots.length > 1) await wrap.walk(stand.via ? [...stand.via, stand] : [stand], 240, true); else await wrap.walk([stand]);
      await api.face(face); await api.step(6);
      f = await G(() => window.__game.focus?.id ?? null);
      if (f === id) { if (si) note.push(`focused from spot ${si + 1} of ${spots.length}`); break; }
      if (spots.length > 1 && si < spots.length - 1) continue;
      if (spots.length > 1) [stand, face] = spots[0];
      // a player would shuffle a step: try a few nudges before calling it a prompt that won't focus
      for (const [dx, dy] of [[0, -4], [0, 4], [-4, 0], [4, 0], [0, -8], [0, 8]]) {
        await wrap.walk([{ ...stand, x: stand.x + dx, y: stand.y + dy, tol: 1.5 }], spots.length > 1 ? 120 : 600, spots.length > 1); await api.face(face); await api.step(6);
        f = await G(() => window.__game.focus?.id ?? null); if (f === id) { note.push(`focused after a nudge (${dx}, ${dy})${si ? ` from spot ${si + 1}` : ''}`); break; }
      }
    }
    if (f !== id) {
      const st = await S(); note.push(`prompt did not focus (focus: ${f})`);
      detourRuns.push({ scene: detourScene, id, s: (await sim()) - t0, ok: false, note: note.join('; '), state: st });
      await api.page.screenshot({ path: path.join(ALL, `detour_${tag}_nofocus.png`) });
      return;
    }
    await api.step(0); await api.page.screenshot({ path: path.join(ALL, `detour_${tag}_0prompt.png`) });
    const locks0 = await G(() => [...window.__game.locks]);
    await api.press('KeyE'); await api.step(20);
    let shot = false, chose = null, capShot = false, overlap = false;
    for (let i = 0; i < 200; i++) {
      const o = await G(() => { const g = window.__game, c = g.overlay.choice, cap = g.overlay.caption;
        return { card: !!g.overlay.card, choice: !!c, cap: !!cap, capText: cap ? `${cap.speaker || ''}: ${cap.text || ''}`.slice(0, 80) : null, first: c ? String((c.options || c.items || [])[0] ?? '') : null }; });
      if (o.choice && o.cap && !overlap) { overlap = true; note.push(`caption over the choice menu ("${o.capText}")`); await api.page.screenshot({ path: path.join(ALL, `detour_${tag}_overlap.png`) }); }
      if (!shot && (o.card || o.cap || o.choice)) { await api.step(30); await api.page.screenshot({ path: path.join(ALL, `detour_${tag}_1during.png`) }); shot = true; continue; }
      if (o.choice) { chose = o.first; note.push(chose ? `chose "${chose}"` : 'choice: first option'); await api.press('KeyE'); continue; }
      if (chose !== null && o.cap && !capShot) { await api.step(20); await api.page.screenshot({ path: path.join(ALL, `detour_${tag}_2talk.png`) }); capShot = true; continue; }
      if (o.card) { await api.press('KeyE'); continue; }   // the reading time is added in the Length section
      if (await free(locks0)) { await api.step(20); if (await free(locks0)) break; }   // a line can follow a card a moment later
      await api.step(30);
    }
    await check();
    if (cur !== detourScene) note.push(`the scene moved on to ${cur}`);
    detourRuns.push({ scene: detourScene, id, s: (await sim()) - t0, ok: true, note: note.join('; ') });
  }
  if (CURIOUS) {
    const aisle = (x, y, face) => ({ stand: { parent: 'main', x, y }, face });
    // P03: stand up, talk to all four passengers along the aisle, sit back down (from tests/p03talk.mjs)
    detours.push({ scene: 'P03', ready: () => true, async run() {
      await api.step(120); await wrap.until(() => window.__game.focus?.id === 'stand', 300); await api.press('KeyE'); await api.step(10);
      await wrap.walk([{ parent: 'main', x: 120, y: 36 }]);
      for (const [id, x, y, face] of [['talk.p3', 185, 36, 'up'], ['talk.p4', 168, 38, 'down'], ['talk.p2', 50, 38, 'down'], ['talk.p5', 225, 38, 'down']]) await visit(id, aisle(x, y).stand, face);
      await wrap.walk([{ parent: 'main', x: 107, y: 34, tol: 1 }]); await api.face('up');
      await wrap.until(() => window.__game.focus?.id === 'stand', 200); await api.press('KeyE'); await api.step(10);
    } });
    // E01: once standing, every empty seat's find
    detours.push({ scene: 'E01', ready: () => G(() => { const g = window.__game; return !g.player.seated && !g.locks.size; }), async run() {
      for (const [id, x, y, face] of [['empty185', 185, 34, 'up'], ['empty168', 168, 40, 'down'], ['empty225', 225, 38, 'down'], ['empty48', 48, 38, 'down']]) await visit(id, aisle(x, y).stand, face);
    } });
    // J01: once the clock moment is over, the payphone, the tally marks, the umbrella, the clock and the notice case
    detours.push({ scene: 'J01', ready: () => G(() => { const g = window.__game; return !g.locks.size && !!g.objective?.text?.startsWith('Look around'); }), async run() {
      const x0 = await G(() => window.__game.loc.ashfield.x0 + 100);   // buildAshfield's own x0
      // the payphone and the notice case face the platform: Eli stands in front of each, facing up
      await wrap.walk([{ x: x0 + 440, y: 100 }, { x: x0 + 450, y: 190 }]);
      await visit('af.phone', { x: x0 + 432, y: 190 }, 'up');
      await visit('af.tallies', { x: x0 + 414, y: 200 }, 'left');   // the marks on the house wall, from its payphone end (tests/tallies.mjs)
      await visit('af.umbrella', { x: x0 + 655, y: 197 }, 'up');
      await visit('af.clock', { x: x0 + 720, y: 186 }, 'up');
      await visit('af.notice', { x: x0 + 790, y: 190 }, 'up');
      // back out past the canopy pillars (x0+485 + 96n, y 146..152) before act2.mjs walks on to x0+1076, 150:
      // walk() closes the y gap first, then runs level at y 150 into whichever pillar is in the way
      await wrap.walk([{ x: x0 + 800, y: 120 }, { x: x0 + 1000, y: 120 }]);
    } });
    // Talk to Mara (src/story/mara_talk.js): each topic as it unlocks. The menu lists the open topics in order
    // and the chain takes the first, so: nell, watch, halewood, grandpa and howlong in J03/C01, scared in C04 once
    // the heater is fixed, lamp in L03/L04, then words and fenwick (after Fenwick is passed) in L05/F01/F02.
    const maraReady = () => G(() => { const g = window.__game, it = g.interactables.find((i) => i.id === 'mara.chat');
      return !!it && it.enabled(g) && !g.overlay.caption && !g.overlay.choice; });
    const talks = () => G(() => (window.__game.choices.maraTalks || []).length);
    const maraStop = (scenes, upto) => detours.push({ scenes, scene: scenes.join('/'), only: 'walk', ready: maraReady, async run() {
      const home = await G(() => { const p = window.__game.player; return { parent: p.parent, x: p.x, y: p.y, dir: p.dir }; });
      for (let i = 0; i < 6 && (await talks()) < upto && (await maraReady()); i++) {
        const m = await G(() => { const a = window.__game.actors.find((q) => q.id === 'mara'); return { parent: a.parent, x: a.x, y: a.y }; });
        const n = await talks(), tag = `mara.chat_${detourScene}_${n + 1}`;
        if (m.parent === 'world') {
          const at = (dx, dy) => ({ x: m.x + dx, y: m.y + dy });
          await visit('mara.chat', [[at(0, 14), 'up'], [at(0, -14), 'down'], [at(-14, 0), 'right'], [at(14, 0), 'left']], null, tag);
        } else {
          // aboard: along the aisle (y 36) first, so the walk goes through the doorways between rooms
          const p = await G(() => { const q = window.__game.player; return { x: q.x, y: q.y }; });
          const via = [{ parent: m.parent, x: p.x, y: 36 }, { parent: m.parent, x: m.x, y: 36 }];
          const at = (dx, dy) => ({ parent: m.parent, x: m.x + dx, y: m.y + dy, via });
          await visit('mara.chat', [[{ ...at(0, 0), y: 36 }, m.y < 36 ? 'up' : 'down'], [at(-14, 0), 'right'], [at(14, 0), 'left'], [at(0, 14), 'up'], [at(0, -14), 'down']], null, tag);
        }
        if ((await talks()) === n) break;   // nothing was had: don't keep trying here
      }
      // back to where the act left Eli, so its next walk starts where it expects
      if (home.parent !== 'world') await wrap.walk([{ parent: home.parent, x: (await G(() => window.__game.player.x)), y: 36 }, { parent: home.parent, x: home.x, y: 36 }, { parent: home.parent, x: home.x, y: home.y }]);
      else await wrap.walk([{ x: home.x, y: home.y }]);
      await api.face(home.dir);
      return (await talks()) >= upto;   // not there yet: try again at a later walk in these scenes
    } });
    // E03: once Eli has the train to stop, the driver's log (a card and a line) and the driver's cap (tests/cablog.mjs)
    detours.push({ scene: 'E03', only: 'walk', ready: () => G(() => { const g = window.__game; return !g.locks.size && g.objective?.text === 'Stop the train' && g.player.parent === 'main'; }), async run() {
      const home = await G(() => { const p = window.__game.player; return { x: p.x, y: p.y, dir: p.dir }; });
      await wrap.walk([{ parent: 'main', x: home.x, y: 36 }, { parent: 'main', x: 724, y: 36 }]);
      await visit('cab.log', { parent: 'main', x: 732, y: 30 }, 'up');
      await visit('cab.cap', { parent: 'main', x: 716, y: 30 }, 'up');
      await wrap.walk([{ parent: 'main', x: 724, y: 36 }, { parent: 'main', x: home.x, y: 36 }, { parent: 'main', x: home.x, y: home.y }]); await api.face(home.dir);
    } });
    // C04: tea from the galley flask, once the heater is back and before Eli talks to Mara (tests/c04tea.mjs)
    detours.push({ scene: 'C04', only: 'walk', ready: () => G(() => { const g = window.__game, it = g.interactables.find((i) => i.id === 'tea');
      return !!it && it.enabled(g) && !g.locks.size && g.player.parent === 'main' && !g.player.seated; }), async run() {
      const home = await G(() => { const p = window.__game.player; return { x: p.x, y: p.y, dir: p.dir }; });
      const T = await G(() => { const i = window.__game.interactables.find((q) => q.id === 'tea'); return { x: i.x, y: i.y }; });
      await wrap.walk([{ parent: 'main', x: home.x, y: 36 }, { parent: 'main', x: T.x, y: 36 }]);
      await visit('tea', { parent: 'main', x: T.x, y: T.y + 12 }, 'up');
      await wrap.walk([{ parent: 'main', x: T.x, y: 36 }, { parent: 'main', x: home.x, y: 36 }, { parent: 'main', x: home.x, y: home.y }]); await api.face(home.dir);
    } });
    // C02: the water-tower lookout, once Eli is out in the yard (tests/tower.mjs). The tower is off the act's
    // routes and act3.mjs teleports between the puzzle's stations, so this goes there and back the same way.
    detours.push({ scene: 'C02', only: 'walk', ready: () => G(() => { const g = window.__game, it = g.interactables.find((i) => i.id === 'ny.tower');
      return !!it && g.player.parent === 'world' && !g.locks.size && (!it.enabled || it.enabled(g)); }), async run() {
      const home = await G(() => { const p = window.__game.player; return { x: p.x, y: p.y, dir: p.dir }; });
      const T = await G(() => { const i = window.__game.interactables.find((q) => q.id === 'ny.tower'); return { x: i.x, y: i.y }; });
      await api.tp(T.x, T.y + 10); await api.step(60);   // let the camera catch up, so the prompt shot shows the tower
      await visit('ny.tower', { x: T.x, y: T.y + 10 }, 'up');
      await api.tp(home.x, home.y, 'world', home.dir); await api.step(2);
    } });
    maraStop(['J03', 'C01'], 5);      // nell, watch, halewood, grandpa, howlong
    maraStop(['C04'], 6);             // scared
    maraStop(['L03', 'L04'], 7);      // lamp
    maraStop(['L05', 'F01', 'F02'], 9);   // words, fenwick
    // R02: before finding Grandpa, the three passengers on the platform (once they have stopped walking)
    detours.push({ scene: 'R02', ready: () => G(() => window.__game.player.parent === 'world'), async run() {
      await wrap.until(() => { const g = window.__game; return !g.locks.size && ['ld.p2', 'ld.p3', 'ld.p4'].every((id) => { const it = g.interactables.find((i) => i.id === id); return it && (!it.enabled || it.enabled(g)); }); }, 1800);
      for (const id of ['p2', 'p4', 'p3']) {
        const a = await G((id) => { const x = window.__game.actors.find((q) => q.id === id); return x && { x: x.x, y: x.y }; }, id);
        if (!a) { detourRuns.push({ scene: detourScene, id: 'ld.' + id, s: 0, ok: false, note: 'actor not on the platform' }); continue; }
        await visit('ld.' + id, { x: a.x, y: a.y + 14 }, 'up');
      }
    } });
  }
  // from: which act step is about to run. A detour with `only: 'walk'` waits for the start of an act walk, so
  // it never lands between an act's walk and the press that walk set up.
  async function gate(from) {
    if (inDetour || !detours.length) return;
    const id = await G(() => window.__game.sceneId);
    const d = detours.find((x) => (x.scenes ? x.scenes.includes(id) : x.scene === id) && !x.done && (!x.only || x.only === from));
    if (!d || !(await d.ready())) return;
    d.done = true; inDetour = true; detourScene = id; d.scene = id;
    const t0 = await sim();
    console.log(`[chain] detour in ${id}`);
    try { if ((await d.run()) === false && (d.tries = (d.tries || 0) + 1) < 3) d.done = false; } catch (e) { issues.push({ act, what: `detour in ${id} failed: ${e.message}`, state: await S() }); }
    inDetour = false;
    d.s = (d.s || 0) + (await sim()) - t0;
    console.log(`[chain] detour in ${id} done, ${d.s.toFixed(0)} game s`);
  }

  // ---- length probes: every caption, card and panel shown, every interactable added and used, per scene
  await api.page.evaluate(() => {
    const g = window.__game, L = window.__len = {};
    const B = () => { const k = g.sceneId || g.mode; return L[k] || (L[k] = { captions: [], cards: [], panels: [], seen: {}, used: {} }); };
    const said = window.__said = new Set();
    const say = g.say; g.say = function* (speaker, text, opts) { B().captions.push([speaker || '', String(text).length]); said.add(String(text)); return yield* say.call(this, speaker, text, opts); };
    const ov = g.overlay; let card = ov.card, panel = ov.panel;
    Object.defineProperty(ov, 'card', { configurable: true, get: () => card, set: (v) => { if (v && v !== card) B().cards.push([v.title || '', (v.body || []).join(' ').length]); card = v; } });
    Object.defineProperty(ov, 'panel', { configurable: true, get: () => panel, set: (v) => { if (v && v !== panel) B().panels.push(v.title || v.constructor?.name || 'panel'); panel = v; } });
    const add = g.addInteract.bind(g);
    g.addInteract = (it) => {
      let label = it.label; try { if (typeof label === 'function') label = label(g); } catch (e) { label = '?'; }
      const b = B(); if (!b.seen[it.id]) b.seen[it.id] = String(label ?? it.id);
      if (typeof it.act === 'function' && !it.act.__len) { const a = it.act; it.act = function (...x) { B().used[it.id] = 1; window.__lenUsed[it.id] = 1; return a.apply(this, x); }; it.act.__len = true; }
      return add(it);
    };
    window.__lenUsed = {};
  });

  // ---- title -> New journey
  act = 'Title';
  await wrap.step(90);
  await wrap.press('KeyE'); await wrap.step(6);
  await api.eval(() => { const m = window.__game.overlay.menu; m.index = m.items.findIndex((i) => i.label === 'New journey'); });
  await wrap.press('KeyE'); await wrap.step(2);

  for (const [name, fn, from, to] of ACTS) {
    act = name;
    const w = await where();
    if (w.id !== from) {
      issues.push({ act: name, what: `expected to start in ${from}, was in ${w.id}; jumped to ${from}`, state: await S() });
      try { await jump(api, from); } catch (e) { issues.push({ act: name, what: `jump to ${from} failed: ${e.message}`, state: await S() }); }
      await check();
    }
    const a0 = Date.now();
    try { await fn(wrap); } catch (e) { issues.push({ act: name, what: `script error: ${e.message}`, state: await S() }); }
    const end = (await where()).id;
    console.log(`[chain] ${name} finished in ${((Date.now() - a0) / 1000).toFixed(0)}s wall, now in ${end}`);
    if (end !== to) issues.push({ act: name, what: `ended in ${end}, expected ${to}`, state: await S() });
  }
  await wrap.step(60);
  if (scenes.get(cur) && !scenes.get(cur).shot) { const e = scenes.get(cur); e.shot = `${cur.replace(/[^\w]+/g, '_')}.png`; await api.page.screenshot({ path: path.join(OUT, e.shot) }); }

  // ---- report
  const perf = perfOn ? await api.eval(() => {
    const st = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); const sum = a.reduce((x, y) => x + y, 0); return { n: a.length, mean: sum / a.length, p95: s[Math.min(s.length - 1, Math.floor(s.length * 0.95))], max: s[s.length - 1] }; };
    const out = {};
    for (const [k, b] of Object.entries(window.__perf)) out[k] = { ticks: b.ticks, upd: st(b.upd), frame: st(b.frame), rjs: st(b.rjs), rgl: st(b.rgl), sprites: st(b.sprites), lights: st(b.lights), occ: st(b.occ), fx: st(b.fx) };
    return out;
  }) : {};
  const total = (Date.now() - t0) / 1000;
  const rows = [...scenes.values()].map((e) => ({ ...e, wall: (e.wall1 - e.wall0) / 1000, perf: perf[e.id] || null }));
  const len = await api.eval(() => ({ scenes: window.__len, used: window.__lenUsed }));
  const farLamp = await G(() => ({ choice: !!window.__game.choices.farLamp, line: !!window.__said && [...window.__said].some((t) => t.startsWith('Even the one out past the yard')) }));
  if (CURIOUS) console.log(`[chain] far lamp: choice ${farLamp.choice}, F01 line ${farLamp.line ? 'played' : 'NOT played'}`);
  // L05 -> R02: the nurse Eli woke at Fenwick dreams of it (the curious run talks to her in R02)
  const nurse = await G(() => ({ woken: !!window.__game.choices.nurseWoken, line: !!window.__said && [...window.__said].some((t) => t.startsWith('Strangest thing. I dreamed somebody knocked')) }));
  const maraTalks = await G(() => [...(window.__game.choices.maraTalks || [])]);
  const toldGrandpa = await G(() => [...(window.__game.choices.toldGrandpa || [])]);
  console.log(`[chain] R02 told Grandpa (${toldGrandpa.length}): ${toldGrandpa.join(', ') || 'nothing, went home'}`);
  if (CURIOUS) console.log(`[chain] nurse woken ${nurse.woken}, R02 dream line ${nurse.line ? 'played' : 'NOT played'}; Mara talks (${maraTalks.length}): ${maraTalks.join(', ')}`);
  const detourInfo = { curious: CURIOUS, farLamp, nurse, maraTalks, toldGrandpa, detours: detours.map((d) => ({ scene: d.scene, done: !!d.done, s: d.s ?? null })), visits: detourRuns };
  if (READPASS) fs.writeFileSync(path.join(OUT, 'read.json'), JSON.stringify(READS, null, 1));
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ total, issues, scenes: rows, perf, len, detourInfo }, null, 1));
  fs.writeFileSync(path.join(OUT, 'report.md'), report(rows, issues, total, perfOn) + '\n' + lengthReport(rows, len, detourInfo) + '\n' + leakReport(rows));
  const bad = issues.length + rows.reduce((n, r) => n + r.errors.length + r.walks.length + r.waits.length, 0);
  console.log(`[chain] ${rows.length} scenes, ${issues.length} chain issues, ${bad} problems in all, ${total.toFixed(0)}s wall`);
};

// jump to a scene through the debug jump list (only when the chain broke)
async function jump(api, id) {
  await api.page.evaluate((id) => {
    const g = window.__game; g.allowDebug = true; g.mode = 'play'; g.debugMenu();
    const m = g.overlay.menu, it = m.items.find((i) => i.label.startsWith(`Jump: ${id} `)); it.act();
  }, id);
  await api.step(30);
}

const f1 = (v) => (v == null ? '-' : v.toFixed(1));
const f2 = (v) => (v == null ? '-' : v.toFixed(2));
const f0 = (v) => (v == null ? '-' : Math.round(v));
export function report(rows, issues, total, perfOn) {
  const L = [];
  L.push('# Full chain playthrough', '');
  L.push(`One continuous run from the title through New journey, P01 to R03, the credits and back to the title, stitched from tests/prologue.mjs and tests/act1-6.mjs with their waits. Total wall time ${(total / 60).toFixed(1)} min.`, '');
  const probs = rows.reduce((n, r) => n + r.errors.length + r.walks.length + r.waits.length, 0);
  L.push(`**Result:** ${issues.length ? `${issues.length} chain break(s)` : 'no chain breaks'}, ${rows.reduce((n, r) => n + r.errors.length, 0)} page errors, ${rows.reduce((n, r) => n + r.walks.length, 0)} walk failures, ${rows.reduce((n, r) => n + r.waits.length, 0)} wait timeouts (${probs + issues.length} problems in all).`, '');
  if (perfOn) {
    L.push('Timings come from `?perf=10` (SwiftShader in headless Chrome, 960x540, one CPU core class machine), so absolute numbers are far slower than a real GPU. **update** is every simulation tick. **frame** is update plus a render, sampled every 10th tick. **render JS** is the JS side of `g.render` (draw-list building and GL calls), the part that also costs on real hardware. **render+GL** adds a 1-pixel readback, so it includes SwiftShader rasterising the frame. Draw-list sizes are what the renderer drew after culling, mean / max.', '');
  }
  L.push('| Scene | Entered during | Game s | Wall s | update mean / p95 ms | frame mean / p95 ms | render JS mean / p95 | render+GL mean / p95 | sprites | lights | occluders | fx | Problems |');
  L.push('|---|---|---:|---:|---|---|---|---|---|---|---|---|---|');
  for (const r of rows) {
    const p = r.perf, pr = [r.errors.length && `${r.errors.length} errors`, r.walks.length && `${r.walks.length} walk`, r.waits.length && `${r.waits.length} wait`].filter(Boolean).join(', ') || 'none';
    const ho = r.handovers ? ` (${r.handovers} walk handed over to the scene)` : '';
    const mm = (s, f = f1) => (s ? `${f(s.mean)} / ${f(s.p95)}` : '-');
    const ds = (s) => (s ? `${f0(s.mean)} / ${f0(s.max)}` : '-');
    L.push(`| ${r.id} | ${r.act} | ${p ? (p.ticks / 60).toFixed(0) : '-'} | ${r.wall.toFixed(0)} | ${mm(p?.upd, f2)} | ${mm(p?.frame)} | ${mm(p?.rjs)} | ${mm(p?.rgl)} | ${ds(p?.sprites)} | ${ds(p?.lights)} | ${ds(p?.occ)} | ${ds(p?.fx)} | ${pr}${ho} |`);
  }
  L.push('');
  if (issues.length) {
    L.push('## Chain breaks', '');
    for (const i of issues) L.push(`- **${i.act}**: ${i.what}`, '', '  ```json', '  ' + JSON.stringify(i.state), '  ```');
    L.push('');
  }
  const det = rows.filter((r) => r.errors.length || r.walks.length || r.waits.length);
  if (det.length) {
    L.push('## Problems by scene', '');
    for (const r of det) {
      L.push(`### ${r.id}`, '');
      for (const e of r.errors) L.push(`- page error: \`${e.slice(0, 300)}\``);
      for (const w of r.walks) L.push(`- walk failed to \`${JSON.stringify(w.points)}\``, '', '  ```json', '  ' + JSON.stringify(w.state), '  ```');
      for (const w of r.waits) L.push(`- wait timed out: \`${w.cond}\``, '', '  ```json', '  ' + JSON.stringify(w.state), '  ```');
      L.push('');
    }
  }
  L.push('## Screenshots', '', `One per scene, at the first check at least ${SHOT_AFTER} game seconds in (checks fall between script steps, so after a long walk it can be later). For a scene the script passes through faster, it is the act script's last screenshot in that scene. Every screenshot the act scripts take is in all/.`, '');
  for (const r of rows) if (r.shot) L.push(`### ${r.id}`, '', `![${r.id}](${r.shot})`, '');
  return L.join('\n');
}

// ---- Length: scripted game time per act, and an estimate of real play time.
// The golden path already contains every blocking caption at the auto-advance pace (on by default; the script
// never skips them), so captions are shown for reference but not added again. Added on top:
//   cards: the script closes them at once; a player reads them at the caption pace, max(1.6, chars/15 + 0.8) s
//   panels (puzzles, maps, logs, desks): a modest 15 s each to look and think
//   optional interactables (added in the scene, never used anywhere in the run): 8 s each to walk over and look
export const READ = (chars) => Math.max(1.6, chars / 15 + 0.8);
export const PANEL_S = 15, EXPLORE_S = 8;
// the end credits are a panel the script speeds through (it holds interact: 4x); a player watches 62 s of scroll
const CREDITS_EXTRA = 62 * (1 - 1 / 4);
const ACT_OF = { P: 'Prologue', E: 'Act 1', J: 'Act 2', C: 'Act 3', L: 'Act 4', F: 'Act 5', R: 'Act 6' };
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
export function lengthReport(rows, len, detourInfo = null) {
  const L = ['## Length', ''];
  if (detourInfo?.curious) L.push('**This is a curious-player run** (`--curious`): the scripted times below include the optional detours listed at the end of this section, measured.', '');
  L.push(`Scripted game time is what the golden path takes in game seconds. It already includes every blocking caption at the default auto-advance pace (\`max(1.6, chars / 15 + 0.8)\` s plus a 0.25 s gap, from \`Game.say\`), so captions are listed for reference and not added again. The estimate adds what the script skips: reading each card at the same pace (the script closes cards at once), ${PANEL_S} s for each panel (puzzle, map, log, desk), the ${CREDITS_EXTRA.toFixed(1)} s of end credits the script skips by holding interact (4x), and ${EXPLORE_S} s for each optional interactable (never used anywhere in the run; counted once per act, in the scene where it first appears). It doesn't add time for wrong puzzle answers, getting lost, or pausing.`, '');
  const sc = len?.scenes || {}, used = len?.used || {};
  const per = [], counted = new Set(); // an optional interactable counts once per act, where it first appears
  for (const r of rows) {
    const k = r.id; if (!/^[PEJCLFR]\d\d$/.test(k)) continue;
    const b = sc[k] || { captions: [], cards: [], panels: [], seen: {} };
    const game = r.perf ? r.perf.ticks / 60 : 0;
    const capS = b.captions.reduce((t, [, n]) => t + READ(n) + 0.25, 0);
    const cardS = b.cards.reduce((t, [, n]) => t + READ(n), 0);
    const optional = Object.entries(b.seen).filter(([id]) => !used[id] && !counted.has(k[0] + id));
    for (const [id] of optional) counted.add(k[0] + id);
    const nCred = b.panels.filter((t) => t === 'CREDITS').length;
    const est = game + cardS + (b.panels.length - nCred) * PANEL_S + nCred * CREDITS_EXTRA + optional.length * EXPLORE_S;
    per.push({ k, act: ACT_OF[k[0]], game, caps: b.captions.length, capS, cards: b.cards.length, cardS, panels: b.panels, optional, est, clean: !r.waits.length && !r.walks.length });
  }
  L.push('### Per act', '', '| Act | Scripted game time | Estimated play time |', '|---|---:|---:|');
  let tg = 0, te = 0;
  for (const a of Object.values(ACT_OF)) {
    const ps = per.filter((p) => p.act === a); if (!ps.length) continue;
    const g = ps.reduce((t, p) => t + p.game, 0), e = ps.reduce((t, p) => t + p.est, 0); tg += g; te += e;
    L.push(`| ${a} (${ps.map((p) => p.k).join(', ')}) | ${mmss(g)} | ${mmss(e)} |`);
  }
  L.push(`| **Whole game** | **${mmss(tg)}** | **${mmss(te)}** |`, '');
  L.push('### Per scene', '', '| Scene | Scripted | Captions (count, reading s, already in scripted) | Cards (count, +reading s) | Panels (+15 s each; credits +46.5 s) | Optional interactables (+8 s each) | Estimate |', '|---|---:|---|---|---|---|---:|');
  for (const p of per) {
    L.push(`| ${p.k}${p.clean ? '' : ' (script stalled here: time inflated, see above)'} | ${mmss(p.game)} | ${p.caps}, ${p.capS.toFixed(0)} s | ${p.cards}, +${p.cardS.toFixed(0)} s | ${p.panels.length ? p.panels.join('; ') : '-'} | ${p.optional.length ? p.optional.map(([id, l]) => `${l} (\`${id}\`)`).join('; ') : '-'} | ${mmss(p.est)} |`);
  }
  L.push('');
  if (detourInfo?.curious) {
    L.push('### Optional content, measured', '', 'Game seconds for each optional thing the curious run took, from walking over to it to the end of the exchange (cards closed at once; their reading time is in the estimate above).', '');
    L.push('| Scene | Detour total | Item | Game s | Result |', '|---|---:|---|---:|---|');
    for (const d of detourInfo.detours) {
      const vs = detourInfo.visits.filter((v) => v.scene === d.scene);
      if (!vs.length) { L.push(`| ${d.scene} | ${d.done ? mmss(d.s || 0) : 'not run'} | - | - | - |`); continue; }
      vs.forEach((v, i) => L.push(`| ${i ? '' : d.scene} | ${i ? '' : mmss(d.s || 0)} | \`${v.id}\` | ${v.s.toFixed(0)} | ${v.ok ? 'ok' : '**' + v.note + '**'}${v.ok && v.note ? ' (' + v.note + ')' : ''} |`));
    }
    const tot = detourInfo.detours.reduce((t, d) => t + (d.s || 0), 0);
    L.push('', `All optional detours together: **${mmss(tot)}** of game time.`, '');
  }
  return L.join('\n');
}

// ---- Act hand-overs: transient state that is not at resetForScene()'s defaults 5 s into each act's first
// scene (entry values in report.json). Some of it is the new scene's own doing; the report says which.
const DEFAULTS = { crowd: 0, survival: null, extraDraw: null, extraColliders: null, onTick: null, locks: [], caption: null, card: null, panel: null, choice: false, phone: false, phoneForced: false, phoneAllowed: true, camShot: false, noSprint: false, forceInside: null, flashMul: 1, heaterHum: 0, radioStatic: 0, holeR: null, inv: [], flags: [] };
export function leakReport(rows) {
  const L = ['## Act hand-overs', '', 'Each act\'s first scene, 5 game seconds after the hand-over: every value that differs from what `resetForScene()` sets on a checkpoint start, plus the scene tick, music cue, wheel mode and interactables. Entry values are in report.json.', ''];
  for (const r of rows) {
    if (!r.leak) continue;
    const v = r.leak.later || r.leak.entry, d = [];
    for (const [k, def] of Object.entries(DEFAULTS)) if (JSON.stringify(v[k]) !== JSON.stringify(def)) d.push(`${k}: \`${JSON.stringify(v[k])}\``);
    L.push(`### ${r.leak.from} → ${r.id}`, '');
    L.push(`- non-default: ${d.length ? d.join('; ') : 'none'}`);
    L.push(`- sceneTick: \`${v.sceneTick ?? 'null'}\``, `- music \`${v.music}\`, wheel mode \`${v.wheel}\`, env \`${v.env}\``, `- interactables: ${v.interactables.length ? v.interactables.map((i) => `\`${i}\``).join(', ') : 'none'}`, '');
  }
  return L.join('\n');
}
