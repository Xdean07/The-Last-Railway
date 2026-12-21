// Layered deferred pixel renderer: albedo/height-normal-material/emissive G-buffer,
// ground-space occluder heightfield, per-light shadowed accumulation with haze,
// composite, FX, selective bloom, grade, crisp integer upscale.
import { program, texture, target, destroyTarget } from './gl.js';
import * as S from './shaders.js';

const SPRITE_STRIDE = 24; // floats per instance
const MAX_SPRITES = 12000;
const MAX_OCC = 4000;
const MAX_FX = 6000;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is not available on this system.');
    this.gl = gl;
    this.floatOK = !!gl.getExtension('EXT_color_buffer_float');
    gl.getExtension('OES_texture_float_linear');
    this.quality = { shadowSteps: 28, haze: true, bloom: true };
    this.W = 480; this.H = 270; this.scale = 4;
    this.OCC_M = 128;
    this.stats = { sprites: 0, lights: 0, occ: 0, fx: 0 };
    this._build();
  }

  _build() {
    const gl = this.gl;
    this.pSprite = program(gl, S.SPRITE_VS, S.SPRITE_FS, 'sprite');
    this.pFwd = program(gl, S.SPRITE_VS, S.SPRITE_FWD_FS, 'sprite_fwd');
    this.pOcc = program(gl, S.OCC_VS, S.OCC_FS, 'occ');
    this.pLight = program(gl, S.LIGHT_VS, S.LIGHT_FS, 'light');
    this.pComp = program(gl, S.FULL_VS, S.COMP_FS, 'comp');
    this.pFx = program(gl, S.FX_VS, S.FX_FS, 'fx');
    this.pBright = program(gl, S.FULL_VS, S.BRIGHT_FS, 'bright');
    this.pBlur = program(gl, S.FULL_VS, S.BLUR_FS, 'blur');
    this.pBounce = program(gl, S.FULL_VS, S.BOUNCE_FS, 'bounce');
    this.pGrade = program(gl, S.FULL_VS, S.GRADE_FS, 'grade');
    this.pBlit = program(gl, S.FULL_VS, S.BLIT_FS, 'blit');

    // unit quad
    this.quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    this.fullBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.fullBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    // sprite VAO
    this.spriteData = new Float32Array(MAX_SPRITES * SPRITE_STRIDE);
    this.spriteBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.spriteBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.spriteData.byteLength, gl.DYNAMIC_DRAW);
    this.vaoSprite = this._instVao(this.pSprite.p, this.spriteBuf, SPRITE_STRIDE, [['i_dst', 4], ['i_src', 4], ['i_tint', 4], ['i_misc', 4], ['i_misc2', 4], [null, 4]]);
    this.vaoFwd = this._instVao(this.pFwd.p, this.spriteBuf, SPRITE_STRIDE, [['i_dst', 4], ['i_src', 4], ['i_tint', 4], ['i_misc', 4], ['i_misc2', 4], [null, 4]]);

    this.occData = new Float32Array(MAX_OCC * 8);
    this.occBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.occBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.occData.byteLength, gl.DYNAMIC_DRAW);
    this.vaoOcc = this._instVao(this.pOcc.p, this.occBuf, 8, [['i_rect', 4], ['i_h', 4]]);

    this.fxData = new Float32Array(MAX_FX * 8);
    this.fxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.fxBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.fxData.byteLength, gl.DYNAMIC_DRAW);
    this.vaoFx = this._instVao(this.pFx.p, this.fxBuf, 8, [['i_seg', 4], ['i_col', 4]]);

    // light VAO (plain quad)
    this.vaoLight = gl.createVertexArray();
    gl.bindVertexArray(this.vaoLight);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    const la = gl.getAttribLocation(this.pLight.p, 'a_quad');
    gl.enableVertexAttribArray(la);
    gl.vertexAttribPointer(la, 2, gl.FLOAT, false, 0, 0);
    // full-screen VAO per program (attrib location 0 is forced the same)
    this.vaoFull = gl.createVertexArray();
    gl.bindVertexArray(this.vaoFull);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.fullBuf);
    for (const p of [this.pComp, this.pBright, this.pBlur, this.pBounce, this.pGrade, this.pBlit]) {
      const loc = gl.getAttribLocation(p.p, 'a_pos');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    }
    gl.bindVertexArray(null);
  }

  _instVao(prog, buf, stride, attrs) {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    const q = gl.getAttribLocation(prog, 'a_quad');
    gl.enableVertexAttribArray(q);
    gl.vertexAttribPointer(q, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    let off = 0;
    for (const [name, n] of attrs) {
      if (name) {
        const loc = gl.getAttribLocation(prog, name);
        if (loc >= 0) {
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc, n, gl.FLOAT, false, stride * 4, off * 4);
          gl.vertexAttribDivisor(loc, 1);
        }
      }
      off += n;
    }
    gl.bindVertexArray(null);
    return vao;
  }

  setAtlas(albCanvas, datCanvas, emiCanvas) {
    const gl = this.gl;
    for (const t of [this.tAlb, this.tDat, this.tEmi]) if (t) gl.deleteTexture(t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    this.tAlb = texture(gl, 0, 0, { source: albCanvas });
    this.tDat = texture(gl, 0, 0, { source: datCanvas });
    this.tEmi = texture(gl, 0, 0, { source: emiCanvas });
    this.atlasW = albCanvas.width; this.atlasH = albCanvas.height;
  }

  resize(cw, ch, fixedScale = 0) {
    const scale = fixedScale || Math.max(1, Math.round(ch / 270));
    const W = Math.ceil(cw / scale), H = Math.ceil(ch / scale);
    if (W === this.W && H === this.H && this.gbuf && scale === this.scale && this.cw === cw && this.ch === ch) return;
    this.scale = scale; this.W = W; this.H = H; this.cw = cw; this.ch = ch;
    this.canvas.width = cw; this.canvas.height = ch;
    const gl = this.gl;
    for (const t of [this.gbuf, this.lbuf, this.hdr, this.occ, this.b1a, this.b1b, this.b2a, this.b2b, this.bna, this.bnb, this.ldr]) destroyTarget(gl, t);
    const F = this.floatOK;
    this.gbuf = target(gl, W, H, 3);
    this.lbuf = target(gl, W, H, 2, { float: F });
    this.hdr = target(gl, W, H, 1, { float: F, linear: true });
    const OW = W + this.OCC_M * 2, OH = H + this.OCC_M * 2 + 64;
    this.occ = target(gl, OW, OH, 1);
    this.occW = OW; this.occH = OH;
    const hw = Math.max(1, W >> 1), hh = Math.max(1, H >> 1), qw = Math.max(1, W >> 2), qh = Math.max(1, H >> 2);
    this.b1a = target(gl, hw, hh, 1, { float: F, linear: true });
    this.b1b = target(gl, hw, hh, 1, { float: F, linear: true });
    this.b2a = target(gl, qw, qh, 1, { float: F, linear: true });
    this.b2b = target(gl, qw, qh, 1, { float: F, linear: true });
    // bounce light: lit albedo at eighth resolution, blurred wide, added back over albedo
    const ew = Math.max(1, W >> 3), eh = Math.max(1, H >> 3);
    this.bna = target(gl, ew, eh, 1, { float: F, linear: true });
    this.bnb = target(gl, ew, eh, 1, { float: F, linear: true });
    this.ldr = target(gl, W, H, 1);
  }

  _uploadSprites(list) {
    const d = this.spriteData;
    const n = Math.min(list.length, MAX_SPRITES);
    for (let i = 0; i < n; i++) {
      const s = list[i], o = i * SPRITE_STRIDE;
      d[o] = s.x; d[o + 1] = s.y; d[o + 2] = s.w; d[o + 3] = s.h;
      d[o + 4] = s.u; d[o + 5] = s.v; d[o + 6] = s.uw; d[o + 7] = s.vh;
      const t = s.tint;
      d[o + 8] = t ? t[0] : 1; d[o + 9] = t ? t[1] : 1; d[o + 10] = t ? t[2] : 1; d[o + 11] = s.alpha ?? 1;
      d[o + 12] = s.emis ?? 1; d[o + 13] = s.flip ? 1 : 0; d[o + 14] = s.zb || 0; d[o + 15] = s.mat != null ? s.mat + 1 : 0;
      d[o + 16] = s.zs ?? 1; d[o + 17] = s.lm || 0; d[o + 18] = s.hole ? 1 : 0; d[o + 19] = 0;
    }
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.spriteBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, n * SPRITE_STRIDE);
    return n;
  }

  render(frame) {
    const gl = this.gl;
    const W = this.W, H = this.H;
    const env = frame.env;
    const q = this.quality;

    // 1. G-buffer
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.gbuf.fb);
    gl.viewport(0, 0, W, H);
    gl.clearBufferfv(gl.COLOR, 0, env.clear || [0.02, 0.02, 0.03, 1]);
    gl.clearBufferfv(gl.COLOR, 1, [0, 10 / 255, 0.5, 0.5]);
    gl.clearBufferfv(gl.COLOR, 2, [0, 0, 0, 1]);
    gl.disable(gl.BLEND);
    let n = this._uploadSprites(frame.sprites);
    gl.useProgram(this.pSprite.p);
    gl.uniform2f(this.pSprite.u.u_screen, W, H);
    gl.uniform2f(this.pSprite.u.u_atlas, this.atlasW, this.atlasH);
    this._bindTex(this.pSprite, 'u_alb', this.tAlb, 0);
    this._bindTex(this.pSprite, 'u_dat', this.tDat, 1);
    this._bindTex(this.pSprite, 'u_emi', this.tEmi, 2);
    gl.bindVertexArray(this.vaoSprite);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    this.stats.sprites = n;

    // 2. occluders
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.occ.fb);
    gl.viewport(0, 0, this.occW, this.occH);
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]);
    const occ = frame.occluders;
    const od = this.occData, M = this.OCC_M;
    let on = 0;
    for (let i = 0; i < occ.length && on < MAX_OCC; i++) {
      const o = occ[i];
      if (o.x + o.w < -M || o.x > W + M || o.y + o.h < -M || o.y > H + M + 64) continue;
      const k = on * 8;
      od[k] = o.x + M; od[k + 1] = o.y + M; od[k + 2] = o.w; od[k + 3] = o.h;
      od[k + 4] = o.top; od[k + 5] = o.lo || 0; od[k + 6] = o.hi || 0; od[k + 7] = o.round ? 1 : 0;
      on++;
    }
    this.stats.occ = on;
    gl.disable(gl.BLEND);
    gl.useProgram(this.pOcc.p);
    gl.uniform2f(this.pOcc.u.u_size, this.occW, this.occH);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.occBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, od, 0, on * 8);
    gl.bindVertexArray(this.vaoOcc);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, on);
    gl.enable(gl.BLEND);

    // 3. lights
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.lbuf.fb);
    gl.viewport(0, 0, W, H);
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 1]);
    gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 1]);
    gl.blendFunc(gl.ONE, gl.ONE);
    const pl = this.pLight;
    gl.useProgram(pl.p);
    gl.uniform2f(pl.u.u_screen, W, H);
    gl.uniform2f(pl.u.u_occSize, this.occW, this.occH);
    gl.uniform1f(pl.u.u_occM, M);
    gl.uniform1f(pl.u.u_hazeH, env.hazeH ?? 12);
    this._bindTex(pl, 'u_g', this.gbuf.texs[1], 0);
    this._bindTex(pl, 'u_occ', this.occ.texs[0], 1);
    gl.bindVertexArray(this.vaoLight);
    let ln = 0;
    for (const L of frame.lights) {
      const r = L.r;
      const x0 = Math.max(0, L.x - r), x1 = Math.min(W, L.x + r);
      const y0 = Math.max(0, L.y - r - 70), y1 = Math.min(H, L.y + r);
      if (x1 <= x0 || y1 <= y0) continue;
      gl.uniform4f(pl.u.u_rect, x0, y0, x1 - x0, y1 - y0);
      gl.uniform3f(pl.u.u_lp, L.x, L.y, L.z);
      const I = L.i ?? 1;
      gl.uniform3f(pl.u.u_lc, L.c[0] * I, L.c[1] * I, L.c[2] * I);
      gl.uniform1f(pl.u.u_lr, r);
      if (L.cone) {
        const a = L.cone.dir;
        gl.uniform4f(pl.u.u_cone, Math.cos(a), Math.sin(a), Math.cos(L.cone.outer), Math.cos(L.cone.inner));
      } else gl.uniform4f(pl.u.u_cone, 1, 0, -2, -2);
      // shadow march length follows the light's reach (a small lamp needs few steps to draw a clean shadow); very
      // small glows (windows, tiny lamps) throw no readable shadow and skip the march, unless asked for one
      const shadowOn = L.shadow === true || (L.shadow !== false && r >= 40);
      gl.uniform1f(pl.u.u_steps, shadowOn ? (L.steps || Math.min(q.shadowSteps, Math.max(12, Math.round(r / 5)))) : 0);
      gl.uniform1f(pl.u.u_shadow, shadowOn ? 1 : 0);
      gl.uniform1f(pl.u.u_haze, q.haze ? (L.haze ?? 0) * (env.hazeMul ?? 1) : 0);
      gl.uniform1f(pl.u.u_skip, L.skip ?? 0);
      gl.uniform1f(pl.u.u_core, L.core ?? r * 0.424);   // default matches the shipped falloff; set per fixture to tighten a hot spot
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      ln++;
    }
    this.stats.lights = ln;
    gl.disable(gl.BLEND);

    // 3b. bounce: what the lights hit, tinted by the surface they hit, spread wide; a pool then spills its colour
    // onto the walls, floor and people around it and sits inside the scene instead of on top of it
    const bounceK = env.bounce ?? 0.5;
    if (bounceK > 0) {
      this._pass(this.pBounce, this.bna, { u_alb: this.gbuf.texs[0], u_light: this.lbuf.texs[0], u_emi: this.gbuf.texs[2] }, {});
      for (const r of [1, 2, 3.5]) {
        this._pass(this.pBlur, this.bnb, { u_src: this.bna.texs[0] }, { u_dir: [r / this.bna.w, 0] });
        this._pass(this.pBlur, this.bna, { u_src: this.bnb.texs[0] }, { u_dir: [0, r / this.bna.h] });
      }
    }
    gl.bindVertexArray(this.vaoFull);

    // 4. composite into HDR
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.hdr.fb);
    gl.viewport(0, 0, W, H);
    const pc = this.pComp;
    gl.useProgram(pc.p);
    this._bindTex(pc, 'u_alb', this.gbuf.texs[0], 0);
    this._bindTex(pc, 'u_g', this.gbuf.texs[1], 1);
    this._bindTex(pc, 'u_emi', this.gbuf.texs[2], 2);
    this._bindTex(pc, 'u_light', this.lbuf.texs[0], 3);
    this._bindTex(pc, 'u_haze', this.lbuf.texs[1], 4);
    this._bindTex(pc, 'u_bounce', this.bna.texs[0], 5);
    gl.uniform1f(pc.u.u_bounceK, bounceK);
    gl.uniform2f(pc.u.u_screen, W, H);
    gl.uniform2f(pc.u.u_cam, frame.cam.x, frame.cam.y);
    gl.uniform1f(pc.u.u_time, frame.time);
    gl.uniform3fv(pc.u.u_ambSky, env.ambSky);
    gl.uniform3fv(pc.u.u_ambGround, env.ambGround);
    gl.uniform3fv(pc.u.u_fogCol, env.fogCol || [0, 0, 0]);
    gl.uniform1f(pc.u.u_fog, env.fog || 0);
    gl.uniform2fv(pc.u.u_wind, env.wind || [1, 0.2]);
    gl.uniform1f(pc.u.u_emiStr, env.emiStr ?? 1);
    gl.uniform1f(pc.u.u_wetRefl, env.wetRefl ?? 1);
    gl.bindVertexArray(this.vaoFull);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // 5. forward translucent sprites + FX additive
    gl.enable(gl.BLEND);
    if (frame.fwd && frame.fwd.length) {
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      n = this._uploadSprites(frame.fwd);
      const pf = this.pFwd;
      gl.useProgram(pf.p);
      gl.uniform2f(pf.u.u_screen, W, H);
      gl.uniform2f(pf.u.u_atlas, this.atlasW, this.atlasH);
      gl.uniform3fv(pf.u.u_amb, env.ambSky);
      const h = frame.hole; gl.uniform3f(pf.u.u_hole, h ? h.x : 0, h ? h.y : 0, h ? h.r : 0);
      this._bindTex(pf, 'u_alb', this.tAlb, 0);
      this._bindTex(pf, 'u_emi', this.tEmi, 1);
      this._bindTex(pf, 'u_light', this.lbuf.texs[0], 2);
      gl.bindVertexArray(this.vaoFwd);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    }
    if (frame.fx && frame.fx.length) {
      gl.blendFunc(gl.ONE, gl.ONE);
      const fd = this.fxData;
      const fn = Math.min(frame.fx.length, MAX_FX);
      for (let i = 0; i < fn; i++) {
        const f = frame.fx[i], k = i * 8;
        fd[k] = f[0]; fd[k + 1] = f[1]; fd[k + 2] = f[2]; fd[k + 3] = f[3];
        fd[k + 4] = f[4]; fd[k + 5] = f[5]; fd[k + 6] = f[6]; fd[k + 7] = f[7];
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, this.fxBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, fd, 0, fn * 8);
      const px = this.pFx;
      gl.useProgram(px.p);
      gl.uniform2f(px.u.u_screen, W, H);
      gl.uniform3fv(px.u.u_base, env.fxBase || [0.05, 0.06, 0.08]);
      this._bindTex(px, 'u_light', this.lbuf.texs[0], 0);
      gl.bindVertexArray(this.vaoFx);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, fn);
      this.stats.fx = fn;
    }
    gl.disable(gl.BLEND);

    // 6. bloom
    const g = env.grade || {};
    if (q.bloom) {
      this._pass(this.pBright, this.b1a, { u_hdr: this.hdr.texs[0], u_emi: this.gbuf.texs[2] }, { u_thr: g.bloomThr ?? 0.9 });
      this._pass(this.pBlur, this.b1b, { u_src: this.b1a.texs[0] }, { u_dir: [1 / this.b1a.w, 0] });
      this._pass(this.pBlur, this.b1a, { u_src: this.b1b.texs[0] }, { u_dir: [0, 1 / this.b1a.h] });
      this._pass(this.pBlur, this.b2a, { u_src: this.b1a.texs[0] }, { u_dir: [1.5 / this.b2a.w, 0] });
      this._pass(this.pBlur, this.b2b, { u_src: this.b2a.texs[0] }, { u_dir: [0, 1.5 / this.b2a.h] });
      this._pass(this.pBlur, this.b2a, { u_src: this.b2b.texs[0] }, { u_dir: [3 / this.b2a.w, 0] });
      this._pass(this.pBlur, this.b2b, { u_src: this.b2a.texs[0] }, { u_dir: [0, 3 / this.b2a.h] });
    }
    // 7. grade to LDR
    this._pass(this.pGrade, this.ldr, { u_hdr: this.hdr.texs[0], u_b1: this.b1a.texs[0], u_b2: this.b2b.texs[0] }, {
      u_exposure: g.exposure ?? 1, u_bloom: q.bloom ? (g.bloom ?? 0.8) : 0, u_sat: g.sat ?? 1, u_vig: g.vig ?? 0.25,
      u_fade: g.fade ?? 0, u_contrast: g.contrast ?? 1, u_lift: g.lift || [0, 0, 0], u_gain: g.gain || [1, 1, 1], u_fadeCol: g.fadeCol || [0, 0, 0],
    });
    if (frame.debugView) this._debug(frame.debugView);
    // 8. nearest upscale to canvas
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.cw, this.ch);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const s = this.scale;
    gl.viewport(0, this.ch - H * s, W * s, H * s);
    gl.useProgram(this.pBlit.p);
    this._bindTex(this.pBlit, 'u_src', this.ldr.texs[0], 0);
    gl.bindVertexArray(this.vaoFull);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  _debug(view) {
    const src = { albedo: this.gbuf.texs[0], gbuf: this.gbuf.texs[1], emissive: this.gbuf.texs[2], light: this.lbuf.texs[0], haze: this.lbuf.texs[1], occ: this.occ.texs[0], hdr: this.hdr.texs[0] }[view];
    if (!src) return;
    this._pass(this.pBlit, this.ldr, { u_src: src }, {});
  }

  _bindTex(p, name, tex, unit) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(p.u[name], unit);
  }

  _pass(p, tgt, texs, unis) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, tgt.fb);
    gl.viewport(0, 0, tgt.w, tgt.h);
    gl.useProgram(p.p);
    let unit = 0;
    for (const k in texs) this._bindTex(p, k, texs[k], unit++);
    for (const k in unis) {
      const v = unis[k], loc = p.u[k];
      if (loc == null) continue;
      if (typeof v === 'number') gl.uniform1f(loc, v);
      else if (v.length === 2) gl.uniform2fv(loc, v);
      else if (v.length === 3) gl.uniform3fv(loc, v);
      else gl.uniform4fv(loc, v);
    }
    gl.bindVertexArray(this.vaoFull);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
