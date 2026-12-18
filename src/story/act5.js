// ACT 5 (in progress): placeholder scenes so the chain stays continuous.
import { liminalRide } from './act1.js';
const stub = (id) => ({ setup(g) { liminalRide(g, 40000); g.setEnv('awake', 0.01); g.player.parent = 'main'; g.player.x = 140; g.player.y = 36; }, *run(g) { g.setObjective('Scene ' + id + ' is under construction'); yield 4; } });
export const SCENES = { F01: stub('F01'), F02: stub('F02'), F03: stub('F03'), F04: stub('F04'), };
