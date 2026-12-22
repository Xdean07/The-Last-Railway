// Scene light language (see Design/03): ambient, fog, grade, weather per story beat.
const g = (o) => ({ exposure: 1.15, bloom: 0.85, sat: 1.0, vig: 0.28, contrast: 1.04, lift: [0.01, 0.012, 0.02], gain: [1, 1, 1], fade: 0, bloomThr: 0.9, ...o });
export const ENVS = {
  // ordinary evening station: amber canopy, rain-blue reflections
  station: { ambSky: [0.19, 0.22, 0.36], ambGround: [0.10, 0.11, 0.17], fogCol: [0.05, 0.06, 0.09], fog: 0.14, hazeMul: 1.1, wetRefl: 1.3, emiStr: 1, hazeH: 12, sceneryLights: 1, weather: { rain: 1.0, windX: -14 }, grade: g({ exposure: 1.26, contrast: 1.08, gain: [1.05, 1.0, 0.95] }), fxBase: [0.05, 0.06, 0.08] },
  ordinaryRide: { ambSky: [0.26, 0.30, 0.46], ambGround: [0.15, 0.16, 0.24], fogCol: [0.04, 0.05, 0.08], fog: 0.12, hazeMul: 1.0, wetRefl: 1, emiStr: 1, hazeH: 12, sceneryLights: 1, weather: { rain: 0.8, windX: -18 }, grade: g({ exposure: 1.15, gain: [1.05, 1.0, 0.95] }), fxBase: [0.05, 0.06, 0.08] },
  tunnel: { ambSky: [0.08, 0.085, 0.11], ambGround: [0.05, 0.05, 0.065], fogCol: [0.02, 0.02, 0.02], fog: 0.1, hazeMul: 1.2, wetRefl: 1, emiStr: 1, hazeH: 12, sceneryLights: 1, weather: { rain: 0 }, grade: g({ exposure: 1.1, vig: 0.45 }), fxBase: [0, 0, 0] },
  // awakening: same materials, cooler desaturated, negative space
  awake: { moon: { c: [0.55, 0.66, 0.95], i: 0.35, dir: -2.0 }, ambSky: [0.22, 0.27, 0.40], ambGround: [0.12, 0.14, 0.2], fogCol: [0.05, 0.07, 0.1], fog: 0.22, hazeMul: 1.1, wetRefl: 1, emiStr: 0.9, hazeH: 12, sceneryLights: 0.8, weather: { rain: 0.7, windX: -10 }, grade: g({ exposure: 1.1, sat: 0.78, gain: [0.94, 0.99, 1.06], vig: 0.36 }), fxBase: [0.04, 0.05, 0.07] },
  // emergency dark coach
  dark: { moon: { c: [0.5, 0.6, 0.9], i: 0.3, dir: -2.0 }, ambSky: [0.12, 0.15, 0.24], ambGround: [0.07, 0.08, 0.12], fogCol: [0.03, 0.04, 0.06], fog: 0.18, hazeMul: 1.3, wetRefl: 1, emiStr: 1, hazeH: 12, sceneryLights: 0.8, weather: { rain: 0.7, windX: -10 }, grade: g({ exposure: 1.15, sat: 0.75, gain: [0.94, 0.99, 1.06], vig: 0.42 }), fxBase: [0.03, 0.04, 0.06] },
  // Ashfield: worn amber + olive, moisture
  ashfield: { moon: { c: [1.0, 0.58, 0.40], i: 0.85, dir: 3.0, z: 380 }, ambSky: [0.19, 0.2, 0.31], ambGround: [0.13, 0.11, 0.1], fogCol: [0.07, 0.08, 0.06], fog: 0.3, hazeMul: 1.3, wetRefl: 1.1, emiStr: 1, hazeH: 12, sceneryLights: 1, weather: { rain: 0.35, windX: -6 }, grade: g({ exposure: 1.15, sat: 1.0, gain: [1.04, 1.0, 0.94], lift: [0.012, 0.01, 0.024] }), fxBase: [0.05, 0.05, 0.04] },
  // Cold Mile: desaturated snow, violet-blue exterior, warm pinpoints
  cold: { moon: { c: [0.62, 0.74, 1.0], i: 0.75, dir: -2.2 }, ambSky: [0.22, 0.26, 0.42], ambGround: [0.13, 0.15, 0.25], fogCol: [0.16, 0.17, 0.26], fog: 0.3, hazeMul: 1.2, wetRefl: 0.6, emiStr: 1, hazeH: 12, sceneryLights: 1, weather: { snow: 1.0, windX: -30 }, grade: g({ exposure: 1.05, sat: 0.72, gain: [0.92, 0.97, 1.08], vig: 0.34 }), fxBase: [0.12, 0.13, 0.18] },
  coldInside: { ambSky: [0.24, 0.28, 0.42], ambGround: [0.15, 0.17, 0.26], fogCol: [0.12, 0.13, 0.2], fog: 0.22, hazeMul: 1.2, wetRefl: 0.6, emiStr: 0.9, hazeH: 12, sceneryLights: 1, weather: { snow: 0.9, windX: -30 }, grade: g({ exposure: 1.05, sat: 0.65, gain: [0.9, 0.96, 1.1], vig: 0.4 }), fxBase: [0.1, 0.11, 0.16] },
  restored: { ambSky: [0.30, 0.30, 0.40], ambGround: [0.2, 0.18, 0.2], fogCol: [0.12, 0.12, 0.16], fog: 0.18, hazeMul: 1.1, wetRefl: 0.7, emiStr: 1.1, hazeH: 12, sceneryLights: 1, weather: { snow: 0.6, windX: -18 }, grade: g({ exposure: 1.18, sat: 0.95, gain: [1.08, 1.0, 0.92], vig: 0.3 }), fxBase: [0.1, 0.1, 0.13] },
  // Listening Post: blue-green, focused warm cones
  listening: { ambSky: [0.16, 0.26, 0.28], ambGround: [0.08, 0.14, 0.15], fogCol: [0.04, 0.09, 0.1], fog: 0.38, hazeMul: 1.5, wetRefl: 1.1, emiStr: 1, hazeH: 12, sceneryLights: 1, weather: { rain: 0.5, windX: -12 }, grade: g({ exposure: 1.15, sat: 0.9, gain: [0.92, 1.03, 1.02], vig: 0.4 }), fxBase: [0.03, 0.06, 0.06] },
  remembered: { moon: { c: [0.75, 0.78, 1.0], i: 0.4, dir: -2.4 }, ambSky: [0.28, 0.28, 0.40], ambGround: [0.18, 0.16, 0.22], fogCol: [0.1, 0.09, 0.14], fog: 0.26, hazeMul: 1.3, wetRefl: 1, emiStr: 1.1, hazeH: 12, sceneryLights: 1, weather: { rain: 0.15, windX: -6 }, grade: g({ exposure: 1.18, sat: 0.92, gain: [1.04, 0.98, 1.0], vig: 0.34 }), fxBase: [0.06, 0.06, 0.08] },
  // Concourse: huge warm pools within dark intervals
  concourse: { ambSky: [0.13, 0.12, 0.17], ambGround: [0.08, 0.07, 0.1], fogCol: [0.06, 0.045, 0.04], fog: 0.3, hazeMul: 1.4, wetRefl: 1.3, emiStr: 1.1, hazeH: 16, sceneryLights: 1, weather: { motes: 1 }, grade: g({ exposure: 1.12, sat: 0.95, gain: [1.06, 1.0, 0.92], vig: 0.42, bloom: 1.0 }), fxBase: [0.16, 0.13, 0.09] },
  // apparent reality: healthy warm station pool, no spooky effects
  linden: { ambSky: [0.23, 0.25, 0.38], ambGround: [0.13, 0.13, 0.19], fogCol: [0.05, 0.06, 0.09], fog: 0.1, hazeMul: 1.0, wetRefl: 1.1, emiStr: 1, hazeH: 12, sceneryLights: 1, weather: { rain: 0.25, windX: -8 }, grade: g({ exposure: 1.24, sat: 1.05, gain: [1.06, 1.0, 0.94] }), fxBase: [0.05, 0.06, 0.08] },
  // last reveal: matched coach frame, colder outside
  // the cold comes from outside (a darker, bluer night and dimmer platform), not from draining the coach: the grade
  // stays close to P03's so the sleeping-Eli frame repeats the opening seat in its warmth (story anchor), only quieter
  final: { ambSky: [0.13, 0.17, 0.3], ambGround: [0.07, 0.09, 0.15], fogCol: [0.035, 0.045, 0.08], fog: 0.2, hazeMul: 1.1, wetRefl: 1, emiStr: 0.9, hazeH: 12, sceneryLights: 0.7, weather: { rain: 0.6, windX: -12 }, grade: g({ exposure: 1.12, sat: 0.9, gain: [0.99, 0.99, 1.02], vig: 0.48 }), fxBase: [0.04, 0.05, 0.07] },
};
ENVS.lab = ENVS.ordinaryRide;
// the warm repaired coach running on into rain and fog (Act 4)
ENVS.warmRain = { ...ENVS.restored, fog: 0.24, weather: { rain: 0.55, windX: -12 } };
// Fenwick (L05): the liminal fog with the real 20:03 Fenwick's rain bleeding through: cool slate night, heavier rain,
// wet stone that mirrors every lit window, lamp haze hanging in the fog
ENVS.fenwick = { ambSky: [0.15, 0.19, 0.27], ambGround: [0.08, 0.1, 0.14], fogCol: [0.05, 0.065, 0.085], fog: 0.3, hazeMul: 1.45, wetRefl: 1.6, emiStr: 1, hazeH: 12, sceneryLights: 1, weather: { rain: 0.85, windX: -14 }, grade: g({ exposure: 1.2, contrast: 1.06, sat: 0.86, gain: [1.0, 0.99, 1.03], vig: 0.38 }), fxBase: [0.04, 0.05, 0.07] };
// the warm coach with the weather gone quiet outside (Act 5)
ENVS.warmStill = { ...ENVS.restored, fog: 0.16, weather: {} };
// the parting: the terminal falls away into dark around one lamp pool
ENVS.parting = { ...ENVS.concourse, ambSky: [0.08, 0.075, 0.1], ambGround: [0.05, 0.045, 0.06], fog: 0.4, grade: { ...ENVS.concourse.grade, exposure: 1.15, vig: 0.6 } };

const lerp = (a, b, t) => a + (b - a) * t;
function blendVal(a, b, t) {
  if (typeof a === 'number' && typeof b === 'number') return lerp(a, b, t);
  if (Array.isArray(a) && Array.isArray(b)) return a.map((v, i) => lerp(v, b[i] ?? v, t));
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const o = {}; const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of keys) {
      const av = a[k], bv = b[k];
      if (k === 'moon' && (av == null || bv == null)) { const m = av || bv; o[k] = { ...m, i: lerp(av ? av.i ?? 1 : 0, bv ? bv.i ?? 1 : 0, t) }; continue; }   // moonlight fades in and out
      if (av == null) o[k] = typeof bv === 'number' ? lerp(0, bv, t) : bv;
      else if (bv == null) o[k] = typeof av === 'number' ? lerp(av, 0, t) : av;
      else o[k] = blendVal(av, bv, t);
    }
    return o;
  }
  return t < 0.5 ? a : b;
}
export function blendEnv(a, b, t) { return blendVal(JSON.parse(JSON.stringify(a)), b, t); }
