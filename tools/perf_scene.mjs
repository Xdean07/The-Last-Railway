// Frame-cost probe: runs the real build headless (SwiftShader) at a scene and times update+render steps.
// Usage: node tools/perf_scene.mjs <SCENE> [--size=1920x1080] [--settle=240] [--frames=180] [--biome=forest]
// --biome forces the scenery biome everywhere (e.g. to measure 'remembered' before Act 5 uses it).
// Prints median/p95 ms per step and the renderer's sprite/light counts. SwiftShader is CPU-only, so compare runs
// against each other on the same machine rather than reading the numbers as real-GPU fps.
import puppeteer from 'puppeteer-core';
import { resolve } from 'path';
import { pathToFileURL } from 'url';
const args = process.argv.slice(2);
const scene = args.find(a => !a.startsWith('--')) || 'E01';
const opt = (k, d) => { const a = args.find(a => a.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const [W, H] = opt('size', '1920x1080').split('x').map(Number);
const settle = +opt('settle', '240'), frames = +opt('frames', '180'), biome = opt('biome', '');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--allow-file-access-from-files'] });
const p = await b.newPage();
await p.setViewport({ width: W, height: H });
const errors = [];
p.on('pageerror', e => errors.push(e.message));
await p.goto(pathToFileURL(resolve('build/index.html')).href + `?manual=1&scene=${scene}`, { waitUntil: 'load' });
await p.waitForFunction('window.__game && window.__step', { timeout: 60000 });
const r = await p.evaluate(async (settle, frames, biome) => {
  const g = window.__game;
  if (biome) g.world.setBiomeFrom(-1e9, biome);
  window.__step(settle);
  const gl = g.renderer.gl || null;
  const ms = []; const sprites = [];
  for (let i = 0; i < frames; i++) {
    const t0 = performance.now(); window.__step(1); if (gl) { const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } ms.push(performance.now() - t0);
    sprites.push(g.renderer.stats.sprites);
  }
  ms.sort((a, b) => a - b); sprites.sort((a, b) => a - b);
  const t = g.world.trains.main;
  return { med: +ms[ms.length >> 1].toFixed(2), p95: +ms[Math.floor(ms.length * 0.95)].toFixed(2), sprites: sprites[sprites.length >> 1], maxSprites: sprites[sprites.length - 1], lights: g.renderer.stats.lights, biome: g.world.biomeAt(t.x), trainV: +t.speed.toFixed(0) };
}, settle, frames, biome);
console.log(JSON.stringify({ scene, ...r, errors: errors.length }));
await b.close();
