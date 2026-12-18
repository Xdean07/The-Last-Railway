// Rendering laboratory: coach interior + exterior, rain, moving train, lights. Used for visual evidence.
import { Renderer } from './render/renderer.js';
import { buildAtlas } from './art/index.js';
import { World } from './world/world.js';
import { DrawList, collectGround, collectScenery, collectTrain, collectActor } from './world/draw.js';
import { weatherFx } from './world/weather.js';
import { Actor } from './game/actor.js';
import { ANCHORS, TOTAL } from './world/train.js';
import { BODY_D } from './world/consts.js';

const canvas = document.getElementById('c');
const R = new Renderer(canvas);
const t0 = performance.now();
const atlas = buildAtlas();
console.log('atlas', atlas.W, atlas.H, 'sprites', atlas.list.length, 'ms', Math.round(performance.now() - t0));
R.setAtlas(atlas.alb, atlas.dat, atlas.emi);
const world = new World(atlas);
world.setBiomeFrom(-1e9, 'forest');
const train = world.trains.main;
train.x = 1000;
const eli = new Actor('eli', 'eli', { parent: 'main' });
const seat = ANCHORS['coach.main.seat.original'];
eli.x = 140; eli.y = 36; eli.dir = 'right'; eli.pose = 'walk';
const mara = new Actor('mara', 'mara', { parent: 'main', x: seat.x + 23, y: 22, dir: 'left', pose: 'sit' });
const actors = [eli, mara];
const env = {
  ambSky: [0.34, 0.4, 0.58], ambGround: [0.2, 0.22, 0.3], fogCol: [0.05, 0.065, 0.09], fog: 0.16, wind: [1, 0.2], hazeMul: 1, wetRefl: 1,
  grade: { exposure: 1.15, bloom: 0.9, sat: 1.05, vig: 0.3, contrast: 1.04, lift: [0.01, 0.012, 0.02], gain: [1.02, 1.0, 0.97] },
  weather: { rain: 1.0, windX: -16 },
};
const params = new URLSearchParams(location.search);
const state = { inside: params.get('outside') ? 0 : 1, speed: +(params.get('speed') || 0), camx: params.get('camx'), time: 0 };
world.env = env;
train.speed = state.speed; train.target = state.speed;
const dl = new DrawList(atlas);
function frame(dt) {
  state.time += dt; world.time = state.time;
  train.update(dt);
  world.insideFade = state.inside;
  for (const a of actors) a.frame += dt * 6;
  const [px, py] = eli.worldPos(world);
  const cam = { x: Math.round(px - R.W / 2), y: Math.round(py - R.H / 2 - (state.inside ? 0 : 20)), w: R.W, h: R.H };
  if (state.camx) cam.x = Math.round(train.x + +state.camx);
  dl.reset();
  collectGround(dl, world, cam);
  collectScenery(dl, world, cam);
  collectTrain(dl, world, train, cam);
  for (const a of actors) collectActor(dl, world, a, cam);
  const roofed = (gx, gy) => gx > train.x && gx < train.x + TOTAL && gy > train.y0 && gy < train.y0 + BODY_D;
  weatherFx(dl, world, cam, state.time, env.weather, roofed);
  const fr = dl.frame(env, cam, state.time); fr.debugView = params.get('view'); R.render(fr);
}
function resize() { R.resize(window.innerWidth, window.innerHeight); }
resize();
window.addEventListener('resize', resize);
window.__lab = { frame, state, world, R, eli, train, env };
if (!params.get('manual')) {
  let last = performance.now();
  const loop = (now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; frame(dt); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
} else { for (let i = 0; i < 3; i++) frame(1 / 60); }
