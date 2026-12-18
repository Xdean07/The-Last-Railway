// Keyboard + gamepad input mapped to actions. Remappable keyboard bindings.
export const DEFAULT_BINDINGS = {
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  interact: ['KeyE', 'Space', 'Enter'], back: ['Escape', 'Backspace'], sprint: ['ShiftLeft', 'ShiftRight'],
  light: ['KeyF'], phone: ['Tab', 'KeyQ'], hint: ['KeyH'], pause: ['Escape', 'KeyP'], skip: ['Space', 'Enter', 'KeyE'],
  debug: ['F2'], perf: ['F3'], screenshot: ['F12'],
};
export class Input {
  constructor() {
    this.bindings = JSON.parse(JSON.stringify(DEFAULT_BINDINGS));
    this.down = new Set(); this.pressedQ = new Set();
    this.held = {}; this.pressed = {}; this.lastDevice = 'keyboard';
    this.axis = { x: 0, y: 0 };
    this.anyKey = false;
    this.gpPrev = {};
    this.virtual = new Set(); // for automated tests
    window.addEventListener('keydown', (e) => {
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
    q.clear();
  }
  consume(a) { const v = this.pressed[a]; this.pressed[a] = false; return v; }
  press(code) { this.pressedQ.add(code); }  // test helper
  _gamepad() {
    const res = { held: {}, pressed: {}, ax: null };
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const p = pads && [...pads].find(Boolean);
    if (!p) return res;
    const map = { interact: [0], back: [1], light: [2], phone: [3], pause: [9], sprint: [5, 7], hint: [8], up: [12], down: [13], left: [14], right: [15], skip: [0] };
    for (const a in map) {
      const h = map[a].some(i => p.buttons[i] && p.buttons[i].pressed);
      res.held[a] = h; res.pressed[a] = h && !this.gpPrev[a]; this.gpPrev[a] = h;
      if (h) this.lastDevice = 'gamepad';
    }
    res.ax = { x: p.axes[0] || 0, y: p.axes[1] || 0 };
    if (Math.hypot(res.ax.x, res.ax.y) > 0.3) this.lastDevice = 'gamepad';
    return res;
  }
  label(action) {
    if (this.lastDevice === 'gamepad') return { interact: 'A', back: 'B', light: 'X', phone: 'Y', pause: 'START', sprint: 'RB', hint: 'SELECT', skip: 'A' }[action] || action;
    const c = (this.bindings[action] || [])[0] || '';
    return c.replace('Key', '').replace('Arrow', '').replace('Left', '').replace('Escape', 'ESC').replace('Space', 'SPACE').replace('Enter', 'ENTER');
  }
}
