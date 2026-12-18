// Circle-vs-rect collision with sub-stepping (no tunnelling), in any parent frame.
export function moveCircle(pos, r, dx, dy, rects, isSolid = () => true) {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 1.5));
  const sx = dx / steps, sy = dy / steps;
  let x = pos.x, y = pos.y, hit = false;
  for (let i = 0; i < steps; i++) {
    // x axis
    let nx = x + sx;
    for (const R of rects) if (isSolid(R) && circleRect(nx, y, r, R)) { nx = x; hit = true; break; }
    x = nx;
    let ny = y + sy;
    for (const R of rects) if (isSolid(R) && circleRect(x, ny, r, R)) { ny = y; hit = true; break; }
    y = ny;
  }
  pos.x = x; pos.y = y;
  return hit;
}
export function circleRect(cx, cy, r, R) {
  if (R.round) { const rx = R.w / 2, ry = R.h / 2; const dx = (cx - (R.x + rx)) / (rx + r), dy = (cy - (R.y + ry)) / (ry + r); return dx * dx + dy * dy < 1; }
  const px = Math.max(R.x, Math.min(cx, R.x + R.w)), py = Math.max(R.y, Math.min(cy, R.y + R.h));
  const ddx = cx - px, ddy = cy - py;
  return ddx * ddx + ddy * ddy < r * r - 0.01;
}
export function pointIn(x, y, R) { return x >= R.x && x < R.x + R.w && y >= R.y && y < R.y + R.h; }
