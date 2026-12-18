// Director: generator-driven cue scheduler advanced by the simulation clock (pause-safe, skip-aware).
// Scenes yield commands; directed (D) blocks can be skipped visually while required facts still finalize.
export const W = (sec) => ({ t: 'wait', sec });
export const UNTIL = (fn, opts = {}) => ({ t: 'until', fn, ...opts });

export class Director {
  constructor(game) {
    this.g = game; this.tasks = []; this.log = []; this.skipping = false; this.directed = 0; this.time = 0;
    this.fired = new Set();
  }
  // run a generator as a task. name unique -> refuses duplicates
  run(name, gen, opts = {}) {
    if (this.tasks.some(t => t.name === name)) return null;
    const task = { name, it: gen, wait: null, done: false, main: !!opts.main, onDone: opts.onDone };
    this.tasks.push(task);
    this.log.push(`[${this.time.toFixed(1)}] start ${name}`);
    this._step(task, undefined);
    return task;
  }
  stop(name) { const t = this.tasks.find(t => t.name === name); if (t) { t.done = true; try { t.it.return(); } catch (e) { } } this.tasks = this.tasks.filter(x => !x.done); }
  stopAll() { for (const t of this.tasks) { t.done = true; try { t.it.return(); } catch (e) { } } this.tasks = []; this.directed = 0; this.skipping = false; }
  running(name) { return this.tasks.some(t => t.name === name); }
  once(id) { if (this.fired.has(id)) return false; this.fired.add(id); return true; }
  update(dt) {
    this.time += dt;
    if (this.directed <= 0) this.skipping = false;
    for (const task of [...this.tasks]) {
      if (task.done) continue;
      let guard = 0;
      while (!task.done && guard++ < 200) {
        const w = task.wait;
        let ready = false, val;
        if (!w) ready = true;
        else if (w.t === 'wait') { w.sec -= this.skipping ? 1e9 : dt; ready = w.sec <= 0; }
        else if (w.t === 'until') { val = w.fn(); ready = !!val; if (!ready && w.timeout != null) { w.timeout -= dt; if (w.timeout <= 0) { ready = true; val = 'timeout'; } } }
        else if (w.t === 'frame') { ready = w.n-- <= 0; }
        if (!ready) break;
        this._step(task, val);
        if (task.wait && task.wait.t === 'wait' && task.wait.sec > 0 && !this.skipping) break;
        if (task.wait && task.wait.t === 'frame') break;
      }
    }
    this.tasks = this.tasks.filter(t => !t.done);
  }
  _step(task, val) {
    let r;
    try { r = task.it.next(val); } catch (e) { console.error('Director task error in', task.name, e); this.log.push(`ERROR ${task.name}: ${e.message}`); task.done = true; return; }
    if (r.done) { task.done = true; this.log.push(`[${this.time.toFixed(1)}] end ${task.name}`); if (task.onDone) task.onDone(); return; }
    const c = r.value;
    if (c == null) task.wait = { t: 'frame', n: 0 };
    else if (typeof c === 'number') task.wait = { t: 'wait', sec: c };
    else if (typeof c === 'function') task.wait = { t: 'until', fn: c };
    else task.wait = { ...c };
  }
}
