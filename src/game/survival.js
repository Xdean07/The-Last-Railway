// Cold Mile survival: warmth drains outdoors in the snow and recovers near heat. Never a death screen:
// at zero warmth Eli stumbles back to the train (a soft checkpoint), keeping all items and progress.
import { clamp } from '../core/math.js';
import { COL } from '../ui/overlay.js';

export class Survival {
  constructor(opts = {}) {
    this.warmth = opts.warmth ?? 1; this.speedMul = 1; this.sources = opts.sources || []; this.t = 0; this.shown = 0; this.recovering = false;
    this.outsideRate = opts.outsideRate ?? 0.0105;   // ~95 s from full outside
  }
  rate(g) {
    const p = g.player, f = g.flags;
    if (p.parent !== 'world') return f.heaterOK ? 0.09 : f.emergencyHeat ? 0.035 : -0.002;
    const [x, y] = p.worldPos(g.world);
    for (const s of this.sources) { if (s.on && !s.on(g)) continue; if (Math.hypot(x - s.x, y - s.y) < s.r) return s.k ?? 0.05; }
    const wrapped = g.has('wrap') ? 0.7 : 1;
    return -this.outsideRate * wrapped;
  }
  update(g, dt) {
    if (this.recovering || g.director.directed > 0) return;
    this.t += dt;
    this.warmth = clamp(this.warmth + this.rate(g) * dt, 0, 1);
    this.speedMul = this.warmth < 0.25 ? 0.72 : 1;
    const want = this.warmth < 0.97 || g.player.parent === 'world' ? 1 : 0;
    this.shown += (want - this.shown) * Math.min(1, dt * 2);
    if (this.warmth < 0.3 && !this.warned) { this.warned = true; g.bark('Eli', "I can't feel my hands. I need to get warm."); }
    if (this.warmth > 0.5) this.warned = false;
    if (this.warmth <= 0 && g.player.parent === 'world') this.recover(g);
  }
  recover(g) {
    this.recovering = true;
    const self = this;
    g.director.run('coldRecover', (function* () {
      g.director.directed++; g.lock('cold');
      g.setFade(1, 1.2); yield 1.4;
      const p = g.player; p.setParent(g.world, 'main'); p.x = 690; p.y = 40; p.dir = 'down'; p.seated = false;
      g.snapCamera();
      self.warmth = 0.65;
      yield 0.6; g.setFade(0, 1.4);
      yield* g.say('Mara', "You were shaking so hard you could barely climb the step. Warm up a minute, then go again.");
      g.unlock('cold'); g.director.directed--; self.recovering = false;
    })());
  }
  // HUD: a small thermometer with a frost vignette that thickens as warmth drops
  draw(ov, g) {
    if (this.shown < 0.02) return;
    const ctx = ov.ctx, u = ov.u;
    const cold = 1 - this.warmth;
    if (cold > 0.25) {
      if (!this.frost || this.frost.width !== ov.W) this.frost = makeFrost(ov.W, ov.H, Math.max(2, u));
      ctx.globalAlpha = Math.min(0.85, (cold - 0.25) * 1.3);
      ctx.drawImage(this.frost, 0, 0);
      ctx.globalAlpha = 1;
    }
    ctx.globalAlpha = this.shown;
    const x = ov.W - u * 22, y = u * 8, h = u * 36;
    ov.box(x - u * 3, y - u * 3, u * 12, h + u * 18, 'rgba(8,10,14,0.65)', '#3a4a5a');
    ctx.fillStyle = '#1c2630'; ctx.fillRect(x + u, y, u * 4, h);
    const fh = Math.round(h * this.warmth);
    ctx.fillStyle = this.warmth > 0.5 ? '#f2a85a' : this.warmth > 0.25 ? '#d8c890' : '#9ad0ff';
    ctx.fillRect(x + u, y + h - fh, u * 4, fh);
    ctx.fillRect(x, y + h, u * 6, u * 5);
    ov.text(this.warmth > 0.5 ? 'WARM' : this.warmth > 0.25 ? 'COLD' : 'FREEZING', x - u * 2 - ov.tw(this.warmth > 0.5 ? 'WARM' : this.warmth > 0.25 ? 'COLD' : 'FREEZING') + u * 10, y + h + u * 8, this.warmth > 0.25 ? COL.dim : COL.cold, Math.max(1, u >> 1));
    ctx.globalAlpha = 1;
  }
}

function makeFrost(W, H, s) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < (W * H) / (s * s * 9); i++) {
    const x = Math.floor(rnd() * W / s) * s, y = Math.floor(rnd() * H / s) * s;
    const dx = Math.min(x, W - x) / W, dy = Math.min(y, H - y) / H;
    const e = Math.min(dx * 1.6, dy * 2.4);
    if (rnd() > Math.pow(1 - Math.min(1, e * 4.5), 2)) continue;
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(220,236,255,0.55)' : 'rgba(170,200,235,0.4)';
    ctx.fillRect(x, y, s, s);
  }
  return c;
}
