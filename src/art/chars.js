// Original character sprites: top-down 3/4 humanoids with height/normal data.
import { Sprite, MAT, C, shade, mix } from './painter.js';

export const FW = 16, FH = 26; // frame size, feet at row FH-1

export const CAST = {
  eli: { skin: '#e0a98a', skinS: '#b97a62', hair: '#3a2a22', hairH: '#5a4234', coat: '#a58a63', coatS: '#7a6447', coatH: '#c4a77a', shirt: '#d8d2c2', pants: '#34486a', pantsS: '#26344d', shoe: '#2a221e', bag: null, style: 'short' },
  mara: { skin: '#d9a07e', skinS: '#a9715a', hair: '#7a3b26', hairH: '#9c5434', coat: '#4c5e45', coatS: '#36452f', coatH: '#66795a', shirt: '#c9573e', pants: '#3a3438', pantsS: '#29252a', shoe: '#2b2321', scarf: '#c4553b', style: 'bun' },
  grandpa: { skin: '#e2b196', skinS: '#b98670', hair: '#d6d3cc', hairH: '#f0eee8', coat: '#7a3b39', coatS: '#58292a', coatH: '#954b48', shirt: '#e6dcc4', pants: '#5a5246', pantsS: '#433d34', shoe: '#2d2520', cap: '#6b5a44', style: 'cap', beard: '#cfcac0' },
  conductor: { skin: '#c98d6e', skinS: '#9c6a52', hair: '#2b2220', hairH: '#3d302c', coat: '#26324d', coatS: '#1a2338', coatH: '#34446a', shirt: '#d9d4c8', pants: '#1f2638', pantsS: '#161b28', shoe: '#151515', cap: '#1d2740', capBand: '#c9a24a', style: 'cap' },
  p1: { skin: '#8d5a42', skinS: '#6a4030', hair: '#1c1614', hairH: '#2e2420', coat: '#8c3f3a', coatS: '#682d2a', coatH: '#a8524a', shirt: '#e8e0d0', pants: '#2c2c34', pantsS: '#1f1f25', shoe: '#1a1a1a', style: 'long' },
  p2: { skin: '#e8bfa0', skinS: '#c09278', hair: '#c99a52', hairH: '#e0b56a', coat: '#3e5a78', coatS: '#2c4258', coatH: '#52739a', shirt: '#d0c8b8', pants: '#4a4036', pantsS: '#362e27', shoe: '#2a2420', style: 'short' },
  p3: { skin: '#b07a5a', skinS: '#875a42', hair: '#4a4440', hairH: '#625a54', coat: '#6a6a3e', coatS: '#4e4e2c', coatH: '#82824c', shirt: '#cfc6b0', pants: '#3a3a40', pantsS: '#28282c', shoe: '#222', style: 'cap', cap: '#3c3c44' },
  p4: { skin: '#f0c8aa', skinS: '#c89a80', hair: '#8a5a3a', hairH: '#a87048', coat: '#d8c8a0', coatS: '#b0a07c', coatH: '#ece0bc', shirt: '#5a6a7a', pants: '#2a3040', pantsS: '#1e2230', shoe: '#3a2a20', style: 'long' },
  p5: { skin: '#a0684c', skinS: '#7a4c36', hair: '#101010', hairH: '#262626', coat: '#2e2e2e', coatS: '#1e1e1e', coatH: '#404040', shirt: '#b04a4a', pants: '#3e4a5e', pantsS: '#2c3544', shoe: '#1a1a1a', style: 'short' },
  child: { skin: '#e8b898', skinS: '#c09070', hair: '#6a4028', hairH: '#8a5636', coat: '#d8a83a', coatS: '#b08428', coatH: '#ecc458', shirt: '#e8e0d0', pants: '#4a5a7a', pantsS: '#36425a', shoe: '#7a2a2a', style: 'long', small: true },
};

// pose: 'idle'|'walk'|'sit'|'phone'|'operate'|'hug'|'sleep'|'sitphone'|'carry'
// dir: 'down'|'up'|'side'
function drawFigure(sp, ox, c, dir, pose, f) {
  const P = {}; for (const k in c) if (typeof c[k] === 'string') P[k] = C(c[k]);
  const small = !!c.small;
  const set = (x, y, col, mat = MAT.CHAR, nxo = 0) => {
    if (x < 0 || x >= FW || y < 0 || y >= FH) return;
    const hgt = (FH - 1 - y) * (pose === 'sit' || pose === 'sleep' || pose === 'sitphone' ? 0.75 : 1) + (pose.startsWith('sit') || pose === 'sleep' ? 6 : 0);
    sp.set(ox + x, y, col, hgt, mat, ((x - 7.5) / 7) * 0.7 + nxo, 0.55);
  };
  const seated = pose === 'sit' || pose === 'sleep' || pose === 'sitphone';
  const walkPh = pose === 'walk' ? f % 4 : 0;
  const bob = (pose === 'walk' && (walkPh === 1 || walkPh === 3)) ? 1 : (pose === 'idle' && f % 2 === 1 ? 0 : 0);
  const breathe = (pose === 'idle' || pose === 'phone') && f % 2 === 1 ? 1 : 0;
  const S = small ? 4 : 0; // child offset (shorter)
  const top = 1 + bob + S + (seated ? 5 : 0);
  const headY = top, headH = 8;
  const torsoY = headY + headH - 1, torsoH = small ? 6 : 8;
  const legY = torsoY + torsoH, legH = seated ? 3 : (FH - 1 - legY);
  const cx = 8;
  // ---- legs ----
  if (!seated) {
    const lx = [cx - 3, cx];
    for (let i = 0; i < 2; i++) {
      let off = 0, lift = 0;
      if (pose === 'walk') {
        if (dir === 'side') off = (walkPh === 0 ? (i ? 2 : -2) : walkPh === 2 ? (i ? -2 : 2) : 0);
        else lift = (walkPh === 0 && i === 0) || (walkPh === 2 && i === 1) ? 1 : 0;
      }
      for (let y = legY; y < FH - lift; y++) {
        const shoe = y >= FH - 2 - lift;
        for (let x = 0; x < 3; x++) {
          const col = shoe ? (x === 0 ? shade(P.shoe, 1.2) : P.shoe) : (x === 0 ? P.pantsS : P.pants);
          set(lx[i] + x + off, y, col, MAT.FABRIC);
        }
      }
    }
  } else {
    // seated: knees forward (toward camera for down, sideways otherwise)
    for (let y = legY; y < legY + 4; y++) for (let x = cx - 3; x < cx + 3; x++) set(x, y, y === legY + 3 ? P.shoe : (x < cx ? P.pantsS : P.pants), MAT.FABRIC);
  }
  // ---- torso ----
  const tw = 8, tx = cx - 4;
  for (let y = torsoY; y < torsoY + torsoH - breathe * 0; y++) for (let x = tx; x < tx + tw; x++) {
    let col = P.coat;
    if (x === tx) col = P.coatS; else if (x === tx + tw - 1) col = shade(P.coatS, 1.05); else if (x === tx + 1 && y < torsoY + 3) col = P.coatH;
    if (dir === 'down' && x >= cx - 1 && x <= cx && y < torsoY + torsoH - 2) col = P.shirt; // open collar / shirt
    if (dir === 'down' && x === cx - 2 && y > torsoY + 1) col = shade(P.coat, 0.85);
    if (y === torsoY + torsoH - 1) col = shade(col, 0.82);
    set(x, y, col, MAT.FABRIC);
  }
  if (c.scarf) for (let x = tx + 1; x < tx + tw - 1; x++) { set(x, torsoY, C(c.scarf), MAT.FABRIC); if (dir !== 'up' && x === tx + 2) { set(x, torsoY + 1, C(c.scarf)); set(x, torsoY + 2, shade(C(c.scarf), 0.8)); } }
  // ---- arms ----
  const armSwing = pose === 'walk' ? (walkPh === 0 ? 1 : walkPh === 2 ? -1 : 0) : 0;
  const armL = { x: tx - 1, y: torsoY + 1 + Math.max(0, armSwing) };
  const armR = { x: tx + tw, y: torsoY + 1 + Math.max(0, -armSwing) };
  const drawArm = (ax, ay, len, hand = true) => {
    for (let y = ay; y < ay + len; y++) set(ax, y, y === ay ? P.coat : P.coatS, MAT.FABRIC);
    if (hand) set(ax, ay + len, P.skin);
  };
  if (pose === 'phone' || pose === 'sitphone') {
    if (dir === 'up') { drawArm(armL.x, armL.y, 5); drawArm(armR.x, armR.y - 1, 2, false); }
    else {
      drawArm(armL.x, armL.y, 5);
      // right arm raised to ear with phone
      set(armR.x, torsoY + 1, P.coat, MAT.FABRIC); set(armR.x, torsoY, P.coatS, MAT.FABRIC);
      set(armR.x - 1, headY + 5, P.skin); set(armR.x, headY + 5, C('#1c1c22'), MAT.METAL); set(armR.x, headY + 4, C('#1c1c22'), MAT.METAL);
      sp.glow(ox + armR.x, headY + 4, '#7fb0d0', 0.35);
    }
  } else if (pose === 'operate') {
    // both arms forward/up
    if (dir === 'up') { set(armL.x, torsoY - 1, P.skin); set(armR.x, torsoY - 1, P.skin); set(armL.x, torsoY, P.coat); set(armR.x, torsoY, P.coat); }
    else if (dir === 'down') { drawArm(armL.x + 1, torsoY + 3, 2); drawArm(armR.x - 1, torsoY + 3, 2); }
    else { drawArm(armR.x, torsoY + 2, 2); set(armR.x + 1, torsoY + 4, P.skin); }
  } else if (pose === 'hug') {
    for (let x = tx - 1; x <= tx + tw; x++) set(x, torsoY + 3, x === tx - 1 || x === tx + tw ? P.skin : P.coatS, MAT.FABRIC);
  } else if (pose === 'carry') {
    drawArm(armL.x, armL.y, 5); drawArm(armR.x, armR.y, 3);
    for (let y = torsoY + 3; y < torsoY + 8; y++) for (let x = armR.x; x < armR.x + 3; x++) set(x, y, C('#5a4a3a'), MAT.FABRIC);
  } else if (seated) {
    if (dir === 'down') { set(tx, torsoY + 4, P.skin); set(tx + tw - 1, torsoY + 4, P.skin); }
    else { drawArm(armL.x, armL.y, 4); drawArm(armR.x, armR.y, 4); }
  } else {
    if (dir === 'side') { drawArm(cx - 1 + armSwing, torsoY + 1, 5); }
    else { drawArm(armL.x, armL.y, 5 - Math.max(0, armSwing)); drawArm(armR.x, armR.y, 5 - Math.max(0, -armSwing)); }
  }
  // ---- head ----
  const hx = cx - 4;
  const sleepTilt = pose === 'sleep' ? 1 : 0;
  for (let y = 0; y < headH; y++) for (let x = 0; x < 8; x++) {
    const corner = (y === 0 || y === headH - 1) && (x === 0 || x === 7);
    if (corner) continue;
    let col = P.skin;
    if (x === 0 || y === headH - 1) col = P.skinS;
    set(hx + x + sleepTilt, headY + y + (sleepTilt && x > 3 ? 1 : 0), col);
  }
  // face / hair
  const H = P.hair, HH = P.hairH;
  const hairPix = (x, y, col = H) => set(hx + x + sleepTilt, headY + y, col);
  if (dir === 'up') {
    for (let y = 0; y < headH - 1; y++) for (let x = 0; x < 8; x++) if (!((y === 0) && (x === 0 || x === 7))) hairPix(x, y, (x + y) % 5 === 0 ? HH : H);
    if (c.style === 'bun') { hairPix(3, -1, H); hairPix(4, -1, HH); hairPix(3, 2, HH); hairPix(4, 2, H); }
  } else if (dir === 'down') {
    for (let x = 0; x < 8; x++) { hairPix(x, 0); hairPix(x, 1, x % 3 === 1 ? HH : H); }
    hairPix(0, 2); hairPix(7, 2); hairPix(0, 3); hairPix(7, 3);
    if (c.style === 'long' || c.style === 'bun') { hairPix(0, 4); hairPix(7, 4); hairPix(0, 5); hairPix(7, 5); }
    if (c.style === 'long') { hairPix(0, 6); hairPix(7, 6); hairPix(-1, 5); hairPix(8, 5); }
    if (c.style === 'bun') { hairPix(3, -1, HH); hairPix(4, -1, H); }
    if (c.style === 'short') { hairPix(1, 2, HH); hairPix(5, 2); }
    // eyes
    const eyeY = 4;
    if (pose === 'sleep') { hairPix(2, eyeY, shade(P.skinS, 0.8)); hairPix(5, eyeY, shade(P.skinS, 0.8)); }
    else { hairPix(2, eyeY, C('#1e1618')); hairPix(5, eyeY, C('#1e1618')); }
    hairPix(1, eyeY + 2, shade(P.skin, 1.08)); hairPix(6, eyeY + 2, shade(P.skin, 1.08));
    if (c.beard) { hairPix(2, 6, C(c.beard)); hairPix(3, 6, C(c.beard)); hairPix(4, 6, C(c.beard)); hairPix(5, 6, C(c.beard)); }
  } else { // side, facing right
    for (let x = 0; x < 7; x++) { hairPix(x, 0); hairPix(x, 1, x % 3 === 1 ? HH : H); }
    for (let y = 2; y < 6; y++) { hairPix(0, y); hairPix(1, y, y === 3 ? HH : H); }
    if (c.style === 'long') { hairPix(0, 6); hairPix(1, 6); hairPix(2, 6); }
    if (c.style === 'bun') { hairPix(-1, 2, H); hairPix(-1, 3, HH); hairPix(-2, 2, H); }
    hairPix(5, 4, pose === 'sleep' ? shade(P.skinS, 0.8) : C('#1e1618'));
    hairPix(7, 5, P.skin); // nose
    if (c.beard) { hairPix(5, 6, C(c.beard)); hairPix(6, 6, C(c.beard)); }
  }
  if (c.style === 'cap') {
    const capC = C(c.cap || '#444');
    for (let x = -1; x < 9; x++) { if (dir === 'side' && x < 0) continue; hairPix(x, 0, capC); hairPix(x, 1, shade(capC, x % 2 ? 1 : 1.12)); }
    if (dir === 'down') for (let x = 0; x < 8; x++) hairPix(x, 2, shade(capC, 0.7));
    if (dir === 'side') { hairPix(7, 2, shade(capC, 0.7)); hairPix(8, 2, shade(capC, 0.7)); }
    if (c.capBand) for (let x = 0; x < 8; x++) hairPix(x, 1, C(c.capBand));
  }
}

export const POSES = {
  idle: 2, walk: 4, sit: 1, sleep: 2, phone: 2, sitphone: 1, operate: 1, hug: 1, carry: 4,
};
const DIRS = ['down', 'up', 'side'];

// Builds one sheet per character: rows = poses x dirs, cols = frames.
export function buildCharacter(atlas, name, c) {
  const frames = {};
  for (const pose in POSES) {
    for (const dir of DIRS) {
      const n = POSES[pose];
      const sp = new Sprite(FW * n, FH);
      for (let f = 0; f < n; f++) {
        drawFigure(sp, f * FW, c, dir, pose === 'carry' ? 'carry' : pose, pose === 'carry' ? f : f);
        if (pose === 'carry') {
          // walking legs for carry
        }
      }
      // subtle dark outline for readability (Vesperhold-like crisp silhouette)
      sp.outline(shade(C(c.coatS), 0.35));
      atlas.add(`ch.${name}.${pose}.${dir}`, sp);
      frames[`${pose}.${dir}`] = n;
    }
  }
  return frames;
}
