// Puzzle panels: abstract, readable device interfaces drawn over the world.
// One shared interaction language: move the cursor with left/right (or up/down), interact to operate,
// back to step away. Indicator lamps are dark / amber / green and every state also has a text label,
// so colour is never the only cue. Wrong answers are harmless and reversible.
import { COL } from '../ui/overlay.js';
import { LINE_H, wrap } from '../ui/font.js';

const LAMP = { off: ['#1c1a18', '#2a2622', 'OFF'], amber: ['#ffb347', '#a8641c', 'FAULT'], green: ['#8af0a0', '#2c8a4a', 'OK'], red: ['#ff6a5a', '#8a2a22', 'STOP'], white: ['#f4f0e0', '#9a9488', 'ON'] };

export function drawLamp(ov, x, y, state, r) {
  const ctx = ov.ctx, [c, d] = LAMP[state] || LAMP.off;
  ctx.fillStyle = '#0c0b0a'; ctx.fillRect(x - r - ov.u, y - r - ov.u, (r + ov.u) * 2, (r + ov.u) * 2);
  ctx.fillStyle = d; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  if (state !== 'off') { ctx.fillStyle = c; ctx.fillRect(x - r + ov.u, y - r + ov.u, r * 2 - ov.u * 2, r * 2 - ov.u * 2); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(x - r + ov.u, y - r + ov.u, ov.u, ov.u); }
}

// Generic device frame. Subclasses provide controls and draw the body.
export class Panel {
  constructor(title, opts = {}) { this.title = title; this.opts = opts; this.cursor = 0; this.status = opts.status || ''; this.statusCol = COL.dim; this.t = 0; this.closing = false; this.wrong = 0; this.flash = 0; }
  get controls() { return []; }
  update(g, dt) {
    this.t += dt; this.flash = Math.max(0, this.flash - dt);
    if (g.input.label) this._lab = { i: g.input.label('interact'), b: g.input.label('back') };
    const inp = g.input, n = this.controls.length;
    if (this.busy) { this.busy -= dt; if (this.busy <= 0) { this.busy = 0; const f = this.after; this.after = null; f && f(g); } return; }
    if (n) {
      if (inp.pressed.left || inp.pressed.up) { this.cursor = (this.cursor + n - 1) % n; g.audio?.sfx('ui_move'); }
      if (inp.pressed.right || inp.pressed.down) { this.cursor = (this.cursor + 1) % n; g.audio?.sfx('ui_move'); }
      if (inp.consume('interact')) { const c = this.controls[this.cursor]; if (c && !c.disabled) c.act(g); }
    }
    if (inp.consume('back') && !this.opts.noClose) this.close(g);
    if (this.tick) this.tick(g, dt);
  }
  wait(sec, fn) { this.busy = sec; this.after = fn; }
  say(text, col = COL.dim) { this.status = text; this.statusCol = col; }
  close(g, solved = false) { if (g.overlay.panel === this) g.overlay.panel = null; g.audio?.sfx('ui_back'); this.opts.onClose && this.opts.onClose(g, solved); }
  frame(ov, w, h) {
    const u = ov.u;
    const x = Math.round((ov.W - w) / 2), y = Math.round((ov.H - h) / 2 - ov.H * 0.06);
    ov.ctx.fillStyle = 'rgba(0,0,0,0.45)'; ov.ctx.fillRect(0, 0, ov.W, ov.H);
    ov.box(x - u * 2, y - u * 2, w + u * 4, h + u * 4, '#151413', '#4a3e2c');
    ov.box(x, y, w, h, '#24221f', '#5e5240');
    // rivets
    ov.ctx.fillStyle = '#6a604e';
    for (const [rx, ry] of [[x + u * 3, y + u * 3], [x + w - u * 4, y + u * 3], [x + u * 3, y + h - u * 4], [x + w - u * 4, y + h - u * 4]]) ov.ctx.fillRect(rx, ry, u, u);
    ov.text(this.title, x + u * 8, y + u * 6, COL.warm);
    return { x, y, w, h, u };
  }
  footer(ov, F, keys) {
    const u = ov.u;
    if (this.status) { const lines = wrap(this.status, Math.floor((F.w - u * 16) / u)); let yy = F.y + u * 86; for (const l of lines) { ov.text(l, F.x + u * 8, yy, this.statusCol); yy += (LINE_H + 2) * u; } }
    if (this._lab) keys = keys.replace('[E]', `[${this._lab.i}]`).replace('[ESC]', `[${this._lab.b}]`);
    ov.text(keys, F.x + F.w - ov.tw(keys) - u * 6, F.y + F.h - u * 4 - LINE_H * u + u, '#6e6656');
  }
  // a selectable control slot with label & value
  slot(ov, x, y, w, h, sel, label, value, lampState, disabled) {
    const u = ov.u, ctx = ov.ctx;
    ov.box(x, y, w, h, sel ? '#3a3226' : '#1b1a18', sel ? COL.warm : '#3e3628');
    if (lampState) drawLamp(ov, x + w / 2, y + u * 7, lampState, u * 3);
    const lw = ov.tw(label);
    ov.text(label, Math.round(x + (w - lw) / 2), y + h - u * 22, disabled ? '#5a5448' : COL.ink);
    if (value != null) { const vw = ov.tw(value); ov.text(value, Math.round(x + (w - vw) / 2), y + h - u * 11, sel ? COL.warm : COL.dim); }
  }
}

// ------------------------------------------------------------------ Emergency power / supply routing
// Isolator + one branch selector + engage. Used in coach A (E02), Ashfield signal cabinet (J03),
// the North Yard store (C02) and the Listening Post breaker (L02).
export class PowerPanel extends Panel {
  constructor(o) {
    super(o.title || 'EMERGENCY SUPPLY', o);
    this.o = o; this.iso = false; this.branch = -1; this.engaged = false; this.solved = false;
    this.say(o.intro || 'Close the isolator, select one branch, then engage.');
  }
  get controls() {
    const o = this.o;
    const c = [{ label: 'ISOLATOR', value: this.iso ? 'CLOSED' : 'OPEN', lamp: this.iso ? 'white' : 'off', act: (g) => { if (this.solved) return; this.iso = !this.iso; this.engaged = false; g.audio?.sfx(this.iso ? 'switch_on' : 'switch_off'); this.say(this.iso ? 'Isolator closed. Supply available.' : 'Isolator open. No supply.'); } }];
    o.branches.forEach((b, i) => c.push({ label: b.label, value: this.branch === i ? 'SELECTED' : '-', lamp: this.engaged && this.branch === i ? (i === o.correct ? 'green' : 'amber') : this.branch === i ? 'white' : 'off', act: (g) => { if (this.solved) return; this.branch = i; this.engaged = false; g.audio?.sfx('switch_on'); this.say(`Branch ${b.label} selected. ${b.desc || ''}`); } }));
    c.push({ label: 'ENGAGE', value: this.solved ? 'LIVE' : 'PRESS', lamp: this.solved ? 'green' : this.engaged ? 'amber' : 'off', act: (g) => this.engage(g) });
    return c;
  }
  engage(g) {
    if (this.solved) { this.close(g, true); return; }
    const o = this.o;
    g.audio?.sfx('relay');
    if (!this.iso) { this.say('Nothing happens. The isolator is still open.', '#e0a070'); this.flash = 0.4; return; }
    if (this.branch < 0) { this.say('Relay clicks, then drops out. No branch selected.', '#e0a070'); return; }
    this.engaged = true;
    if (this.branch === o.correct) {
      this.solved = true; this.say(o.success || 'Relay holds. Supply live.', '#9ae0a8');
      g.audio?.sfx('power_up');
      this.wait(1.4, (g) => { this.close(g, true); o.onSolve && o.onSolve(g); });
    } else {
      this.wrong++;
      const b = o.branches[this.branch];
      this.say((b.wrong || 'The lamp stays amber. That branch does not feed what you need.') + (this.wrong >= 2 && o.hint ? '  ' + o.hint : ''), '#e0b070');
      g.audio?.sfx('fault');
      o.onWrong && o.onWrong(g, this.branch, this.wrong);
    }
  }
  draw(ov, g) {
    const u = ov.u, cs = this.controls;
    const sw = u * 52, gap = u * 4;
    const w = Math.max(cs.length * sw + (cs.length - 1) * gap + u * 16, u * 200), h = u * 128;
    const F = this.frame(ov, w, h);
    if (this.o.legend) { let yy = F.y + u * 18; for (const l of this.o.legend) { ov.text(l, F.x + u * 8, yy, '#c8b890', u); yy += (LINE_H + 1) * u; } }
    const y0 = F.y + u * 40;
    cs.forEach((c, i) => this.slot(ov, F.x + u * 8 + i * (sw + gap), y0, sw, u * 40, i === this.cursor, c.label, c.value, c.lamp));
    this.footer(ov, F, '[←→] select  [E] operate  [ESC] step back');
  }
}

// ------------------------------------------------------------------ Cab: driverless controls (E03, later stops)
// Throttle notches and brake positions with a posted card. Correct order: throttle OFF, brake SERVICE.
export class CabPanel extends Panel {
  constructor(g, o) {
    super('DRIVING DESK', o);
    this.o = o; this.g = g;
    this.thr = o.throttle ?? 2; this.brk = 0; this.doorsDone = false;
    this.say(o.intro || 'Posted card: TO STOP — 1. Throttle to OFF.  2. Brake to SERVICE.  At platform: DOORS RELEASE.');
  }
  get controls() {
    const t = this.g.train;
    const BR = ['RELEASE', 'HOLD', 'SERVICE'];
    const c = [
      { label: 'THROTTLE', value: this.thr === 0 ? 'OFF' : 'NOTCH ' + this.thr, lamp: this.thr ? 'amber' : 'off', act: (g) => { if (this.stopping) return; this.thr = (this.thr + 2) % 3; g.audio?.sfx('lever'); this.say(this.thr ? `Throttle notch ${this.thr}. The train surges.` : 'Throttle OFF. The motors go quiet, the train coasts.'); this.check(g); } },
      { label: 'BRAKE', value: BR[this.brk], lamp: this.brk === 2 ? 'green' : this.brk ? 'white' : 'off', act: (g) => { if (this.stopping) return; this.brk = (this.brk + 1) % 3; g.audio?.sfx('lever'); this.check(g); } },
      { label: 'DOORS', value: this.doorsDone ? 'RELEASED' : t.speed > 0 ? 'LOCKED' : 'RELEASE', lamp: this.doorsDone ? 'green' : t.speed > 0 ? 'red' : 'white', disabled: t.speed > 0, act: (g) => { if (t.speed > 0) { this.say('Doors are interlocked while moving.', '#e0b070'); g.audio?.sfx('fault'); return; } if (this.doorsDone) return; this.doorsDone = true; g.audio?.sfx('relay'); this.say('Doors released.', '#9ae0a8'); this.o.onDoors && this.o.onDoors(g); this.wait(0.9, (g) => this.close(g, true)); } },
    ];
    return c;
  }
  check(g) {
    if (this.stopping) return;
    if (this.brk === 2 && this.thr > 0) { this.say('Brake is fighting the throttle. Throttle first.', '#e0b070'); g.audio?.sfx('fault'); this.wrong++; return; }
    if (this.brk === 1) { this.say('HOLD: only works at a standstill.'); return; }
    if (this.brk === 2 && this.thr === 0) {
      this.stopping = true; this.say('Service brake applied. The train begins to slow.', '#9ae0a8');
      g.audio?.sfx('brake');
      this.wait(1.0, (g) => { this.close(g, true); this.o.onBrake && this.o.onBrake(g); });
      return;
    }
    if (this.brk === 0) this.say('Brake released.');
  }
  draw(ov, g) {
    const u = ov.u, cs = this.controls, sw = u * 60, gap = u * 6;
    const w = cs.length * sw + (cs.length - 1) * gap + u * 16 + u * 70, h = u * 128;
    const F = this.frame(ov, w, h);
    const y0 = F.y + u * 40;
    cs.forEach((c, i) => this.slot(ov, F.x + u * 8 + i * (sw + gap), y0, sw, u * 40, i === this.cursor, c.label, c.value, c.lamp, c.disabled));
    // speed gauge
    const gx = F.x + F.w - u * 70, gy = F.y + u * 22;
    ov.box(gx, gy, u * 62, u * 58, '#141312', '#3e3628');
    const sp = g.train.speed, frac = Math.min(1, sp / 240);
    ov.text('SPEED', gx + u * 4, gy + u * 4, COL.dim);
    ov.ctx.fillStyle = '#2a2622'; ov.ctx.fillRect(gx + u * 4, gy + u * 18, u * 54, u * 6);
    ov.ctx.fillStyle = frac > 0.05 ? '#f2c46a' : '#8af0a0'; ov.ctx.fillRect(gx + u * 4, gy + u * 18, Math.round(u * 54 * frac), u * 6);
    ov.text(sp < 0.5 ? 'STOPPED' : Math.round(sp / 3) + ' KM/H', gx + u * 4, gy + u * 30, COL.ink);
    ov.text(this.o.ahead || 'LINE AHEAD: —', gx + u * 4, gy + u * 44, '#9ad0ff');
    this.footer(ov, F, '[←→] select  [E] operate  [ESC] step back');
  }
}

// ------------------------------------------------------------------ Route diagrams (Ashfield)
// Geometry in a 240x110 box: platform at left, points A and B, three ends (yard / siding / loop).
const RD = {
  plat: [[6, 70], [60, 70]], a: [90, 70],
  aN: [[90, 70], [160, 70], [190, 82], [232, 100]],   // loop (curves away south-east and back)
  aR: [[90, 70], [140, 38]],                            // up toward B
  b: [140, 38],
  bN: [[140, 38], [180, 18], [232, 8]],                 // yard (north-east)
  bR: [[140, 38], [206, 38]],                           // siding to buffer stop
};
export function routeOf(A, B) { return !A ? 'loop' : B ? 'siding' : 'yard'; }
export function drawRouteDiagram(ov, x, y, w, h, st, opts = {}) {
  const ctx = ov.ctx, sx = w / 240, sy = h / 110, u = ov.u;
  const P = ([px, py]) => [Math.round(x + px * sx), Math.round(y + py * sy)];
  const line = (pts, col, wd) => { ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.lineCap = 'square'; ctx.beginPath(); pts.forEach((p, i) => { const [a, b] = P(p); i ? ctx.lineTo(a, b) : ctx.moveTo(a, b); }); ctx.stroke(); };
  const dim = '#4a443a', lit = '#ffd890', base = '#8a826e';
  const route = routeOf(st.A, st.B);
  const legs = { plat: RD.plat, aN: RD.aN, aR: RD.aR, bN: RD.bN, bR: RD.bR };
  for (const k in legs) line(legs[k], dim, u * 2);
  // set path (points blades) in base colour, lit progressively when the signal clears
  const path = route === 'loop' ? ['plat', 'aN'] : route === 'yard' ? ['plat', 'aR', 'bN'] : ['plat', 'aR', 'bR'];
  path.forEach((k, i) => line(legs[k], opts.progress != null && opts.progress * path.length > i ? lit : base, u * 2));
  // points markers
  for (const [k, p] of [['A', RD.a], ['B', RD.b]]) { const [a, b] = P(p); ctx.fillStyle = '#e8dcc0'; ctx.fillRect(a - u, b - u, u * 2, u * 2); ov.text(opts.leverLabels ? (k === 'A' ? '2' : '4') : k, a - u * 2, b + u * 3, '#c8b890'); }
  // buffer stop
  { const [a, b] = P([206, 38]); ctx.fillStyle = '#c8b890'; ctx.fillRect(a, b - u * 3, u, u * 6); }
  // signal at the platform end
  { const [a, b] = P([60, 70]); drawLamp(ov, a, b - u * 6, st.signal ? 'green' : 'red', u * 2); }
  if (opts.labels) {
    const t = (txt, px, py, col = '#e8dcc0') => { const [a, b] = P([px, py]); ov.text(txt, a, b, col); };
    t('ASHFIELD', 4, 76); t('✱ NORTH YARD', 168, 0); t('then LISTENING POST', 168, 9, '#9a927e'); t('⊥ SIDING', 196, 44); t('LOOP (back to Ashfield)', 120, 96);
  }
}

export class DiagramPanel extends Panel {
  constructor(o = {}) { super(o.title || 'ROUTE DIAGRAM  ASHFIELD JUNCTION', o); this.say(o.note || 'Painted on a weathered board. The points are lettered A and B.'); }
  draw(ov, g) { const u = ov.u; const F = this.frame(ov, u * 270, u * 150); ov.box(F.x + u * 8, F.y + u * 18, F.w - u * 16, u * 96, '#e4dac4', '#8a7650'); drawRouteDiagram(ov, F.x + u * 14, F.y + u * 24, F.w - u * 40, u * 80, { A: true, B: false, signal: false }, { labels: true }); this.footer(ov, F, '[ESC] close'); }
  update(g, dt) { super.update(g, dt); if (g.input.consume('interact')) this.close(g); }
}

export class LeverPanel extends Panel {
  constructor(o) {
    super('LEVER FRAME  ASHFIELD', o);
    this.o = o; this.lv = { 1: false, 2: false, 3: false, 4: false }; this.solved = false; this.prog = null; this.cursor = 1;
    this.say(o.powered ? 'Plates: 1 SIGNAL  2 POINTS  3 (padlocked)  4 POINTS. The track ends have worn blank.' : 'The levers will not move. The interlock has no power.');
  }
  get controls() {
    const names = { 1: 'SIGNAL', 2: 'POINTS', 3: 'SPARE', 4: 'POINTS' };
    return [1, 2, 3, 4].map(n => ({ label: `${n} ${names[n]}`, value: this.lv[n] ? 'REVERSE' : 'NORMAL', lamp: n === 1 ? (this.lv[1] ? 'green' : 'red') : this.lv[n] ? 'white' : 'off', act: (g) => this.pull(g, n) }));
  }
  pull(g, n) {
    if (this.solved) return;
    if (!this.o.powered) { g.audio?.sfx('door_locked'); this.say('Locked solid. The signal cabinet needs power first.', '#e0b070'); return; }
    if (n === 3) { g.audio?.sfx('door_locked'); this.say('Lever 3 is padlocked. Out of use.', '#e0b070'); return; }
    if (n !== 1 && this.lv[1]) { g.audio?.sfx('door_locked'); this.say('Points are locked while the signal is off. Put lever 1 back first.', '#e0b070'); return; }
    if (n === 1 && this.lv[1]) { this.lv[1] = false; g.audio?.sfx('lever'); this.say('Signal back to danger.'); return; }
    g.audio?.sfx('lever');
    if (n !== 1) { this.lv[n] = !this.lv[n]; g.audio?.sfx('points_turn'); this.say(`Points ${n === 2 ? 'A' : 'B'} thrown ${this.lv[n] ? 'REVERSE' : 'NORMAL'}.`); return; }
    const r = routeOf(this.lv[2], this.lv[4]);
    if (r === 'siding') { g.audio?.sfx('door_locked'); this.wrong++; this.say('Lever 1 will not come over: no signal into a dead end.', '#e0b070'); this.o.onWrong && this.o.onWrong(g, r, this.wrong); return; }
    this.lv[1] = true; this.prog = 0;
    if (r === 'loop') { this.wrong++; this.say('Signal clears. The lit line bends away south and back on itself.', '#e0b070'); this.o.onWrong && this.o.onWrong(g, r, this.wrong); return; }
    this.solved = true; g.audio?.sfx('signal_chime'); this.say('Signal clears. The route lights up toward the north-east.', '#9ae0a8');
    this.wait(2.2, (g) => { this.close(g, true); this.o.onSolve && this.o.onSolve(g); });
  }
  tick(g, dt) { if (this.prog != null) this.prog = Math.min(1, this.prog + dt * 0.8); }
  update(g, dt) { super.update(g, dt); if (this.busy) this.tick(g, dt); }
  draw(ov, g) {
    const u = ov.u, cs = this.controls, sw = u * 52, gap = u * 4;
    const w = cs.length * sw + (cs.length - 1) * gap + u * 16, h = u * 196;
    const F = this.frame(ov, w, h);
    ov.box(F.x + u * 8, F.y + u * 18, F.w - u * 16, u * 70, '#141312', '#3e3628');
    drawRouteDiagram(ov, F.x + u * 14, F.y + u * 22, F.w - u * 28, u * 62, { A: this.lv[2], B: this.lv[4], signal: this.lv[1] }, { leverLabels: true, progress: this.lv[1] ? this.prog : null });
    const y0 = F.y + u * 96;
    cs.forEach((c, i) => this.slot(ov, F.x + u * 8 + i * (sw + gap), y0, sw, u * 40, i === this.cursor, c.label, c.value, c.lamp));
    const save = F.h; F.h = save; this.statusY = 0;
    if (this.status) { const lines = wrap(this.status, Math.floor((F.w - u * 16) / u)); let yy = y0 + u * 46; for (const l of lines) { ov.text(l, F.x + u * 8, yy, this.statusCol); yy += (LINE_H + 2) * u; } }
    let keys = '[←→] select  [E] pull  [ESC] step back';
    if (this._lab) keys = keys.replace('[E]', `[${this._lab.i}]`).replace('[ESC]', `[${this._lab.b}]`);
    ov.text(keys, F.x + F.w - ov.tw(keys) - u * 6, F.y + F.h - u * 4 - LINE_H * u + u, '#6e6656');
  }
}

// ------------------------------------------------------------------ Departure (doors, brake, throttle)
export class DepartPanel extends Panel {
  constructor(g, o) { super('DRIVING DESK', o); this.o = o; this.g = g; this.doors = false; this.brk = 1; this.thr = 0; this.say(o.intro || 'Posted card: TO DEPART — 1. DOORS CLOSE.  2. Brake RELEASE.  3. Throttle to NOTCH 1.'); }
  get controls() {
    return [
      { label: 'DOORS', value: this.doors ? 'CLOSED' : 'OPEN', lamp: this.doors ? 'green' : 'amber', act: (g) => { if (this.doors) return; const why = this.o.canClose ? this.o.canClose(g) : null; if (why) { g.audio?.sfx('door_locked'); this.say(why, '#e0b070'); return; } this.doors = true; g.setDoorsS(false); g.audio?.sfx('door_close'); this.say('Doors closed and locked.'); } },
      { label: 'BRAKE', value: this.brk ? 'HOLD' : 'RELEASE', lamp: this.brk ? 'white' : 'green', act: (g) => { if (!this.doors) { g.audio?.sfx('door_locked'); this.say('Brake will not release with doors open.', '#e0b070'); return; } this.brk = 0; g.audio?.sfx('lever'); this.say('Brake released.'); } },
      { label: 'THROTTLE', value: this.thr ? 'NOTCH 1' : 'OFF', lamp: this.thr ? 'amber' : 'off', act: (g) => { if (this.brk) { g.audio?.sfx('door_locked'); this.say('Throttle is interlocked while the brake holds.', '#e0b070'); return; } this.thr = 1; g.audio?.sfx('lever'); this.say('Notch 1. The train eases forward.', '#9ae0a8'); this.wait(1.0, (g) => { this.close(g, true); this.o.onDepart && this.o.onDepart(g); }); } },
    ];
  }
  draw(ov, g) { const u = ov.u, cs = this.controls, sw = u * 60, gap = u * 6; const w = cs.length * sw + (cs.length - 1) * gap + u * 16, h = u * 128; const F = this.frame(ov, w, h); cs.forEach((c, i) => this.slot(ov, F.x + u * 8 + i * (sw + gap), F.y + u * 40, sw, u * 40, i === this.cursor, c.label, c.value, c.lamp)); this.footer(ov, F, '[←→] select  [E] operate  [ESC] step back'); }
}

// ------------------------------------------------------------------ North Yard generator (manual: PRIME x2, CHOKE ON, START, CHOKE OFF)
export class GeneratorPanel extends Panel {
  constructor(o) { super('GENERATOR  DEPOT 4', o); this.o = o; this.prime = 0; this.choke = false; this.state = 'off'; this.say('A squat diesel set. Faded plate: see manual for starting.'); }
  get controls() {
    return [
      { label: 'PRIMER', value: `x${this.prime}`, lamp: this.prime >= 2 ? 'white' : 'off', act: (g) => { if (this.state === 'run') return; this.prime = Math.min(4, this.prime + 1); g.audio?.sfx('switch'); this.say(this.prime > 2 ? 'Fuel smell. Too much? It will flood.' : 'The primer bulb squelches.'); } },
      { label: 'CHOKE', value: this.choke ? 'ON' : 'OFF', lamp: this.choke ? 'amber' : 'off', act: (g) => { this.choke = !this.choke; g.audio?.sfx('lever'); if (this.state === 'rough' && !this.choke) { this.state = 'run'; this.say('The engine settles into a steady beat. Lights flicker on across the yard.', '#9ae0a8'); g.audio?.sfx('heater_start'); this.wait(1.6, (g) => { this.close(g, true); this.o.onSolve && this.o.onSolve(g); }); } else this.say(this.choke ? 'Choke on.' : 'Choke off.'); } },
      { label: 'START', value: this.state === 'off' ? 'PRESS' : this.state.toUpperCase(), lamp: this.state === 'run' ? 'green' : this.state === 'rough' ? 'amber' : 'off', act: (g) => this.start(g) },
    ];
  }
  start(g) {
    if (this.state !== 'off') return;
    g.audio?.sfx('relay_click');
    if (this.prime < 2) { this.say('The starter grinds. Nothing catches. (Not enough fuel primed.)', '#e0b070'); this.wrong++; return; }
    if (this.prime > 3) { this.say('It coughs, floods and dies. Wait for it to clear, then try again.', '#e0b070'); this.prime = 0; this.wrong++; return; }
    if (!this.choke) { this.say('It fires once and dies. Cold engines want the choke.', '#e0b070'); this.prime = 0; this.wrong++; return; }
    this.state = 'rough'; this.say('It catches! Running rough, shaking on its mounts. (Manual: choke off once running.)', '#f2c46a'); g.audio?.sfx('heater_start');
  }
  draw(ov, g) { const u = ov.u, cs = this.controls, sw = u * 56, gap = u * 6; const w = cs.length * sw + (cs.length - 1) * gap + u * 16, h = u * 128; const F = this.frame(ov, Math.max(w, u * 210), h); cs.forEach((c, i) => this.slot(ov, F.x + u * 8 + i * (sw + gap), F.y + u * 40, sw, u * 40, i === this.cursor, c.label, c.value, c.lamp)); this.footer(ov, F, '[←→] select  [E] operate  [ESC] step back'); }
}

// ------------------------------------------------------------------ Heater module installation (C04)
export class InstallPanel extends Panel {
  constructor(o) { super('HEATER  COACH B', o); this.o = o; this.cover = false; this.mod = false; this.supply = false; this.say('Regulator slot behind a screwed cover. The seized module has been pulled already.'); }
  get controls() {
    return [
      { label: 'COVER', value: this.cover ? 'OPEN' : 'CLOSED', lamp: this.cover ? 'white' : 'off', act: (g) => { if (this.supply) { this.say('Not with the supply on.', '#e0b070'); return; } this.cover = !this.cover; g.audio?.sfx('switch'); this.say(this.cover ? 'Cover off. The empty slot is marked ✱.' : 'Cover screwed shut.'); } },
      { label: 'MODULE', value: this.mod ? 'SEATED' : 'EMPTY', lamp: this.mod ? 'green' : 'off', act: (g) => { if (!this.cover) { this.say('The cover is in the way.', '#e0b070'); return; } if (this.mod) return; this.mod = true; g.audio?.sfx('item_insert'); this.say('HR-2 slides in and clicks home.'); } },
      { label: 'SUPPLY', value: this.supply ? 'ON' : 'OFF', lamp: this.supply ? 'green' : 'off', act: (g) => {
        if (!this.mod) { this.say('Nothing to supply: the slot is empty.', '#e0b070'); this.wrong++; return; }
        if (this.cover) { this.say('Interlock: the supply will not close with the cover open.', '#e0b070'); this.wrong++; return; }
        this.supply = true; g.audio?.sfx('breaker'); this.say('Supply on. A deep hum, then the elements tick as they warm.', '#9ae0a8');
        this.wait(1.6, (g) => { this.close(g, true); this.o.onSolve && this.o.onSolve(g); });
      } },
    ];
  }
  draw(ov, g) { const u = ov.u, cs = this.controls, sw = u * 56, gap = u * 6; const w = cs.length * sw + (cs.length - 1) * gap + u * 16; const F = this.frame(ov, Math.max(w, u * 210), u * 128); cs.forEach((c, i) => this.slot(ov, F.x + u * 8 + i * (sw + gap), F.y + u * 40, sw, u * 40, i === this.cursor, c.label, c.value, c.lamp)); this.footer(ov, F, '[←→] select  [E] operate  [ESC] step back'); }
}

// ------------------------------------------------------------------ Listening Post receiver (L02)
// Eight coarse detents. Each has a signal strength (shown as bars, so sound is never the only cue) and
// either static or a recorded clip whose transcript is printed in the panel. MATCH logs the tuned channel
// against this train's route; the right channel is found by correlating the terminals (icon -> channel),
// the wall map (icon -> route) and the ticket (route).
export class ReceiverPanel extends Panel {
  constructor(o) {
    super('RECEIVER  STATION 7', o);
    this.o = o; this.ch = o.start ?? 1; this.heard = new Set(); this.solved = false; this.playing = 0;
    this.say(o.intro || 'Tune the dial. Strong carriers show on the meter. MATCH logs the tuned channel to this train\'s route.');
  }
  chan(n = this.ch) { return this.o.channels.find(c => c.ch === n) || { ch: n, strength: 0.1 }; }
  get controls() {
    return [
      { label: '◀ TUNE', value: 'CH ' + this.ch, lamp: null, act: (g) => this.tune(g, -1) },
      { label: 'TUNE ▶', value: 'CH ' + this.ch, lamp: null, act: (g) => this.tune(g, +1) },
      { label: 'LISTEN', value: this.chan().text ? (this.heard.has(this.ch) ? 'AGAIN' : 'PLAY') : 'PLAY', lamp: this.chan().strength > 0.5 ? 'green' : 'off', act: (g) => this.listen(g) },
      { label: 'MATCH', value: this.solved ? 'LOGGED' : 'ROUTE', lamp: this.solved ? 'green' : 'off', act: (g) => this.match(g) },
    ];
  }
  tune(g, d) {
    if (this.solved) return;
    const n = this.o.channels.length ? 8 : 8;
    this.ch = ((this.ch - 1 + d + n) % n) + 1;
    g.audio?.sfx('radio_tune', { dir: d });
    const c = this.chan();
    this.say(c.text ? `CH ${this.ch}: carrier. Signal ${Math.round(c.strength * 5)}/5.` : `CH ${this.ch}: static.`, c.text ? '#9ae0a8' : COL.dim);
    this.o.onTune && this.o.onTune(g, this.ch, c);
  }
  listen(g, then) {
    const c = this.chan();
    if (!c.text) { this.say(`CH ${this.ch}: only static. No carrier on this channel.`); g.audio?.sfx('fault'); then && then(g); return; }
    const dur = Math.max(2.2, c.text.length / 16);
    this.playing = dur; this.say(`Playing CH ${this.ch}...`, COL.dim);
    g.audio?.phoneVoice(true, 'radio');
    this.wait(dur, (g) => {
      g.audio?.phoneVoice(false); this.playing = 0; this.heard.add(this.ch);
      this.say(`${c.tag}   “${c.text}”`, c.color || COL.radio);
      this.o.onListen && this.o.onListen(g, this.ch, c);
      then && then(g);
    });
  }
  match(g) {
    if (this.solved) { this.close(g, true); return; }
    const c = this.chan();
    g.audio?.sfx('relay');
    if (!c.text) { this.say('MATCH refused: no carrier to log.', '#e0b070'); this.wrong++; return; }
    if (this.ch !== this.o.correct) {
      this.wrong++;
      this.say((c.wrong || 'MATCH refused: that recording belongs to another route.') + (this.wrong >= 2 && this.o.hint ? '  ' + this.o.hint : ''), '#e0b070');
      g.audio?.sfx('fault'); this.o.onWrong && this.o.onWrong(g, this.ch, this.wrong);
      return;
    }
    const finish = (g) => {
      this.solved = true; g.audio?.sfx('power_up');
      this.say((this.o.success || 'MATCHED. Log unlocked.') + '   ' + `${c.tag}   “${c.text}”`, '#9ae0a8');
      this.wait(3.2, (g) => { this.close(g, true); this.o.onSolve && this.o.onSolve(g); });
    };
    if (!this.heard.has(this.ch)) this.listen(g, finish); else finish(g);
  }
  tick(g, dt) { g.radioStatic = this.playing ? 0.15 : Math.max(0.05, 0.7 - this.chan().strength * 0.7); }
  close(g, solved) { g.radioStatic = 0; g.audio?.phoneVoice(false); super.close(g, solved); }
  draw(ov, g) {
    const u = ov.u, ctx = ov.ctx, cs = this.controls, sw = u * 50, gap = u * 4;
    const w = Math.max(cs.length * sw + (cs.length - 1) * gap + u * 16, u * 230), h = u * 150;
    const F = this.frame(ov, w, h);
    // dial strip: 8 detents with a signal meter under each
    const cw = Math.floor((w - u * 16) / 8), y0 = F.y + u * 16;
    for (let i = 1; i <= 8; i++) {
      const x = F.x + u * 8 + (i - 1) * cw, c = this.chan(i), sel = i === this.ch;
      ctx.fillStyle = sel ? '#3a3226' : '#141312'; ctx.fillRect(x + u, y0, cw - u * 2, u * 22);
      if (sel) { ctx.fillStyle = COL.warm; ctx.fillRect(x + u, y0, cw - u * 2, u); }
      const lab = String(i); ov.text(lab, Math.round(x + (cw - ov.tw(lab)) / 2), y0 + u * 2, sel ? COL.warm : COL.dim);
      const bars = Math.round((c.strength || 0) * 5);
      for (let b = 0; b < 5; b++) {
        const bh = u * (2 + b * 1.5), bx = x + Math.round(cw / 2) - u * 5 + b * u * 2;
        ctx.fillStyle = b < bars ? (bars >= 4 ? '#8af0a0' : bars >= 2 ? '#f2c46a' : '#6e6656') : '#2a2622';
        ctx.fillRect(bx, y0 + u * 20 - bh, u, bh);
      }
    }
    const yC = F.y + u * 42;
    cs.forEach((c, i) => this.slot(ov, F.x + u * 8 + i * (sw + gap), yC, sw, u * 40, i === this.cursor, c.label, c.value, c.lamp));
    if (this.playing) { const k = (this.t * 6) % 1; ctx.fillStyle = '#9fe0c8'; for (let i = 0; i < 12; i++) { const hh = u * (1 + Math.abs(Math.sin(this.t * 9 + i * 1.7)) * 5); ctx.fillRect(F.x + w - u * 40 + i * u * 2, F.y + u * 9 - hh / 2 + k, u, hh); } }
    this.footer(ov, F, '[←→] select  [E] operate  [ESC] step back');
  }
}

// ------------------------------------------------------------------ Route setting at the driving desk (L04)
// LINE and DESTINATION selectors plus SET. Feedback names exactly why a combination is refused.
export class RoutePanel extends Panel {
  constructor(o) {
    super(o.title || 'ROUTE SETTING', o);
    this.o = o; this.li = 0; this.di = 0; this.solved = false;
    this.say(o.intro || 'Select the line this train runs on and where it should go, then SET.');
  }
  get controls() {
    const o = this.o, L = o.lines[this.li], D = o.dests[this.di];
    return [
      { label: 'LINE', value: L.label, lamp: 'white', act: (g) => { if (this.solved) return; this.li = (this.li + 1) % o.lines.length; g.audio?.sfx('switch'); this.say(`Line ${o.lines[this.li].label} selected.`); } },
      { label: 'DESTINATION', value: D.label, lamp: 'white', act: (g) => { if (this.solved) return; this.di = (this.di + 1) % o.dests.length; g.audio?.sfx('switch'); this.say(`Destination ${o.dests[this.di].label} selected.`); } },
      { label: 'SET', value: this.solved ? 'SET' : 'PRESS', lamp: this.solved ? 'green' : 'off', act: (g) => this.set(g) },
    ];
  }
  set(g) {
    if (this.solved) { this.close(g, true); return; }
    const o = this.o, L = o.lines[this.li], D = o.dests[this.di];
    g.audio?.sfx('relay');
    const why = o.check(L, D);
    if (why) { this.wrong++; this.say(why + (this.wrong >= 2 && o.hint ? '  ' + o.hint : ''), '#e0b070'); g.audio?.sfx('fault'); o.onWrong && o.onWrong(g, L, D, this.wrong); return; }
    this.solved = true; g.audio?.sfx('power_up');
    this.say(o.success || 'Route set.', '#9ae0a8');
    this.wait(1.8, (g) => { this.close(g, true); o.onSolve && o.onSolve(g, L, D); });
  }
  draw(ov, g) {
    const u = ov.u, cs = this.controls, sw = u * 66, gap = u * 6;
    const w = Math.max(cs.length * sw + (cs.length - 1) * gap + u * 16, u * 230), h = u * 128;
    const F = this.frame(ov, w, h);
    if (this.o.legend) { let yy = F.y + u * 18; for (const l of this.o.legend) { ov.text(l, F.x + u * 8, yy, '#c8b890', u); yy += (LINE_H + 1) * u; } }
    cs.forEach((c, i) => this.slot(ov, F.x + u * 8 + i * (sw + gap), F.y + u * 40, sw, u * 40, i === this.cursor, c.label, c.value, c.lamp));
    this.footer(ov, F, '[←→] select  [E] operate  [ESC] step back');
  }
}

// ------------------------------------------------------------------ Concourse route console (F02)
// One selector per train (the platform it should leave from) plus SET ROUTES. Each wrong choice is
// explained against the evidence (ticket direction, track diagram); nothing moves until both are right.
export class PlatformPanel extends Panel {
  constructor(o) {
    super(o.title || 'ROUTE CONSOLE  CONCOURSE', o);
    this.o = o; this.sel = o.rows.map(() => -1); this.solved = false;
    this.say(o.intro || 'Choose a departure platform for each train, then SET ROUTES.');
  }
  get controls() {
    const o = this.o;
    const c = o.rows.map((r, i) => ({ label: r.label, value: this.sel[i] < 0 ? '— —' : r.options[this.sel[i]].label, lamp: this.sel[i] < 0 ? 'off' : 'white', act: (g) => {
      if (this.solved) return; this.sel[i] = (this.sel[i] + 1) % r.options.length; g.audio?.sfx('switch');
      const op = r.options[this.sel[i]]; this.say(`${r.label}: ${op.label}. ${op.desc || ''}`);
    } }));
    c.push({ label: 'SET ROUTES', value: this.solved ? 'SET' : 'PRESS', lamp: this.solved ? 'green' : 'off', act: (g) => this.set(g) });
    return c;
  }
  set(g) {
    if (this.solved) { this.close(g, true); return; }
    const o = this.o; g.audio?.sfx('relay');
    const i = this.sel.findIndex(s => s < 0);
    if (i >= 0) { this.say(`No platform chosen for ${o.rows[i].label}.`, '#e0b070'); g.audio?.sfx('fault'); return; }
    for (let k = 0; k < o.rows.length; k++) {
      const op = o.rows[k].options[this.sel[k]];
      if (!op.ok) { this.wrong++; this.say((op.wrong || 'Route refused.') + ' Nothing moved.' + (this.wrong >= 2 && o.hint ? '  ' + o.hint : ''), '#e0b070'); g.audio?.sfx('fault'); o.onWrong && o.onWrong(g, k, this.wrong); return; }
    }
    this.solved = true; g.audio?.sfx('power_up');
    this.say(o.success || 'Routes set.', '#9ae0a8');
    this.wait(2.0, (g) => { this.close(g, true); o.onSolve && o.onSolve(g); });
  }
  draw(ov, g) {
    const u = ov.u, cs = this.controls, sw = u * 74, gap = u * 6;
    const w = Math.max(cs.length * sw + (cs.length - 1) * gap + u * 16, u * 240), h = u * 128;
    const F = this.frame(ov, w, h);
    if (this.o.legend) { let yy = F.y + u * 18; for (const l of this.o.legend) { ov.text(l, F.x + u * 8, yy, '#c8b890', u); yy += (LINE_H + 1) * u; } }
    cs.forEach((c, i) => this.slot(ov, F.x + u * 8 + i * (sw + gap), F.y + u * 40, sw, u * 40, i === this.cursor, c.label, c.value, c.lamp));
    this.footer(ov, F, '[←→] select  [E] operate  [ESC] step back');
  }
}
