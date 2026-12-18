// NPC / companion behaviours. Brains are plain functions called each tick.
import { BODY_D, AISLE_Y0, AISLE_Y1 } from '../world/consts.js';
import { DOORS, TOTAL } from '../world/train.js';

// Walk a list of points in the actor's parent frame, then idle. pts: [{x,y,wait?,dir?}]
export function pathBrain(pts, opts = {}) {
  let i = 0, wait = 0;
  return (g, a, dt) => {
    if (a.seated || i >= pts.length) { if (i >= pts.length && opts.onDone) { const cb = opts.onDone; opts.onDone = null; cb(a); } if (!a.seated && a.pose === 'walk') a.pose = 'idle'; a.speed = 0; return; }
    if (wait > 0) { wait -= dt; a.pose = 'idle'; a.speed = 0; return; }
    const p = pts[i];
    if (p.parent && a.parent !== p.parent) a.setParent(g.world, p.parent);
    const dx = p.x - a.x, dy = p.y - a.y, d = Math.hypot(dx, dy);
    const sp = opts.speed || 36;
    if (d < 1.2) { i++; wait = p.wait || 0; if (p.dir) a.dir = p.dir; if (p.do) p.do(a); return; }
    const step = Math.min(d, sp * dt);
    a.x += dx / d * step; a.y += dy / d * step;
    if (Math.abs(dx) > Math.abs(dy) * 0.8) a.dir = dx > 0 ? 'right' : 'left'; else a.dir = dy > 0 ? 'down' : 'up';
    a.pose = 'walk'; a.speed = sp;
  };
}

// Seated idle: occasionally glance around (direction changes), sleeping, reading.
export function seatedBrain(face = 'right') {
  let t = Math.random() * 5;
  return (g, a, dt) => { t -= dt; a.pose = a.sleepy ? 'sleep' : 'sit'; if (t <= 0) { t = 3 + Math.random() * 6; a.dir = Math.random() < 0.7 ? face : 'down'; } };
}

// Companion follow: keeps a comfortable distance, uses the aisle lane in the train,
// routes to doors when on a different parent, never teleports in view.
export function followBrain(opts = {}) {
  const st = { stuck: 0, lastX: 0, lastY: 0 };
  return (g, a, dt) => {
    if (a.seated || a.scripted) { return; }
    const p = g.player;
    let tx, ty;
    const near = opts.dist || 22;
    if (a.parent === p.parent) {
      tx = p.x - ({ right: 16, left: -16 }[p.dir] || 0); ty = p.y - ({ down: 14, up: -14 }[p.dir] || 0);
      if (a.parent !== 'world') {
        // in train: stay in the aisle lane unless the player is seated/at furniture
        ty = Math.max(AISLE_Y0 + 4, Math.min(AISLE_Y1 - 4, ty));
      }
      const d = Math.hypot(p.x - a.x, p.y - a.y);
      if (d < near) { a.pose = 'idle'; a.speed = 0; if (d > 4) faceTo(a, p.x, p.y); return; }
    } else {
      // different frames: go to the nearest open exterior door of the train we are in / near
      const t = g.world.trains[a.parent !== 'world' ? a.parent : p.parent];
      const door = DOORS.filter(d => d.side === 'S').map(d => ({ d, x: t.x + d.x + d.w / 2 })).sort((m, n) => Math.abs(m.x - (a.parent === 'world' ? a.x : t.x + a.x)) - Math.abs(n.x - (a.parent === 'world' ? a.x : t.x + a.x)))[0];
      if (a.parent !== 'world') { tx = door.d.x + door.d.w / 2; ty = a.y < AISLE_Y1 - 2 && Math.abs(a.x - tx) > 3 ? (AISLE_Y0 + AISLE_Y1) / 2 : BODY_D + 4; }
      else { tx = door.x; ty = Math.abs(a.x - door.x) > 3 && a.y > t.y0 + BODY_D + 6 ? Math.max(a.y, t.y0 + BODY_D + 10) : t.y0 + BODY_D - 6; }
    }
    const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy);
    if (d < 1.5) { a.pose = 'idle'; a.speed = 0; return; }
    const far = Math.hypot(p.worldPos(g.world)[0] - a.worldPos(g.world)[0], p.worldPos(g.world)[1] - a.worldPos(g.world)[1]);
    const sp = far > 80 ? 70 : 44;
    const mx = dx / d * Math.min(d, sp * dt), my = dy / d * Math.min(d, sp * dt);
    const ox = a.x, oy = a.y;
    g._moveActor(a, mx, my);
    // unstick: try sliding along the aisle axis
    if (Math.hypot(a.x - ox, a.y - oy) < 0.05) {
      st.stuck += dt;
      if (st.stuck > 0.3) g._moveActor(a, 0, (a.parent !== 'world' ? ((AISLE_Y0 + AISLE_Y1) / 2 - a.y) : (my > 0 ? 1 : -1) * 6) * dt * 4);
      // out of sight catch-up (only if far off-screen): place at a valid anchor near the player
      if (st.stuck > 3 && !g.onScreen(a)) { a.parent = p.parent; a.x = p.x - 18; a.y = p.parent !== 'world' ? 36 : p.y; st.stuck = 0; }
    } else st.stuck = 0;
    if (Math.abs(dx) > Math.abs(dy) * 0.8) a.dir = dx > 0 ? 'right' : 'left'; else a.dir = dy > 0 ? 'down' : 'up';
    a.pose = 'walk'; a.speed = sp;
  };
}
export function faceTo(a, x, y) { const dx = x - a.x, dy = y - a.y; if (Math.abs(dx) > Math.abs(dy) * 0.8) a.dir = dx > 0 ? 'right' : 'left'; else a.dir = dy > 0 ? 'down' : 'up'; }
