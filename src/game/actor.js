// Actors (player, companion, NPCs) with parent-aware positions.
export class Actor {
  constructor(id, cast, opts = {}) {
    this.id = id; this.cast = cast;
    this.parent = opts.parent || 'world';   // 'world' or train id
    this.x = opts.x || 0; this.y = opts.y || 0;
    this.dir = opts.dir || 'down'; this.pose = opts.pose || 'idle';
    this.frame = 0; this.speed = 0;
    this.r = 4; // collision radius
    this.hidden = false;
    this.alpha = 1;
  }
  worldPos(world) {
    if (this.parent === 'world') return [this.x, this.y];
    const t = world.trains[this.parent];
    return [Math.round(t.x) + this.x, t.y0 + this.y];
  }
  worldPosExact(world) {
    if (this.parent === 'world') return [this.x, this.y];
    const t = world.trains[this.parent];
    return [t.x + this.x, t.y0 + this.y];
  }
  setParent(world, parent) {
    if (parent === this.parent) return;
    const [wx, wy] = this.worldPosExact(world);
    this.parent = parent;
    if (parent === 'world') { this.x = wx; this.y = wy; }
    else { const t = world.trains[parent]; this.x = wx - t.x; this.y = wy - t.y0; }
  }
}
