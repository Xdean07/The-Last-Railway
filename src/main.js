// Boot: atlas, renderer, audio, game, title/pause/chapter menus, fixed-step loop, test hooks.
import { Renderer } from './render/renderer.js';
import { buildAtlas } from './art/index.js';
import { Game } from './game/game.js';
import { AudioEngine, SFX_IDS } from './audio/audio.js';
import { Menu, settingsMenu, controlsMenu, TitlePrompt, chapterMenu as chapterList, CreditsRoll } from './ui/menus.js';
import { ENVS } from './game/envs.js';
import { COL } from './ui/overlay.js';
import { drawText, measure } from './ui/font.js';
import { startScene, resetForScene, installSaving, CHAPTERS, SCENES, ORDER, markProgress } from './story/campaign.js';
import { graybridgeWorld } from './story/act0.js';
import { readSave, readSettings, writeSettings, readProgress } from './story/save.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('c');
const ui = document.getElementById('ui');

// ---- loading card (drawn before the atlas is built) ----
function loading(text) {
  ui.width = innerWidth; ui.height = innerHeight;
  const ctx = ui.getContext('2d'); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, ui.width, ui.height);
  const u = Math.max(2, Math.round(innerHeight / 270));
  drawText(ctx, text, Math.round((ui.width - measure(text) * u) / 2), Math.round(ui.height / 2), u, '#6a6252');
}
loading('');

// sfx ids used by scenes/puzzles that map onto the engine's library
const ALIAS = { switch_on: 'switch', switch_off: 'switch', relay: 'relay_click', power_up: 'breaker', fault: 'door_locked', brake: 'brakes' };
function makeAudio() {
  let eng = null;
  try { eng = new AudioEngine(); } catch (e) { console.warn('audio unavailable', e); }
  const safe = (fn) => (...a) => { try { return eng && fn(...a); } catch (e) { console.warn('audio', e); } };
  return {
    engine: eng,
    unlock: safe(() => eng.unlock()),
    setVolumes: safe((v) => eng.setVolumes(v)),
    update: safe((dt, s) => eng.update(dt, s)),
    music: safe((id, f) => eng.music(id, f)),
    sfx: safe((id, o) => { id = ALIAS[id] || id; if (SFX_IDS.includes(id)) eng.sfx(id, o); }),
    announcement: safe((d) => eng.announcement(d)),
    phoneVoice: safe((on, f) => eng.phoneVoice(on, f)),
    setWheelMode: safe((m) => eng.setWheelMode(m)),
    crowd: safe((l) => eng.crowd(l)),
  };
}

async function boot() {
  await new Promise(r => setTimeout(r, 30));
  const t0 = performance.now();
  const atlas = buildAtlas();
  const renderer = new Renderer(canvas);
  renderer.setAtlas(atlas.alb, atlas.dat, atlas.emi);
  console.log(`atlas ${atlas.W}x${atlas.H} ${atlas.list.length} sprites in ${Math.round(performance.now() - t0)}ms`);
  const settings = (await readSettings()) || {};
  const audio = makeAudio();
  const platform = {
    desktop: !!window.lastRailway?.isDesktop,
    toggleFullscreen: () => { if (window.lastRailway?.toggleFullscreen) return window.lastRailway.toggleFullscreen(); if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => { }); },
    quit: () => window.lastRailway?.quit?.(),
  };
  const g = new Game({ renderer, atlas, canvas, uiCanvas: ui, audio, platform, settings });
  window.__game = g;
  g.toTitle = () => toTitle();   // the ending returns here after the credits
  g.allowDebug = params.has('debug') || !!settings.debug;
  g.saveSettings = () => writeSettings(g.settings);
  g.input.loadBindings(g.settings.controls);   // rebound keys and buttons (Controls > Rebind)
  installSaving(g);
  g.progress = (await readProgress()) || {};
  const unlockAudio = () => { audio.unlock(); g.applySettings(); };
  addEventListener('keydown', unlockAudio, { once: true }); addEventListener('pointerdown', unlockAudio, { once: true });
  addEventListener('resize', () => g.resize());

  // ---------------------------------------------------------------- menus
  const pauseMenu = () => new Menu('Paused', [
    { label: 'Resume', act: () => g.closeMenu() },
    { label: 'Restart from last checkpoint', act: async () => { const s = await readSave(); g.closeMenu(); startScene(g, s?.scene || g.lastCheckpoint || g.sceneId || 'P01', { choices: s?.choices }); } },
    { label: 'Settings', act: () => { g.overlay.menu = settingsMenu(g, () => { g.overlay.menu = pauseMenu(); }); } },
    { label: 'Controls', act: () => { g.overlay.menu = controlsMenu(g, () => { g.overlay.menu = pauseMenu(); }); } },
    { label: 'Quit to title', act: () => { g.closeMenu(); toTitle(); } },
    ...(platform.desktop ? [{ label: 'Quit game', act: () => platform.quit() }] : []),
  ], { onBack: () => g.closeMenu(), top: 0.28 });
  g.makePauseMenu = pauseMenu;

  // all seven chapters, named and playable once reached (furthest scene reached counts)
  const chapterMenu = (back) => chapterList(CHAPTERS, (id) => ORDER.indexOf(id) <= (g.progress.furthest ?? -1), (id) => { g.overlay.menu = null; newRun(id); }, back, g.allowDebug);
  const debugMenu = () => {
    const back = () => g.closeMenu();
    const views = [null, 'albedo', 'gbuf', 'emissive', 'light', 'haze', 'occ', 'hdr'];
    const items = [
      { label: 'Lighting view', cycle: true, value: () => (g.debugView || 'final').toUpperCase(), change: (d) => { const i = views.indexOf(g.debugView || null); g.debugView = views[(i + d + views.length) % views.length]; } },
      { label: 'Performance overlay', cycle: true, value: () => (g.showPerf ? 'ON' : 'OFF'), change: () => { g.showPerf = !g.showPerf; } },
      ...ORDER.map(id => ({ label: `Jump: ${id} ${SCENES[id].label}`, act: () => { g.closeMenu(); newRun(id); } })),
      { label: 'Close', act: back },
    ];
    return new Menu('Debug', items, { onBack: back, top: 0.06, dimA: 0.4 });
  };
  g.debugMenu = () => { if (g.mode !== 'play') return; g.paused = true; g.overlay.menu = debugMenu(); };

  function newRun(id) {
    g.overlay.menu = null; g.paused = false;
    g.fade = 1;
    startScene(g, id);
  }
  // ---------------------------------------------------------------- title
  // The title is composed over Graybridge: the train's nose and headlamp beam in the rain, the dark field above
  // it for the logo, the camera drifting slowly along the platform end. Once the game has been finished the
  // station clock has moved on a minute and keeps going, and the rain has eased: nothing more than that.
  const TITLE_CAM = { x: 1000, y: -86 };
  const TITLE_FOOTER = 'A free, offline game. Headphones recommended.';
  async function toTitle() {
    resetForScene(g);
    g.mode = 'title'; g.sceneId = null;
    graybridgeWorld(g); g.crowd = 0;
    g.world.trains.main.doors['door.v1.S'].target = 0;
    g.progress = (await readProgress()) || {};
    const done = !!g.progress.completed;
    g.titleState = { t0: g.simTime, done };
    g.world.clockText = done ? '19:42' : '19:41'; g.world.clockSec = done ? 0 : 12;
    g.focusOn({ x: TITLE_CAM.x, y: TITLE_CAM.y }, { speed: 1.2 }); g.snapCamera();
    const st = ENVS.station;
    g.setEnv(done ? { ...st, weather: { rain: 0.4, windX: -8 }, grade: { ...st.grade, exposure: 1.24, gain: [1.07, 1.0, 0.94] } } : 'station', 0.01);
    g.fade = 1; g.setFade(0, 3.5);
    g._titleT = g.simTime;
    audio.music('warm_theme', 3);
    const save = await readSave();
    const items = [];
    if (save) items.push({ label: 'Continue', act: () => { g.overlay.menu = null; g.mode = 'play'; startScene(g, save.scene, { choices: save.choices }); } });
    items.push({ label: 'New journey', act: () => newRun('P01') });
    if ((g.progress.furthest ?? -1) >= 0 || g.allowDebug) items.push({ label: 'Chapters', act: () => { g.overlay.menu = chapterMenu(() => toTitleMenu(items)); } });
    items.push({ label: 'Settings', act: () => { g.overlay.menu = settingsMenu(g, () => toTitleMenu(items)); } });
    items.push({ label: 'Controls', act: () => { g.overlay.menu = controlsMenu(g, () => toTitleMenu(items)); } });
    if (done) items.push({ label: 'Credits', act: () => playCredits(items) });
    if (platform.desktop) items.push({ label: 'Quit', act: () => platform.quit() });
    g.overlay.menu = new TitlePrompt(() => toTitleMenu(items), { footer: TITLE_FOOTER });
  }
  function toTitleMenu(items) {
    const m = new Menu('THE LAST RAILWAY', items, { top: 0.47, dimA: 0.0, footer: TITLE_FOOTER });
    m.title = null; m.isTitle = true;
    g.overlay.menu = m;
  }
  function playCredits(items) {
    audio.music('still_dreaming', 2.5);
    g.overlay.menu = new CreditsRoll(() => { audio.music('warm_theme', 3); g.fade = 1; g.setFade(0, 2); toTitleMenu(items); });
  }
  addEventListener('pointerdown', () => { if (g.mode === 'title') g._titleClick = true; });
  // logo, drawn behind the title prompt and the title menu
  const baseDraw = g.overlay.draw.bind(g.overlay);
  g.overlay.draw = (gg, dt) => {
    const ov = g.overlay, ctx = ov.ctx;
    const titleUp = g.mode === 'title' && g.overlay.menu?.isTitle;
    if (titleUp) {
      // soft darkening behind the logo and the menu so the text reads over the lit platform
      const gr = ctx.createLinearGradient(0, 0, 0, ov.H);
      gr.addColorStop(0, 'rgba(2,3,6,0.5)'); gr.addColorStop(0.5, 'rgba(2,3,6,0.12)'); gr.addColorStop(0.75, 'rgba(2,3,6,0.0)'); gr.addColorStop(1, 'rgba(2,3,6,0.55)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, ov.W, ov.H);
    }
    baseDraw(gg, dt);
    if (titleUp) {
      const u = ov.u * 3, t = 'THE LAST RAILWAY';
      const a = Math.max(0, Math.min(1, (g.simTime - (g._titleT || 0) - 1.0) / 2.5));
      const w = ov.tw(t, u), x = Math.round((ov.W - w) / 2), y = Math.round(ov.H * 0.27);
      ctx.globalAlpha = a;
      ov.text(t, x, y, COL.warm, u);
      // a short length of track under the name: two rails and sleepers
      const ry = y + u * 12, s = ov.u;
      ctx.fillStyle = 'rgba(242,196,106,0.35)';
      for (let k = 0; k < w; k += s * 6) ctx.fillRect(x + k, ry - s, s * 2, s * 4);
      ctx.fillStyle = 'rgba(242,196,106,0.75)'; ctx.fillRect(x, ry, w, s); ctx.fillRect(x, ry + s * 2, w, s);
      // the station clock's time, small, under the rails (19:41 until the game has been finished)
      ctx.globalAlpha = a * 0.75; ov.center(g.world.clockText || '19:41', ry + s * 7, COL.dim);
      ctx.globalAlpha = 1;
    }
  };

  // ---------------------------------------------------------------- loop
  const STEP = 1 / 60;
  let acc = 0, last = performance.now();
  function step() {
    if (g.mode === 'title') {
      g.input.poll();
      g.simTime += STEP; g.world.time = g.simTime;
      const ts = g.titleState;
      if (ts && g.cam.shot) {
        const t = g.simTime - ts.t0;
        g.cam.shot.x = TITLE_CAM.x + Math.sin(t * 0.045) * 130;          // slow drift along the platform end
        g.cam.shot.y = TITLE_CAM.y + Math.sin(t * 0.031) * 8;
        if (ts.done) { const m = 42 + Math.floor(t / 60); g.world.clockText = `19:${String(Math.min(59, m)).padStart(2, '0')}`; g.world.clockSec = Math.floor(t) % 60; }
        else g.world.clockSec = Math.min(57, 12 + Math.floor(t * 0.5));   // held just short of departure, as in the game
      }
      if (g.envTo) { g.envT = Math.min(1, g.envT + STEP / g.envDur); }
      if (g.fade !== g.fadeTarget) g.fade = Math.max(g.fadeTarget, g.fade - STEP * g.fadeSpeed);
      g._updateCamera(STEP);
      if (g.overlay.menu) g.overlay.menu.update(g, STEP);
      g._audioUpdate(STEP);
      return;
    }
    g.tick(STEP);
  }
  function frame(now) {
    const dt = Math.min(0.25, (now - last) / 1000); last = now;
    if (!window.__manual) {
      acc += dt; let n = 0;
      while (acc >= STEP && n < 5) { step(); acc -= STEP; n++; }
      if (n === 5) acc = 0;
    }
    const t0 = performance.now();
    g.render(dt);
    g.stats.ms.push(performance.now() - t0 + 0); if (g.stats.ms.length > 240) g.stats.ms.shift();
    requestAnimationFrame(frame);
  }
  // test hooks: advance the simulation deterministically from automation
  window.__stepNR = (n = 1) => { for (let i = 0; i < n; i++) step(); };
  window.__step = (n = 1) => { for (let i = 0; i < n; i++) step(); g.render(STEP); };
  window.__press = (code, ticks = 2) => { g.input.virtual.add(code); g.input.press(code); window.__step(ticks); g.input.virtual.delete(code); };
  window.__hold = (code, on) => { if (on) g.input.virtual.add(code); else g.input.virtual.delete(code); };
  window.__manual = params.has('manual');
  if (params.has('perf')) installPerfProbe(g, step, Math.max(1, +params.get('perf') || 10));

  if (params.get('scene')) { g.mode = 'play'; startScene(g, params.get('scene')); }
  else await toTitle();
  requestAnimationFrame(frame);
}
// Opt-in timing for automated runs (?manual=1&perf=N, off by default). Every simulation tick is timed
// (update); every Nth tick also renders once with dt 0 (so toasts don't advance) and is timed twice: the
// JS side of g.render, and the same plus a 1-pixel readback that waits for the GL work to finish. Numbers
// are kept per scene in window.__perf, with the renderer's draw-list sizes. Nothing here runs without ?perf.
function installPerfProbe(g, step, every) {
  const P = window.__perf = {}, gl = g.renderer.gl, px = new Uint8Array(4);
  let played = false; // the title before a run and the title after the credits are kept apart
  const bucket = () => { if (g.sceneId) played = true; const k = g.sceneId || (played ? g.mode + ' (after)' : g.mode); return P[k] || (P[k] = { ticks: 0, upd: [], rjs: [], rgl: [], frame: [], sprites: [], lights: [], occ: [], fx: [] }); };
  const timedRender = (dt) => {
    const t0 = performance.now(); g.render(dt); const t1 = performance.now();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const t2 = performance.now();
    const b = bucket(), st = g.renderer.stats;
    b.rjs.push(t1 - t0); b.rgl.push(t2 - t0);
    b.sprites.push(st.sprites); b.lights.push(st.lights); b.occ.push(st.occ); b.fx.push(st.fx);
    return t2 - t0;
  };
  let k = 0;
  const tick = (sample) => {
    const t0 = performance.now(); step(); const u = performance.now() - t0;
    const b = bucket(); b.ticks++; b.upd.push(u);
    if (sample && ++k % every === 0) b.frame.push(u + timedRender(0));
  };
  window.__stepNR = (n = 1) => { for (let i = 0; i < n; i++) tick(true); };
  window.__step = (n = 1) => { for (let i = 0; i < n; i++) tick(false); timedRender(1 / 60); };
}

boot().catch((e) => { console.error(e); loading('Something went wrong while starting. ' + (e.message || '')); });
