// Title, pause, settings and chapter menus (keyboard/gamepad navigable).
import { COL } from './overlay.js';
import { LINE_H } from './font.js';
import { REBINDABLE, KEY_SLOTS, PAD_SLOTS, keyName, padName } from '../core/input.js';
import { Credits } from './credits.js';

export class Menu {
  constructor(title, items, opts = {}) { this.title = title; this.items = items; this.index = 0; this.opts = opts; this.t = 0; }
  update(g, dt) {
    this.t += dt;
    const inp = g.input;
    const n = this.items.length;
    const cur = this.items[this.index];
    if (inp.pressed.up) { do { this.index = (this.index + n - 1) % n; } while (this.items[this.index].disabled); g.audio?.sfx('ui_move'); }
    if (inp.pressed.down) { do { this.index = (this.index + 1) % n; } while (this.items[this.index].disabled); g.audio?.sfx('ui_move'); }
    if (cur.slider && (inp.pressed.left || inp.pressed.right)) { cur.change(inp.pressed.right ? 1 : -1); g.audio?.sfx('ui_move'); }
    else if (cur.cycle && (inp.pressed.left || inp.pressed.right)) { cur.change(inp.pressed.right ? 1 : -1); g.audio?.sfx('ui_move'); }
    if (inp.pressed.interact && !cur.disabled) { inp.pressed.interact = false; g.audio?.sfx('ui_select'); cur.act ? cur.act() : cur.change && cur.change(1); }
    if (inp.pressed.back && this.opts.onBack) { inp.pressed.back = false; g.audio?.sfx('ui_back'); this.opts.onBack(); }
  }
  draw(ov, g) {
    const u = ov.u, ctx = ov.ctx;
    if (this.opts.dim !== false) { ctx.fillStyle = `rgba(4,4,8,${this.opts.dimA ?? 0.6})`; ctx.fillRect(0, 0, ov.W, ov.H); }
    const lh = (LINE_H + 5) * u;
    let y = Math.round(ov.H * (this.opts.top ?? 0.3));
    if (this.title) { const big = u * 2; ov.text(this.title, Math.round((ov.W - ov.tw(this.title, big)) / 2), y, COL.warm, big); y += lh * 2; }
    if (this.opts.subtitle) { ov.center(this.opts.subtitle, y - lh, COL.dim); y += lh * 0.5; }
    this.items.forEach((it, i) => {
      const sel = i === this.index;
      const label = typeof it.label === 'function' ? it.label() : it.label;
      const val = it.value ? '  ' + it.value() : '';
      const t = (sel ? '▶ ' : '  ') + label + val;
      ov.text(t, Math.round(ov.W / 2 - ov.tw('  ' + label + val) / 2), y, it.disabled ? '#5a554c' : sel ? COL.warm : COL.ink);
      y += lh;
    });
    if (this.opts.footer) ov.center(this.opts.footer, ov.H - u * 20, COL.dim);
  }
}

export function settingsMenu(g, back) {
  const s = g.settings;
  const pct = (v) => `${Math.round(v * 100)}%`;
  const slider = (key, label) => ({ label, slider: true, value: () => pct(s[key]), change: (d) => { s[key] = Math.max(0, Math.min(1, Math.round((s[key] + d * 0.1) * 10) / 10)); g.applySettings(); g.saveSettings?.(); } });
  const toggle = (key, label) => ({ label, cycle: true, value: () => (s[key] ? 'ON' : 'OFF'), change: () => { s[key] = !s[key]; g.applySettings(); g.saveSettings?.(); } });
  const items = [
    slider('master', 'Master volume'), slider('music', 'Music'), slider('sfx', 'Effects'), slider('ambience', 'Ambience'),
    { label: 'Text size', cycle: true, value: () => ['Small', 'Normal', 'Large', 'Huge'][[0.75, 1, 1.5, 2].indexOf(s.textScale)] || 'Normal', change: (d) => { const o = [0.75, 1, 1.5, 2]; let i = o.indexOf(s.textScale); i = (i + d + o.length) % o.length; s.textScale = o[i]; g.applySettings(); g.saveSettings?.(); } },
    toggle('autoAdvance', 'Auto-advance captions'),
    toggle('hints', 'Hints'),
    toggle('reduceFlash', 'Reduce flashing'),
    toggle('shake', 'Camera shake'),
    { label: 'Graphics quality', cycle: true, value: () => s.quality.toUpperCase(), change: (d) => { const o = ['low', 'normal', 'high']; s.quality = o[(o.indexOf(s.quality) + d + 3) % 3]; g.applySettings(); g.saveSettings?.(); } },
    { label: 'Fullscreen', act: () => g.platform?.toggleFullscreen?.() },
    { label: 'Back', act: back },
  ];
  return new Menu('Settings', items, { onBack: back, top: 0.16 });
}

// Controls: the current bindings (read from the input map, so they follow any rebinding) and the way into Rebind.
export function controlsMenu(g, back) {
  const inp = g.input;
  const keys = (a) => inp.labels(a).join(' / ') || '—';
  const pad = (a) => inp.labels(a, 'gamepad').join(' / ');
  const move = ['up', 'left', 'down', 'right'].map(a => inp.labels(a)[0] || '—').join(' ');
  const items = [
    { label: `Move  ${move} · left stick`, disabled: true },
    ...REBINDABLE.filter(([a]) => !['up', 'down', 'left', 'right'].includes(a)).map(([a, name]) => ({ label: `${name}  ${keys(a)}${pad(a) ? ' · ' + pad(a) : ''}`, disabled: true })),
    { label: `Hold to skip a directed scene  ${keys('interact')}`, disabled: true },
    { label: 'Rebind controls', act: () => { g.overlay.menu = new RebindMenu(g, () => { g.overlay.menu = controlsMenu(g, back); }); } },
    { label: 'Back', act: back },
  ];
  const m = new Menu('Controls', items, { onBack: back, top: 0.14 });
  m.index = items.length - 2;
  return m;
}

// Rebind: one row per action with up to three keys (or two gamepad buttons). Choose a slot and press the new
// key. A key that another action uses is swapped across; a change that would leave Move, Interact, Back or
// Pause with nothing is refused with a warning. Arrow keys, Enter and Esc always work here as a fallback.
export class RebindMenu {
  constructor(g, back) {
    this.g = g; this.back = back; this.device = 'keyboard';
    this.row = 1; this.slot = 0; this.waiting = null; this.msg = ''; this.msgT = 0; this.warn = false; this.t = 0;
    this.rows = [{ kind: 'device' }, ...REBINDABLE.map(([a, name]) => ({ kind: 'action', a, name })), { kind: 'reset' }, { kind: 'back' }];
  }
  get slots() { return this.device === 'gamepad' ? PAD_SLOTS : KEY_SLOTS; }
  say(msg, warn = false) { this.msg = msg; this.warn = warn; this.msgT = msg ? 4 : 0; }
  save() { const g = this.g; g.settings.controls = g.input.exportBindings(); g.saveSettings?.(); }
  apply(value) {
    const w = this.waiting; this.waiting = null; this.g.input.capture = null;
    const r = this.g.input.rebind(w.a, w.slot, value, this.device);
    if (r.ok) { this.save(); this.g.audio?.sfx('ui_select'); } else this.g.audio?.sfx('ui_back');
    this.say(r.msg, !r.ok);
  }
  cancel() { this.waiting = null; this.g.input.capture = null; this.say('Cancelled'); this.g.audio?.sfx('ui_back'); }
  startWait(a) {
    const inp = this.g.input, pad = this.device === 'gamepad';
    this.waiting = { a, slot: this.slot, armed: false, t: 0 };
    this.say('');
    // the keyboard is captured straight from the next keydown, so the key never also acts as a menu input
    const onKey = (code) => {
      if (!this.waiting) return;
      const escBinds = !pad && (a === 'back' || a === 'pause');
      if (code === 'Escape' && !escBinds) return this.cancel();
      if (code === 'Delete') return this.apply(null);
      if (pad) { inp.capture = onKey; return; }               // gamepad mode: keys only cancel or clear
      this.apply(code);
    };
    inp.capture = onKey;
  }
  update(g, dt) {
    this.t += dt; if (this.msgT > 0) this.msgT -= dt;
    const inp = g.input, raw = inp.rawPressed || new Set();
    if (this.waiting) {
      const w = this.waiting; w.t += dt;
      if (this.device === 'gamepad') {
        const down = inp.padButtonsDown();
        if (!down) { this.cancel(); this.say('No gamepad found', true); return; }
        if (!w.armed) { if (!down.length) w.armed = true; }
        else if (down.length) { this.apply(down[0]); return; }
      }
      if (w.t > 8) this.cancel();
      return;
    }
    const n = this.rows.length;
    const up = inp.pressed.up || raw.has('ArrowUp'), dn = inp.pressed.down || raw.has('ArrowDown');
    const lf = inp.pressed.left || raw.has('ArrowLeft'), rt = inp.pressed.right || raw.has('ArrowRight');
    const ok = inp.pressed.interact || raw.has('Enter'), bk = inp.pressed.back || raw.has('Escape');
    inp.pressed.interact = false; inp.pressed.back = false;
    if (up) { this.row = (this.row + n - 1) % n; g.audio?.sfx('ui_move'); }
    if (dn) { this.row = (this.row + 1) % n; g.audio?.sfx('ui_move'); }
    const r = this.rows[this.row];
    if (r.kind === 'device' && (lf || rt || ok)) { this.device = this.device === 'keyboard' ? 'gamepad' : 'keyboard'; this.slot = Math.min(this.slot, this.slots - 1); g.audio?.sfx('ui_move'); return; }
    if (r.kind === 'action') {
      if (lf) { this.slot = (this.slot + this.slots - 1) % this.slots; g.audio?.sfx('ui_move'); }
      if (rt) { this.slot = (this.slot + 1) % this.slots; g.audio?.sfx('ui_move'); }
      if (ok) { g.audio?.sfx('ui_select'); this.startWait(r.a); return; }
    }
    if (r.kind === 'reset' && ok) { g.input.resetBindings(); this.save(); this.say('All controls reset to defaults'); g.audio?.sfx('ui_select'); return; }
    if ((r.kind === 'back' && ok) || bk) { g.audio?.sfx('ui_back'); this.back(); }
  }
  draw(ov, g) {
    const u = ov.u, ctx = ov.ctx, inp = g.input, pad = this.device === 'gamepad';
    ctx.fillStyle = 'rgba(4,4,8,0.72)'; ctx.fillRect(0, 0, ov.W, ov.H);
    // fit the whole table (title, 14 rows, help and message) on screen at any text size
    const lh = Math.max(LINE_H * u + 2, Math.min((LINE_H + 5) * u, Math.floor(ov.H * 0.94 / 19.5))), colW = u * 62, nameW = u * 110;
    const x0 = Math.round((ov.W - (nameW + colW * this.slots)) / 2);
    let y = Math.round(ov.H * 0.03);
    const title = 'Rebind controls', big = lh >= (LINE_H + 5) * u ? u * 2 : u;
    ov.text(title, Math.round((ov.W - ov.tw(title, big)) / 2), y, COL.warm, big); y += big > u ? lh * 2 : lh * 1.4;
    this.rows.forEach((r, i) => {
      const sel = i === this.row;
      if (r.kind === 'device') {
        const t = `Device  ◀ ${pad ? 'GAMEPAD' : 'KEYBOARD'} ▶`;
        ov.text((sel ? '▶ ' : '  ') + t, x0, y, sel ? COL.warm : COL.ink); y += lh * 1.2; return;
      }
      if (r.kind === 'action') {
        ov.text((sel ? '▶ ' : '  ') + r.name, x0, y, sel ? COL.warm : COL.ink);
        const vals = (pad ? inp.pad : inp.bindings)[r.a] || [];
        for (let s = 0; s < this.slots; s++) {
          const x = x0 + nameW + s * colW, here = sel && s === this.slot;
          const waiting = this.waiting && this.waiting.a === r.a && this.waiting.slot === s;
          const v = vals[s];
          const label = waiting ? (Math.floor(this.t * 3) % 2 ? '...' : '. .') : pad ? (v == null ? '—' : padName(v)) : (v ? keyName(v) : '—');
          if (here || waiting) ov.box(x - u * 3, y - u * 2, colW - u * 4, lh - u, waiting ? 'rgba(60,44,16,0.9)' : 'rgba(30,26,20,0.9)', COL.warm);
          ov.text(label, x, y, waiting ? COL.warm : v == null || v === '' ? '#5a554c' : here ? COL.warm : COL.ink);
        }
        y += lh; return;
      }
      if (r.kind === 'reset') y += lh * 0.3;
      const t = r.kind === 'reset' ? 'Reset to defaults' : 'Back';
      ov.text((sel ? '▶ ' : '  ') + t, x0, y, sel ? COL.warm : COL.ink); y += lh;
    });
    y += lh * 0.3;
    const w = this.waiting;
    const help = w ? (pad ? `Press a gamepad button for ${this.rows.find(r => r.a === w.a).name}   ESC cancel   DEL clear`
      : `Press a key for ${this.rows.find(r => r.a === w.a).name}   ${w.a === 'back' || w.a === 'pause' ? '' : 'ESC cancel   '}DEL clear`)
      : '↑↓ choose   ←→ slot   ENTER change   ESC back';
    ov.center(help, y, COL.dim);
    if (this.msg && this.msgT > 0) { ctx.globalAlpha = Math.min(1, this.msgT); ov.center(this.msg, y + lh, this.warn ? '#e8806a' : COL.cold); ctx.globalAlpha = 1; }
  }
}

// ---------------------------------------------------------------------------------------------
// Title screen pieces. The logo itself is drawn by main.js behind whichever of these is showing.

// First stage of the title: nothing but a quiet prompt under the logo. Any key, button or click opens the menu.
export class TitlePrompt {
  constructor(onContinue, opts = {}) { this.onContinue = onContinue; this.t = 0; this.isTitle = true; this.delay = opts.delay ?? 3.2; this.footer = opts.footer; }
  update(g, dt) {
    this.t += dt;
    const inp = g.input;
    const any = (inp.rawPressed && inp.rawPressed.size > 0) || Object.values(inp.pressed).some(Boolean) || g._titleClick;
    g._titleClick = false;
    if (any && this.t > 0.4) { for (const k in inp.pressed) inp.pressed[k] = false; g.audio?.sfx('ui_select'); this.onContinue(); }
  }
  draw(ov, g) {
    const a = Math.max(0, Math.min(1, (this.t - this.delay) / 1.5));
    if (a <= 0) return;
    const pulse = 0.55 + 0.45 * Math.sin((this.t - this.delay) * 1.6);
    const txt = g.input.lastDevice === 'gamepad' ? 'Press any button' : 'Press any key';
    ov.ctx.globalAlpha = a * pulse; ov.center(txt, Math.round(ov.H * 0.52), COL.ink); ov.ctx.globalAlpha = 1;
    if (this.footer) { ov.ctx.globalAlpha = a * 0.8; ov.center(this.footer, ov.H - ov.u * 20, COL.dim); ov.ctx.globalAlpha = 1; }
  }
}

// Chapter select: every chapter is listed in order. Reached chapters show their title and can be played;
// the rest are greyed and unnamed until reached. `unlockAll` (debug) opens everything.
export function chapterMenu(chapters, isReached, onPick, back, unlockAll = false) {
  const items = chapters.map((c, i) => {
    const open = unlockAll || isReached(c.id);
    return { label: open ? `${i + 1}. ${c.title}` : `${i + 1}. · · ·`, disabled: !open, act: () => onPick(c.id) };
  });
  items.push({ label: 'Back', act: back });
  const m = new Menu('Chapters', items, { onBack: back, top: 0.2 });
  const firstOpen = items.findIndex(i => !i.disabled);
  m.index = firstOpen;
  return m;
}

// End credits run from the title (after the game has been finished): the Credits roll on black. Holding
// interact speeds it up; Back, or the end of the roll, returns to the title.
export class CreditsRoll {
  constructor(onEnd) { this.onEnd = onEnd; this.credits = new Credits({ fadeIn: 1.2 }); this.ended = false; }
  end(g) { if (this.ended) return; this.ended = true; this.onEnd(g); }
  update(g, dt) {
    const inp = g.input;
    if (inp.pressed.back || (inp.rawPressed && inp.rawPressed.has('Escape'))) { inp.pressed.back = false; g.audio?.sfx('ui_back'); return this.end(g); }
    this.credits.update(g, dt);
    if (this.credits.done) this.end(g);
  }
  draw(ov, g) { this.credits.draw(ov, g); }
}
