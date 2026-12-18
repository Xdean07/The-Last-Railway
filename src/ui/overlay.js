// Screen-space UI: captions, prompts, objectives, cards, phone, menus. Drawn crisp with the original pixel font.
import { drawText, measure, wrap, LINE_H } from './font.js';

export const COL = {
  ink: '#efe6d2', dim: '#a89f8c', warm: '#f2c46a', cold: '#9ad0ff', panel: 'rgba(10,10,14,0.82)', panelEdge: '#5a4a32',
  eli: '#f0d9b0', mara: '#b9d99a', grandpa: '#f2b88a', conductor: '#c8d0e0', pa: '#d8d0ff', radio: '#9fe0c8', unknown: '#c8c8c8', phone: '#f2e0c0',
};

export class Overlay {
  constructor(canvas) {
    this.c = canvas; this.ctx = canvas.getContext('2d');
    this.caption = null; this.prompt = null; this.objective = null; this.card = null; this.toasts = [];
    this.textScale = 1; this.panel = null; this.menu = null; this.hint = null;
    this.subtitleBg = 0.82;
  }
  resize(w, h, s) {
    this.c.width = w; this.c.height = h; this.s = s; this.W = w; this.H = h;
    this.u = Math.max(2, Math.round(s * 0.5 * this.textScale)); // text pixel size
  }
  box(x, y, w, h, fill = COL.panel, edge = COL.panelEdge) {
    const ctx = this.ctx, u = Math.max(1, this.u >> 1);
    ctx.fillStyle = fill; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = edge; ctx.fillRect(x, y, w, u); ctx.fillRect(x, y + h - u, w, u); ctx.fillRect(x, y, u, h); ctx.fillRect(x + w - u, y, u, h);
  }
  text(t, x, y, col = COL.ink, u = this.u, shadow = 'rgba(0,0,0,0.75)') { return drawText(this.ctx, t, x, y, u, col, shadow); }
  tw(t, u = this.u) { return measure(t) * u; }
  center(t, y, col, u = this.u) { this.text(t, Math.round((this.W - this.tw(t, u)) / 2), y, col, u); }

  draw(g, dt) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.W, this.H);
    const u = this.u;
    // objective (top-left)
    if (this.objective && this.objective.a > 0.01) {
      ctx.globalAlpha = Math.min(1, this.objective.a);
      this.text(this.objective.text, u * 6, u * 6, COL.warm, u);
      ctx.globalAlpha = 1;
    }
    if (this.hint) { ctx.globalAlpha = Math.min(1, this.hint.a); this.text(this.hint.text, u * 6, u * 6 + LINE_H * u + u * 2, COL.dim, u); ctx.globalAlpha = 1; }
    // world prompt
    if (this.prompt && !this.caption?.blocking) {
      const p = this.prompt;
      const label = `[${p.key}] ${p.text}`;
      const w = this.tw(label) + u * 6, h = LINE_H * u + u * 3;
      let x = Math.round(p.sx - w / 2), y = Math.round(p.sy - h - u * 4);
      x = Math.max(u * 4, Math.min(this.W - w - u * 4, x)); y = Math.max(u * 4, y);
      this.box(x, y, w, h, 'rgba(8,8,12,0.72)', '#3a3226');
      this.text(label, x + u * 3, y + u * 2, COL.ink);
    }
    // caption
    if (this.caption) {
      const cp = this.caption;
      const maxW = Math.min(this.W * 0.62, 900) / u;
      const lines = wrap(cp.shown, Math.floor(maxW));
      const lh = (LINE_H + 2) * u;
      const name = cp.speaker ? cp.speaker.toUpperCase() : '';
      const h = lines.length * lh + (name ? lh : 0) + u * 8;
      const w = Math.max(...lines.map(l => this.tw(l)), name ? this.tw(name) : 0) + u * 12;
      const x = Math.round((this.W - w) / 2), y = Math.round(this.H - h - this.H * 0.07);
      ctx.globalAlpha = cp.alpha ?? 1;
      this.box(x, y, w, h, `rgba(8,8,12,${this.subtitleBg})`, cp.edge || '#3a3226');
      let yy = y + u * 4;
      if (name) { this.text(name, x + u * 6, yy, COL[cp.color] || COL.ink); yy += lh; }
      for (const l of lines) { this.text(l, x + u * 6, yy, cp.italic ? COL.dim : COL.ink); yy += lh; }
      if (cp.done && cp.waitInput) {
        const k = `${g.input.label('interact')}`;
        const blink = (Math.floor(performance.now() / 500) % 2) ? COL.dim : COL.warm;
        this.text('▼', x + w - u * 8, y + h - u * 9, blink);
      }
      ctx.globalAlpha = 1;
    }
    // choices
    if (this.choice) {
      const ch = this.choice;
      const lh = (LINE_H + 4) * u;
      const w = Math.max(...ch.options.map(o => this.tw(o))) + u * 20;
      const h = ch.options.length * lh + u * 6;
      const x = Math.round((this.W - w) / 2), y = Math.round(this.H * 0.62 - h);
      this.box(x, y, w, h);
      ch.options.forEach((o, i) => {
        const sel = i === ch.index;
        this.text((sel ? '▶ ' : '  ') + o, x + u * 6, y + u * 4 + i * lh, sel ? COL.warm : COL.dim);
      });
    }
    // inspect card
    if (this.card) this._card(this.card);
    if (this.panel && this.panel.draw) this.panel.draw(this, g);
    // toasts
    let ty = this.H - u * 40;
    for (const t of this.toasts) {
      t.t += dt;
      const a = t.t < 0.3 ? t.t / 0.3 : t.t > t.dur - 0.6 ? Math.max(0, (t.dur - t.t) / 0.6) : 1;
      ctx.globalAlpha = a;
      const w = this.tw(t.text) + u * 8;
      this.box(this.W - w - u * 6, ty, w, (LINE_H + 3) * u, 'rgba(8,8,12,0.7)', '#4a3e2a');
      this.text(t.text, this.W - w - u * 2, ty + u * 2, COL.warm);
      ctx.globalAlpha = 1;
      ty -= (LINE_H + 6) * u;
    }
    this.toasts = this.toasts.filter(t => t.t < t.dur);
    if (g.survival && g.survival.draw) g.survival.draw(this, g);
    if (this.phone) this._phone(this.phone, g);
    if (this.menu) this.menu.draw(this, g);
    if (this.skipHold > 0) {
      const w = u * 40, x = this.W - w - u * 8, y = this.H - u * 14;
      this.text('HOLD TO SKIP', x, y - u * 10, COL.dim);
      ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(x, y, w, u * 2);
      ctx.fillStyle = COL.warm; ctx.fillRect(x, y, w * Math.min(1, this.skipHold), u * 2);
    }
    if (this.debugText) {
      let y = u * 4;
      for (const l of this.debugText) { this.text(l, this.W - this.tw(l, Math.max(1, u >> 1)) - u * 4, y, '#8f8', Math.max(1, u >> 1)); y += 6 * u; }
    }
  }
  toast(text, dur = 3) { this.toasts.unshift({ text, t: 0, dur }); }
  _card(cd) {
    const u = this.u, ctx = this.ctx;
    const lh = (LINE_H + 2) * u;
    const maxW = Math.min(this.W * 0.5, 760);
    const body = [];
    for (const para of cd.body) { if (para === '') { body.push(''); continue; } body.push(...wrap(para, Math.floor(maxW / u))); }
    const w = Math.max(this.tw(cd.title), ...body.map(l => this.tw(l))) + u * 16;
    const h = (body.length + 2) * lh + u * 12;
    const x = Math.round((this.W - w) / 2), y = Math.round((this.H - h) / 2 - this.H * 0.05);
    this.box(x, y, w, h, cd.paper ? 'rgba(228,218,196,0.96)' : 'rgba(10,10,14,0.9)', cd.paper ? '#8a7650' : '#5a4a32');
    const ink = cd.paper ? '#2a2018' : COL.ink;
    this.text(cd.title, x + u * 8, y + u * 6, cd.paper ? '#6a2a1a' : COL.warm, u, cd.paper ? null : undefined);
    let yy = y + u * 6 + lh * 1.5;
    for (const l of body) { this.text(l, x + u * 8, yy, ink, u, cd.paper ? null : undefined); yy += lh; }
    this.text(`[${cd.key || 'E'}] close`, x + w - this.tw(`[${cd.key || 'E'}] close`) - u * 6, y + h - u * 9, cd.paper ? '#6a5a40' : COL.dim, u, cd.paper ? null : undefined);
  }
  _phone(ph, g) {
    const u = this.u, ctx = this.ctx;
    const w = u * 64, h = u * 110;
    const x = this.W - w - u * 14, y = Math.round(this.H - h - u * 14 + (1 - ph.a) * h * 0.4);
    ctx.globalAlpha = ph.a;
    ctx.fillStyle = '#121418'; ctx.fillRect(x - u * 2, y - u * 2, w + u * 4, h + u * 4);
    ctx.fillStyle = '#1c2a3a'; ctx.fillRect(x, y, w, h);
    const grad = ctx.createLinearGradient(0, y, 0, y + h); grad.addColorStop(0, '#2a3e58'); grad.addColorStop(1, '#101824');
    ctx.fillStyle = grad; ctx.fillRect(x, y, w, h);
    // status bar
    this.text(ph.signal ? '▮▮▮' : 'NO SIGNAL', x + u * 3, y + u * 3, ph.signal ? COL.ink : '#e08a7a', Math.max(1, u >> 1));
    const big = u * 2;
    const t = ph.time;
    this.text(t, x + Math.round((w - this.tw(t, big)) / 2), y + u * 18, COL.ink, big);
    this.text(ph.date || 'Thursday', x + Math.round((w - this.tw(ph.date || 'Thursday', Math.max(1, u >> 1))) / 2), y + u * 40, COL.dim, Math.max(1, u >> 1));
    let yy = y + u * 52;
    for (const m of ph.messages || []) {
      const lines = wrap(m.text, Math.floor((w - u * 8) / Math.max(1, u >> 1)));
      const bh = lines.length * 6 * u + u * 8;
      this.box(x + u * 3, yy, w - u * 6, bh, 'rgba(240,230,210,0.12)', '#3a4a5a');
      this.text(m.from, x + u * 5, yy + u * 2, COL.warm, Math.max(1, u >> 1));
      let ly = yy + u * 8; for (const l of lines) { this.text(l, x + u * 5, ly, COL.ink, Math.max(1, u >> 1)); ly += 6 * u; }
      yy += bh + u * 3;
    }
    if (ph.footer) this.text(ph.footer, x + u * 4, y + h - u * 10, COL.dim, Math.max(1, u >> 1));
    ctx.globalAlpha = 1;
  }
}
