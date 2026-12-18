// Title, pause, settings and chapter menus (keyboard/gamepad navigable).
import { COL } from './overlay.js';
import { LINE_H } from './font.js';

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
