// Game: fixed-step simulation, player/companion control, doors and parent transfer, camera, interaction,
// environment blending, captions/dialogue helpers used by scenes, save/checkpoint.
import { World, TRACK_Y } from '../world/world.js';
import { DrawList, collectGround, collectScenery, collectTrain, collectActor } from '../world/draw.js';
import { weatherFx } from '../world/weather.js';
import { Actor } from './actor.js';
import { moveCircle, pointIn, circleRect } from './collision.js';
import { DOORS, TOTAL, ANCHORS, UNITS } from '../world/train.js';
import { BODY_D, WALL_T, AISLE_Y0, AISLE_Y1 } from '../world/consts.js';
import { Director } from '../story/director.js';
import { Input } from '../core/input.js';
import { Overlay } from '../ui/overlay.js';
import { clamp, lerp, damp, smooth } from '../core/math.js';
import { ENVS, blendEnv } from './envs.js';

const WALK = 46, SPRINT = 74;

export class Game {
  constructor(opts) {
    Object.assign(this, opts); // renderer, atlas, canvas, uiCanvas, audio, platform
    this.world = new World(this.atlas);
    this.input = new Input();
    this.overlay = new Overlay(this.uiCanvas);
    this.director = new Director(this);
    this.dl = new DrawList(this.atlas);
    this.facts = new Set(); this.flags = {}; this.inv = new Set();
    this.locks = new Set();
    this.player = new Actor('eli', 'eli', { parent: 'world' });
    this.actors = [this.player];
    this.interactables = [];
    this.cam = { x: 0, y: 0, fx: 0, fy: 0, shot: null, blend: 0, shake: 0, offY: 0, lead: 0 };
    this.time = 0; this.simTime = 0;
    this.env = blendEnv(ENVS.station, ENVS.station, 0); this.envFrom = null; this.envTo = null; this.envT = 1; this.envDur = 1;
    this.fade = 1; this.fadeTarget = 0; this.fadeSpeed = 1; this.fadeCol = [0, 0, 0];
    this.settings = Object.assign({ master: 0.8, music: 0.7, sfx: 0.8, ambience: 0.8, textScale: 1, captions: true, reduceFlash: false, shake: true, hints: true, quality: 'normal', autoAdvance: true }, opts.settings || {});
    this.paused = false; this.mode = 'boot';
    this.objective = null; this.idleT = 0; this.hintLevel = 0;
    this.stats = { frames: 0, ms: [], simMs: 0 };
    this.debug = new URLSearchParams(location.search).has('debug');
    this.footT = 0;
    this.applySettings();
  }
  // ---------- facts & inventory ----------
  fact(f) { return this.facts.has(f); }
  set(...fs) { for (const f of fs) this.facts.add(f); }
  give(item, label) { if (!this.inv.has(item)) { this.inv.add(item); if (label) this.overlay.toast(label); this.audio?.sfx('pickup'); } }
  has(item) { return this.inv.has(item); }
  lock(r) { this.locks.add(r); }
  unlock(r) { this.locks.delete(r); }
  get controllable() { return this.locks.size === 0 && !this.paused && !this.overlay.card && !this.overlay.panel && !this.overlay.choice && !this.overlay.menu; }

  applySettings() {
    const s = this.settings;
    this.overlay.textScale = s.textScale;
    const q = { low: { shadowSteps: 14, haze: false, bloom: true }, normal: { shadowSteps: 26, haze: true, bloom: true }, high: { shadowSteps: 40, haze: true, bloom: true } }[s.quality] || {};
    Object.assign(this.renderer.quality, q);
    this.audio?.setVolumes({ master: s.master, music: s.music, sfx: s.sfx, ambience: s.ambience });
    this.resize();
  }
  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.resize(w, h, this.zoomScale || 0);
    this.overlay.resize(w, h, Math.max(1, Math.round(h / 270)));
  }

  // ---------- environment ----------
  setEnv(name, dur = 2) {
    const target = typeof name === 'string' ? ENVS[name] : name;
    if (!target) return;
    this.envFrom = JSON.parse(JSON.stringify(this.env)); this.envTo = target; this.envT = 0; this.envDur = Math.max(0.0001, dur);
    this.envName = typeof name === 'string' ? name : 'custom';
  }
  setFade(target, dur = 1, col = [0, 0, 0]) { this.fadeTarget = target; this.fadeSpeed = 1 / Math.max(0.01, dur); this.fadeCol = col; }

  onScreen(a, pad = 8) {
    const [x, y] = a.worldPos ? a.worldPos(this.world) : [a.x, a.y];
    const c = this.cam, W = this.renderer.W, H = this.renderer.H;
    return x > c.x - pad && x < c.x + W + pad && y > c.y - pad && y < c.y + H + 40;
  }
  // ---------- phone & flashlight ----------
  _updateHandheld(dt) {
    const p = this.player, ov = this.overlay;
    const can = this.mode === 'play' && !this.paused && !ov.card && !ov.panel && !ov.choice && !ov.menu && this.locks.size === 0;
    if (this.phoneAllowed !== false && can && this.input.consume('phone')) { this.phoneOpen = !this.phoneOpen; this.audio?.sfx(this.phoneOpen ? 'ui_select' : 'ui_back'); }
    if (!can && !this.phoneForced) this.phoneOpen = false;
    const want = this.phoneOpen || this.phoneForced;
    if (want && !ov.phone) ov.phone = { a: 0 };
    if (ov.phone) {
      ov.phone.a = want ? Math.min(1, ov.phone.a + dt * 5) : Math.max(0, ov.phone.a - dt * 5);
      Object.assign(ov.phone, this.phoneState());
      if (!want && ov.phone.a <= 0) ov.phone = null;
    }
    if (p.flashlight && can && this.input.consume('light')) { p.flashlight.on = !p.flashlight.on; this.audio?.sfx('switch'); }
    if (p.flashlight) p.flashlight.k = p.flashlight.on ? 1.25 * (this.flashMul ?? 1) : 0;
  }
  phoneState() {
    const w = this.world;
    return { time: w.phoneTime || '19:41', signal: w.phoneSignal !== false, date: w.phoneDate || 'Thursday', messages: w.phoneMessages || [], footer: w.phoneFooter || (this.objective ? this.objective.text : '') };
  }

  // ---------- train helpers ----------
  get train() { return this.world.trains.main; }
  inTrain(a = this.player) { return a.parent !== 'world'; }
  unitAt(lx) { return UNITS.find(u => lx >= u.x && lx < u.x + u.len); }

  // ---------- main tick ----------
  tick(dt) {
    this.input.poll();
    if (this.input.pressed.debug && this.allowDebug) this.debugMenu?.();
    if (this.input.pressed.perf) this.showPerf = !this.showPerf;
    if (this.mode === 'play' && this.input.pressed.pause && !this.overlay.card && !this.overlay.panel && !this.overlay.choice && !this.overlay.menu) { this.openPause(); return; }
    if (this.overlay.menu) { this.overlay.menu.update(this, dt); return; }
    if (this.paused) return;
    this.simTime += dt; this.world.time = this.simTime;
    // env blend
    if (this.envTo) { this.envT = Math.min(1, this.envT + dt / this.envDur); this.env = blendEnv(this.envFrom, this.envTo, smooth(this.envT)); if (this.envT >= 1) this.envTo = null; }
    // fade
    if (this.fade !== this.fadeTarget) this.fade = this.fade < this.fadeTarget ? Math.min(this.fadeTarget, this.fade + dt * this.fadeSpeed) : Math.max(this.fadeTarget, this.fade - dt * this.fadeSpeed);
    // skip (hold) during directed segments
    if (this.director.directed > 0 && this.mode === 'play') {
      if (this.input.held.skip && !this.overlay.choice) { this.skipHold = (this.skipHold || 0) + dt / 1.1; if (this.skipHold >= 1) { this.director.skipping = true; } }
      else this.skipHold = Math.max(0, (this.skipHold || 0) - dt * 2);
    } else this.skipHold = 0;
    this.overlay.skipHold = this.director.directed > 0 && this.skipHold > 0.08 && !this.director.skipping ? this.skipHold : 0;
    // cards / choices / panels
    if (this.overlay.card) { if (this.input.pressed.interact || this.input.pressed.back) { const cb = this.overlay.card.onClose; this.overlay.card = null; this.input.pressed.interact = false; this.input.pressed.back = false; this.audio?.sfx('ui_back'); cb && cb(); } }
    else if (this.overlay.choice) this._updateChoice();
    else if (this.overlay.panel) this.overlay.panel.update(this, dt);
    this._updateCaption(dt);
    // trains
    for (const id in this.world.trains) this.world.trains[id].update(dt);
    this._updateDoors(dt);
    // player
    this._updatePlayer(dt);
    for (const a of this.actors) if (a !== this.player && a.brain) a.brain(this, a, dt);
    for (const a of this.actors) this._animate(a, dt);
    for (const loc of this.world.locations) loc.update && loc.update(this, dt);
    if (this.sceneTick) this.sceneTick(this, dt);
    this.director.update(dt);
    if (this.survival) this.survival.update(this, dt);
    this._updateHandheld(dt);
    this._updateInteract();
    this._updateObjective(dt);
    this._updateCamera(dt);
    this.world.insideFade = damp(this.world.insideFade, this.inTrain() ? 1 : 0, 10, dt);
    if (Math.abs(this.world.insideFade - (this.inTrain() ? 1 : 0)) < 0.002) this.world.insideFade = this.inTrain() ? 1 : 0;
    this._audioUpdate(dt);
    if (this.onTick) this.onTick(dt);
  }

  // ---------- player ----------
  _updatePlayer(dt) {
    const p = this.player;
    if (p.seated || p.scripted) { p.speed = 0; p.vx = p.vy = 0; return; }
    const ctl = this.controllable && this.mode === 'play';
    let ax = ctl ? this.input.axis.x : 0, ay = ctl ? this.input.axis.y : 0;
    if (p.autoMove) { const r = this._steer(p, p.autoMove.x, p.autoMove.y); ax = r.x; ay = r.y; if (r.arrived) { const cb = p.autoMove.cb; p.autoMove = null; cb && cb(); } }
    const sprint = ctl && this.input.held.sprint && !this.noSprint;
    const sp = (p.autoMove?.speed) || (sprint ? SPRINT : WALK) * (this.survival?.speedMul ?? 1);
    // a little weight: Eli eases into a walk (~0.1 s) and settles out of it a touch faster
    const moving = Math.abs(ax) + Math.abs(ay) > 0.05;
    const k = 1 - Math.exp(-(moving ? 22 : 30) * dt);
    p.vx = (p.vx || 0) + (ax * sp - (p.vx || 0)) * k; p.vy = (p.vy || 0) + (ay * sp - (p.vy || 0)) * k;
    if (!moving && Math.hypot(p.vx, p.vy) < 3) p.vx = p.vy = 0;
    const v = Math.hypot(p.vx, p.vy);
    if (v > 0) this._moveActor(p, p.vx * dt, p.vy * dt);
    if (moving) {
      if (Math.abs(ax) > Math.abs(ay) * 0.8) p.dir = ax > 0 ? 'right' : 'left'; else p.dir = ay > 0 ? 'down' : 'up';
      p.pose = p.carry ? 'carry' : 'walk'; p.speed = v; this.idleT = 0;
      this.footT += dt * v / 13;
      if (this.footT >= 1) { this.footT -= 1; this.audio?.sfx('footstep', { surface: this.surfaceAt(p) }); }
    } else { if (p.pose === 'walk' || p.pose === 'carry') p.pose = p.phone ? 'phone' : 'idle'; p.speed = 0; this.idleT += dt; }
  }
  surfaceAt(a) {
    if (a.parent !== 'world') { const u = this.unitAt(a.x); return u && (u.kind === 'vest' || u.kind === 'cab') ? 'metal' : 'wood'; }
    const loc = this.world.locationAt(a.x, a.y); if (loc && loc.surface) return loc.surface(a.x, a.y);
    const b = this.world.biomeAt(a.x); return b === 'snow' || b === 'yard' ? 'snow' : 'gravel';
  }
  _steer(a, tx, ty) {
    const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy);
    if (d < 1.5) return { x: 0, y: 0, arrived: true };
    return { x: dx / d, y: dy / d, arrived: false };
  }
  collidersFor(a) {
    if (a.parent !== 'world') {
      const t = this.world.trains[a.parent];
      return t.colliders;
    }
    const out = [];
    for (const loc of this.world.locations) if (a.x > loc.x0 - 80 && a.x < loc.x1 + 80) for (const c of loc.colliders) {
      if (c.when && !c.when(this.world)) continue;
      if (c.edge) { out.push(...this._edgePieces(c)); continue; }
      out.push(c);
    }
    for (const id in this.world.trains) {
      const t = this.world.trains[id]; if (!t.visible) continue;
      const tx = t.x, ty = t.y0;
      if (a.x < tx - 40 || a.x > tx + TOTAL + 40) continue;
      // body footprint with open south door gaps
      let cx = tx;
      for (const d of DOORS.filter(d => d.side === 'S').sort((p, q) => p.x - q.x)) {
        const open = t.doors[d.id].open > 0.9 && t.speed === 0;
        if (open) { out.push({ x: cx, y: ty, w: tx + d.x - cx, h: BODY_D }); out.push({ x: tx + d.x, y: ty, w: d.w, h: BODY_D - WALL_T - 6 }); cx = tx + d.x + d.w; }
      }
      out.push({ x: cx, y: ty, w: tx + TOTAL - cx, h: BODY_D });
    }
    // scenery trees
    const ci = Math.floor(a.x / 256);
    for (let c = ci - 1; c <= ci + 1; c++) { const ch = this.world.chunk(c); for (const o of ch.occ) if (o.round || o.top >= 30) out.push({ x: o.x + 2, y: o.y + 1, w: o.w - 4, h: o.h - 2, round: o.round }); }
    if (this.extraColliders) for (const c of this.extraColliders) out.push(c);
    return out;
  }
  // platform edge guard with openings only where a stopped train has an open door
  _edgePieces(c) {
    const gaps = [];
    for (const id in this.world.trains) {
      const t = this.world.trains[id];
      if (!t.visible || t.speed !== 0 || Math.abs(t.trackY - (c.track ?? 0)) > 1) continue;
      for (const d of DOORS) if (d.side === 'S' && t.doors[d.id].open > 0.9) gaps.push([t.x + d.x, t.x + d.x + d.w]);
    }
    if (!gaps.length) return [c];
    gaps.sort((p, q) => p[0] - q[0]);
    const out = []; let x = c.x;
    for (const [g0, g1] of gaps) { if (g1 <= x || g0 >= c.x + c.w) continue; if (g0 > x) out.push({ ...c, x, w: g0 - x }); x = Math.max(x, g1); }
    if (x < c.x + c.w) out.push({ ...c, x, w: c.x + c.w - x });
    return out;
  }
  _moveActor(a, dx, dy) {
    const rects = this.collidersFor(a);
    const t = a.parent !== 'world' ? this.world.trains[a.parent] : null;
    const solid = (R) => {
      if (R.doorId && t) { const d = t.doors[R.doorId]; return !(d && d.open > 0.8 && (DOORS.find(x => x.id === R.doorId).side === 'E' || t.speed === 0)); }
      if (R.seatId) return true;
      return true;
    };
    const pos = { x: a.x, y: a.y };
    moveCircle(pos, a.r, dx, dy, rects, solid);
    a.x = pos.x; a.y = pos.y;
    this._parentTransfer(a);
  }
  _parentTransfer(a) {
    if (a.parent !== 'world') {
      const t = this.world.trains[a.parent];
      if (a.y > BODY_D - 1 && t.speed === 0) a.setParent(this.world, 'world');
    } else {
      for (const id of ['main', 'mara']) {
        const t = this.world.trains[id]; if (!t.visible || t.speed !== 0) continue;
        for (const d of DOORS.filter(d => d.side === 'S')) {
          if (t.doors[d.id].open < 0.9) continue;
          const lx = a.x - t.x, ly = a.y - t.y0;
          if (lx >= d.x && lx < d.x + d.w && ly < BODY_D - 2 && ly > BODY_D - 20) { a.setParent(this.world, id); return; }
        }
      }
    }
  }
  _animate(a, dt) {
    const rate = a.pose === 'walk' || a.pose === 'carry' ? (a.speed > 60 ? 10 : 7) : a.pose === 'idle' || a.pose === 'phone' ? 1.2 : a.pose === 'sleep' ? 0.6 : 0;
    a.frame += dt * rate;
  }

  // ---------- doors ----------
  _updateDoors(dt) {
    const t = this.train;
    for (const d of DOORS) {
      const st = t.doors[d.id];
      if (d.side === 'E') {
        // automatic internal doors open when an actor approaches, unless locked
        let near = false;
        for (const a of this.actors) if (a.parent === 'main' && Math.abs(a.x - (d.x + d.w / 2)) < 22 && a.y > AISLE_Y0 - 6 && a.y < AISLE_Y1 + 6) near = true;
        st.target = st.locked ? 0 : near ? 1 : (st.keepOpen ? 1 : 0);
      }
      const prev = st.open;
      st.open = st.target > st.open ? Math.min(1, st.open + dt * 3.5) : Math.max(0, st.open - dt * 3.5);
      if (prev < 0.05 && st.open >= 0.05 && this.inTrain()) this.audio?.sfx('door_open');
      if (prev > 0.95 && st.open <= 0.95 && this.inTrain() && d.side === 'S') this.audio?.sfx('door_close');
    }
  }
  setDoorsS(open) { for (const d of DOORS) if (d.side === 'S') this.train.doors[d.id].target = open ? 1 : 0; }

  // ---------- interaction ----------
  addInteract(it) { this.interactables = this.interactables.filter(x => x.id !== it.id); this.interactables.push(it); return it; }
  removeInteract(id) { this.interactables = this.interactables.filter(x => x.id !== id); }
  _itWorld(it) {
    const x = typeof it.x === 'function' ? it.x(this) : it.x, y = typeof it.y === 'function' ? it.y(this) : it.y;   // may follow an actor
    if (!it.parent || it.parent === 'world') return [x, y];
    const t = this.world.trains[it.parent]; return [t.x + x, t.y0 + y];
  }
  _updateInteract() {
    this.overlay.prompt = null; this.focus = null;
    if (!this.controllable || this.mode !== 'play') return;
    const p = this.player;
    const [px, py] = p.worldPosExact(this.world);
    const fx = { right: 1, left: -1 }[p.dir] || 0, fy = { down: 1, up: -1 }[p.dir] || 0;
    let best = null, bestS = 1e9;
    for (const it of this.interactables) {
      if (it.enabled && !it.enabled(this)) continue;
      if (it.parent && it.parent !== 'world' && it.parent !== p.parent && !it.anyParent) continue;
      const [ix, iy] = this._itWorld(it);
      const dx = ix - px, dy = iy - py, d = Math.hypot(dx, dy);
      const r = it.r || 16;
      if (d > r) continue;
      const facing = d < 4 ? 1 : (dx * fx + dy * fy) / d;
      const s = d - facing * 6 - (it.priority || 0);
      if (s < bestS) { bestS = s; best = it; }
    }
    if (!best) return;
    this.focus = best;
    const [ix, iy] = this._itWorld(best);
    // world anchor only: render() places it with that frame's camera (this.cam here is the last render's, which lags a moving train)
    this.overlay.prompt = { text: typeof best.label === 'function' ? best.label(this) : best.label, key: this.input.label('interact'), wx: ix, wy: iy - (best.z ?? 18) };
    if (this.input.consume('interact')) { this.idleT = 0; this.hintLevel = 0; best.act(this); }
  }

  // ---------- captions / dialogue ----------
  // returns a generator for use with yield*
  *say(speaker, text, opts = {}) {
    const color = opts.color || (speaker || '').toLowerCase();
    const cps = 38;
    const cap = { speaker, text, shown: '', color, italic: opts.italic, waitInput: opts.wait ?? !this.settings.autoAdvance, done: false, t: 0, blocking: false, edge: opts.edge };
    this.overlay.caption = cap;
    if (opts.sfx) this.audio?.sfx(opts.sfx);
    const readT = Math.max(1.6, text.length / 15 + 0.8) * (opts.slow || 1);
    let t = 0;
    while (true) {
      const dt = yield { t: 'frame', n: 0 };
      t += 1 / 60;
      if (this.director.skipping) { cap.shown = text; cap.done = true; break; }
      const n = Math.min(text.length, Math.floor(t * cps * (this.settings.textSpeed || 1)));
      cap.shown = text.slice(0, n);
      if (n >= text.length) cap.done = true;
      if (this.input.pressed.interact && this.controllable === false && this.overlay.caption === cap) {
        this.input.pressed.interact = false;
        if (!cap.done) { cap.shown = text; cap.done = true; t = text.length / cps; continue; }
        break;
      }
      if (cap.done && !cap.waitInput && t > readT + (opts.hold || 0)) break;
      if (cap.done && cap.waitInput && opts.maxWait && t > opts.maxWait) break;
    }
    if (this.overlay.caption === cap) this.overlay.caption = null;
    if (opts.gap !== 0) yield (opts.gap ?? 0.25);
  }
  // non-blocking caption for interactive play (bark)
  bark(speaker, text, opts = {}) {
    const name = 'bark' + (this._barkN = (this._barkN || 0) + 1);
    const self = this;
    this.director.stop(this._lastBark);
    this._lastBark = name;
    this.director.run(name, (function* () { yield* self.say(speaker, text, { ...opts, wait: false }); })());
  }
  *choose(options) {
    // a passing remark gives way to a question put to the player
    if (this._lastBark && this.director.running(this._lastBark)) { this.director.stop(this._lastBark); this.overlay.caption = null; }
    this.overlay.choice = { options, index: 0, result: null };
    this.audio?.sfx('ui_move');
    while (this.overlay.choice && this.overlay.choice.result == null) yield null;
    const r = this.overlay.choice ? this.overlay.choice.result : 0;
    this.overlay.choice = null;
    return r;
  }
  _updateChoice() {
    const ch = this.overlay.choice;
    if (this.input.pressed.up) { ch.index = (ch.index + ch.options.length - 1) % ch.options.length; this.audio?.sfx('ui_move'); }
    if (this.input.pressed.down) { ch.index = (ch.index + 1) % ch.options.length; this.audio?.sfx('ui_move'); }
    if (this.input.pressed.interact) { ch.result = ch.index; this.input.pressed.interact = false; this.audio?.sfx('ui_select'); }
    if (this.director.skipping) ch.result = 0;
  }
  _updateCaption(dt) { }
  card(title, body, opts = {}) { this.overlay.card = { title, body, paper: opts.paper, key: this.input.label('interact'), onClose: opts.onClose }; this.audio?.sfx('inspect'); }
  *cardWait(title, body, opts) { let closed = false; this.card(title, body, { ...opts, onClose: () => { closed = true; } }); while (!closed) yield null; }

  // ---------- objectives / hints ----------
  setObjective(text, hints = []) {
    if (this.objective && this.objective.text === text) return;
    this.objective = { text, hints, t: 0 };
    this.overlay.objective = { text, a: 0, t: 0 };
    this.hintLevel = 0; this.idleT = 0; this.overlay.hint = null;
  }
  clearObjective() { this.objective = null; if (this.overlay.objective) this.overlay.objective.fade = true; this.overlay.hint = null; }
  _updateObjective(dt) {
    const o = this.overlay.objective;
    if (o) {
      o.t += dt;
      if (o.fade) { o.a -= dt; if (o.a <= 0) this.overlay.objective = null; }
      else if (o.t < 8) o.a = Math.min(1, o.a + dt * 1.5);
      else o.a = Math.max(0.0, o.a - dt * 0.3);
      if (this.input.pressed.phone && this.controllable) { o.t = 0; o.a = 1; }
    }
    // progressive hints when idle/stuck
    if (this.objective && this.settings.hints && this.controllable) {
      const lvl = this.idleT > 75 ? 2 : this.idleT > 40 ? 1 : 0;
      const req = this.input.pressed.hint;
      if (req) this.hintLevel = Math.min((this.objective.hints || []).length, this.hintLevel + 1);
      const L = Math.max(lvl, this.hintLevel);
      if (L > 0 && this.objective.hints[L - 1]) {
        this.overlay.hint = { text: this.objective.hints[L - 1], a: 1 };
        if (this.overlay.objective) { this.overlay.objective.a = 1; this.overlay.objective.t = 0; }
      }
    }
    if (this.overlay.hint && !this.objective) this.overlay.hint = null;
  }

  // ---------- camera ----------
  focusOn(target, opts = {}) { this.cam.shot = { ...target, ...opts }; this.cam.blendSpeed = opts.speed ?? 2.2; }
  release() { this.cam.shot = null; this.cam.blendSpeed = 3; }
  _camTarget() {
    const s = this.cam.shot;
    if (s) {
      if (s.actor) { const [x, y] = s.actor.worldPosExact(this.world); return [x + (s.dx || 0), y + (s.dy || 0)]; }
      if (s.parent && s.parent !== 'world') { const t = this.world.trains[s.parent]; return [t.x + s.x, t.y0 + s.y]; }
      return [s.x, s.y];
    }
    const [x, y] = this.player.worldPosExact(this.world);
    let ty = y - 10;
    if (this.inTrain()) { const t = this.train; ty = t.y0 + 34; } // keep the whole coach framed
    return [x + this.cam.lead, ty];
  }
  _updateCamera(dt) {
    const c = this.cam;
    const p = this.player;
    // velocity lead when walking horizontally
    const lead = p.speed > 0 && !c.shot ? ({ right: 14, left: -14 }[p.dir] || 0) : 0;
    c.lead = damp(c.lead, lead, 1.5, dt);
    const [tx, ty] = this._camTarget();
    // follow in the frame of the moving train: add train delta directly so no lag/jitter while travelling
    const t = this.train;
    const ride = (this.inTrain() || (c.shot && c.shot.parent === 'main')) ? (t.x - t.prevX) : 0;
    c.fx += ride; 
    const k = c.snap ? 1 : 1 - Math.exp(-(c.blendSpeed || 3) * dt);
    c.fx += (tx - c.fx) * k; c.fy += (ty - c.fy) * k;
    c.snap = false;
    if (c.shake > 0) c.shake = Math.max(0, c.shake - dt);
  }
  snapCamera() { const [tx, ty] = this._camTarget(); this.cam.fx = tx; this.cam.fy = ty; }

  // ---------- render ----------
  render(dtReal) {
    const R = this.renderer, W = R.W, H = R.H;
    const sh = this.cam.shake > 0 && this.settings.shake ? Math.sin(this.simTime * 60) * this.cam.shake * 2 : 0;
    const cam = { x: Math.round(this.cam.fx - W / 2 + sh), y: Math.round(this.cam.fy - H / 2), w: W, h: H };
    this.cam.x = cam.x; this.cam.y = cam.y;
    const pr = this.overlay.prompt;
    if (pr) { pr.sx = (pr.wx - cam.x) * R.scale; pr.sy = (pr.wy - cam.y) * R.scale; }
    const dl = this.dl; dl.reset();
    const world = this.world;
    world.env = this.env;
    collectGround(dl, world, cam);
    collectScenery(dl, world, cam);
    world.viewInside = this.forceInside ?? world.insideFade;
    for (const id in world.trains) collectTrain(dl, world, world.trains[id], cam, { steam: this.locks.has('tea'), inside: id === 'main' && this.forceInside != null ? this.forceInside : (this.player.parent === id ? world.insideFade : (world.trains[id].viewInside || 0)) });   // viewInside: a scene can open a train the player is outside (seen through glass, or faded when it stands between camera and player)
    for (const a of this.actors) collectActor(dl, world, a, cam);
    if (this.extraDraw) this.extraDraw(dl, cam);
    const t = this.train;
    const roofed = (gx, gy) => {
      for (const id in world.trains) { const tr = world.trains[id]; if (tr.visible && gx > tr.x && gx < tr.x + TOTAL && gy > tr.y0 && gy < tr.y0 + BODY_D) return true; }
      for (const loc of world.locations) if (loc.roofed && gx > loc.x0 && gx < loc.x1 && loc.roofed(gx, gy)) return true;
      return false;
    };
    weatherFx(dl, world, cam, this.simTime, this.env.weather, roofed);
    const env = { ...this.env, grade: { ...this.env.grade, fade: Math.max(this.fade, this.env.grade.fade || 0), fadeCol: this.fadeCol } };
    if (this.settings.reduceFlash) env.grade.bloom = (env.grade.bloom ?? 0.8) * 0.7;
    const fr = dl.frame(env, cam, this.simTime);
    fr.debugView = this.debugView;
    { const [px, py] = this.player.worldPos(world); fr.hole = { x: px - cam.x, y: py - 12 - cam.y, r: this.holeR ?? 46 }; }
    R.render(fr);
    this.overlay.debugText = this.showPerf ? this.perfLines() : null;
    this.overlay.draw(this, dtReal);
    // objective/caption fade handled in overlay
  }
  perfLines() {
    const ms = this.stats.ms; const s = [...ms].sort((a, b) => a - b);
    const med = s[Math.floor(s.length * 0.5)] || 0, p95 = s[Math.floor(s.length * 0.95)] || 0;
    const st = this.renderer.stats;
    return [`frame med ${med.toFixed(1)}ms p95 ${p95.toFixed(1)}ms`, `sprites ${st.sprites} lights ${st.lights} occ ${st.occ} fx ${st.fx}`, `res ${this.renderer.W}x${this.renderer.H} x${this.renderer.scale}`, `train x ${this.train.x.toFixed(0)} v ${this.train.speed.toFixed(0)}`, `player ${this.player.parent} ${this.player.x.toFixed(0)},${this.player.y.toFixed(0)}`, `scene ${this.sceneId || '-'} env ${this.envName || ''}`];
  }

  // ---------- audio bridge ----------
  _audioUpdate(dt) {
    if (!this.audio) return;
    const e = this.env;
    this.audio.update(dt, { trainSpeed: this.train.speed, inside: this.world.insideFade, rain: e.weather?.rain || 0, snow: e.weather?.snow || 0, wind: e.wind ?? (e.weather?.snow ? 0.6 : 0.2), tunnel: this.world.biomeAt(this.train.x + 400) === 'tunnel' && this.inTrain() ? 1 : 0, liminal: this.fact('liminal_awake') && !this.fact('apparent_awake') ? 1 : 0, heaterHum: (this.heaterHum || 0) * this.world.insideFade, radioStatic: this.radioStatic || 0, crowd: (this.crowd || 0) * (this.inTrain() ? 0.6 * Math.max(0, 1 - this.train.speed / 15) : 1), paused: this.paused });
  }

  // ---------- pause ----------
  openPause() { if (this.makePauseMenu) { this.paused = true; this.overlay.menu = this.makePauseMenu(); this.audio?.sfx('ui_select'); } }
  closeMenu() { this.overlay.menu = null; this.paused = false; }
}
