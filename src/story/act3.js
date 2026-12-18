// ACT 3 (in progress): placeholder scenes so the chain stays continuous.
import { liminalRide } from './act1.js';
const stub = (id) => ({ setup(g) { liminalRide(g, 40000); g.setEnv('awake', 0.01); g.player.parent = 'main'; g.player.x = 140; g.player.y = 36; }, *run(g) { g.setObjective('Scene ' + id + ' is under construction'); yield 4; } });
export const SCENES = { C01: stub('C01'), C02: stub('C02'), C03: stub('C03'), C04: stub('C04'), };
