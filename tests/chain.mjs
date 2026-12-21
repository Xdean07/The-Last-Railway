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
// Stitching: where a checkpoint start and the run-through leave the player in different places, a short
// walk joins one act's last step to the next act's first. This is test glue, not a game workaround: J01's
// setup puts the player at the vestibule (688, 52) on a checkpoint start, but arriving from act 1 they are
// still at the cab desk (784, 31), and act 2's first diagonal walk to (688, 60) catches the corridor corner.
// A player just walks along the corridor first, so the chain does too.
const BRIDGES = {
  'Act 2': [{ parent: 'main', x: 784, y: 36 }, { parent: 'main', x: 688, y: 36 }],
};
const SHOT_AFTER = 3; // game seconds into a scene before its screenshot is taken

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
    if (cur !== id) { if (cur) { const prev = scenes.get(cur); prev.wall1 = Date.now(); if (!prev.shot && prev.lastActShot) prev.shot = prev.lastActShot; } cur = id; e.enteredAt ??= w.simTime; e.wall0 = Math.min(e.wall0, Date.now()); console.log(`[chain] ${act}: now in ${id} (${((Date.now() - t0) / 1000).toFixed(0)}s wall)`); }
    e.wall1 = Date.now();
    while (nErr < api.errors.length) e.errors.push(api.errors[nErr++]);
    if (!e.shot && w.simTime - e.enteredAt >= SHOT_AFTER) {
      e.shot = `${id.replace(/[^\w]+/g, '_')}.png`;
      await api.page.screenshot({ path: path.join(OUT, e.shot) });
    }
  };
  const S = () => api.state();
  // the act scripts' api: the same calls, watched
  const wrap = {
    ...api,
    step: async (n) => { const r = await api.step(n); await check(); return r; },
    press: async (c, t) => { const r = await api.press(c, t); await check(); return r; },
    eval: async (js) => { const r = await api.eval(js); await check(); return r; },
    // same as api.until, plus a check between chunks so the scene's screenshot lands on time in long waits
    async until(cond, max = 3600, chunk = 30) {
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
    // a walk that can't arrive gives up after ~80 game seconds per point instead of ~5 minutes
    async walk(points, max = 2400) {
      const ok = await api.walk(points, Math.min(max, 600)); await check();
      if (!ok) { const st = await S(); scenes.get(cur).walks.push({ points, state: st }); }
      return ok;
    },
    shot: async (name) => { await api.step(0); await api.page.screenshot({ path: path.join(ALL, `${name}.png`) }); scenes.get(cur).lastActShot = `all/${name}.png`; await check(); },
    tp: async (...a) => { const r = await api.tp(...a); await check(); return r; },
    face: (d) => api.face(d),
    hold: (c, o) => api.hold(c, o),
  };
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
    if (BRIDGES[name]) { const ok = await wrap.walk(BRIDGES[name]); console.log(`[chain] bridge into ${name}: ${ok ? 'ok' : 'FAILED'}`); }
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
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ total, issues, scenes: rows, perf }, null, 1));
  fs.writeFileSync(path.join(OUT, 'report.md'), report(rows, issues, total, perfOn));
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
  L.push(`One continuous run from the title through New journey, P01 to R03, the credits and back to the title, stitched from tests/prologue.mjs and tests/act1-6.mjs with their waits, plus one bridging walk into act 2 (see tests/chain.mjs, BRIDGES). Total wall time ${(total / 60).toFixed(1)} min.`, '');
  const probs = rows.reduce((n, r) => n + r.errors.length + r.walks.length + r.waits.length, 0);
  L.push(`**Result:** ${issues.length ? `${issues.length} chain break(s)` : 'no chain breaks'}, ${rows.reduce((n, r) => n + r.errors.length, 0)} page errors, ${rows.reduce((n, r) => n + r.walks.length, 0)} walk failures, ${rows.reduce((n, r) => n + r.waits.length, 0)} wait timeouts (${probs + issues.length} problems in all).`, '');
  if (perfOn) {
    L.push('Timings come from `?perf=10` (SwiftShader in headless Chrome, 960x540, one CPU core class machine), so absolute numbers are far slower than a real GPU. **update** is every simulation tick. **frame** is update plus a render, sampled every 10th tick. **render JS** is the JS side of `g.render` (draw-list building and GL calls), the part that also costs on real hardware. **render+GL** adds a 1-pixel readback, so it includes SwiftShader rasterising the frame. Draw-list sizes are what the renderer drew after culling, mean / max.', '');
  }
  L.push('| Scene | Entered during | Game s | Wall s | update mean / p95 ms | frame mean / p95 ms | render JS mean / p95 | render+GL mean / p95 | sprites | lights | occluders | fx | Problems |');
  L.push('|---|---|---:|---:|---|---|---|---|---|---|---|---|---|');
  for (const r of rows) {
    const p = r.perf, pr = [r.errors.length && `${r.errors.length} errors`, r.walks.length && `${r.walks.length} walk`, r.waits.length && `${r.waits.length} wait`].filter(Boolean).join(', ') || 'none';
    const mm = (s, f = f1) => (s ? `${f(s.mean)} / ${f(s.p95)}` : '-');
    const ds = (s) => (s ? `${f0(s.mean)} / ${f0(s.max)}` : '-');
    L.push(`| ${r.id} | ${r.act} | ${p ? (p.ticks / 60).toFixed(0) : '-'} | ${r.wall.toFixed(0)} | ${mm(p?.upd, f2)} | ${mm(p?.frame)} | ${mm(p?.rjs)} | ${mm(p?.rgl)} | ${ds(p?.sprites)} | ${ds(p?.lights)} | ${ds(p?.occ)} | ${ds(p?.fx)} | ${pr} |`);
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
  L.push('## Screenshots', '', `One per scene, ${SHOT_AFTER} game seconds in (or, for a scene the script passes through faster, the act script's last screenshot in it). Every screenshot the act scripts take is in all/.`, '');
  for (const r of rows) if (r.shot) L.push(`### ${r.id}`, '', `![${r.id}](${r.shot})`, '');
  return L.join('\n');
}
