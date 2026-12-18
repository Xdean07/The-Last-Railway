// Boot: atlas, renderer, audio, game, title/pause/chapter menus, fixed-step loop, test hooks.
import { Renderer } from './render/renderer.js';
import { buildAtlas } from './art/index.js';
import { Game } from './game/game.js';
import { AudioEngine, SFX_IDS } from './audio/audio.js';
import { Menu, settingsMenu } from './ui/menus.js';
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
  g.allowDebug = params.has('debug') || !!settings.debug;
  g.saveSettings = () => writeSettings(g.settings);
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
    { label: 'Controls', act: () => { g.overlay.menu = controlsMenu(() => { g.overlay.menu = pauseMenu(); }); } },
    { label: 'Quit to title', act: () => { g.closeMenu(); toTitle(); } },
    ...(platform.desktop ? [{ label: 'Quit game', act: () => platform.quit() }] : []),
  ], { onBack: () => g.closeMenu(), top: 0.28 });
  g.makePauseMenu = pauseMenu;
  const controlsMenu = (back) => new Menu('Controls', [
    { label: 'Move  WASD / arrows / left stick', disabled: true }, { label: 'Interact, advance  E / Space / Enter / A', disabled: true },
    { label: 'Hold to skip a directed scene  E / Space / A', disabled: true }, { label: 'Walk faster  Shift / RB', disabled: true },
    { label: 'Flashlight  F / X', disabled: true }, { label: 'Phone, objective  Tab / Q / Y', disabled: true }, { label: 'Hint  H / Select', disabled: true },
    { label: 'Pause  Esc / P / Start', disabled: true }, { label: 'Back', act: back },
  ].map((x, i, a) => (i === a.length - 1 ? x : x)), { onBack: back, top: 0.16 });
  // make the controls list selectable only on Back
  const fixControls = (m) => { m.index = m.items.length - 1; return m; };

  const chapterMenu = (back) => {
    const far = g.progress.furthest ?? -1;
    const items = CHAPTERS.map((c, i) => ({ label: `${i + 1}. ${c.title}`, disabled: ORDER.indexOf(c.id) > far && !g.allowDebug, act: () => { g.overlay.menu = null; newRun(c.id); } }));
    items.push({ label: 'Back', act: back });
    const m = new Menu('Chapters', items, { onBack: back, top: 0.2 });
    m.index = items.findIndex(i => !i.disabled);
    return m;
  };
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
  async function toTitle() {
    resetForScene(g);
    g.mode = 'title'; g.sceneId = null;
    graybridgeWorld(g);
    g.world.trains.main.doors['door.v1.S'].target = 0;
    g.focusOn({ x: 600, y: 30 }); g.snapCamera();
    g.setEnv('station', 0.01); g.fade = 1; g.setFade(0, 2.5);
    audio.music('warm_theme', 3);
    const save = await readSave();
    g.progress = (await readProgress()) || {};
    const items = [];
    if (save) items.push({ label: 'Continue', act: () => { g.overlay.menu = null; g.mode = 'play'; startScene(g, save.scene, { choices: save.choices }); } });
    items.push({ label: 'New journey', act: () => newRun('P01') });
    if ((g.progress.furthest ?? -1) >= 0 || g.allowDebug) items.push({ label: 'Chapters', act: () => { g.overlay.menu = chapterMenu(() => toTitleMenu(items)); } });
    items.push({ label: 'Settings', act: () => { g.overlay.menu = settingsMenu(g, () => toTitleMenu(items)); } });
    items.push({ label: 'Controls', act: () => { g.overlay.menu = fixControls(controlsMenu(() => toTitleMenu(items))); } });
    if (platform.desktop) items.push({ label: 'Quit', act: () => platform.quit() });
    toTitleMenu(items);
  }
  function toTitleMenu(items) {
    const m = new Menu('THE LAST RAILWAY', items, { top: 0.56, dimA: 0.0, footer: 'A free, offline game. Headphones recommended.' });
    m.title = null; m.isTitle = true;
    g.overlay.menu = m;
  }
  // title logo drawn behind the title menu
  const baseDraw = g.overlay.draw.bind(g.overlay);
  g.overlay.draw = (gg, dt) => {
    baseDraw(gg, dt);
    if (g.mode === 'title' && g.overlay.menu?.isTitle) {
      const ov = g.overlay, u = ov.u * 3;
      const t = 'THE LAST RAILWAY';
      const a = Math.min(1, (g.simTime - (g._titleT || 0)) / 2);
      ov.ctx.globalAlpha = a;
      ov.text(t, Math.round((ov.W - ov.tw(t, u)) / 2), Math.round(ov.H * 0.3), COL.warm, u);
      ov.ctx.globalAlpha = 1;
    }
  };

  // ---------------------------------------------------------------- loop
  const STEP = 1 / 60;
  let acc = 0, last = performance.now();
  function step() {
    if (g.mode === 'title') {
      g.input.poll();
      g.simTime += STEP; g.world.time = g.simTime;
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

  if (params.get('scene')) { g.mode = 'play'; startScene(g, params.get('scene')); }
  else await toTitle();
  g._titleT = g.simTime;
  requestAnimationFrame(frame);
}
boot().catch((e) => { console.error(e); loading('Something went wrong while starting. ' + (e.message || '')); });
