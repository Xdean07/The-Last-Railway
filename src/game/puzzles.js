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
    if (this.status) { const lines = wrap(this.status, Math.floor((F.w - u * 16) / u)); let yy = F.y + F.h - u * 16 - (lines.length - 1) * (LINE_H + 2) * u; for (const l of lines) { ov.text(l, F.x + u * 8, yy, this.statusCol); yy += (LINE_H + 2) * u; } }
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
    const w = cs.length * sw + (cs.length - 1) * gap + u * 16, h = u * 104;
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
    const w = cs.length * sw + (cs.length - 1) * gap + u * 16 + u * 70, h = u * 104;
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
