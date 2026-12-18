// End credits: a slow roll on black in the pixel font, then a closing card.
// Panel-like, so it can be set as g.overlay.panel: the game calls update(g, dt) every tick and the Overlay calls
// draw(ov, g). Holding interact plays it 4x faster. `done` turns true after the closing card has faded out.
// The caller plays the music; this module is silent.
import { COL } from './overlay.js';
import { LINE_H, wrap } from './font.js';

// kind: title | rail | head (small label) | name | line | quote | gap (n blank lines)
export const CREDITS = [
  { kind: 'title', text: 'THE LAST RAILWAY' },
  { kind: 'rail' },
  { kind: 'gap', n: 4 },
  { kind: 'head', text: 'Created by' },
  { kind: 'name', text: 'Xander' },
  { kind: 'gap', n: 3 },
  { kind: 'head', text: 'Design, code, art and sound' },
  { kind: 'name', text: 'built with Claude (Anthropic)' },
  { kind: 'gap', n: 3 },
  { kind: 'head', text: 'Story' },
  { kind: 'name', text: 'Eli, Mara and Grandpa' },
  { kind: 'gap', n: 4 },
  { kind: 'quote', text: '“All art, music, sound and code are original to this project.”' },
  { kind: 'gap', n: 4 },
  { kind: 'head', text: 'Engine' },
  { kind: 'line', text: 'custom WebGL2 renderer' },
  { kind: 'gap', n: 2 },
  { kind: 'head', text: 'Desktop shell' },
  { kind: 'line', text: 'Electron (MIT)' },
  { kind: 'gap', n: 2 },
  { kind: 'head', text: 'Build tool' },
  { kind: 'line', text: 'esbuild (MIT)' },
  { kind: 'gap', n: 2 },
  { kind: 'head', text: 'Fonts' },
  { kind: 'line', text: 'original pixel font' },
  { kind: 'gap', n: 4 },
  { kind: 'head', text: 'Special thanks' },
  { kind: 'name', text: 'everyone who waited at a station for someone.' },
  { kind: 'gap', n: 2 },
  { kind: 'rail' },
];

export const CLOSING = 'Thank you for travelling.';

const clamp01 = (v) => Math.max(0, Math.min(1, v));

export class Credits {
  // opts: { lines = CREDITS, duration = 62 (s of scrolling at 1x), card = 9 (s of the closing card),
  //         fadeIn = 1.5 (s from the scene to black), closing = CLOSING, onDone(g) }
  constructor(opts = {}) {
    this.opts = opts;
    this.title = 'CREDITS';
    this.lines = opts.lines || CREDITS;
    this.scrollDur = opts.duration ?? 62;
    this.cardDur = opts.card ?? 9;
    this.fadeIn = opts.fadeIn ?? 1.5;
    this.closing = opts.closing ?? CLOSING;
    this.t = 0;          // scroll time (scaled by the speed-up)
    this.cardT = 0;      // closing card time
    this.phase = 'scroll';
    this.fast = false;
    this._done = false;
    this._layout = null; this._key = '';
  }
  get done() { return this._done; }
  // 0..1 over the whole sequence (scroll + card), handy for music fades
  get progress() { return this.phase === 'scroll' ? (this.t / (this.scrollDur + this.cardDur)) : clamp01((this.scrollDur + this.cardT) / (this.scrollDur + this.cardDur)); }

  update(g, dt) {
    if (this._done) return;
    this.fast = !!(g && g.input && g.input.held && g.input.held.interact);
    const k = dt * (this.fast ? 4 : 1);
    if (this.phase === 'scroll') {
      this.t += k;
      if (this.t >= this.scrollDur) { this.phase = 'card'; this.cardT = 0; }
    } else {
      this.cardT += k;
      if (this.cardT >= this.cardDur) { this._done = true; if (this.opts.onDone) this.opts.onDone(g); }
    }
  }

  // lay the roll out once per screen size / text size
  layout(ov) {
    const u = ov.u, key = `${ov.W}x${ov.H}@${u}`;
    if (this._key === key && this._layout) return this._layout;
    const lh = (LINE_H + 4) * u, maxW = Math.floor((ov.W * 0.78) / u);
    const items = [];
    let y = 0;
    for (const it of this.lines) {
      if (it.kind === 'gap') { y += lh * (it.n ?? 1) * 0.5; continue; }
      if (it.kind === 'rail') { items.push({ kind: 'rail', y, h: u * 5 }); y += u * 10; continue; }
      if (it.kind === 'title') {
        let s = u * 3;
        while (s > u && ov.tw(it.text, s) > ov.W * 0.86) s -= 1;
        items.push({ kind: 'title', text: it.text, y, s, col: COL.warm });
        y += (LINE_H + 6) * s; continue;
      }
      const s = it.kind === 'head' ? Math.max(1, Math.round(u * 0.75)) : u;
      const col = it.kind === 'head' ? COL.dim : it.kind === 'quote' ? COL.eli : it.kind === 'name' ? COL.ink : COL.ink;
      for (const l of wrap(it.text, Math.floor(maxW * u / s))) { items.push({ kind: it.kind, text: l, y, s, col }); y += (LINE_H + 4) * s; }
      if (it.kind === 'head') y += u * 2;
    }
    this._layout = { items, height: y, u };
    this._key = key;
    return this._layout;
  }

  // a short length of track fading out to both sides, centred on cx
  rail(ov, cx, y, w, a) {
    const ctx = ov.ctx, u = Math.max(1, ov.u >> 1), step = u * 2;
    for (let x = -w / 2; x < w / 2; x += step) {
      const k = 1 - Math.abs(x + step / 2) / (w / 2);
      if (k <= 0) continue;
      ctx.globalAlpha = a * k * k;
      ctx.fillStyle = '#5a4a32';
      if (Math.round(x / step) % 3 === 0) ctx.fillRect(Math.round(cx + x), y - u, u * 2, u * 6);   // sleepers
      ctx.fillStyle = COL.dim;
      ctx.fillRect(Math.round(cx + x), y, step, u);
      ctx.fillRect(Math.round(cx + x), y + u * 3, step, u);
    }
    ctx.globalAlpha = 1;
  }

  draw(ov, g) {
    const ctx = ov.ctx, W = ov.W, H = ov.H, u = ov.u;
    const L = this.layout(ov);
    // black, eased in from the scene
    const bg = this.phase === 'scroll' ? clamp01(this.t / this.fadeIn) : 1;
    ctx.globalAlpha = bg; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;

    if (this.phase === 'scroll') {
      // the first line enters at the bottom at t=0 and the last one leaves the top at t=duration
      const top = H - (this.t / this.scrollDur) * (H + L.height);
      const edge = H * 0.14;
      for (const it of L.items) {
        const y = Math.round(top + it.y);
        if (y > H || y < -u * 40) continue;
        const a = clamp01(Math.min(y - H * 0.06, H * 0.94 - y) / edge) * bg;
        if (a <= 0) continue;
        if (it.kind === 'rail') { this.rail(ov, W / 2, y, Math.min(W * 0.4, u * 90), a); continue; }
        ctx.globalAlpha = a;
        ov.text(it.text, Math.round((W - ov.tw(it.text, it.s)) / 2), y, it.col, it.s);
        ctx.globalAlpha = 1;
      }
      // quiet hint, bottom right
      if (this.t > 3) {
        const key = g && g.input && g.input.label ? g.input.label('interact') : 'E';
        const hint = this.fast ? '▶▶' : `Hold [${key}] to speed up`;
        const s = Math.max(1, Math.round(u * 0.75));
        ctx.globalAlpha = 0.45 * clamp01((this.t - 3) / 2);
        ov.text(hint, W - ov.tw(hint, s) - u * 8, H - u * 12, COL.dim, s);
        ctx.globalAlpha = 1;
      }
    } else {
      const fi = 2.5, fo = 3.5, c = this.cardT;
      const a = c < fi ? c / fi : c > this.cardDur - fo ? clamp01((this.cardDur - c) / fo) : 1;
      const s = u * 2;
      ctx.globalAlpha = a * a * (3 - 2 * a);
      ov.text(this.closing, Math.round((W - ov.tw(this.closing, s)) / 2), Math.round(H / 2 - (LINE_H * s) / 2), COL.warm, s);
      ctx.globalAlpha = 1;
      this.rail(ov, W / 2, Math.round(H / 2 + LINE_H * s * 0.9), Math.min(W * 0.3, u * 70), a * a * (3 - 2 * a) * 0.8);
    }
  }
}
