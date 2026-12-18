// ACT 2 (in progress): placeholder scenes so the chain stays continuous.
import { liminalRide } from './act1.js';
const stub = (id) => ({ setup(g) { liminalRide(g, 40000); g.setEnv('awake', 0.01); g.player.parent = 'main'; g.player.x = 140; g.player.y = 36; }, *run(g) { g.setObjective('Scene ' + id + ' is under construction'); yield 4; } });
export const SCENES = { J01: stub('J01'), J02: stub('J02'), J03: stub('J03'), };
