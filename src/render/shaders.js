// Original GLSL for The Last Railway's layered pixel renderer.
// Coordinate convention: screen pixels, y down. Ground coordinates: groundY = screenY + z.

export const FULL_VS = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main(){ v_uv = a_pos*0.5+0.5; gl_Position = vec4(a_pos,0.,1.); }`;

// ---------- sprite G-buffer pass ----------
export const SPRITE_VS = `#version 300 es
precision highp float;
in vec2 a_quad;
in vec4 i_dst;   // screen x,y,w,h
in vec4 i_src;   // atlas x,y,w,h (px)
in vec4 i_tint;
in vec4 i_misc;  // emissive mult, flipX, heightBias, material override (+1, 0 = none)
in vec4 i_misc2; // z scale, normal override flag, unused, depth
uniform vec2 u_screen;
uniform vec2 u_atlas;
out vec2 v_uv;
out vec4 v_tint;
out vec4 v_misc;
out vec4 v_misc2;
void main(){
  vec2 p = i_dst.xy + a_quad*i_dst.zw;
  vec2 q = a_quad;
  if (i_misc.y > 0.5) q.x = 1.0 - q.x;
  v_uv = (i_src.xy + q*i_src.zw)/u_atlas;
  v_tint = i_tint; v_misc = i_misc; v_misc2 = i_misc2;
  gl_Position = vec4(p.x/u_screen.x*2.-1., 1.-p.y/u_screen.y*2., 0., 1.);
}`;

export const SPRITE_FS = `#version 300 es
precision highp float;
in vec2 v_uv; in vec4 v_tint; in vec4 v_misc; in vec4 v_misc2;
uniform sampler2D u_alb; uniform sampler2D u_dat; uniform sampler2D u_emi;
layout(location=0) out vec4 o_alb;
layout(location=1) out vec4 o_g;
layout(location=2) out vec4 o_emi;
void main(){
  vec4 a = texture(u_alb, v_uv);
  if (a.a * v_tint.a < 0.5) discard;
  vec4 d = texture(u_dat, v_uv);
  vec4 e = texture(u_emi, v_uv);
  float z = d.r*64.0*v_misc2.x + v_misc.z;
  float mat = v_misc.w > 0.5 ? (v_misc.w-1.0)/255.0 : d.g;
  vec2 n = d.ba*2.0-1.0;
  if (v_misc.y > 0.5) n.x = -n.x;
  o_alb = vec4(a.rgb*v_tint.rgb, 1.0);
  o_g = vec4(clamp(z/128.0,0.,1.), mat, n*0.5+0.5);
  o_emi = vec4(e.rgb*v_misc.x*e.a, 1.0);
}`;

// Forward-lit translucent sprites (faded roofs, near-wall cutaway, ghosts, UI-in-world).
export const SPRITE_FWD_FS = `#version 300 es
precision highp float;
in vec2 v_uv; in vec4 v_tint; in vec4 v_misc; in vec4 v_misc2;
uniform sampler2D u_alb; uniform sampler2D u_emi; uniform sampler2D u_light;
uniform vec2 u_screen; uniform vec3 u_amb; uniform vec3 u_hole;
out vec4 o;
void main(){
  vec4 a = texture(u_alb, v_uv);
  float al = a.a * v_tint.a;
  if (v_misc2.z > 0.5 && u_hole.z > 0.0) {
    vec2 sp = vec2(gl_FragCoord.x, u_screen.y - gl_FragCoord.y);
    vec2 dd = (sp - u_hole.xy) * vec2(1.0, 1.25);
    al *= mix(0.12, 1.0, smoothstep(u_hole.z*0.55, u_hole.z, length(dd)));
  }
  if (al < 0.01) discard;
  vec3 L = texelFetch(u_light, ivec2(gl_FragCoord.xy), 0).rgb;
  vec4 e = texture(u_emi, v_uv);
  float lm = v_misc2.y > 0.0 ? v_misc2.y : 0.85;
  vec3 c = a.rgb*v_tint.rgb*(u_amb + L*lm) + e.rgb*e.a*v_misc.x;
  o = vec4(c*al, al);
}`;

// ---------- occluder pass (ground-space heights) ----------
export const OCC_VS = `#version 300 es
precision highp float;
in vec2 a_quad;
in vec4 i_rect; // ground x,y,w,h relative to occ origin
in vec4 i_h;    // top, gapLo, gapHi, round(1=ellipse)
uniform vec2 u_size;
out vec4 v_h; out vec2 v_q;
void main(){
  vec2 p = i_rect.xy + a_quad*i_rect.zw;
  v_h = i_h; v_q = a_quad*2.-1.;
  gl_Position = vec4(p.x/u_size.x*2.-1., 1.-p.y/u_size.y*2., 0., 1.);
}`;
export const OCC_FS = `#version 300 es
precision highp float;
in vec4 v_h; in vec2 v_q;
out vec4 o;
void main(){
  if (v_h.w > 0.5 && dot(v_q,v_q) > 1.0) discard;
  o = vec4(v_h.x/64.0, v_h.y/64.0, v_h.z/64.0, 1.0);
}`;

// ---------- light pass ----------
// Additive accumulation of diffuse+specular (o_l) and in-scattered haze (o_h).
export const LIGHT_VS = `#version 300 es
precision highp float;
in vec2 a_quad;
uniform vec4 u_rect; uniform vec2 u_screen;
void main(){
  vec2 p = u_rect.xy + a_quad*u_rect.zw;
  gl_Position = vec4(p.x/u_screen.x*2.-1., 1.-p.y/u_screen.y*2., 0., 1.);
}`;

export const LIGHT_FS = `#version 300 es
precision highp float;
uniform sampler2D u_g; uniform sampler2D u_occ;
uniform vec2 u_screen; uniform vec2 u_occSize; uniform float u_occM;
uniform vec3 u_lp; uniform vec3 u_lc; uniform float u_lr;
uniform vec4 u_cone; // dir.xy, cosOuter, cosInner (cosOuter<-1.5 => omni)
uniform float u_steps; uniform float u_haze; uniform float u_shadow; uniform float u_hazeH; uniform float u_skip; uniform float u_core;
layout(location=0) out vec4 o_l;
layout(location=1) out vec4 o_h;

vec3 occAt(vec2 g){
  vec2 uv = vec2((g.x+u_occM)/u_occSize.x, 1.0-(g.y+u_occM)/u_occSize.y);
  if (uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.) return vec3(0.);
  return texture(u_occ, uv).rgb*64.0;
}
float shadowRay(vec3 p, vec3 l, float tStart, float steps){
  vec3 d = l - p; float len = length(d.xy);
  if (len < 1.0) return 1.0;
  float s = 1.0;
  float n = steps;
  // per-pixel jitter of the march (interleaved gradient noise): the coarse steps would otherwise print as stair
  // steps along every shadow edge; jittered, they dissolve into a fine dithered penumbra that reads as pixel art
  float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  for (float i=1.0; i<=64.0; i+=1.0){
    if (i>n) break;
    float t = (i - jit)/(n+1.0);
    float dist = t*len;
    if (dist < tStart) continue;
    if ((1.0-t)*len < u_skip) break;   // the carrier of a hand lantern doesn't shadow their own light
    vec3 q = p + d*t;
    vec3 o = occAt(q.xy);
    if (o.x > 0.25){
      bool gap = (q.z >= o.y && q.z < o.z && o.z > o.y);
      if (!gap){
        float clear = q.z - o.x;
        // penumbra widens with distance from the blocker to the receiver, as it does under a real lamp
        float sv = clamp(0.5 + clear*0.35*(12.0/max(dist,6.0)), 0.0, 1.0);
        // small occluders (people, benches, posts' feet: top below 30px) cast contact-length shadows that fade out
        // with distance, so a low light never throws a long stair-stepped wedge from a figure; tall ones (trees,
        // buildings, the coach) keep their full shadows
        if (o.x < 30.0) sv = max(sv, smoothstep(6.0, 64.0, dist) * 0.85 + 0.15 * smoothstep(64.0, 96.0, dist));
        s = min(s, sv);
        if (s <= 0.0) return 0.0;
      }
    }
  }
  return s;
}
float atten(float d){
  // a hot core with a long inverse-square tail and a window with no plateau, so a pool has no visible rim: it
  // fades into the dark instead of ending like a disc laid on the ground
  // the bright core has its own size (u_core, px), so widening a lamp's reach doesn't also widen its hot patch
  float x = clamp(d/u_lr, 0.0, 1.0);
  float w = 1.0 - x*x; w*=w;
  float k = d / max(u_core, 1.0);
  return w / (1.0 + k*k);
}
float coneW(vec2 dir){
  if (u_cone.z < -1.5) return 1.0;
  float c = dot(normalize(dir), u_cone.xy);
  return smoothstep(u_cone.z, u_cone.w, c);
}
void main(){
  ivec2 fc = ivec2(gl_FragCoord.xy);
  vec4 g = texelFetch(u_g, fc, 0);
  vec2 sp = vec2(gl_FragCoord.x, u_screen.y - gl_FragCoord.y);
  float z = g.r*128.0;
  float mat = floor(g.g*255.0+0.5);
  vec2 nn = g.ba*2.0-1.0;
  vec3 N = vec3(nn, sqrt(max(0.0, 1.0-dot(nn,nn))));
  vec3 P = vec3(sp.x, sp.y+z, z);
  vec3 L = u_lp - P;
  float d = length(L);
  vec3 col = vec3(0.);
  if (d < u_lr){
    vec3 Ld = L/max(d,0.001);
    float ndl = dot(N, Ld);
    float diff;
    if (mat==4.0) diff = abs(ndl)*0.9+0.1;              // glass: two-sided
    else if (mat==6.0 || mat==9.0 || mat==5.0) diff = pow(clamp(ndl*0.5+0.5,0.,1.),1.6); // soft
    else diff = max(ndl, 0.0);
    vec2 cd = P.xy-u_lp.xy; if (dot(cd,cd)<0.01) cd = vec2(1.,0.);
    float a = atten(d) * coneW(cd);
    if (a > 0.002 && diff > 0.0){
      float sh = 1.0;
      // no shadow march where the light's contribution is below what can show (the far tail of a pool)
      if (u_shadow > 0.5 && a * max(u_lc.r, max(u_lc.g, u_lc.b)) * (diff + 0.3) > 0.0015) sh = shadowRay(P + N*1.5, u_lp, mat==6.0 ? 5.0 : 0.5, u_steps);
      // specular
      vec3 V = normalize(vec3(0.0, 0.55, 1.0));
      vec3 H = normalize(Ld+V);
      float spec = 0.0;
      if (mat==2.0) spec = pow(max(dot(N,H),0.),24.0)*1.2;
      else if (mat==3.0||mat==7.0){
        // wet: anisotropic vertical streaks
        vec2 dxy = P.xy - u_lp.xy;
        float st = exp(-abs(dxy.x)*0.18) * exp(-max(dxy.y,0.)*0.012) * step(0.0, dxy.y);
        spec = st*(mat==7.0?1.6:0.9) + pow(max(dot(N,H),0.),40.0)*0.8;
      }
      else if (mat==1.0) spec = pow(max(dot(N,H),0.),10.0)*0.18;
      else if (mat==4.0) spec = pow(max(dot(N,H),0.),30.0)*0.7;
      col = u_lc * a * sh * (diff + spec);
    }
  }
  vec3 hz = vec3(0.);
  if (u_haze > 0.001 && !(z > 26.0 && N.z > 0.7)){
    vec3 Q = vec3(sp.x, sp.y + max(z, u_hazeH), max(z,u_hazeH));
    if (z > u_hazeH+1.0) Q = vec3(sp.x, sp.y + z, z);
    vec3 LQ = u_lp - Q; float dq = length(LQ);
    if (dq < u_lr){
      vec2 cq = Q.xy-u_lp.xy; if (dot(cq,cq)<0.01) cq = vec2(1.,0.);
      float a = atten(dq)*coneW(cq);
      float hk = a * a * u_haze * 1.6;   // squared: the veil gathers round the source instead of filling the pool
      // the veil is soft: a short march (6-10 steps) is enough to shape it, and where it is too faint to see we skip it
      if (hk * max(u_lc.r, max(u_lc.g, u_lc.b)) > 0.0006) {
        float sh = (u_shadow>0.5) ? shadowRay(Q, u_lp, 0.5, clamp(u_steps*0.5, 6.0, 10.0)) : 1.0;
        hz = u_lc * hk * sh;
      }
    }
  }
  o_l = vec4(col, 1.0);
  o_h = vec4(hz, 1.0);
}`;

// ---------- composite ----------
export const COMP_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_alb, u_g, u_emi, u_light, u_haze, u_bounce; uniform float u_bounceK;
uniform vec2 u_screen; uniform vec2 u_cam; uniform float u_time;
uniform vec3 u_ambSky; uniform vec3 u_ambGround;
uniform vec3 u_fogCol; uniform float u_fog; uniform vec2 u_wind;
uniform float u_emiStr; uniform float u_wetRefl;
out vec4 o;
float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*43758.5453); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*vnoise(p); p*=2.03; a*=.5;} return s; }
void main(){
  vec4 a = texture(u_alb, v_uv);
  vec4 g = texture(u_g, v_uv);
  vec3 e = texture(u_emi, v_uv).rgb;
  // the shadow march is jittered per pixel; a small depth-aware 3x3 gather turns that dither back into a smooth
  // penumbra without bleeding light across height edges (a figure's light doesn't smear onto the floor behind it)
  vec3 L = vec3(0.); float lw = 0.;
  {
    vec2 px = 1.0 / u_screen; float h0 = texture(u_g, v_uv).r;
    for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++){
      vec2 uv = v_uv + vec2(float(i), float(j)) * px;
      float w = (i==0 && j==0 ? 2.0 : 1.0) * (1.0 - smoothstep(0.0, 3.0/128.0, abs(texture(u_g, uv).r - h0)));
      L += texture(u_light, uv).rgb * w; lw += w;
    }
    L /= max(lw, 1e-4);
  }
  vec3 H = texture(u_haze, v_uv).rgb;
  float mat = floor(g.g*255.0+0.5);
  vec2 nn = g.ba*2.0-1.0; float nz = sqrt(max(0.,1.-dot(nn,nn)));
  vec3 amb = mix(u_ambGround, u_ambSky, nz*0.7+0.3);
  if (mat==10.0) amb = vec3(1.0); // unlit (sky / pure emissive backdrops)
  vec3 B = mat==10.0 ? vec3(0.) : texture(u_bounce, v_uv).rgb * u_bounceK;
  vec3 c = a.rgb * (amb + L + B) + e*u_emiStr;
  // mirror streaks only on low wet surfaces (ground, platforms, puddles): a raised wet roof would otherwise show
  // ghosts of the signs and boards that stand behind it
  if ((mat==3.0 || mat==7.0) && u_wetRefl > 0.0 && g.r*128.0 < 14.0){
    // vertical streak reflection of emitters above this wet pixel
    vec3 r = vec3(0.); float wsum = 0.;
    float px = 1.0/u_screen.y;
    // the taps start at a per-pixel jittered offset: evenly spaced, they print stacked copies of a sign's lettering
    // down the floor; jittered, the copies dissolve into one soft dithered streak (same tap count)
    float rj = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    for (int k=1;k<=10;k++){
      float dd = (float(k) - rj)*3.0;
      float rip = (vnoise(vec2((v_uv.x*u_screen.x+u_cam.x)*0.35, ((1.0-v_uv.y)*u_screen.y+u_cam.y)*0.9 + u_time*3.0))-0.5)*2.0;
      vec2 uv2 = v_uv + vec2(rip/u_screen.x, dd*px);
      float w = exp(-dd*0.05);
      r += texture(u_emi, uv2).rgb * w;
      wsum += w;
    }
    c += r/wsum * u_wetRefl * (mat==7.0 ? 1.3 : 0.55);
  }
  // world-stable drifting mist
  vec2 wp = vec2(v_uv.x*u_screen.x, (1.0-v_uv.y)*u_screen.y) + u_cam;
  float f = fbm(wp*0.012 + u_wind*u_time*0.02) * 0.65 + fbm(wp*0.03 - u_wind*u_time*0.035)*0.35;
  // lit air only where there is air: the veil scales with the local mist density (thick and thin as it drifts), so a
  // lamp's haze never sits as a bright disc over dark cloth in a clear room
  float m = clamp(u_fog*f, 0.0, 0.85);
  float density = 0.3 + 0.7*smoothstep(0.0, 0.3, m);
  c = mix(c, u_fogCol, m) + H * density;
  o = vec4(c, 1.0);
}`;

// ---------- FX overlay (rain / snow / motes) drawn additively onto HDR ----------
export const FX_VS = `#version 300 es
precision highp float;
in vec2 a_quad;
in vec4 i_seg;  // x0,y0,x1,y1 screen
in vec4 i_col;  // rgb, width
uniform vec2 u_screen;
out vec4 v_col; out vec2 v_q; out vec2 v_sp;
void main(){
  vec2 a = i_seg.xy, b = i_seg.zw;
  vec2 dir = b-a; float len = max(length(dir), 0.001); vec2 nd = dir/len; vec2 nrm = vec2(-nd.y, nd.x);
  vec2 p = a + dir*a_quad.x + nrm*(a_quad.y-0.5)*i_col.w;
  v_col = i_col; v_q = a_quad; v_sp = p;
  gl_Position = vec4(p.x/u_screen.x*2.-1., 1.-p.y/u_screen.y*2., 0., 1.);
}`;
export const FX_FS = `#version 300 es
precision highp float;
in vec4 v_col; in vec2 v_q; in vec2 v_sp;
uniform sampler2D u_light; uniform vec2 u_screen; uniform vec3 u_base;
out vec4 o;
void main(){
  vec3 L = texture(u_light, vec2(v_sp.x/u_screen.x, 1.0-v_sp.y/u_screen.y)).rgb;
  float fade = sin(v_q.x*3.14159);
  o = vec4((u_base + L*0.9) * v_col.rgb * fade, 1.0);
}`;

// ---------- bloom ----------
export const BRIGHT_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_hdr, u_emi; uniform float u_thr;
out vec4 o;
void main(){
  vec3 h = texture(u_hdr, v_uv).rgb;
  vec3 e = texture(u_emi, v_uv).rgb;
  float lum = dot(h, vec3(0.299,0.587,0.114));
  vec3 b = h * smoothstep(u_thr, u_thr*1.8, lum) * 0.35 + e*0.85;
  o = vec4(b, 1.0);
}`;
export const BLUR_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_src; uniform vec2 u_dir;
out vec4 o;
void main(){
  vec3 s = texture(u_src, v_uv).rgb*0.227027;
  s += texture(u_src, v_uv+u_dir*1.3846).rgb*0.3162162;
  s += texture(u_src, v_uv-u_dir*1.3846).rgb*0.3162162;
  s += texture(u_src, v_uv+u_dir*3.2308).rgb*0.0702703;
  s += texture(u_src, v_uv-u_dir*3.2308).rgb*0.0702703;
  o = vec4(s,1.0);
}`;

// ---------- grade / tone ----------
export const GRADE_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_hdr, u_b1, u_b2;
uniform float u_exposure, u_bloom, u_sat, u_vig, u_fade, u_contrast;
uniform vec3 u_lift, u_gain, u_fadeCol;
out vec4 o;
vec3 tone(vec3 x){ // gentle filmic curve
  x = max(x, 0.0);
  return (x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14);
}
void main(){
  vec3 c = texture(u_hdr, v_uv).rgb * u_exposure;
  vec3 b = texture(u_b1, v_uv).rgb*0.6 + texture(u_b2, v_uv).rgb*0.9;
  c += b*u_bloom;
  // tone per channel, then pull part-way back toward the hue of the untoned light: a lamp pool stays amber and a
  // lantern face stays warm instead of bleaching to cream as the channels saturate one by one
  vec3 tc = tone(c);
  float lin = dot(c, vec3(0.299,0.587,0.114));
  vec3 hc = c * (tone(vec3(lin)).x / max(lin, 1e-4));
  c = mix(tc, clamp(hc, 0.0, 1.0), 0.45);
  float l = dot(c, vec3(0.299,0.587,0.114));
  c = mix(vec3(l), c, u_sat);
  c = (c-0.5)*u_contrast+0.5;
  c = c*u_gain + u_lift*(1.0-c);
  vec2 q = v_uv-0.5; q.x *= 1.4;
  c *= 1.0 - u_vig*smoothstep(0.25, 0.85, length(q));
  c = mix(c, u_fadeCol, u_fade);
  o = vec4(clamp(c,0.,1.), 1.0);
}`;

export const BLIT_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_src;
out vec4 o;
void main(){ o = texture(u_src, v_uv); }`;

// ---------- bounce source: light times the colour of what it lands on (plus a little of every emitter) ----------
export const BOUNCE_FS = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_alb, u_light, u_emi;
out vec4 o;
void main(){
  // 8x8 box gather at full res into one eighth-res texel, so small bright spots are not missed
  vec2 px = 1.0 / vec2(textureSize(u_light, 0));
  vec3 s = vec3(0.);
  for (int j=0;j<4;j++) for (int i=0;i<4;i++){
    vec2 uv = v_uv + (vec2(float(i), float(j)) - 1.5) * px * 2.0;
    vec3 a = texture(u_alb, uv).rgb;
    s += min(texture(u_light, uv).rgb, vec3(3.0)) * (a*0.8 + 0.2*dot(a, vec3(0.333))) + texture(u_emi, uv).rgb * 0.35;
  }
  o = vec4(s / 16.0 * 2.2, 1.0);   // albedos are dark (night palettes), so lift the gathered energy
}`;
