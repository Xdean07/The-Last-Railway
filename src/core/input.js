// Keyboard + gamepad input mapped to actions. Keyboard keys and gamepad buttons are both rebindable
// (Controls > Rebind); bindings are saved with the settings.
export const DEFAULT_BINDINGS = {
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  interact: ['KeyE', 'Space', 'Enter'], back: ['Escape', 'Backspace'], sprint: ['ShiftLeft', 'ShiftRight'],
  light: ['KeyF'], phone: ['Tab', 'KeyQ'], hint: ['KeyH'], pause: ['Escape', 'KeyP'], skip: ['Space', 'Enter', 'KeyE'],
  debug: ['F2'], perf: ['F3'], screenshot: ['F12'],
};
// Standard-mapping gamepad buttons per action.
export const DEFAULT_PAD = { interact: [0], back: [1], light: [2], phone: [3], pause: [9], sprint: [5, 7], hint: [8], up: [12], down: [13], left: [14], right: [15] };

// What the player can rebind, in menu order. "Hold to skip" always follows Interact.
export const REBINDABLE = [
  ['up', 'Move up'], ['down', 'Move down'], ['left', 'Move left'], ['right', 'Move right'],
  ['interact', 'Interact, advance'], ['back', 'Back'], ['sprint', 'Walk faster'], ['light', 'Flashlight'],
  ['phone', 'Phone, objective'], ['hint', 'Hint'], ['pause', 'Pause'],
];
export const KEY_SLOTS = 3, PAD_SLOTS = 2;
// Actions that must keep at least one key, and pairs that may share a key on purpose (Esc backs out of a menu
// and pauses the game: they never act at the same moment).
const ESSENTIAL = new Set(['up', 'down', 'left', 'right', 'interact', 'back', 'pause']);
const MAY_SHARE = new Set(['back|pause', 'pause|back']);
const RESERVED = new Set(['F2', 'F3', 'F12', 'MetaLeft', 'MetaRight', 'ContextMenu']);

const NAMED = {
  Space: 'SPACE', Enter: 'ENTER', NumpadEnter: 'NUM ENTER', Escape: 'ESC', Backspace: 'BKSP', Tab: 'TAB', CapsLock: 'CAPS',
  ShiftLeft: 'SHIFT', ShiftRight: 'R SHIFT', ControlLeft: 'CTRL', ControlRight: 'R CTRL', AltLeft: 'ALT', AltRight: 'R ALT',
  ArrowUp: 'UP', ArrowDown: 'DOWN', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT', Insert: 'INS', Delete: 'DEL', Home: 'HOME', End: 'END',
  PageUp: 'PG UP', PageDown: 'PG DN', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: '\'',
  Backquote: '`', Backslash: '\\', Comma: ',', Period: '.', Slash: '/', IntlBackslash: '\\',
  NumpadAdd: 'NUM +', NumpadSubtract: 'NUM -', NumpadMultiply: 'NUM *', NumpadDivide: 'NUM /', NumpadDecimal: 'NUM .',
};
export function keyName(code) {
  if (!code) return '—';
  if (NAMED[code]) return NAMED[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'NUM ' + code.slice(6);
  return code.toUpperCase();
}
const PAD_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'SELECT', 'START', 'L STICK', 'R STICK', 'D-UP', 'D-DOWN', 'D-LEFT', 'D-RIGHT', 'HOME'];
export function padName(i) { return i == null ? '—' : PAD_NAMES[i] || 'BUTTON ' + i; }
const clone = (o) => JSON.parse(JSON.stringify(o));

export class Input {
  constructor() {
    this.bindings = clone(DEFAULT_BINDINGS);
    this.pad = clone(DEFAULT_PAD);
    this.down = new Set(); this.pressedQ = new Set(); this.rawPressed = new Set();
    this.held = {}; this.pressed = {}; this.lastDevice = 'keyboard';
    this.axis = { x: 0, y: 0 };
    this.anyKey = false;
    this.gpPrev = {};
    this.capture = null;      // (code) => void while the rebind screen waits for a key
    this.virtual = new Set(); // for automated tests
    window.addEventListener('keydown', (e) => {
      if (this.capture) { e.preventDefault(); if (!e.repeat) { const cb = this.capture; this.capture = null; cb(e.code); } return; }
      if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'F2', 'F3'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressedQ.add(e.code);
      this.down.add(e.code); this.lastDevice = 'keyboard'; this.anyKey = true;
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => this.down.clear());
  }
  isCode(action, code) { return (this.bindings[action] || []).includes(code); }
  // call once per fixed tick
  poll() {
    const codes = this.down, q = this.pressedQ;
    const act = (a) => (this.bindings[a] || []).some(c => codes.has(c) || this.virtual.has(c));
    const pr = (a) => (this.bindings[a] || []).some(c => q.has(c));
    const gp = this._gamepad();
    for (const a in this.bindings) {
      this.held[a] = act(a) || !!gp.held[a];
      this.pressed[a] = pr(a) || !!gp.pressed[a];
    }
    let x = (this.held.right ? 1 : 0) - (this.held.left ? 1 : 0);
    let y = (this.held.down ? 1 : 0) - (this.held.up ? 1 : 0);
    if (gp.ax && Math.hypot(gp.ax.x, gp.ax.y) > 0.25) { x = gp.ax.x; y = gp.ax.y; }
    const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
    this.axis.x = x; this.axis.y = y;
    this.rawPressed = new Set(q);  // raw codes pressed this tick (menus keep arrows/Enter/Esc as a fallback)
    q.clear();
  }
  consume(a) { const v = this.pressed[a]; this.pressed[a] = false; return v; }
  press(code) { this.pressedQ.add(code); }  // test helper
  _pads() { const pads = navigator.getGamepads ? navigator.getGamepads() : []; return pads && [...pads].find(Boolean); }
  _gamepad() {
    const res = { held: {}, pressed: {}, ax: null };
    const p = this._pads();
    if (!p) return res;
    const map = { ...this.pad, skip: this.pad.interact || [] };
    for (const a in map) {
      const h = map[a].some(i => p.buttons[i] && p.buttons[i].pressed);
      res.held[a] = h; res.pressed[a] = h && !this.gpPrev[a]; this.gpPrev[a] = h;
      if (h) this.lastDevice = 'gamepad';
    }
    res.ax = { x: p.axes[0] || 0, y: p.axes[1] || 0 };
    if (Math.hypot(res.ax.x, res.ax.y) > 0.3) this.lastDevice = 'gamepad';
    return res;
  }
  // indices of gamepad buttons currently down (for capturing a button on the rebind screen)
  padButtonsDown() { const p = this._pads(); if (!p) return null; const out = []; p.buttons.forEach((b, i) => { if (b && b.pressed) out.push(i); }); return out; }
  label(action) {
    if (action === 'skip') action = 'interact';
    if (this.lastDevice === 'gamepad') { const b = (this.pad[action] || []).find(v => v != null); return b == null ? action.toUpperCase() : padName(b); }
    return keyName((this.bindings[action] || []).find(Boolean));
  }
  // every key bound to an action, for the controls list
  labels(action, device = 'keyboard') {
    return device === 'gamepad' ? (this.pad[action] || []).filter(v => v != null).map(padName) : (this.bindings[action] || []).filter(Boolean).map(keyName);
  }

  // ---------------- rebinding ----------------
  // Put `value` (a key code, a pad button index, or null to clear) into one slot of an action.
  // If another action already uses it, the two swap (the other action gets this slot's old value);
  // refuses changes that would leave a must-have action with nothing. Returns { ok, msg }.
  rebind(action, slot, value, device = 'keyboard') {
    const pad = device === 'gamepad';
    const table = pad ? this.pad : this.bindings;
    const name = (v) => (pad ? padName(v) : keyName(v));
    const title = (a) => (REBINDABLE.find(r => r[0] === a) || [a, a])[1];
    if (!pad && RESERVED.has(value)) return { ok: false, msg: `${name(value)} is reserved` };
    const cur = (table[action] || []).slice();
    while (cur.length <= slot) cur.push(null);
    const old = cur[slot];
    if (value === old) return { ok: true, msg: '' };
    const count = (arr) => arr.filter(v => v != null).length;
    if (value == null) {
      cur[slot] = null;
      if (ESSENTIAL.has(action) && count(cur) === 0) return { ok: false, msg: `${title(action)} needs at least one ${pad ? 'button' : 'key'}` };
      table[action] = cur; this._tidy(); return { ok: true, msg: `Cleared ${name(old)} from ${title(action)}` };
    }
    // same action, other slot: move it here
    const dup = cur.indexOf(value);
    if (dup >= 0) { cur[dup] = old; cur[slot] = value; table[action] = cur; this._tidy(); return { ok: true, msg: '' }; }
    let msg = `${title(action)}: ${name(value)}`;
    for (const [other] of REBINDABLE) {
      if (other === action || MAY_SHARE.has(action + '|' + other)) continue;
      const arr = (table[other] || []).slice(), j = arr.indexOf(value);
      if (j < 0) continue;
      arr[j] = old ?? null;
      if (ESSENTIAL.has(other) && count(arr) === 0) return { ok: false, msg: `${name(value)} is ${title(other)}'s only ${pad ? 'button' : 'key'}. Give ${title(other)} another first` };
      table[other] = arr;
      msg = old != null ? `Swapped: ${name(value)} to ${title(action)}, ${name(old)} to ${title(other)}` : `Moved ${name(value)} from ${title(other)} to ${title(action)}`;
    }
    cur[slot] = value; table[action] = cur; this._tidy();
    return { ok: true, msg };
  }
  _tidy() {
    // keep slot positions (nulls inside) but trim trailing empties; Hold to skip follows Interact
    for (const t of [this.bindings, this.pad]) for (const a in t) { const arr = t[a]; while (arr.length && arr[arr.length - 1] == null) arr.pop(); }
    this.bindings.skip = this.bindings.interact.filter(Boolean);
  }
  resetBindings() { this.bindings = clone(DEFAULT_BINDINGS); this.pad = clone(DEFAULT_PAD); }
  // { keys: {action: [codes]}, pad: {action: [buttons]} } for the settings file (rebindable actions only)
  exportBindings() {
    const keys = {}, pad = {};
    for (const [a] of REBINDABLE) { keys[a] = (this.bindings[a] || []).slice(); pad[a] = (this.pad[a] || []).slice(); }
    return { keys, pad };
  }
  loadBindings(saved) {
    if (!saved || typeof saved !== 'object') return;
    const ok = (v, pad) => v === null || (pad ? Number.isInteger(v) && v >= 0 && v < 32 : typeof v === 'string' && v.length < 32 && !RESERVED.has(v));
    for (const [a] of REBINDABLE) {
      const k = saved.keys?.[a], p = saved.pad?.[a];
      if (Array.isArray(k) && k.length <= KEY_SLOTS && k.every(v => ok(v, false)) && (!ESSENTIAL.has(a) || k.some(Boolean))) this.bindings[a] = k.slice();
      if (Array.isArray(p) && p.length <= PAD_SLOTS && p.every(v => ok(v, true)) && (!ESSENTIAL.has(a) || p.some(v => v != null))) this.pad[a] = p.slice();
    }
    this._tidy();
  }
}
