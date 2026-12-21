// Automated play runner (headless Chrome + SwiftShader). Usage:
//   node tools/play.mjs <script.mjs> [--size=960x540] [--out=shots/run]
// The script default-exports async (api) => {...}. api: step(n), press(code), hold(code,on), shot(name),
// state(), walk(points, maxTicks), until(jsCond, maxTicks), eval(js), log(msg).
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
import { resolve } from 'path';
import { pathToFileURL } from 'url';
const args = process.argv.slice(2);
const script = args.find(a => !a.startsWith('--'));
const opt = (k, d) => { const a = args.find(a => a.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const [W, H] = opt('size', '960x540').split('x').map(Number);
const out = opt('out', 'shots/run'); mkdirSync(out, { recursive: true });
const query = opt('query', '');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--allow-file-access-from-files'] });
const p = await b.newPage();
await p.setViewport({ width: W, height: H });
const errors = [];
p.on('console', m => { const t = m.text(); if (m.type() === 'error' || m.type() === 'warning') { errors.push(t); console.log('[page ' + m.type() + '] ' + t); } else if (args.includes('--verbose')) console.log('[page] ' + t); });
p.on('pageerror', e => { errors.push(e.message); console.log('[PAGEERROR] ' + e.message); });
await p.goto(pathToFileURL(resolve('build/index.html')).href + '?manual=1&' + query, { waitUntil: 'load' });
await p.waitForFunction('window.__game && window.__step', { timeout: 60000 });
await p.evaluate(() => {
  const g = window.__game;
  window.__state = () => { const pl = g.player; const [wx, wy] = pl.worldPos(g.world); return { scene: g.sceneId, mode: g.mode, parent: pl.parent, x: +pl.x.toFixed(1), y: +pl.y.toFixed(1), wx: +wx.toFixed(1), wy: +wy.toFixed(1), seated: !!pl.seated, obj: g.objective?.text || null, caption: g.overlay.caption ? (g.overlay.caption.speaker + ': ' + g.overlay.caption.text) : null, card: g.overlay.card?.title || null, panel: g.overlay.panel?.title || null, prompt: g.overlay.prompt?.text || null, trainX: +g.train.x.toFixed(0), speed: +g.train.speed.toFixed(1), facts: [...g.facts], locks: [...g.locks], t: +g.simTime.toFixed(1) }; };
  // steer the player toward a point given in a frame ('world' or train id) by holding virtual arrow keys
  // let Eli finish easing to a stop (keys up), as a player would before pressing anything
  window.__settle = () => { const pl = g.player; for (let i = 0; i < 30 && Math.hypot(pl.vx || 0, pl.vy || 0) > 0; i++) window.__stepNR(1); };
  window.__walkStep = (pt) => {
    const pl = g.player; const inp = g.input;
    for (const k of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) inp.virtual.delete(k);
    let tx = pt.x, ty = pt.y;
    const fr = pt.parent || 'world';
    let px, py;
    if (fr === pl.parent) { px = pl.x; py = pl.y; } else { const [a, c] = pl.worldPosExact(g.world); px = a; py = c; if (fr !== 'world') { const t = g.world.trains[fr]; tx += t.x; ty += t.y0; } }
    const dx = tx - px, dy = ty - py;
    if (Math.hypot(dx, dy) < (pt.tol || 2.5)) return true;
    // Eli eases out of a walk (game.js: velocity decays at 30/s), so let go of a key as a player would: when
    // the distance left on that axis is about what he'll still slide (v / 30), not when he's already there
    const sx = (pl.vx || 0) / 30, sy = (pl.vy || 0) / 30;
    if (Math.abs(dx - sx) > 1.2) inp.virtual.add(dx - sx > 0 ? 'ArrowRight' : 'ArrowLeft');
    if (Math.abs(dy - sy) > 1.2) inp.virtual.add(dy - sy > 0 ? 'ArrowDown' : 'ArrowUp');
    return false;
  };
});
const api = {
  page: p,
  step: (n = 1) => p.evaluate((n) => window.__step(n), n),
  press: (code, ticks = 2) => p.evaluate((c, t) => window.__press(c, t), code, ticks),
  hold: (code, on) => p.evaluate((c, o) => window.__hold(c, o), code, on),
  state: () => p.evaluate(() => window.__state()),
  eval: (js) => p.evaluate(js),
  log: (...m) => console.log(...m),
  shot: async (name) => { await p.evaluate(() => window.__step(0)); await p.screenshot({ path: `${out}/${name}.png` }); console.log('shot', name, JSON.stringify(await api.state())); },
  async until(cond, max = 3600, chunk = 30) { for (let i = 0; i < max; i += chunk) { if (await p.evaluate(cond)) { await api.step(0); return true; } await p.evaluate((n) => window.__stepNR(n), chunk); } console.log('TIMEOUT waiting for', cond.toString().slice(0, 120), JSON.stringify(await api.state())); return false; },
  async walk(points, max = 2400) {
    for (const pt of points) {
      let ok = false;
      for (let i = 0; i < max; i += 6) { ok = await p.evaluate((pt) => { for (let k = 0; k < 8; k++) { if (window.__walkStep(pt)) return true; window.__stepNR(6); } return false; }, pt); if (ok) break; }
      await p.evaluate(() => window.__step(0));
      await p.evaluate(() => { for (const k of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) window.__game.input.virtual.delete(k); });
      if (!ok) { console.log('WALK FAILED to', JSON.stringify(pt), JSON.stringify(await api.state())); return false; }
    }
    await p.evaluate(() => { window.__settle(); window.__step(0); });
    return true;
  },
  tp: (x, y, parent = 'world', dir = 'up') => p.evaluate(([x, y, parent, dir]) => { const pl = window.__game.player; pl.parent = parent; pl.x = x; pl.y = y; pl.dir = dir; pl.seated = false; window.__step(2); }, [x, y, parent, dir]),
  face: (dir) => p.evaluate((d) => { window.__game.player.dir = d; }, dir),
  errors,
};
const mod = await import(pathToFileURL(resolve(script)).href);
const t0 = Date.now();
try { await mod.default(api); } catch (e) { console.log('SCRIPT ERROR', e); errors.push(String(e)); }
console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)}s, ${errors.length} page errors`);
await b.close();
process.exit(errors.length ? 1 : 0);
