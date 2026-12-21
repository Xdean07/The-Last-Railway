// Original character sprites: top-down 3/4 humanoids with height/normal data.
//
// Each frame is painted into a small layered grid of "parts" (head, hair, coat, arm, leg, ...). Afterwards every
// part is shaded with three tones (light from the upper left: lit edge, base, shadowed edge), given a rounded
// normal, and wrapped in a 1px dark outline tinted by the colour it surrounds. Poses are described as a rig
// (head / torso / arms / legs offsets per frame), so walk, breathing and gestures stay consistent across the cast.
import { Sprite, MAT, C, shade, mix } from './painter.js';

export const FW = 16, FH = 26; // frame size, feet at row FH-1, centred on x=8

export const CAST = {
  eli: { skin: '#e0a98a', skinS: '#b97a62', hair: '#3a2a22', hairH: '#5a4234', coat: '#a58a63', coatS: '#7a6447', coatH: '#c4a77a', shirt: '#d8d2c2', pants: '#34486a', pantsS: '#26344d', shoe: '#2a221e', bag: null, style: 'short', coatOpen: true },
  mara: { skin: '#d9a07e', skinS: '#a9715a', hair: '#7a3b26', hairH: '#9c5434', coat: '#4c5e45', coatS: '#36452f', coatH: '#66795a', shirt: '#c9573e', pants: '#3a3438', pantsS: '#29252a', shoe: '#2b2321', scarf: '#c4553b', style: 'bun', buttons: '#2a3326' },
  grandpa: { skin: '#e2b196', skinS: '#b98670', hair: '#d6d3cc', hairH: '#f0eee8', coat: '#7a3b39', coatS: '#58292a', coatH: '#954b48', shirt: '#e6dcc4', pants: '#5a5246', pantsS: '#433d34', shoe: '#2d2520', cap: '#6b5a44', style: 'cap', capKind: 'flat', beard: '#cfcac0', stoop: true, buttons: '#3a1c1c' },
  conductor: { skin: '#c98d6e', skinS: '#9c6a52', hair: '#2b2220', hairH: '#3d302c', coat: '#26324d', coatS: '#1a2338', coatH: '#34446a', shirt: '#d9d4c8', pants: '#1f2638', pantsS: '#161b28', shoe: '#151515', cap: '#1d2740', capBand: '#c9a24a', style: 'cap', capKind: 'peaked', buttons: '#d8b456', tie: '#7a2a2a' },
  p1: { skin: '#8d5a42', skinS: '#6a4030', hair: '#1c1614', hairH: '#2e2420', coat: '#8c3f3a', coatS: '#682d2a', coatH: '#a8524a', shirt: '#e8e0d0', pants: '#2c2c34', pantsS: '#1f1f25', shoe: '#1a1a1a', style: 'long' },
  p2: { skin: '#e8bfa0', skinS: '#c09278', hair: '#c99a52', hairH: '#e0b56a', coat: '#3e5a78', coatS: '#2c4258', coatH: '#52739a', shirt: '#d0c8b8', pants: '#4a4036', pantsS: '#362e27', shoe: '#2a2420', style: 'short', coatOpen: true },
  p3: { skin: '#b07a5a', skinS: '#875a42', hair: '#4a4440', hairH: '#625a54', coat: '#6a6a3e', coatS: '#4e4e2c', coatH: '#82824c', shirt: '#cfc6b0', pants: '#3a3a40', pantsS: '#28282c', shoe: '#222', style: 'cap', cap: '#3c3c44', capKind: 'flat', buttons: '#3a3a22' },
  p4: { skin: '#f0c8aa', skinS: '#c89a80', hair: '#8a5a3a', hairH: '#a87048', coat: '#d8c8a0', coatS: '#b0a07c', coatH: '#ece0bc', shirt: '#5a6a7a', pants: '#2a3040', pantsS: '#1e2230', shoe: '#3a2a20', style: 'long', belt: '#8a7450' },
  p5: { skin: '#a0684c', skinS: '#7a4c36', hair: '#101010', hairH: '#262626', coat: '#2e2e2e', coatS: '#1e1e1e', coatH: '#404040', shirt: '#b04a4a', pants: '#3e4a5e', pantsS: '#2c3544', shoe: '#1a1a1a', style: 'short', coatOpen: true },
  // Eli at six, as Grandpa met him at Linden: the same colouring, a smaller coat
  eliYoung: { skin: '#e4ae90', skinS: '#bd8068', hair: '#3a2a22', hairH: '#5a4234', coat: '#3f6a8a', coatS: '#2d4e68', coatH: '#5585a8', shirt: '#d8d2c2', pants: '#4a3a30', pantsS: '#362a22', shoe: '#7a2a2a', style: 'short', small: true, buttons: '#c8a050' },
  // Linden locals, meeting the last train
  meet1: { skin: '#e6b294', skinS: '#bd8670', hair: '#2a1a14', hairH: '#3e2a20', coat: '#7a2e40', coatS: '#5a2030', coatH: '#963c52', shirt: '#e0d6c4', pants: '#2e2a34', pantsS: '#201e26', shoe: '#1e1a1a', style: 'long', scarf: '#d8c8a0' },
  meet2: { skin: '#9a6a50', skinS: '#74503c', hair: '#141010', hairH: '#2a2220', coat: '#5a6470', coatS: '#424a54', coatH: '#727e8c', shirt: '#d8d0c0', pants: '#2a2e3a', pantsS: '#1e2129', shoe: '#1a1a1a', style: 'short', coatOpen: true },
  meet3: { skin: '#f0c4a4', skinS: '#c8987c', hair: '#b8b0a4', hairH: '#d8d2c8', coat: '#3a5a4a', coatS: '#2a4236', coatH: '#4c705e', shirt: '#e8e0d0', pants: '#4a4238', pantsS: '#36302a', shoe: '#2a2220', style: 'bun', buttons: '#c8a050' },
  // Graybridge passers-by on the street
  pass1: { skin: '#d8a488', skinS: '#ae7a62', hair: '#4a3020', hairH: '#644230', coat: '#2e3a52', coatS: '#222a3c', coatH: '#3e4c68', shirt: '#d0c8b8', pants: '#2a2a30', pantsS: '#1e1e22', shoe: '#1a1614', style: 'cap', cap: '#2a2a2e', capKind: 'flat' },
  pass2: { skin: '#b88060', skinS: '#8e5e46', hair: '#1a1210', hairH: '#2e2420', coat: '#8a6a3a', coatS: '#6a502a', coatH: '#a8844a', shirt: '#e0d8c8', pants: '#3a3430', pantsS: '#2a2522', shoe: '#2a1e18', style: 'long', scarf: '#5a7a8a' },
  child: { skin: '#e8b898', skinS: '#c09070', hair: '#6a4028', hairH: '#8a5636', coat: '#d8a83a', coatS: '#b08428', coatH: '#ecc458', shirt: '#e8e0d0', pants: '#4a5a7a', pantsS: '#36425a', shoe: '#7a2a2a', style: 'long', small: true, buttons: '#8a5a18' },
};

// pose -> frame count. Existing contract: idle 2, walk 4, sit 1, sleep 2, phone 2, sitphone 1, operate 1, hug >= 1, carry 4.
export const POSES = {
  idle: 2, walk: 4, sit: 1, sleep: 2, phone: 2, sitphone: 1, operate: 1, hug: 2, carry: 4, wave: 2,
};
const DIRS = ['down', 'up', 'side'];
const SEATED = new Set(['sit', 'sleep', 'sitphone']);
const OUTLINE_INK = [22, 15, 24];
const EYE = [34, 24, 30];

// ---------------------------------------------------------------------------------------------
// Frame: a layered paint grid. Later paints overwrite earlier ones (draw back-to-front).
class Frame {
  constructor() { this.px = new Array(FW * FH).fill(null); }
  put(x, y, ramp, part, o = {}) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= FW || y >= FH) return;
    this.px[y * FW + x] = { ramp, part, tone: o.tone ?? null, mat: o.mat ?? MAT.FABRIC, glow: o.glow || null, up: !!o.up };
  }
  rect(x0, y0, w, h, ramp, part, o) { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) this.put(x, y, ramp, part, o); }
  // filled row spans: rows = [[y, x0, x1], ...]
  spans(rows, ramp, part, o) { for (const [y, a, b] of rows) for (let x = a; x <= b; x++) this.put(x, y, ramp, part, o); }
  // a line of thickness w from (x0,y0) to (x1,y1)
  limb(x0, y0, x1, y1, w, ramp, part, o) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n); for (let k = 0; k < w; k++) this.put(x + k, y, ramp, part, o); }
  }
  at(x, y) { return x < 0 || y < 0 || x >= FW || y >= FH ? null : this.px[y * FW + x]; }
  clear(x, y) { if (x >= 0 && y >= 0 && x < FW && y < FH) this.px[y * FW + x] = null; }
}

// ramps are [shadow, base, light]
function palette(c) {
  const P = {};
  const r = (s, b, h) => [C(s), C(b), C(h)];
  const sk = C(c.skin), skS = C(c.skinS);
  P.skin = [skS, sk, mix(sk, [255, 236, 220], 0.28)];
  P.hair = r(shade(C(c.hair), 0.72), c.hair, c.hairH);
  P.coat = r(c.coatS, c.coat, c.coatH);
  P.coatD = [shade(C(c.coatS), 0.8), C(c.coatS), C(c.coat)];
  P.shirt = [shade(C(c.shirt), 0.78), C(c.shirt), mix(C(c.shirt), [255, 255, 255], 0.2)];
  P.pants = [C(c.pantsS), C(c.pants), mix(C(c.pants), [255, 255, 255], 0.12)];
  P.shoe = [shade(C(c.shoe), 0.7), C(c.shoe), mix(C(c.shoe), [200, 190, 180], 0.25)];
  P.cap = c.cap ? [shade(C(c.cap), 0.7), C(c.cap), mix(C(c.cap), [255, 255, 255], 0.15)] : P.hair;
  P.band = c.capBand ? [shade(C(c.capBand), 0.75), C(c.capBand), mix(C(c.capBand), [255, 250, 220], 0.35)] : null;
  P.scarf = c.scarf ? [shade(C(c.scarf), 0.72), C(c.scarf), mix(C(c.scarf), [255, 220, 200], 0.25)] : null;
  P.beard = c.beard ? [shade(C(c.beard), 0.82), C(c.beard), mix(C(c.beard), [255, 255, 255], 0.4)] : null;
  P.button = c.buttons ? [C(c.buttons), C(c.buttons), mix(C(c.buttons), [255, 255, 255], 0.3)] : null;
  P.tie = c.tie ? [shade(C(c.tie), 0.75), C(c.tie), C(c.tie)] : null;
  P.belt = c.belt ? [shade(C(c.belt), 0.7), C(c.belt), C(c.belt)] : null;
  P.eye = [EYE, EYE, EYE];
  P.phone = [[18, 20, 28], [28, 30, 40], [70, 110, 140]];
  P.case = [C('#3e2e22'), C('#5a4432'), C('#76593f')];
  P.caseTrim = [C('#8a6a3a'), C('#a5824a'), C('#c9a564')];
  return P;
}

// ---------------------------------------------------------------------------------------------
// Rig: body measurements for adult / child, standing / seated.
function metrics(small, seated) {
  if (!small) return seated
    ? { headY: 5, headH: 8, torsoY: 13, torsoB: 18, hemB: 18, tx0: 4, tx1: 11, legX: [5, 9], legW: 2 }
    : { headY: 1, headH: 8, torsoY: 9, torsoB: 16, hemB: 18, tx0: 4, tx1: 11, legX: [5, 9], legW: 2 };
  return seated
    ? { headY: 10, headH: 7, torsoY: 17, torsoB: 20, hemB: 20, tx0: 5, tx1: 10, legX: [5, 9], legW: 2 }
    : { headY: 7, headH: 7, torsoY: 14, torsoB: 19, hemB: 20, tx0: 5, tx1: 10, legX: [5, 9], legW: 2 };
}

// Per-frame motion for a pose.
function motion(pose, f) {
  const m = { ub: 0, step: 0, swing: 0, hem: 0, lift: [0, 0] };
  if (pose === 'walk' || pose === 'carry') {
    const ph = f % 4;
    m.step = ph === 0 ? 1 : ph === 2 ? -1 : 0;            // which leg is forward (+1 = right/front leg)
    m.swing = -m.step;                                    // arms oppose legs
    m.ub = ph === 1 || ph === 3 ? -1 : 0;                 // passing position rises
    m.hem = ph === 0 ? 1 : ph === 2 ? -1 : 0;             // coat hem trails
    m.lift = ph === 0 ? [0, 1] : ph === 2 ? [1, 0] : [0, 0];
  } else if (pose === 'idle' || pose === 'phone' || pose === 'sleep' || pose === 'wave') {
    m.ub = f % 2 === 1 ? 1 : 0;                           // breathing / settle
    if (pose === 'wave') m.ub = 0;
  }
  return m;
}

// ---------------------------------------------------------------------------------------------
// Heads
function drawHeadFront(F, c, P, x0, y0, h, pose, back) {
  // skin block with rounded corners: 8 wide
  for (let y = 0; y < h; y++) for (let x = 0; x < 8; x++) {
    if ((y === 0 || y === h - 1) && (x === 0 || x === 7)) continue;
    F.put(x0 + x, y0 + y, P.skin, 'head', { mat: MAT.CHAR, up: y < 2 });
  }
  const H = (x, y, tone = null) => F.put(x0 + x, y0 + y, P.hair, 'hair', { mat: MAT.CHAR, tone, up: y < 2 });
  const style = c.style;
  if (back) {
    // back of the head: all hair, nape shows for short hair / caps
    const hairRows = style === 'cap' ? h - 3 : h - 1; // under a cap the hair stops above a visible nape
    for (let y = 0; y < hairRows; y++) for (let x = 0; x < 8; x++) if (!((y === 0) && (x === 0 || x === 7))) H(x, y);
    if (style === 'cap') { H(0, hairRows); H(7, hairRows); for (let x = 1; x < 7; x++) H(x, hairRows, 0); F.put(x0, y0 + 3, P.skin, 'ear', { mat: MAT.CHAR, tone: 1 }); F.put(x0 + 7, y0 + 3, P.skin, 'ear', { mat: MAT.CHAR, tone: 0 }); }
    if (style === 'short' || style === 'cap') { for (let x = 2; x < 6; x++) F.put(x0 + x, y0 + h - 1, P.skin, 'head', { mat: MAT.CHAR, tone: 0 }); }
    else for (let x = 1; x < 7; x++) H(x, h - 1);
    if (style === 'long') { for (let y = h - 1; y < h + (c.small ? 1 : 2); y++) for (let x = 0; x < 8; x++) if (!(y === h + 1 && (x === 0 || x === 7))) H(x, y); }
    if (style === 'bun') { F.spans([[y0 - 1, x0 + 3, x0 + 4], [y0, x0 + 2, x0 + 5], [y0 + 1, x0 + 2, x0 + 5], [y0 + 2, x0 + 3, x0 + 4]], P.hair, 'bun', { mat: MAT.CHAR }); F.put(x0 + 3, y0, P.hair, 'bun', { tone: 2, mat: MAT.CHAR }); }
    // a few highlight strands
    if (style !== 'cap') { H(2, 1, 2); H(3, 2, 2); H(5, 3, 0); H(2, 4, 0); } else { H(2, 3, 2); H(5, 3, 2); }
    return;
  }
  // front: hair cap over the top, sides
  for (let x = 1; x < 7; x++) H(x, 0);
  for (let x = 0; x < 8; x++) H(x, 1);
  H(0, 2); H(7, 2); H(0, 3); H(7, 3);
  if (style === 'short') { H(1, 2); H(2, 2); H(4, 2); H(5, 2); H(6, 2); H(1, 3, 0); H(5, 3, 0); }
  if (style === 'long') { for (let x = 1; x < 7; x++) H(x, 2); H(3, 3, 0); for (let y = 4; y < h + 2; y++) { F.put(x0 - 1, y0 + y, P.hair, 'hair', { mat: MAT.CHAR }); H(0, y); H(7, y); F.put(x0 + 8, y0 + y, P.hair, 'hair', { mat: MAT.CHAR }); } }
  if (style === 'bun') { for (let x = 1; x < 7; x++) H(x, 2); H(2, 3, 0); H(0, 4); H(7, 4); F.spans([[y0 - 2, x0 + 3, x0 + 4], [y0 - 1, x0 + 2, x0 + 5]], P.hair, 'bun', { mat: MAT.CHAR, up: true }); F.put(x0 + 3, y0 - 2, P.hair, 'bun', { tone: 2, mat: MAT.CHAR, up: true }); }
  if (style === 'cap') { H(0, 4); H(7, 4); }
  H(2, 1, 2); H(3, 0, 2); // sheen
  // face
  const asleep = pose === 'sleep';
  const ey = Math.min(h - 3, 4);
  if (asleep) { F.put(x0 + 2, y0 + ey, P.skin, 'face', { tone: 0, mat: MAT.CHAR }); F.put(x0 + 5, y0 + ey, P.skin, 'face', { tone: 0, mat: MAT.CHAR }); }
  else { F.put(x0 + 2, y0 + ey, P.eye, 'eye', { tone: 1, mat: MAT.CHAR }); F.put(x0 + 5, y0 + ey, P.eye, 'eye', { tone: 1, mat: MAT.CHAR }); }
  F.put(x0 + 1, y0 + ey + 1, P.skin, 'face', { tone: 2, mat: MAT.CHAR }); // cheek light
  if (c.small || c.style === 'bun' || c.style === 'long') F.put(x0 + 6, y0 + ey + 1, [C('#e08a7a'), C('#e8957f'), C('#f0a08a')], 'face', { tone: 1, mat: MAT.CHAR });
  if (!c.beard) F.put(x0 + 4, y0 + ey + 2, P.skin, 'face', { tone: 0, mat: MAT.CHAR }); // mouth / chin shadow
  if (c.beard) {
    F.spans([[y0 + ey + 1, x0 + 1, x0 + 1], [y0 + ey + 1, x0 + 6, x0 + 6], [y0 + ey + 2, x0 + 1, x0 + 6], [y0 + ey + 3, x0 + 2, x0 + 5]], P.beard, 'beard', { mat: MAT.CHAR });
    F.put(x0 + 3, y0 + ey + 2, P.skin, 'face', { tone: 0, mat: MAT.CHAR }); F.put(x0 + 4, y0 + ey + 2, P.skin, 'face', { tone: 0, mat: MAT.CHAR });
    F.put(x0 + 2, y0 + ey - 1, P.beard, 'brow', { tone: 2, mat: MAT.CHAR }); F.put(x0 + 5, y0 + ey - 1, P.beard, 'brow', { tone: 2, mat: MAT.CHAR });
  }
}

function drawHeadSide(F, c, P, x0, y0, h, pose) {
  // facing right: 7 wide skull, nose at the front
  for (let y = 0; y < h; y++) for (let x = 0; x < 7; x++) {
    if ((y === 0 || y === h - 1) && (x === 0 || x === 6)) continue;
    F.put(x0 + x, y0 + y, P.skin, 'head', { mat: MAT.CHAR, up: y < 2 });
  }
  const ey = Math.min(h - 3, 4);
  F.put(x0 + 7, y0 + ey + 1, P.skin, 'nose', { mat: MAT.CHAR, tone: 1 });
  const H = (x, y, tone = null) => F.put(x0 + x, y0 + y, P.hair, 'hair', { mat: MAT.CHAR, tone, up: y < 2 });
  for (let x = 1; x < 6; x++) H(x, 0);
  for (let x = 0; x < 7; x++) H(x, 1);
  const capped = c.style === 'cap';
  for (let y = 2; y < h - 2; y++) { H(0, y); if (!capped || y < 5) H(1, y); if (y < 4 && !capped) H(2, y); }
  if (!capped) { H(3, 2); H(4, 2); H(5, 2, 0); }
  if (c.style === 'long') { for (let y = h - 2; y < h + 2; y++) { H(0, y); H(1, y); H(-1, y - 1); } H(2, h - 2); }
  if (c.style === 'bun') { F.spans([[y0 + 1, x0 - 2, x0 - 1], [y0 + 2, x0 - 2, x0 - 1], [y0 + 3, x0 - 1, x0 - 1]], P.hair, 'bun', { mat: MAT.CHAR }); F.put(x0 - 2, y0 + 1, P.hair, 'bun', { tone: 2, mat: MAT.CHAR }); }
  if (c.style === 'short') { H(0, h - 2); }
  H(3, 1, 2); H(2, 0, 2);
  F.put(x0 + 3, y0 + ey, P.skin, 'ear', { tone: 0, mat: MAT.CHAR });
  if (pose === 'sleep') F.put(x0 + 5, y0 + ey, P.skin, 'face', { tone: 0, mat: MAT.CHAR });
  else F.put(x0 + 5, y0 + ey, P.eye, 'eye', { tone: 1, mat: MAT.CHAR });
  if (c.beard) {
    F.spans([[y0 + ey + 1, x0 + 4, x0 + 5], [y0 + ey + 2, x0 + 3, x0 + 6], [y0 + ey + 3, x0 + 4, x0 + 5]], P.beard, 'beard', { mat: MAT.CHAR });
    F.put(x0 + 5, y0 + ey - 1, P.beard, 'brow', { tone: 2, mat: MAT.CHAR });
  } else F.put(x0 + 6, y0 + ey + 2, P.skin, 'face', { tone: 0, mat: MAT.CHAR });
  if (c.small) F.put(x0 + 5, y0 + ey + 1, [C('#e08a7a'), C('#e8957f'), C('#f0a08a')], 'face', { tone: 1, mat: MAT.CHAR });
}

function drawCap(F, c, P, x0, y0, dir) {
  const peaked = c.capKind === 'peaked';
  const K = (x, y, ramp = P.cap, part = 'cap', tone = null, up = true) => F.put(x0 + x, y0 + y, ramp, part, { tone, mat: MAT.FABRIC, up });
  if (dir === 'side') {
    for (let x = 0; x < 7; x++) { K(x, -1); K(x, 0); }
    K(1, -2); K(2, -2); K(3, -2); K(4, -2);
    if (peaked) { for (let x = 0; x < 7; x++) K(x, 1, P.band, 'band'); K(7, 1, P.cap, 'brim', 0); K(8, 1, P.cap, 'brim', 0); K(7, 2, P.cap, 'brim', 0, false); }
    else { K(7, 0, P.cap, 'brim', 0); K(8, 1, P.cap, 'brim', 0); K(7, 1, P.cap, 'brim', 0); }
    return;
  }
  for (let x = 0; x < 8; x++) K(x, 0);
  for (let x = 1; x < 7; x++) K(x, -1);
  if (peaked) { for (let x = 2; x < 6; x++) K(x, -2); for (let x = -1; x < 9; x++) K(x, -1); for (let x = 0; x < 8; x++) K(x, 1, P.band, 'band'); }
  else { for (let x = -1; x < 9; x++) K(x, 1); }
  if (dir === 'down') for (let x = 0; x < 8; x++) K(x, 2, P.cap, 'brim', 0, false);
  if (peaked && dir === 'down') { K(3, 0, P.band, 'badge', 2); K(4, 0, P.band, 'badge', 1); }
}

// ---------------------------------------------------------------------------------------------
// Front / back view (dir 'down' or 'up')
function drawFrontBack(F, c, P, pose, f, back) {
  const seated = SEATED.has(pose);
  const M = metrics(!!c.small, seated), mo = motion(pose, f);
  const stoop = c.stoop && !seated ? 1 : 0;
  const ub = mo.ub + stoop;
  let headDx = 0, headDy = 0;
  if (pose === 'sleep') { headDx = back ? 1 : -1; headDy = 1; }
  if (pose === 'hug' && f === 1) headDy = 1;
  const tx0 = M.tx0, tx1 = M.tx1, ty = M.torsoY + (pose === 'idle' && f % 2 ? 0 : 0) + Math.max(0, ub - 1 + (stoop ? 0 : 1)) * 0;
  const torsoTop = M.torsoY + (mo.ub < 0 ? -1 : 0) + stoop;
  const shoulderY = torsoTop + (pose === 'idle' || pose === 'phone' || pose === 'sleep' ? (f % 2) : 0);

  // ---- legs ----
  if (!seated) {
    for (let i = 0; i < 2; i++) {
      const lift = mo.lift[back ? 1 - i : i];
      const lx = M.legX[i];
      const bottom = FH - 1 - lift;
      for (let y = M.hemB - 1; y <= bottom; y++) {
        const isShoe = y >= bottom - 1;
        F.rect(lx, y, M.legW, 1, isShoe ? P.shoe : P.pants, isShoe ? 'shoe' + i : 'leg' + i);
      }
      if (!back) F.put(lx + (i ? 1 : 0), bottom, P.shoe, 'shoe' + i, { tone: 2 }); // toe cap light
    }
  } else if (!back) {
    // thighs toward the camera, shins hanging, shoes on the floor
    const thY = M.torsoB + 1;
    for (let i = 0; i < 2; i++) {
      const lx = M.legX[i] + (i ? -0 : 0);
      F.rect(lx - (i ? 0 : 0), thY, 2, 2, P.pants, 'thigh' + i, { up: true });
      F.put(lx + (i ? 0 : 1), thY, P.pants, 'thigh' + i, { tone: 2, up: true });
      F.rect(lx, thY + 2, 2, FH - 3 - (thY + 2), P.pants, 'shin' + i);
      F.rect(lx, FH - 3, 2, 2, P.shoe, 'shoe' + i);
    }
    F.rect(7, thY, 2, 2, P.pants, 'lap', { up: true });
  } else {
    // seated, seen from behind: the seat hides the legs
  }

  // ---- arm helpers ----
  const armL = { sx: tx0 - 2, sy: shoulderY + 1 }, armR = { sx: tx1 + 1, sy: shoulderY + 1 };
  const armLen = c.small ? 4 : 6;
  const hang = (a, dy, side) => { // straight arm down with hand
    const len = armLen + dy;
    F.rect(a.sx, a.sy, 2, len, P.coat, 'arm' + side);
    F.rect(a.sx, a.sy + len, 2, 1, P.skin, 'hand' + side, { mat: MAT.CHAR });
    F.put(a.sx + (side === 'L' ? 0 : 1), a.sy + len + 1, P.skin, 'hand' + side, { mat: MAT.CHAR, tone: 0 });
    F.rect(a.sx, a.sy + len - 1, 2, 1, P.coatD, 'cuff' + side); // cuff
  };
  const arms = [];
  if (pose === 'walk') { arms.push(() => hang(armL, back ? -mo.swing : mo.swing, 'L'), () => hang(armR, back ? mo.swing : -mo.swing, 'R')); }
  else if (pose === 'carry') {
    arms.push(() => hang(armL, back ? -mo.swing : mo.swing, 'L'));
    arms.push(() => {
      const caseX = armR.sx - 1, caseY = armR.sy + armLen + 1;
      F.rect(armR.sx, armR.sy, 2, armLen, P.coat, 'armR');
      F.rect(armR.sx, armR.sy + armLen - 1, 2, 1, P.coatD, 'cuffR');
      F.rect(caseX, caseY + 1, 4, Math.min(4, FH - 2 - caseY), P.case, 'case');
      F.rect(caseX, caseY + 2, 4, 1, P.caseTrim, 'trim');
      F.rect(armR.sx, armR.sy + armLen, 2, 1, P.skin, 'handR', { mat: MAT.CHAR });
    });
  } else if (pose === 'phone' || pose === 'sitphone') {
    const hy = M.headY + ub + 4;
    arms.push(() => {
      if (!seated) return hang(armL, 0, 'L');
      F.rect(armL.sx, armL.sy, 2, armLen - 2, P.coat, 'armL');
      if (!back) F.rect(armL.sx + 2, armL.sy + armLen - 2, 2, 1, P.skin, 'handL', { mat: MAT.CHAR });
    });
    arms.push(() => {
      F.rect(armR.sx, armR.sy, 2, 2, P.coat, 'armR');
      F.limb(armR.sx, armR.sy + 1, armR.sx - 1, hy + 1, 2, P.coat, 'armR');
      F.rect(armR.sx - 1, hy, 2, 2, P.skin, 'handR', { mat: MAT.CHAR });
      if (!back) { F.rect(armR.sx - 2, hy - 1, 1, 3, P.phone, 'phone', { mat: MAT.METAL }); F.put(armR.sx - 2, hy, P.phone, 'phone', { tone: 2, mat: MAT.METAL, glow: '#7fb0d0' }); }
    });
  } else if (pose === 'operate') {
    if (!back) arms.push(() => { // forearms forward to a panel in front
      F.limb(armL.sx, armL.sy, armL.sx + 1, armL.sy + 4, 2, P.coat, 'armL'); F.limb(armR.sx, armR.sy, armR.sx - 1, armR.sy + 4, 2, P.coat, 'armR');
      F.rect(armL.sx + 1, armL.sy + 4, 2, 1, P.coatD, 'cuffL'); F.rect(armR.sx - 1, armR.sy + 4, 2, 1, P.coatD, 'cuffR');
      F.rect(armL.sx + 2, armL.sy + 5, 2, 2, P.skin, 'handL', { mat: MAT.CHAR }); F.rect(armR.sx - 2, armR.sy + 5, 2, 2, P.skin, 'handR', { mat: MAT.CHAR });
    });
    else arms.push(() => { // reaching up to the panel ahead
      F.limb(armL.sx, armL.sy, armL.sx + 1, armL.sy - 4, 2, P.coat, 'armL'); F.limb(armR.sx, armR.sy, armR.sx - 1, armR.sy - 4, 2, P.coat, 'armR');
      F.rect(armL.sx + 1, armL.sy - 6, 2, 2, P.skin, 'handL', { mat: MAT.CHAR }); F.rect(armR.sx - 1, armR.sy - 6, 2, 2, P.skin, 'handR', { mat: MAT.CHAR });
    });
  } else if (pose === 'hug') {
    const k = f === 1 ? 1 : 0;
    if (!back) arms.push(() => { // arms wrap forward around someone
      F.limb(armL.sx - k * 0, armL.sy, armL.sx + 1, armL.sy + 3 - k, 2, P.coat, 'armL');
      F.limb(armR.sx, armR.sy, armR.sx - 1, armR.sy + 3 - k, 2, P.coat, 'armR');
      F.rect(armL.sx + 2, armL.sy + 3 - k, 4 - 0, 2, P.coat, 'foreL'); F.rect(armR.sx - 4, armR.sy + 3 - k, 4, 2, P.coat, 'foreR');
      F.rect(7, armL.sy + 3 - k, 2, 2, P.skin, 'hands', { mat: MAT.CHAR });
    });
    else arms.push(() => { // seen from behind: elbows out, hands hidden in front
      F.limb(armL.sx, armL.sy, armL.sx - 1 + k, armL.sy + 2, 2, P.coat, 'armL'); F.limb(armR.sx, armR.sy, armR.sx + 1 - k, armR.sy + 2, 2, P.coat, 'armR');
      F.rect(armL.sx - 1 + k, armL.sy + 3, 2, 2, P.coatD, 'elbowL'); F.rect(armR.sx + 1 - k, armR.sy + 3, 2, 2, P.coatD, 'elbowR');
    });
  } else if (pose === 'wave') {
    const w = f === 1 ? 1 : 0;
    arms.push(() => hang(armL, 0, 'L'));
    arms.push(() => {
      F.rect(armR.sx, armR.sy - 1, 2, 2, P.coat, 'armR');
      F.limb(armR.sx, armR.sy - 1, armR.sx + 1 + w, armR.sy - 5, 2, P.coat, 'armR');
      F.rect(armR.sx + 1 + w, armR.sy - 7, 2, 2, P.skin, 'handR', { mat: MAT.CHAR });
      F.put(armR.sx + 1 + w + (w ? 1 : 0), armR.sy - 8, P.skin, 'handR', { mat: MAT.CHAR });
    });
  } else if (seated) {
    arms.push(() => { // hands resting on the lap
      F.rect(armL.sx, armL.sy, 2, armLen - 2, P.coat, 'armL'); F.rect(armR.sx, armR.sy, 2, armLen - 2, P.coat, 'armR');
      if (!back) { F.rect(armL.sx + 2, armL.sy + armLen - 2, 2, 1, P.skin, 'handL', { mat: MAT.CHAR }); F.rect(armR.sx - 2, armR.sy + armLen - 2, 2, 1, P.skin, 'handR', { mat: MAT.CHAR }); F.put(armL.sx + 1, armL.sy + armLen - 2, P.coatD, 'cuffL'); F.put(armR.sx, armR.sy + armLen - 2, P.coatD, 'cuffR'); }
    });
  } else {
    arms.push(() => hang(armL, 0, 'L'), () => hang(armR, 0, 'R'));
  }

  // ---- torso / coat ----
  const hemB = seated ? M.torsoB : M.hemB;
  for (let y = torsoTop; y <= hemB; y++) {
    let a = tx0, b = tx1;
    if (y === torsoTop) { a++; b--; }                      // rounded shoulders
    if (!seated && y >= M.torsoB + 1) {                    // coat skirt flares and trails while walking
      a -= (y === hemB ? 1 : 0); b += (y === hemB ? 1 : 0);
      if (y === hemB) { a += back ? -mo.hem : mo.hem; b += back ? -mo.hem : mo.hem; }
    }
    for (let x = a; x <= b; x++) F.put(x, y, P.coat, 'coat');
  }
  if (!seated) { // gap between coat tails reveals legs at the hem
    const cx = 8 + (back ? -mo.hem : mo.hem) * 0;
    F.clear(cx - 1, hemB); F.clear(cx, hemB);
    if (!back) { F.put(cx - 1, hemB, P.pants, 'leg0'); F.put(cx, hemB, P.pants, 'leg1'); }
    else { F.put(cx - 1, hemB, P.coatD, 'coatseam'); F.put(cx, hemB, P.coatD, 'coatseam'); }
  }
  // front details
  if (!back) {
    if (c.coatOpen) {
      for (let y = torsoTop + 1; y <= Math.min(hemB, M.torsoB + 2); y++) { F.put(7, y, P.shirt, 'shirt'); F.put(8, y, P.shirt, 'shirt'); }
      F.put(6, torsoTop + 1, P.coat, 'lapel', { tone: 2 }); F.put(9, torsoTop + 1, P.coat, 'lapel', { tone: 0 }); F.put(6, torsoTop + 2, P.coatD, 'lapel'); F.put(9, torsoTop + 2, P.coatD, 'lapel');
    } else {
      F.put(7, torsoTop, P.shirt, 'collar'); F.put(8, torsoTop, P.shirt, 'collar');
      for (let y = torsoTop + 1; y <= hemB; y++) F.put(8, y, P.coatD, 'placket');
      if (P.button) for (let y = torsoTop + 2; y <= Math.min(hemB - 1, M.torsoB); y += 2) F.put(8, y, P.button, 'button', { tone: 1 });
      if (P.tie) { F.put(7, torsoTop + 1, P.tie, 'tie'); F.put(7, torsoTop + 2, P.tie, 'tie', { tone: 0 }); }
    }
    if (P.belt) for (let x = tx0; x <= tx1; x++) F.put(x, M.torsoB - (seated ? 1 : 0), P.belt, 'belt');
    if (!seated) { F.put(tx0 + 1, M.torsoB - 1, P.coatD, 'pocket'); F.put(tx0 + 2, M.torsoB - 1, P.coatD, 'pocket'); F.put(tx1 - 2, M.torsoB - 1, P.coatD, 'pocket'); F.put(tx1 - 1, M.torsoB - 1, P.coatD, 'pocket'); }
  } else {
    for (let y = torsoTop + 3; y <= hemB; y++) F.put(8, y, P.coatD, 'seam');
    F.rect(6, torsoTop + 1, 4, 1, P.coat, 'yoke', { tone: 2 });
  }
  // scarf
  if (P.scarf) {
    F.spans([[torsoTop, tx0 + 1, tx1 - 1], [torsoTop + 1, tx0 + 1, tx1 - 1]], P.scarf, 'scarf');
    if (!back) { const sx = 9 + (pose === 'walk' ? mo.hem : 0); F.rect(sx, torsoTop + 2, 2, 3, P.scarf, 'scarftail'); F.put(sx, torsoTop + 4, P.scarf, 'scarftail', { tone: 0 }); }
    else { F.rect(5 - (pose === 'walk' ? mo.hem : 0), torsoTop + 2, 2, 2, P.scarf, 'scarftail'); }
  }
  for (const a of arms) a();

  // ---- head ----
  const hy = M.headY + ub + headDy, hx = 4 + headDx;
  drawHeadFront(F, c, P, hx, hy, M.headH, pose, back);
  if (c.style === 'cap') drawCap(F, c, P, hx, hy, back ? 'up' : 'down');
  // phone hand in front of the head when on a call (front view)
  if ((pose === 'phone' || pose === 'sitphone') && !back) { const y = M.headY + ub + 4; F.rect(armR.sx - 1, y, 2, 2, P.skin, 'handR', { mat: MAT.CHAR }); F.rect(armR.sx - 2, y - 1, 1, 3, P.phone, 'phone', { mat: MAT.METAL }); F.put(armR.sx - 2, y, P.phone, 'phone', { tone: 2, mat: MAT.METAL, glow: '#7fb0d0' }); }
  if (pose === 'wave' && back) { /* the raised hand is behind the head silhouette; nothing extra */ }
  void ty;
}

// ---------------------------------------------------------------------------------------------
// Side view (facing right)
function drawSide(F, c, P, pose, f) {
  const seated = SEATED.has(pose);
  const small = !!c.small;
  const M = metrics(small, seated), mo = motion(pose, f);
  const stoop = c.stoop && !seated ? 1 : 0;
  const lean = (pose === 'hug' && f === 1 ? 1 : 0) + (pose === 'carry' ? 0 : 0);
  const ub = mo.ub + stoop;
  const torsoTop = M.torsoY + (mo.ub < 0 ? -1 : 0) + stoop;
  const breath = (pose === 'idle' || pose === 'phone' || pose === 'sleep') ? f % 2 : 0;
  const bx0 = small ? 5 : 5, bx1 = small ? 10 : 10; // torso columns (6 wide, chest toward the right)

  // ---- legs ----
  if (!seated) {
    const step = mo.step;
    const legTop = M.hemB - 1;
    const legs = [
      { off: -2 * step, lift: step === 0 && (f % 4 === 1) ? 1 : 0, back: true },  // far leg
      { off: 2 * step, lift: step === 0 && (f % 4 === 3) ? 1 : 0, back: false }, // near leg
    ];
    for (const L of legs) {
      const ramp = L.back ? P.coatD && [shade(P.pants[0], 0.85), P.pants[0], P.pants[1]] : P.pants;
      const bottom = FH - 1 - L.lift;
      const x = 7 + Math.round(L.off / 2) * 0;
      const n = bottom - legTop;
      for (let i = 0; i <= n; i++) {
        const y = legTop + i, t = i / Math.max(1, n);
        const lx = Math.round(x + L.off * t);
        const isShoe = y >= bottom - 1;
        F.rect(lx, y, 2, 1, isShoe ? P.shoe : ramp, (L.back ? 'legB' : 'legF') + (isShoe ? 's' : ''));
      }
      F.put(Math.round(x + L.off) + 2, bottom, P.shoe, L.back ? 'legBs' : 'legFs'); // toe points right
    }
  } else {
    // seated in profile: thigh forward, shin down, shoe
    const hipY = M.torsoB;
    F.rect(6, hipY - 1, 7, 2, P.pants, 'thigh', { up: true });
    F.put(12, hipY - 1, P.pants, 'knee', { tone: 2, up: true });
    F.rect(11, hipY + 1, 2, FH - 3 - (hipY + 1), P.pants, 'shin');
    F.rect(11, FH - 3, 3, 2, P.shoe, 'shoe');
  }

  // ---- far arm (behind the body) ----
  const sh = { x: 7 + lean, y: torsoTop + 1 + breath };
  const armLen = small ? 4 : 6;
  const farArm = () => {
    if (pose === 'walk' || pose === 'carry') {
      const dx = -mo.swing * 2;
      F.limb(sh.x, sh.y, sh.x + dx, sh.y + armLen - 1, 2, P.coatD, 'farArm');
      F.rect(sh.x + dx, sh.y + armLen, 2, 1, [shade(P.skin[0], 0.9), P.skin[0], P.skin[1]], 'farHand', { mat: MAT.CHAR });
    } else if (pose === 'hug') {
      F.rect(sh.x + 2, sh.y + 2 - f, 5 + f, 2, P.coatD, 'farArm');
    } else if (pose === 'operate') {
      F.rect(sh.x + 2, sh.y + 2, 4, 2, P.coatD, 'farArm');
    }
  };
  farArm();

  // ---- torso ----
  const hemB = seated ? M.torsoB : M.hemB;
  for (let y = torsoTop; y <= hemB; y++) {
    let a = bx0 + (y < torsoTop + 3 ? lean : 0), b = bx1 + (y < torsoTop + 3 ? lean : 0);
    if (y === torsoTop) { a++; b--; }
    if (c.stoop && y < torsoTop + 3) { a++; b++; } // rounded back, shoulders forward
    if (!seated && y > M.torsoB) {
      a -= 1; if (y === hemB) { a += -mo.hem * 0 - (mo.step !== 0 ? 1 : 0); b += (mo.step !== 0 ? 0 : 0); }
    }
    if (breath && y === torsoTop + 2) b++;
    for (let x = a; x <= b; x++) F.put(x, y, P.coat, 'coat');
  }
  if (!seated) F.put(bx1, hemB, P.coatD, 'coatedge');
  if (P.button && !c.coatOpen) for (let y = torsoTop + 2; y <= Math.min(hemB - 1, M.torsoB); y += 2) F.put(bx1 - 0 + (c.stoop && y < torsoTop + 3 ? 1 : 0), y, P.button, 'button', { tone: 1 });
  if (c.coatOpen) for (let y = torsoTop + 1; y <= M.torsoB; y++) F.put(bx1 + (y < torsoTop + 3 ? lean : 0), y, P.shirt, 'shirt');
  if (P.belt) for (let x = bx0; x <= bx1; x++) F.put(x, M.torsoB - (seated ? 1 : 0), P.belt, 'belt');
  if (P.scarf) {
    F.spans([[torsoTop, bx0 + 1 + lean, bx1 - 1 + lean], [torsoTop + 1, bx0 + 1 + lean, bx1 + lean]], P.scarf, 'scarf');
    const tail = pose === 'walk' ? -1 - Math.abs(mo.step) : 0;
    F.rect(bx0 + tail, torsoTop + 1, 2, 3, P.scarf, 'scarftail'); F.put(bx0 + tail, torsoTop + 3, P.scarf, 'scarftail', { tone: 0 });
  }

  // ---- near arm + props ----
  const hand = (x, y, w = 2, h = 1) => F.rect(x, y, w, h, P.skin, 'hand', { mat: MAT.CHAR });
  if (pose === 'walk') {
    const dx = mo.swing * 2;
    F.limb(sh.x, sh.y, sh.x + dx, sh.y + armLen - 1, 2, P.coat, 'arm'); F.rect(sh.x + dx, sh.y + armLen - 1, 2, 1, P.coatD, 'cuff'); hand(sh.x + dx, sh.y + armLen);
  } else if (pose === 'carry') {
    F.rect(sh.x, sh.y, 2, armLen, P.coat, 'arm'); F.rect(sh.x, sh.y + armLen - 1, 2, 1, P.coatD, 'cuff'); hand(sh.x, sh.y + armLen);
    const cy = sh.y + armLen + 1;
    F.rect(sh.x - 1, cy, 5, Math.min(4, FH - 2 - cy), P.case, 'case'); F.rect(sh.x - 1, cy, 5, 1, P.caseTrim, 'trim'); F.put(sh.x + 1, cy - 1, P.caseTrim, 'handle');
  } else if (pose === 'phone' || pose === 'sitphone') {
    const hy = M.headY + ub + 4;
    F.limb(sh.x, sh.y, sh.x + 2, sh.y + 2, 2, P.coat, 'arm'); F.limb(sh.x + 2, sh.y + 2, sh.x + 2, hy + 1, 2, P.coat, 'arm');
    hand(sh.x + 2, hy - 0, 2, 2); F.rect(sh.x + 2, hy - 2, 1, 2, P.phone, 'phone', { mat: MAT.METAL }); F.put(sh.x + 3, hy - 1, P.phone, 'phone', { tone: 2, mat: MAT.METAL, glow: '#7fb0d0' });
  } else if (pose === 'operate') {
    F.limb(sh.x, sh.y, sh.x + 3, sh.y + 3, 2, P.coat, 'arm'); F.rect(sh.x + 4, sh.y + 2, 3, 2, P.coat, 'fore'); hand(sh.x + 7, sh.y + 2, 2, 2);
  } else if (pose === 'hug') {
    F.limb(sh.x, sh.y, sh.x + 2, sh.y + 2 - f, 2, P.coat, 'arm'); F.rect(sh.x + 3, sh.y + 2 - f, 4 + f, 2, P.coat, 'fore'); hand(sh.x + 7 + f, sh.y + 2 - f, 1, 2);
  } else if (pose === 'wave') {
    const w = f === 1 ? 1 : 0;
    F.rect(sh.x, sh.y - 1, 2, 2, P.coat, 'arm'); F.limb(sh.x + 1, sh.y - 1, sh.x + 3 + w, sh.y - 6, 2, P.coat, 'arm');
    hand(sh.x + 3 + w, sh.y - 8, 2, 2);
  } else if (seated) {
    F.rect(sh.x, sh.y, 2, armLen - 2, P.coat, 'arm'); F.rect(sh.x + 1, sh.y + armLen - 2, 3, 1, P.coat, 'fore'); hand(sh.x + 4, sh.y + armLen - 2);
  } else {
    F.rect(sh.x, sh.y, 2, armLen, P.coat, 'arm'); F.rect(sh.x, sh.y + armLen - 1, 2, 1, P.coatD, 'cuff'); hand(sh.x, sh.y + armLen); F.put(sh.x + 1, sh.y + armLen + 1, P.skin, 'hand', { tone: 0, mat: MAT.CHAR });
  }

  // ---- head ----
  let hx = 5 + lean + (c.stoop && !seated ? 1 : 0), hy = M.headY + ub;
  if (pose === 'sleep') { hx -= 1; hy += 1; }
  if (pose === 'hug' && f === 1) hy += 1;
  drawHeadSide(F, c, P, hx, hy, M.headH, pose);
  if (c.style === 'cap') drawCap(F, c, P, hx, hy, 'side');
  if (pose === 'phone' || pose === 'sitphone') { const y = M.headY + ub + 4; hand(sh.x + 2, y, 2, 2); F.rect(sh.x + 2, y - 2, 1, 2, P.phone, 'phone', { mat: MAT.METAL }); }
}

// ---------------------------------------------------------------------------------------------
// Shading, normals, outline, and commit to the sprite.
const RIM = C('#b4c6e4');
function commit(sp, ox, F, pose) {
  const seated = SEATED.has(pose);
  const sameP = (x, y, p) => { const q = F.at(x, y); return q && q.part === p.part; };
  // silhouette extents per row for rounded normals
  const rows = [];
  for (let y = 0; y < FH; y++) { let a = FW, b = -1; for (let x = 0; x < FW; x++) if (F.at(x, y)) { a = Math.min(a, x); b = Math.max(b, x); } rows.push([a, b]); }
  const hgt = (y) => (FH - 1 - y) * (seated ? 0.75 : 1) + (seated ? 6 : 0);
  for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
    const p = F.at(x, y); if (!p) continue;
    let tone = p.tone;
    if (tone === null) {
      const r = !sameP(x + 1, y, p), b = !sameP(x, y + 1, p), l = !sameP(x - 1, y, p), t = !sameP(x, y - 1, p);
      tone = r || b ? 0 : (l || t ? 2 : 1);
      if (r && l) tone = b ? 0 : 1; // 1px wide parts: keep base unless at the bottom
    }
    const col = p.ramp[tone];
    const [a, b] = rows[y], mid = (a + b) / 2, half = Math.max(1, (b - a) / 2);
    const nx = Math.max(-1, Math.min(1, ((x - mid) / half) * 0.75));
    const ny = p.up ? 0.2 : 0.55;
    sp.set(ox + x, y, col, hgt(y), p.mat, nx, ny);
    if (p.glow) sp.glow(ox + x, y, p.glow, 0.45);
  }
  // Rim: a faint cool catch-light on the upper-left silhouette (head, shoulders, the lit side of the coat), so
  // the cast reads against busy or dark ground at gameplay zoom. Emissive and subtle: it separates the figure
  // without making it glow, and every scene's grade still sets the mood.
  for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
    const p = F.at(x, y); if (!p || p.glow) continue;
    const top = !F.at(x, y - 1), left = !F.at(x - 1, y);
    if (!top && !left) continue;
    sp.glow(ox + x, y, mix(p.ramp[Math.min(2, p.ramp.length - 1)], RIM, 0.6), top ? 0.2 : 0.13);
  }
  // 1px outline, tinted by what it surrounds (never pure black)
  for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
    if (F.at(x, y)) continue;
    let best = null;
    for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) { const q = F.at(x + dx, y + dy); if (q) { best = q; break; } }
    if (!best) continue;
    const col = mix(shade(best.ramp[0], 0.5), OUTLINE_INK, 0.55);
    let h = 0; for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) if (F.at(x + dx, y + dy)) h = Math.max(h, hgt(y + dy));
    sp.set(ox + x, y, col, h, best.mat, 0, 0.2);
  }
}

// ---------------------------------------------------------------------------------------------
// Builds one strip per pose x dir: `ch.<name>.<pose>.<dir>`, frames left to right.
export function buildCharacter(atlas, name, c) {
  const frames = {};
  const P = palette(c);
  for (const pose in POSES) {
    for (const dir of DIRS) {
      const n = POSES[pose];
      const sp = new Sprite(FW * n, FH);
      for (let f = 0; f < n; f++) {
        const F = new Frame();
        if (dir === 'side') drawSide(F, c, P, pose, f);
        else drawFrontBack(F, c, P, pose, f, dir === 'up');
        commit(sp, f * FW, F, pose);
      }
      atlas.add(`ch.${name}.${pose}.${dir}`, sp);
      frames[`${pose}.${dir}`] = n;
    }
  }
  return frames;
}
