// The Last Railway: procedural WebAudio engine.
// Everything is synthesised at runtime: no samples, no libraries, no network.
//
// Usage:
//   const audio = new AudioEngine();
//   window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
//   every frame: audio.update(dt, state);
//   audio.music('warm_theme', 3); audio.sfx('door_open'); ...
//
// Design notes
// - All continuous parameter changes use setTargetAtTime (exponential smoothing in audio time),
//   so fades are independent of frame rate and never click.
// - Rhythmic things (wheels, rain drops, music) are scheduled ahead on the audio clock with a short
//   lookahead. If the clock jumps (tab hidden, long frame, pause) schedulers resynchronise and drop
//   the backlog instead of firing it all at once.
// - 1 world px ~ 6 cm, so RAIL_PX (300 px ~ 18 m) is the distance between rail joints.

const RAIL_PX = 300;
const LOOKAHEAD = 0.12;      // seconds scheduled ahead for wheels / drops
const MUSIC_LOOKAHEAD = 0.4; // seconds scheduled ahead for music
const TAU = 0.08;            // default smoothing time constant (s)

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v || 0);
const lerp = (a, b, t) => a + (b - a) * t;
const elerp = (a, b, t) => a * Math.pow(b / a, t); // exponential interpolation (frequencies)
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

// ---------------------------------------------------------------------------------------------
// Music cue definitions. Event fields: b = beat, i = instrument (piano|pad|organ|bell|bass),
// n = midi note or chord array, d = duration in beats, v = velocity, p = probability (default 1),
// alt = list of alternative n values (one is chosen at random per loop).
// The warm motif (D major): F#-E-D-A | G-F#-E ... then F#-E-D-B | A-G-E-D (resolution).
// ---------------------------------------------------------------------------------------------
const MOTIF_A = [[0, 66, 1.5], [1.5, 64, 0.5], [2, 62, 1], [3, 69, 1], [4, 67, 1.5], [5.5, 66, 0.5], [6, 64, 2]];
const MOTIF_B_HEAD = [[0, 66, 1.5], [1.5, 64, 0.5], [2, 62, 1], [3, 71, 1], [4, 69, 1], [5, 67, 0.5], [5.5, 64, 0.5]];
const mel = (motif, at, inst, v, transpose = 0) => motif.map(([b, n, d]) => ({ b: at + b, i: inst, n: n + transpose, d, v }));

const CUES = {
  warm_theme: {
    bpm: 70, loop: 32, verb: 0.32, level: 0.9,
    events: [
      // chords (broken, soft)
      { b: 0, i: 'piano', n: [50, 57], d: 4, v: 0.22 }, { b: 0.5, i: 'piano', n: 62, d: 3, v: 0.12 },
      { b: 4, i: 'piano', n: [43, 55], d: 2, v: 0.2 }, { b: 6, i: 'piano', n: [45, 57], d: 2, v: 0.2 },
      { b: 8, i: 'piano', n: [47, 54], d: 4, v: 0.2 }, { b: 8.5, i: 'piano', n: 59, d: 3, v: 0.11 },
      { b: 12, i: 'piano', n: [43, 55], d: 2, v: 0.2 }, { b: 14, i: 'piano', n: [45, 52], d: 2, v: 0.2 },
      { b: 16, i: 'piano', n: [50, 57, 62], d: 6, v: 0.2 },
      ...mel(MOTIF_A, 0, 'piano', 0.42),
      ...mel(MOTIF_B_HEAD, 8, 'piano', 0.4), { b: 14, i: 'piano', n: 62, d: 3, v: 0.38 },
      // quiet rest: a single high echo of the motif tail, then nothing
      { b: 22, i: 'piano', n: 78, d: 1, v: 0.12, p: 0.7 }, { b: 23, i: 'piano', n: 76, d: 2, v: 0.1, p: 0.7 },
    ],
  },
  unease: {
    bpm: 48, loop: 32, verb: 0.45, level: 0.8,
    events: [
      { b: 0, i: 'bass', n: 38, d: 15, v: 0.28 }, { b: 16, i: 'bass', n: 39, d: 15, v: 0.24 },
      { b: 0, i: 'pad', n: [50, 51], d: 12, v: 0.06 },
      { b: 5, i: 'piano', n: [62, 63], d: 3, v: 0.16, p: 0.6 },
      { b: 11, i: 'piano', n: 56, d: 4, v: 0.14, p: 0.5, alt: [56, 68, 44] },
      { b: 19, i: 'bell', n: 87, d: 4, v: 0.05, p: 0.35 },
      { b: 22, i: 'piano', n: [57, 58, 63], d: 4, v: 0.12, p: 0.5 },
      { b: 28, i: 'piano', n: 66, d: 3, v: 0.12, p: 0.4, alt: [66, 64, 61] },
    ],
  },
  cold: {
    bpm: 54, loop: 32, verb: 0.55, level: 0.85,
    events: [
      { b: 0, i: 'pad', n: [40, 47, 54], d: 30, v: 0.07 },
      { b: 2, i: 'bell', n: 83, d: 4, v: 0.1, p: 0.8, alt: [83, 81, 86] },
      { b: 7, i: 'bell', n: 79, d: 4, v: 0.08, p: 0.6, alt: [79, 76, 88] },
      { b: 13, i: 'bell', n: 76, d: 4, v: 0.08, p: 0.7 },
      { b: 18, i: 'bell', n: 86, d: 4, v: 0.07, p: 0.5, alt: [86, 90, 81] },
      { b: 21, i: 'piano', n: 71, d: 3, v: 0.12, p: 0.5 },
      { b: 26, i: 'bell', n: 74, d: 5, v: 0.08, p: 0.6 },
    ],
  },
  discovery: {
    bpm: 82, loop: 16, verb: 0.38, level: 0.85,
    events: [
      { b: 0, i: 'pad', n: [53, 57, 60, 64], d: 15, v: 0.05 },
      { b: 0, i: 'piano', n: 65, d: 2, v: 0.22 }, { b: 0.5, i: 'piano', n: 69, d: 2, v: 0.18 },
      { b: 1, i: 'piano', n: 72, d: 2, v: 0.18 }, { b: 1.5, i: 'piano', n: 76, d: 2, v: 0.2 },
      { b: 2, i: 'piano', n: 71, d: 3, v: 0.22 },
      { b: 8, i: 'piano', n: 67, d: 2, v: 0.2 }, { b: 8.5, i: 'piano', n: 71, d: 2, v: 0.17 },
      { b: 9, i: 'piano', n: 74, d: 2, v: 0.18 }, { b: 9.5, i: 'piano', n: 79, d: 2, v: 0.2 },
      { b: 10, i: 'bell', n: 83, d: 4, v: 0.09 },
      { b: 12, i: 'piano', n: 76, d: 3, v: 0.14, p: 0.6 },
    ],
  },
  concourse: {
    bpm: 54, loop: 32, verb: 0.65, level: 0.75,
    events: [
      { b: 0, i: 'organ', n: [38, 50, 57, 62, 66], d: 7.5, v: 0.08 },
      { b: 8, i: 'organ', n: [35, 47, 54, 59, 62], d: 7.5, v: 0.075 },
      { b: 16, i: 'organ', n: [31, 43, 55, 59, 62], d: 7.5, v: 0.075 },
      { b: 24, i: 'organ', n: [33, 45, 57, 61, 64], d: 7.5, v: 0.075 },
      // the motif head, augmented and distant
      { b: 2, i: 'bell', n: 78, d: 6, v: 0.07 }, { b: 8, i: 'bell', n: 76, d: 2, v: 0.06 },
      { b: 10, i: 'bell', n: 74, d: 6, v: 0.06 }, { b: 18, i: 'bell', n: 81, d: 6, v: 0.05, p: 0.7 },
      { b: 26, i: 'bell', n: 79, d: 4, v: 0.05, p: 0.6 },
    ],
  },
  farewell: {
    bpm: 56, loop: 32, verb: 0.4, level: 0.85,
    events: [
      { b: 0, i: 'pad', n: [47, 54, 62], d: 7.5, v: 0.05 }, { b: 8, i: 'pad', n: [40, 55, 59], d: 7.5, v: 0.05 },
      { b: 0, i: 'piano', n: [35, 47], d: 4, v: 0.2 }, { b: 4, i: 'piano', n: [43, 50], d: 4, v: 0.18 },
      { b: 8, i: 'piano', n: [40, 47], d: 4, v: 0.18 }, { b: 12, i: 'piano', n: [42, 49], d: 4, v: 0.18 },
      ...mel(MOTIF_A, 0, 'piano', 0.34),
      { b: 9, i: 'piano', n: 62, d: 1.5, v: 0.28 }, { b: 10.5, i: 'piano', n: 61, d: 0.5, v: 0.24 },
      { b: 11, i: 'piano', n: 59, d: 4, v: 0.28 },
      { b: 16, i: 'piano', n: [35, 42, 50], d: 6, v: 0.16 },
      // second half: the room stays warm (no dead air before the loop), G, then F#7 leading home to B minor
      { b: 16, i: 'pad', n: [47, 54, 62], d: 7.5, v: 0.045 }, { b: 24, i: 'pad', n: [43, 50, 59], d: 3.5, v: 0.04 },
      { b: 28, i: 'pad', n: [42, 49, 58], d: 3.5, v: 0.04 },
      { b: 24, i: 'piano', n: [31, 43], d: 4, v: 0.12 }, { b: 28, i: 'piano', n: [30, 42], d: 4, v: 0.12 },
      { b: 24, i: 'piano', n: 66, d: 2, v: 0.12, p: 0.6 }, { b: 26, i: 'piano', n: 64, d: 4, v: 0.1, p: 0.6 },
    ],
  },
  reunion: {
    bpm: 66, loop: 40, verb: 0.36, level: 0.95,
    events: [
      { b: 0, i: 'pad', n: [50, 57, 62, 66], d: 7.5, v: 0.05 }, { b: 8, i: 'pad', n: [47, 54, 59, 62], d: 7.5, v: 0.05 },
      { b: 16, i: 'pad', n: [43, 55, 59, 62], d: 3.5, v: 0.05 }, { b: 20, i: 'pad', n: [45, 52, 57, 61], d: 3.5, v: 0.05 },
      { b: 24, i: 'pad', n: [50, 57, 62, 66, 69], d: 14, v: 0.055 }, // rings on into the next loop's D
      { b: 0, i: 'bass', n: 38, d: 3.5, v: 0.2 }, { b: 4, i: 'bass', n: 43, d: 1.8, v: 0.18 }, { b: 6, i: 'bass', n: 45, d: 1.8, v: 0.18 },
      { b: 8, i: 'bass', n: 35, d: 3.5, v: 0.18 }, { b: 12, i: 'bass', n: 43, d: 1.8, v: 0.18 }, { b: 14, i: 'bass', n: 45, d: 1.8, v: 0.18 },
      { b: 16, i: 'bass', n: 43, d: 3.5, v: 0.18 }, { b: 20, i: 'bass', n: 45, d: 3.5, v: 0.18 }, { b: 24, i: 'bass', n: 38, d: 10, v: 0.18 },
      ...mel(MOTIF_A, 0, 'piano', 0.42),
      ...mel(MOTIF_B_HEAD, 8, 'piano', 0.42), { b: 14, i: 'piano', n: 62, d: 2, v: 0.4 },
      // the cadence the theme always wanted: G - Asus4 - A - D. It lands gently: the melody steps
      // down E-D onto the tonic rather than leaping, softer than what came before, then settles.
      { b: 16, i: 'piano', n: [55, 59, 67], d: 4, v: 0.26 }, { b: 18, i: 'piano', n: 71, d: 2, v: 0.3 },
      { b: 20, i: 'piano', n: [57, 62, 64], d: 2, v: 0.24 }, { b: 22, i: 'piano', n: [57, 61, 64], d: 2, v: 0.22 },
      { b: 22, i: 'piano', n: 69, d: 1, v: 0.28 }, { b: 23, i: 'piano', n: 76, d: 1, v: 0.26 },
      { b: 24, i: 'piano', n: [50, 57, 62, 66], d: 8, v: 0.24 }, { b: 24, i: 'piano', n: 74, d: 6, v: 0.3 },
      { b: 24.02, i: 'bell', n: 86, d: 6, v: 0.04 },
      { b: 28, i: 'piano', n: 69, d: 2, v: 0.15 }, { b: 30, i: 'piano', n: 66, d: 2, v: 0.13 },
      { b: 32, i: 'piano', n: 62, d: 6, v: 0.11 }, { b: 32, i: 'piano', n: [38, 45], d: 6, v: 0.08 },
    ],
  },
  still_dreaming: {
    bpm: 58, loop: 32, verb: 0.55, level: 0.85, detune: 9,
    events: [
      { b: 0, i: 'pad', n: [43, 55, 59, 66], d: 7.5, v: 0.045 }, { b: 8, i: 'pad', n: [40, 55, 59, 62, 66], d: 7.5, v: 0.045 },
      { b: 16, i: 'pad', n: [45, 52, 57, 59, 64], d: 15.5, v: 0.045 }, // held over the loop point
      ...mel(MOTIF_A, 0, 'piano', 0.34),
      ...mel(MOTIF_B_HEAD, 8, 'piano', 0.32),
      // the resolution never comes: the last note lands somewhere else, held over a suspended chord
      { b: 14, i: 'piano', n: 64, d: 6, v: 0.3, alt: [64, 71, 73, 66] }, // E, B, C#, F#: never D, never the root
      { b: 22, i: 'bell', n: 76, d: 6, v: 0.04, p: 0.6, alt: [76, 83, 81] },
    ],
  },
};
export const MUSIC_CUES = ['none', ...Object.keys(CUES)];
export const SFX_IDS = ['footstep', 'door_open', 'door_close', 'door_locked', 'relay_click', 'switch', 'lever', 'breaker',
  'points_turn', 'signal_chime', 'phone_vibrate', 'phone_call_end', 'pickup', 'inspect', 'item_insert', 'heater_start',
  'whistle_distant', 'train_horn', 'brakes', 'departure_bell', 'announcement_chime', 'tea_pour', 'ui_move', 'ui_select',
  'ui_back', 'clock_tick', 'radio_tune', 'hug', 'knock'];
export const SURFACES = ['wood', 'metal', 'stone', 'snow', 'gravel'];

// ---------------------------------------------------------------------------------------------
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.vol = { master: 0.8, music: 0.7, sfx: 0.8, ambience: 0.7 };
    this.state = { trainSpeed: 0, inside: 0, rain: 0, snow: 0, wind: 0, tunnel: 0, liminal: 0, heaterHum: 0, radioStatic: 0, crowd: 0, paused: false };
    this.wheelMode = 'normal';
    this._pendingCue = null;
    this._cue = null;          // active cue player
    this._oldCues = [];        // fading out
    this._cueId = 'none';
    this._last = new Map();    // AudioParam -> last target (avoid redundant automation)
    this._voices = new Set();  // active murmur beds (for ducking)
    this._phone = null;
    this._tickToggle = false;
    this._wheel = { t: null, seen: 0, phase: 0, queue: [], cycle: 0 };
    this._dropT = null; this._crackleT = null; this._gustT = 0;
    this._crowd = { voices: [], stepT: null, doorT: null };
  }

  get unlocked() { return !!this.ctx && this.ctx.state === 'running'; }

  unlock() {
    if (!this.ctx) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return Promise.resolve(false);
      this.ctx = new AC({ latencyHint: 'interactive' });
      this._build();
      if (this._pendingCue) { const [id, f] = this._pendingCue; this._pendingCue = null; this.music(id, f); }
    }
    return this.ctx.resume().then(() => true, () => false);
  }

  setVolumes(v = {}) {
    for (const k of ['master', 'music', 'sfx', 'ambience']) if (v[k] !== undefined) this.vol[k] = clamp01(v[k]);
    if (!this.ctx) return;
    this._set(this.master.gain, this.vol.master, 0.05);
    this._set(this.musicBus.gain, this.vol.music, 0.05);
    this._set(this.sfxBus.gain, this.vol.sfx, 0.05);
    this._set(this.ambBus.gain, this.vol.ambience, 0.05);
  }

  // Station crowd ambience, 0..1: a murmur of unintelligible voices, footsteps, a door far off.
  // Same as update(dt, { crowd: level }); the level is smoothed, so it can be set every frame.
  crowd(level = 0) { this.state.crowd = clamp01(level); }

  setWheelMode(mode) { if (mode === 'normal' || mode === 'liminal' || mode === 'double') this.wheelMode = mode; }

  // ------------------------------------------------------------------------------------------
  _build() {
    const c = this.ctx;
    this._noiseW = this._makeNoise('white'); this._noiseP = this._makeNoise('pink'); this._noiseB = this._makeNoise('brown');

    // master chain: gain -> gentle compressor -> destination
    this.master = this._gain(this.vol.master);
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.25;
    this.master.connect(comp).connect(c.destination);

    // buses
    this.musicBus = this._gain(this.vol.music); this.musicDuck = this._gain(1); this.musicPause = this._gain(1);
    this.musicBus.connect(this.musicDuck).connect(this.musicPause).connect(this.master);
    this.sfxBus = this._gain(this.vol.sfx); this.sfxBus.connect(this.master);
    this.ambBus = this._gain(this.vol.ambience); this.ambPause = this._gain(1);
    this.ambBus.connect(this.ambPause).connect(this.master);

    // reverbs
    this.musicVerb = this._convolver(3.6, 0.02, 0.5); this.musicVerb.connect(this.musicBus);
    this.sfxVerb = this._convolver(1.5, 0.01, 0.6); this.sfxVerb.connect(this.sfxBus);
    this.hallVerb = this._convolver(4.5, 0.04, 0.45); this.hallVerb.connect(this.ambBus);       // liminal + PA
    this.tunnelVerb = this._convolver(1.9, 0.015, 0.15); this.tunnelVerb.connect(this.ambBus);  // dark, boomy
    this.sfxToHall = this._gain(1); this.sfxToHall.connect(this.hallVerb);

    // exterior weather (muffled when inside)
    this.extLP = c.createBiquadFilter(); this.extLP.type = 'lowpass'; this.extLP.frequency.value = 16000; this.extLP.Q.value = 0.5;
    this.extGain = this._gain(1);
    this.extLP.connect(this.extGain).connect(this.ambBus);

    // rain bed: stereo pink noise, band-limited
    this.rainGain = this._gain(0);
    this._loop(this._noiseP).connect(this._filter('highpass', 500, 0.5)).connect(this._filter('lowpass', 8000, 0.5))
      .connect(this.rainGain).connect(this.extLP);
    // heavier low rain wash
    this.rainLowGain = this._gain(0);
    this._loop(this._noiseB).connect(this._filter('lowpass', 900, 0.4)).connect(this.rainLowGain).connect(this.extLP);
    this.dropBus = this._gain(1); this.dropBus.connect(this.extLP);

    // wind: noise through a wandering bandpass
    this.windBP = this._filter('bandpass', 400, 1.2);
    this.windGain = this._gain(0);
    this._loop(this._noiseP).connect(this.windBP).connect(this.windGain).connect(this.extLP);
    this.windLow = this._gain(0);
    this._loop(this._noiseB).connect(this._filter('lowpass', 220, 0.5)).connect(this.windLow).connect(this.extLP);

    // snow: very soft airy hiss
    this.snowGain = this._gain(0);
    this._loop(this._noiseW).connect(this._filter('highpass', 5000, 0.5)).connect(this.snowGain).connect(this.extLP);

    // train body: rumble + rail hiss + wheels
    this.trainBus = this._gain(1); this.trainBus.connect(this.ambBus);
    this.trainToTunnel = this._gain(0); this.trainBus.connect(this.trainToTunnel).connect(this.tunnelVerb);
    this.trainToHall = this._gain(0); this.trainBus.connect(this.trainToHall).connect(this.hallVerb);
    this.rumbleLP = this._filter('lowpass', 120, 0.7);
    this.rumbleGain = this._gain(0);
    this._loop(this._noiseB).connect(this.rumbleLP).connect(this.rumbleGain).connect(this.trainBus);
    this.hissGain = this._gain(0);
    this._loop(this._noiseW).connect(this._filter('bandpass', 2600, 0.8)).connect(this.hissGain).connect(this.trainBus);
    this.wheelLP = this._filter('lowpass', 6000, 0.6);
    this.wheelGain = this._gain(1);
    this.wheelLP.connect(this.wheelGain).connect(this.trainBus);

    // heater hum (mains hum + fan)
    this.heaterGain = this._gain(0); this.heaterGain.connect(this.ambBus);
    const hlp = this._filter('lowpass', 450, 0.7); hlp.connect(this.heaterGain);
    [[50, 0.6], [100, 0.35], [150, 0.18], [200, 0.06]].forEach(([f, a]) => {
      const o = c.createOscillator(); o.frequency.value = f; const g = this._gain(a); o.connect(g).connect(hlp); o.start();
    });
    const fan = this._gain(0.35); this._loop(this._noiseP).connect(this._filter('lowpass', 700, 0.6)).connect(fan).connect(this.heaterGain);

    // radio static (with slow wobble) + crackles
    this.staticGain = this._gain(0); this.staticGain.connect(this.ambBus);
    const wob = this._gain(1);
    const lfo = c.createOscillator(); lfo.frequency.value = 0.27; const lfoAmt = this._gain(0.35); lfo.connect(lfoAmt).connect(wob.gain); lfo.start();
    this._loop(this._noiseW).connect(this._filter('bandpass', 2400, 0.6)).connect(wob).connect(this.staticGain);
    this.crackleBus = this._gain(0); this.crackleBus.connect(this.ambBus);

    // liminal drone: detuned sines beating slowly, into the hall
    this.limGain = this._gain(0); this.limGain.connect(this.ambBus); this.limGain.connect(this.hallVerb);
    [[45, -4], [45, 5], [52, 3], [57, -6], [64, 7]].forEach(([m, cents], k) => {
      const o = c.createOscillator(); o.type = k < 2 ? 'sine' : 'triangle'; o.frequency.value = mtof(m); o.detune.value = cents;
      const g = this._gain(k < 2 ? 0.5 : 0.12); o.connect(g).connect(this.limGain); o.start();
    });

    // station crowd: murmur voices + footsteps + a far door, all a little dulled, into the hall.
    // A low room-tone wash sits under it so the voices never drop to dead silence between phrases.
    this.crowdGain = this._gain(0); this.crowdGain.connect(this.ambBus);
    this.crowdBus = this._filter('lowpass', 2600, 0.5); this.crowdBus.connect(this.crowdGain);
    const crowdHall = this._gain(0.55); this.crowdGain.connect(crowdHall).connect(this.hallVerb);
    const wash = this._gain(0.16), washBP = this._filter('bandpass', 420, 0.9);
    const washLfo = c.createOscillator(); washLfo.frequency.value = 0.11; const washAmt = this._gain(0.05); washLfo.connect(washAmt).connect(wash.gain); washLfo.start();
    this._loop(this._noiseP).connect(washBP).connect(wash).connect(this.crowdBus);

    this.setVolumes(this.vol);
  }

  // ------------------------------------------------------------------------------------------
  update(dt, s = {}) {
    Object.assign(this.state, s);
    if (!this.ctx) return;
    const st = this.state, c = this.ctx, now = c.currentTime;
    const speed = Math.max(0, Math.min(320, +st.trainSpeed || 0));
    const sp = speed / 320, cruise = Math.min(1, speed / 250);
    const inside = clamp01(st.inside), rain = clamp01(st.rain), snow = clamp01(st.snow), wind = clamp01(st.wind);
    const tunnel = clamp01(st.tunnel), lim = clamp01(st.liminal);
    const paused = !!st.paused;

    // pause: duck ambience completely, music partly. Sfx stay live for menus.
    this._set(this.ambPause.gain, paused ? 0 : 1, paused ? 0.12 : 0.35);
    this._set(this.musicPause.gain, paused ? 0.35 : 1, 0.25);
    this._set(this.musicDuck.gain, this._voices.size ? 0.55 : 1, 0.35);

    // exterior muffling: inside coach -> strong lowpass; snow damps highs; tunnel shuts out weather
    this._set(this.extLP.frequency, elerp(16000, 650, inside) * (1 - 0.45 * snow), 0.15);
    this._set(this.extGain.gain, (1 - 0.5 * inside), 0.15);
    this._set(this.rainGain.gain, 0.22 * Math.pow(rain, 1.3) * (1 - tunnel), 0.4);
    this._set(this.rainLowGain.gain, 0.18 * rain * rain * (1 - tunnel) * (0.5 + 0.5 * inside), 0.4);
    this._set(this.windGain.gain, 0.2 * wind * (1 - 0.85 * tunnel), 0.5);
    this._set(this.windLow.gain, 0.25 * wind * (1 - 0.85 * tunnel), 0.5);
    this._set(this.snowGain.gain, 0.018 * snow * (1 - tunnel), 0.6);
    if (now >= this._gustT) { // gusts: new wandering target every couple of seconds
      this._gustT = now + rnd(1.2, 3.2);
      this.windBP.frequency.setTargetAtTime(rnd(250, 900) * (1 + wind * 0.6), now, rnd(0.5, 1.2));
      this.windBP.Q.setTargetAtTime(rnd(0.8, 2.5), now, 1);
    }

    // train
    this._set(this.rumbleGain.gain, 0.4 * Math.pow(sp, 0.8) * (1 + 0.35 * tunnel) * (1 + 0.25 * inside), 0.25);
    this._set(this.rumbleLP.frequency, 70 + 220 * sp, 0.25);
    this._set(this.hissGain.gain, 0.02 * sp * sp * (1 - 0.7 * inside) * (1 + tunnel), 0.25);
    this._set(this.wheelLP.frequency, elerp(6500, 1800, inside) * (1 - 0.35 * snow), 0.15);
    this._set(this.wheelGain.gain, (1 + 0.5 * tunnel) * (1 - 0.3 * snow), 0.15);
    this._set(this.trainToTunnel.gain, 0.5 * tunnel, 0.2);
    this._set(this.trainToHall.gain, 0.35 * lim, 0.4);

    this._set(this.heaterGain.gain, 0.07 * clamp01(st.heaterHum), 0.3);
    this._set(this.staticGain.gain, 0.07 * clamp01(st.radioStatic), 0.15);
    this._set(this.crackleBus.gain, clamp01(st.radioStatic), 0.15);
    this._set(this.limGain.gain, 0.05 * lim, 0.8);
    this._set(this.sfxToHall.gain, 0.4 * lim, 0.4);
    const crowd = clamp01(st.crowd);
    this._set(this.crowdGain.gain, 0.9 * Math.pow(crowd, 0.7), 0.8);

    // rhythmic schedulers (none run while paused, all resync after a pause / clock jump)
    if (paused) { this._wheel.t = null; this._dropT = null; this._crackleT = null; this._crowd.stepT = null; this._crowd.doorT = null; }
    else {
      this._scheduleWheels(now, speed, cruise);
      this._dropT = this._poisson(this._dropT, now, rain * (1 - tunnel) * 28, (t) => this._drop(t, rain));
      this._crackleT = this._poisson(this._crackleT, now, clamp01(st.radioStatic) * 9, (t) => this._crackle(t));
      const cr = this._crowd;
      cr.stepT = this._poisson(cr.stepT, now, crowd > 0.02 ? 0.6 + crowd * 5 : 0, (t) => this._crowdStep(t, crowd));
      cr.doorT = this._poisson(cr.doorT, now, crowd > 0.02 ? 0.035 + crowd * 0.04 : 0, (t) => this._crowdDoor(t));
    }
    this._crowdVoices(now, crowd);

    // music + voice beds
    if (this._cue) this._cue.schedule(now + MUSIC_LOOKAHEAD);
    for (const v of this._voices) v.schedule(now + 0.6);
    this._oldCues = this._oldCues.filter((q) => {
      if (now < q.endAt) { q.schedule(Math.min(q.endAt, now + MUSIC_LOOKAHEAD)); return true; }
      if (now > q.endAt + 6) { q.out.disconnect(); return false; }
      return true;
    });
  }

  // Poisson-process scheduler: returns the next event time.
  _poisson(next, now, rate, fn) {
    if (rate <= 0.01) return null;
    if (next === null || next < now - 0.25) next = now + Math.random() / rate;
    while (next < now + LOOKAHEAD) { fn(Math.max(now, next)); next += -Math.log(1 - Math.random()) / rate; }
    return next;
  }

  // Four-beat rail rhythm: clack . clack ... clack . KNOCK (joint), driven by train speed.
  _wheelCycleEvents() {
    const w = this._wheel, base = w.cycle, ev = [
      { ph: base + 0.00, k: 0 }, { ph: base + 0.17, k: 0 }, { ph: base + 0.5, k: 0 },
    ];
    const knock = base + 0.67;
    if (this.wheelMode === 'liminal') {
      // the joint knock is missing, or shows up one beat late
      if (Math.random() < 0.55) { /* absent */ } else ev.push({ ph: knock + 0.17, k: 1 });
    } else if (this.wheelMode === 'double') {
      ev.push({ ph: knock, k: 1 }, { ph: knock + 0.13, k: 1 });
    } else ev.push({ ph: knock, k: 1 });
    w.cycle++;
    return ev;
  }

  _scheduleWheels(now, speed, cruise) {
    const w = this._wheel;
    if (speed < 12) { w.t = null; return; }
    const cycleDur = RAIL_PX / speed;
    // (re)start: first run, after a stop/pause, or when the clock jumped since the last update
    if (w.t === null || now - w.seen > 0.25) { w.t = now + 0.03; w.cycle = 0; w.phase = 0; w.queue = this._wheelCycleEvents(); }
    w.seen = now;
    for (let guard = 0; guard < 32; guard++) {
      if (!w.queue.length) w.queue = this._wheelCycleEvents();
      const e = w.queue[0];
      const t = w.t + (e.ph - w.phase) * cycleDur;
      if (t > now + LOOKAHEAD) break;
      w.queue.shift(); w.t = Math.max(t, now); w.phase = e.ph;
      this._clack(w.t, (0.25 + 0.75 * Math.pow(cruise, 0.7)) * rnd(0.88, 1.05), e.k === 1);
    }
  }

  _clack(t, v, knock) {
    const c = this.ctx, out = this._gain(1); out.connect(this.wheelLP);
    if (knock) {
      this._hit(t, { f0: 105, f1: 52, dur: 0.16, v: 0.38 * v, dest: out });
      this._burst(t, { type: 'lowpass', f: 900, q: 0.7, tau: 0.03, dur: 0.12, v: 0.32 * v, dest: out });
      this._burst(t + 0.004, { type: 'bandpass', f: rnd(2200, 2600), q: 9, tau: 0.07, dur: 0.3, v: 0.12 * v, dest: out });
    } else {
      this._hit(t, { f0: 190, f1: 95, dur: 0.06, v: 0.22 * v, dest: out });
      this._burst(t, { type: 'bandpass', f: rnd(1500, 2000), q: 1.4, tau: 0.012, dur: 0.06, v: 0.3 * v, dest: out });
    }
    this._release(out, 0.6);
  }

  _drop(t, rain) {
    const g = this._gain(0), o = this.ctx.createOscillator(), p = this.ctx.createStereoPanner();
    o.frequency.setValueAtTime(rnd(1800, 4200), t); o.frequency.exponentialRampToValueAtTime(rnd(900, 1500), t + 0.03);
    p.pan.value = rnd(-0.9, 0.9);
    const v = rnd(0.01, 0.035) * (0.6 + 0.4 * rain);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.002); g.gain.setTargetAtTime(0, t + 0.002, 0.01);
    o.connect(g).connect(p).connect(this.dropBus); o.start(t); o.stop(t + 0.08);
  }

  // keep 1..6 murmur voices alive depending on the crowd level; each wanders in and out on its own
  _crowdVoices(now, level) {
    const cr = this._crowd, want = level > 0.02 ? Math.round(1 + level * 5) : 0;
    cr.voices = cr.voices.filter((v) => v.alive);
    while (cr.voices.length < want) cr.voices.push(new Murmur(this, 'crowd', now + rnd(0.05, 1.5)));
    while (cr.voices.length > want) cr.voices.pop().stop(now + rnd(0, 1.2));
    for (const v of cr.voices) v.schedule(now + 0.6);
  }

  // one person walking past somewhere in the hall: a short run of soft heel steps
  _crowdStep(t, level) {
    const out = this._gain(rnd(0.12, 0.3) * (0.7 + 0.3 * level)), pan = this.ctx.createStereoPanner();
    pan.pan.value = rnd(-0.85, 0.85);
    out.connect(this._filter('lowpass', rnd(1800, 3200), 0.6)).connect(pan).connect(this.crowdBus);
    const surface = Math.random() < 0.8 ? 'stone' : 'wood', n = 2 + ((Math.random() * 4) | 0), gap = rnd(0.42, 0.6);
    for (let k = 0; k < n; k++) SFX.footstep(this, t + k * gap * rnd(0.95, 1.05), out, { surface });
    this._release(out, n * gap + 1, t);
  }

  // a heavy door somewhere far across the concourse
  _crowdDoor(t) {
    const out = this._gain(rnd(0.1, 0.18)), pan = this.ctx.createStereoPanner(), send = this._gain(1.2);
    pan.pan.value = rnd(-0.7, 0.7);
    out.connect(this._filter('lowpass', 700, 0.6)).connect(pan).connect(this.crowdBus);
    out.connect(send).connect(this.hallVerb);
    SFX.door_close(this, t, out);
    this._release(out, 4, t);
  }

  _crackle(t) {
    this._burst(t, { type: 'highpass', f: rnd(1500, 4000), q: 0.7, tau: rnd(0.002, 0.008), dur: 0.03, v: rnd(0.03, 0.09), dest: this.crackleBus });
  }

  // ------------------------------------------------------------------------------------------
  // Music
  music(cueId = 'none', fadeSec = 2) {
    if (!this.ctx) { this._pendingCue = [cueId, fadeSec]; return; }
    if (cueId === this._cueId) return;
    const c = this.ctx, now = c.currentTime, fade = Math.max(0.05, +fadeSec || 0);
    if (this._cue) {
      const q = this._cue;
      q.out.gain.cancelScheduledValues(now);
      q.out.gain.setValueAtTime(q.out.gain.value, now);
      q.out.gain.linearRampToValueAtTime(0, now + fade);
      q.endAt = now + fade; this._oldCues.push(q);
    }
    this._cue = null; this._cueId = cueId;
    const def = CUES[cueId];
    if (!def) return;
    const q = new CuePlayer(this, def, now + 0.08);
    q.out.gain.setValueAtTime(0, now);
    q.out.gain.linearRampToValueAtTime(def.level, now + fade);
    this._cue = q;
    q.schedule(now + MUSIC_LOOKAHEAD);
  }

  // instrument voices (scheduled at audio time t, routed to dest)
  _piano(t, m, d, v, dest, detune = 0) {
    const c = this.ctx, f = mtof(m), out = this._gain(0);
    const lp = this._filter('lowpass', Math.min(12000, f * (4 + 10 * v)), 0.5);
    out.connect(lp).connect(dest);
    const decay = 1.4 * Math.pow(261 / f, 0.35);
    const end = t + d + 1.2;
    [[1, 1], [2.002, 0.42], [3.006, 0.18], [4.02, 0.07], [5.04, 0.03]].forEach(([r, a], k) => {
      const o = c.createOscillator(); o.frequency.value = f * r; o.detune.value = detune + (k ? rnd(-2, 2) : 0);
      const g = this._gain(0);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 0.004);
      g.gain.setTargetAtTime(a * 0.35, t + 0.004, decay * 0.12 / r); // fast initial drop
      g.gain.setTargetAtTime(0, t + 0.15, decay / Math.sqrt(r));
      o.connect(g).connect(out); o.start(t); o.stop(end);
    });
    out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(v * 0.5, t + 0.003);
    out.gain.setValueAtTime(v * 0.5, t + d); out.gain.setTargetAtTime(0, t + d, 0.18); // damper
    this._burst(t, { type: 'bandpass', f: Math.min(9000, f * 6), q: 1, tau: 0.006, dur: 0.03, v: v * 0.08, dest: out });
    this._release(out, d + 1.4, t);
  }

  _pad(t, notes, d, v, dest, { bright = false, detune = 0 } = {}) {
    const c = this.ctx, out = this._gain(0), dur = Math.max(1, d);
    const lp = this._filter('lowpass', bright ? 2400 : 1100, 0.6); out.connect(lp).connect(dest);
    const atk = Math.min(1.6, dur * 0.4), rel = bright ? 2.4 : 1.8;
    out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(v, t + atk);
    out.gain.setValueAtTime(v, t + dur); out.gain.linearRampToValueAtTime(0, t + dur + rel);
    for (const m of notes) for (const cents of [-6, 6]) {
      const o = c.createOscillator(); o.type = bright ? 'sawtooth' : 'triangle';
      o.frequency.value = mtof(m); o.detune.value = cents + detune + rnd(-2, 2);
      const g = this._gain(bright ? 0.18 : 0.35); o.connect(g).connect(out); o.start(t); o.stop(t + dur + rel + 0.1);
    }
    this._release(out, dur + rel + 0.3, t);
  }

  _bell(t, m, v, dest, decay = 2.2) {
    const c = this.ctx, f = typeof m === 'number' && m < 140 ? mtof(m) : m, out = this._gain(1); out.connect(dest);
    [[1, 1], [2.0, 0.45], [2.76, 0.3], [5.4, 0.12], [8.93, 0.05]].forEach(([r, a]) => {
      const o = c.createOscillator(); o.frequency.value = f * r; const g = this._gain(0);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a * v, t + 0.003); g.gain.setTargetAtTime(0, t + 0.003, decay / (r * 0.9 + 0.1) * 0.4);
      o.connect(g).connect(out); o.start(t); o.stop(t + decay * 2.5);
    });
    this._release(out, decay * 2.6, t);
  }

  _bass(t, m, d, v, dest) {
    const c = this.ctx, f = mtof(m), out = this._gain(0), lp = this._filter('lowpass', 500, 0.7);
    out.connect(lp).connect(dest);
    out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(v, t + 0.05);
    out.gain.setTargetAtTime(v * 0.6, t + 0.05, 0.8); out.gain.setTargetAtTime(0, t + d, 0.35);
    [['sine', 1, 1], ['triangle', 2, 0.25]].forEach(([type, r, a]) => {
      const o = c.createOscillator(); o.type = type; o.frequency.value = f * r; const g = this._gain(a);
      o.connect(g).connect(out); o.start(t); o.stop(t + d + 2);
    });
    this._release(out, d + 2.2, t);
  }

  // ------------------------------------------------------------------------------------------
  // SFX
  sfx(id, opts = {}) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const fn = SFX[id];
    if (!fn) { console.warn('[audio] unknown sfx', id); return; }
    const c = this.ctx, t = c.currentTime + 0.005;
    const out = this._gain(clamp01(opts.volume ?? 1)), pan = c.createStereoPanner();
    pan.pan.value = Math.max(-1, Math.min(1, opts.pan || 0));
    out.connect(pan).connect(this.sfxBus);
    const room = this._gain(opts.reverb ?? 0.18); out.connect(room).connect(this.sfxVerb); out.connect(this.sfxToHall);
    const len = fn(this, t, out, opts, room) || 1;
    this._release(out, len + 2, t);
  }

  // ------------------------------------------------------------------------------------------
  // Voice beds (no intelligible speech: formant-shaped murmur with syllable rhythm)
  announcement(durationSec = 5) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.01, dur = Math.max(1, +durationSec || 5);
    this.sfx('announcement_chime');
    const v = new Murmur(this, 'pa', t + 1.5);
    v.schedule(t + 1.5 + dur); v.stop(t + 1.5 + dur);
  }

  phoneVoice(on, filter = 'phone') {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this._phone && (!on || this._phone.kind !== filter)) { this._phone.stop(now); this._phone = null; }
    if (on && !this._phone) { this._phone = new Murmur(this, filter === 'radio' ? 'radio' : 'phone', now + 0.05); this._phone.schedule(now + 0.6); }
  }

  // ------------------------------------------------------------------------------------------
  // helpers
  _set(param, value, tau = TAU) {
    const last = this._last.get(param);
    if (last !== undefined && Math.abs(last - value) < 1e-4) return;
    this._last.set(param, value);
    param.setTargetAtTime(value, this.ctx.currentTime, tau);
  }
  _gain(v = 1) { const g = this.ctx.createGain(); g.gain.value = v; return g; }
  _filter(type, f, q = 0.7) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  _loop(buf) {
    const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = true;
    s.start(this.ctx.currentTime, Math.random() * buf.duration); return s;
  }
  // disconnect a one-shot output node after it has finished ringing
  _release(node, after, t = this.ctx.currentTime) {
    const ms = Math.max(0, (t - this.ctx.currentTime + after) * 1000);
    setTimeout(() => { try { node.disconnect(); } catch (e) { /* already gone */ } }, ms + 50);
  }
  _makeNoise(kind) {
    const c = this.ctx, len = c.sampleRate * 4, xf = 4096, buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const raw = new Float32Array(len + xf), d = buf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
      for (let i = 0; i < len + xf; i++) {
        const w = Math.random() * 2 - 1;
        if (kind === 'white') raw[i] = w * 0.5;
        else if (kind === 'pink') {
          b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
          b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
          raw[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
        } else { last = (last + 0.02 * w) / 1.02; raw[i] = last * 3.5; }
      }
      // seamless loop: the head is crossfaded with the samples that follow the tail
      for (let i = 0; i < len; i++) d[i] = raw[i];
      for (let i = 0; i < xf; i++) { const a = i / xf; d[i] = raw[i] * a + raw[len + i] * (1 - a); }
    }
    return buf;
  }
  _convolver(seconds, predelay, brightness) {
    const c = this.ctx, sr = c.sampleRate, len = Math.floor(sr * (seconds + predelay)), buf = c.createBuffer(2, len, sr);
    const pre = Math.floor(predelay * sr), k = 1 - brightness * 0.9; // one-pole lowpass amount
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch); let lp = 0;
      for (let i = pre; i < len; i++) {
        const x = (i - pre) / (len - pre);
        lp = lp + (1 - k) * ((Math.random() * 2 - 1) - lp);
        // darker as it decays
        d[i] = lp * Math.pow(1 - x, 2.2) * Math.exp(-x * 3);
      }
    }
    const conv = c.createConvolver(); conv.buffer = buf; return conv;
  }
  // short noise burst through a filter with exponential decay
  _burst(t, { type = 'bandpass', f = 1000, f1 = null, q = 1, tau = 0.03, dur = 0.2, v = 0.3, atk = 0.002, dest, noise = 'white', hold = 0 }) {
    const c = this.ctx, src = c.createBufferSource(), buf = noise === 'pink' ? this._noiseP : noise === 'brown' ? this._noiseB : this._noiseW;
    src.buffer = buf;
    const fl = this._filter(type, f, q), g = this._gain(0);
    if (f1) { fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(f1, t + dur); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + atk);
    if (hold) g.gain.setValueAtTime(v, t + atk + hold);
    g.gain.setTargetAtTime(0, t + atk + hold, tau);
    src.connect(fl).connect(g).connect(dest);
    src.start(t, Math.random() * Math.max(0, buf.duration - dur - hold - 0.5)); src.stop(t + atk + hold + Math.max(dur, tau * 7));
    return g;
  }
  // pitched thump with a downward glide
  _hit(t, { f0 = 120, f1 = 60, dur = 0.1, v = 0.4, type = 'sine', dest }) {
    const o = this.ctx.createOscillator(), g = this._gain(0);
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.002); g.gain.setTargetAtTime(0, t + 0.002, dur / 3);
    o.connect(g).connect(dest); o.start(t); o.stop(t + dur * 2 + 0.05);
  }
  // sustained tone with attack/release
  _tone(t, { f = 440, f1 = null, dur = 0.2, v = 0.2, type = 'sine', atk = 0.005, rel = 0.03, dest, vib = 0, vibRate = 6 }) {
    const c = this.ctx, o = c.createOscillator(), g = this._gain(0);
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    if (vib) { const l = c.createOscillator(), la = this._gain(vib); l.frequency.value = vibRate; l.connect(la).connect(o.frequency); l.start(t); l.stop(t + dur + rel * 6); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + atk);
    g.gain.setValueAtTime(v, t + Math.max(atk, dur)); g.gain.setTargetAtTime(0, t + Math.max(atk, dur), rel);
    o.connect(g).connect(dest); o.start(t); o.stop(t + dur + rel * 8);
    return o;
  }
}

// ---------------------------------------------------------------------------------------------
class CuePlayer {
  constructor(engine, def, start) {
    this.e = engine; this.def = def; this.spb = 60 / def.bpm;
    this.events = [...def.events].sort((a, b) => a.b - b.b);
    this.loopStart = start; this.idx = 0; this.endAt = Infinity;
    this.out = engine._gain(0); this.out.connect(engine.musicBus);
    const send = engine._gain(def.verb); this.out.connect(send).connect(engine.musicVerb);
    this.choice = new Map();
  }
  schedule(until) {
    const now = this.e.ctx.currentTime;
    for (let guard = 0; guard < 256; guard++) {
      if (this.idx >= this.events.length) { this.idx = 0; this.loopStart += this.def.loop * this.spb; this.choice.clear(); }
      const ev = this.events[this.idx], t = this.loopStart + ev.b * this.spb;
      if (t > until) return;
      this.idx++;
      if (t < now - 0.05) continue; // clock jumped: skip the backlog rather than firing it all
      if (ev.p !== undefined && Math.random() > ev.p) continue;
      const n = ev.alt ? pick(ev.alt) : ev.n;
      this.play(Math.max(t, now) + rnd(0, 0.012), ev, n);
    }
  }
  play(t, ev, n) {
    const e = this.e, d = ev.d * this.spb, v = ev.v * rnd(0.9, 1.05), det = this.def.detune ? rnd(-this.def.detune, this.def.detune) : 0;
    const notes = Array.isArray(n) ? n : [n];
    switch (ev.i) {
      case 'piano': notes.forEach((m, k) => e._piano(t + k * 0.012, m, d, v / Math.sqrt(notes.length), this.out, det)); break;
      case 'pad': e._pad(t, notes, d, v, this.out, { detune: det }); break;
      case 'organ': e._pad(t, notes, d, v, this.out, { bright: true }); break;
      case 'bell': notes.forEach((m) => e._bell(t, m, v, this.out, 2.6)); break;
      case 'bass': notes.forEach((m) => e._bass(t, m, d, v, this.out)); break;
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Murmur: unintelligible voice-like bed. A buzzy glottal source + noise, shaped by three wandering
// formant filters and a syllable-rate amplitude envelope, then band-limited for PA / phone / radio.
// kind 'crowd' is one far-off voice in a station crowd: dull, panned, in and out, and it does not
// duck the music (it is ambience, not dialogue).
class Murmur {
  constructor(engine, kind, start) {
    const e = engine, c = e.ctx; this.e = e; this.kind = kind; this.t = start; this.alive = true;
    const crowd = kind === 'crowd', radio = kind === 'radio';
    this.f0 = kind === 'pa' ? rnd(105, 135) : crowd ? rnd(95, 230) : rnd(110, 210);
    this.src = c.createOscillator(); this.src.type = 'sawtooth'; this.src.frequency.value = this.f0;
    this.noise = c.createBufferSource(); this.noise.buffer = e._noiseW; this.noise.loop = true;
    const nG = e._gain(0.25), mix = e._gain(1);
    this.src.connect(mix); this.noise.connect(nG).connect(mix);
    this.syl = e._gain(0);
    this.formants = [[600, 6], [1300, 8], [2600, 10]].map(([f, q], k) => {
      const b = e._filter('bandpass', f, q), g = e._gain([1, 0.6, 0.25][k]); mix.connect(b).connect(g).connect(this.syl); return b;
    });
    this.out = e._gain(0);
    if (crowd) {
      const hp = e._filter('highpass', 140, 0.7), lp = e._filter('lowpass', 1700, 0.6), pan = c.createStereoPanner();
      pan.pan.value = rnd(-0.8, 0.8);
      this.syl.connect(hp).connect(lp).connect(this.out);
      this.out.connect(pan).connect(e.crowdBus);
    } else if (radio) {
      // a small receiver: a narrow, resonant band (two-pole on each side), a honky mid peak,
      // a hard-clipped speaker, slow fading (shortwave), hiss and crackle on top
      const hp1 = e._filter('highpass', 620, 0.9), hp2 = e._filter('highpass', 620, 0.9);
      const lp1 = e._filter('lowpass', 2050, 1.4), lp2 = e._filter('lowpass', 2050, 0.8);
      const peak = e._filter('peaking', 1150, 1.6); peak.gain.value = 8;
      const sh = c.createWaveShaper(), curve = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; curve[i] = Math.tanh(7 * x) / Math.tanh(7); }
      sh.curve = curve;
      const fade = e._gain(0.8);
      this.lfos = [[0.31, 0.16], [0.07, 0.12], [8.5, 0.05]].map(([f, a]) => {
        const l = c.createOscillator(); l.frequency.value = f * rnd(0.85, 1.15); const la = e._gain(a); l.connect(la).connect(fade.gain); l.start(start); return l;
      });
      this.syl.connect(hp1).connect(hp2).connect(peak).connect(sh).connect(lp1).connect(lp2).connect(fade).connect(this.out);
      const st = e._gain(0.035); const s = e._loop(e._noiseW);
      s.connect(e._filter('bandpass', 1500, 0.9)).connect(st).connect(this.out); this.extra = s;
      this.crackT = start;
    } else {
      const hp = e._filter('highpass', kind === 'pa' ? 260 : 450, 0.7);
      const lp = e._filter('lowpass', kind === 'pa' ? 3600 : 3200, 0.7);
      const peak = e._filter('peaking', 1800, 1); peak.gain.value = 5;
      this.syl.connect(hp).connect(peak).connect(lp);
      if (kind === 'phone') { // small-speaker grit
        const sh = c.createWaveShaper(), curve = new Float32Array(1024);
        for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; curve[i] = Math.tanh(2.5 * x) / Math.tanh(2.5); }
        sh.curve = curve; lp.connect(sh).connect(this.out);
      } else lp.connect(this.out);
    }
    const level = kind === 'pa' ? 0.32 : crowd ? rnd(0.1, 0.2) : radio ? 0.12 : 0.28; // the clipped radio is dense: lower gain, same loudness
    this.out.gain.setValueAtTime(0, start); this.out.gain.linearRampToValueAtTime(level, start + (crowd ? 1.5 : 0.12));
    if (!crowd) this.out.connect(e.sfxBus);
    if (kind === 'pa') { // station acoustics: hall + a late slap echo
      const send = e._gain(0.9); this.out.connect(send).connect(e.hallVerb);
      const dl = c.createDelay(1); dl.delayTime.value = 0.23; const dg = e._gain(0.22); this.out.connect(dl).connect(dg).connect(e.sfxBus);
    }
    this.src.start(start); this.noise.start(start, Math.random() * 3);
    if (!crowd) e._voices.add(this);
  }
  schedule(until) {
    if (!this.alive) return;
    const c = this.e.ctx, now = c.currentTime;
    if (this.t < now - 0.25) this.t = now;
    while (this.t < until) {
      const t = this.t;
      // phrase gap now and then (a crowd voice pauses longer: people listen, too)
      if (this.kind === 'crowd' ? Math.random() < 0.1 : Math.random() < 0.09) { this.t += this.kind === 'crowd' ? rnd(0.4, 3) : rnd(0.35, 0.8); continue; }
      const d = rnd(0.09, 0.24), peak = rnd(0.5, 1);
      this.syl.gain.setValueAtTime(0.0, t);
      this.syl.gain.linearRampToValueAtTime(peak, t + d * 0.3);
      this.syl.gain.linearRampToValueAtTime(peak * 0.7, t + d * 0.7);
      this.syl.gain.linearRampToValueAtTime(0.0, t + d);
      const vowel = pick([[700, 1200], [400, 2000], [300, 2300], [500, 900], [600, 1700]]);
      this.formants[0].frequency.setTargetAtTime(vowel[0] * rnd(0.9, 1.1), t, 0.025);
      this.formants[1].frequency.setTargetAtTime(vowel[1] * rnd(0.9, 1.1), t, 0.03);
      this.src.frequency.setTargetAtTime(this.f0 * rnd(0.88, 1.15), t, 0.05);
      this.t += d + (Math.random() < 0.3 ? rnd(0.02, 0.08) : 0.005);
    }
    // radio: crackle and the odd dropout, scheduled on the same horizon
    if (this.kind === 'radio') {
      if (this.crackT < now - 0.25) this.crackT = now;
      while (this.crackT < until) {
        const t = this.crackT;
        this.e._burst(t, { type: 'highpass', f: rnd(1200, 3500), q: 0.7, tau: rnd(0.002, 0.007), dur: 0.03, v: rnd(0.04, 0.14), dest: this.out });
        if (Math.random() < 0.12) { // a short fizz: a few crackles packed together
          for (let k = 1; k < 5; k++) this.e._burst(t + k * rnd(0.008, 0.02), { type: 'bandpass', f: rnd(1500, 3000), q: 1, tau: 0.004, dur: 0.02, v: rnd(0.03, 0.08), dest: this.out });
        }
        this.crackT += -Math.log(1 - Math.random()) / 7;
      }
    }
  }
  stop(at) {
    const e = this.e, c = e.ctx, t = Math.max(at, c.currentTime);
    this.alive = false;
    const ms = (t - c.currentTime) * 1000;
    setTimeout(() => e._voices.delete(this), ms);
    this.out.gain.setValueAtTime(this.out.gain.value, c.currentTime);
    const tail = this.kind === 'crowd' ? 0.5 : 0.06, end = t + tail * 10;
    this.out.gain.setTargetAtTime(0, t, tail);
    this.syl.gain.cancelScheduledValues(t + tail * 5);
    this.src.stop(end); this.noise.stop(end); if (this.extra) this.extra.stop(end);
    if (this.lfos) this.lfos.forEach((l) => l.stop(end));
    e._release(this.out, 5, t);
  }
}

// ---------------------------------------------------------------------------------------------
// SFX recipes: (engine, t, out, opts, roomSend) => length in seconds.
const SFX = {
  footstep(e, t, o, opts) {
    const s = SURFACES.includes(opts.surface) ? opts.surface : 'wood', v = rnd(0.8, 1);
    switch (s) {
      case 'wood':
        e._hit(t, { f0: 120, f1: 70, dur: 0.08, v: 0.35 * v, dest: o });
        e._burst(t, { type: 'bandpass', f: rnd(300, 420), q: 1.5, tau: 0.025, dur: 0.1, v: 0.5 * v, dest: o });
        e._burst(t + 0.01, { type: 'bandpass', f: 1900, q: 2, tau: 0.008, dur: 0.04, v: 0.1 * v, dest: o }); break;
      case 'metal':
        e._hit(t, { f0: 95, f1: 60, dur: 0.06, v: 0.28 * v, dest: o });
        e._burst(t, { type: 'bandpass', f: rnd(2400, 2900), q: 14, tau: 0.06, dur: 0.3, v: 0.35 * v, dest: o });
        e._burst(t, { type: 'bandpass', f: rnd(3900, 4400), q: 16, tau: 0.045, dur: 0.25, v: 0.2 * v, dest: o });
        e._burst(t, { type: 'highpass', f: 3000, q: 0.7, tau: 0.004, dur: 0.02, v: 0.15 * v, dest: o }); break;
      case 'stone':
        e._hit(t, { f0: 130, f1: 80, dur: 0.05, v: 0.25 * v, dest: o });
        e._burst(t, { type: 'highpass', f: 1300, q: 0.7, tau: 0.012, dur: 0.05, v: 0.3 * v, dest: o });
        e._burst(t + 0.012, { type: 'bandpass', f: 3500, q: 1, tau: 0.006, dur: 0.03, v: 0.08 * v, dest: o }); break;
      case 'snow':
        e._burst(t, { type: 'lowpass', f: 700, q: 0.7, tau: 0.05, dur: 0.15, v: 0.5 * v, atk: 0.02, dest: o, noise: 'pink' });
        for (let k = 0; k < 7; k++) e._burst(t + 0.01 + k * rnd(0.012, 0.022), { type: 'bandpass', f: rnd(2200, 4500), q: 1.2, tau: 0.007, dur: 0.03, v: rnd(0.14, 0.3) * v, dest: o });
        return 0.4;
      case 'gravel':
        e._hit(t, { f0: 110, f1: 70, dur: 0.05, v: 0.2 * v, dest: o });
        for (let k = 0; k < 9; k++) e._burst(t + k * rnd(0.006, 0.014), { type: 'bandpass', f: rnd(1400, 3600), q: 2.2, tau: 0.006, dur: 0.03, v: rnd(0.1, 0.24) * v, dest: o });
        return 0.4;
    }
    return 0.5;
  },
  door_open(e, t, o) {
    e._burst(t, { type: 'bandpass', f: 3000, q: 3, tau: 0.008, dur: 0.03, v: 0.3, dest: o });
    e._burst(t + 0.03, { type: 'bandpass', f: 2200, q: 3, tau: 0.01, dur: 0.03, v: 0.2, dest: o });
    // hinge creak: buzzy saw with wavering pitch through two resonances
    const c = e.ctx, osc = c.createOscillator(), g = e._gain(0); osc.type = 'sawtooth';
    const T = t + 0.08, D = 0.75;
    const curve = new Float32Array(32); for (let i = 0; i < 32; i++) curve[i] = 55 + 35 * Math.sin(i * 0.5) * Math.random() + i * 1.5;
    osc.frequency.setValueCurveAtTime(curve, T, D);
    const b1 = e._filter('bandpass', 950, 7), b2 = e._filter('bandpass', 1750, 7);
    osc.connect(b1).connect(g); osc.connect(b2).connect(g); g.connect(o);
    g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(0.22, T + 0.12); g.gain.setValueAtTime(0.18, T + D - 0.15); g.gain.linearRampToValueAtTime(0, T + D);
    osc.start(T); osc.stop(T + D + 0.05);
    e._burst(T, { type: 'lowpass', f: 450, q: 0.7, atk: 0.2, tau: 0.2, dur: 0.6, v: 0.18, dest: o, noise: 'pink' });
    return 1.2;
  },
  door_close(e, t, o) {
    e._burst(t, { type: 'lowpass', f: 400, q: 0.7, atk: 0.12, tau: 0.03, dur: 0.15, v: 0.14, dest: o, noise: 'pink' });
    const T = t + 0.14;
    e._hit(T, { f0: 75, f1: 42, dur: 0.25, v: 0.7, dest: o });
    e._burst(T, { type: 'lowpass', f: 320, q: 0.8, tau: 0.06, dur: 0.25, v: 0.5, dest: o });
    e._burst(T + 0.03, { type: 'bandpass', f: 2800, q: 3, tau: 0.007, dur: 0.03, v: 0.22, dest: o });
    e._burst(T + 0.075, { type: 'bandpass', f: 2300, q: 3, tau: 0.007, dur: 0.03, v: 0.16, dest: o });
    return 1;
  },
  // one knuckle on cold window glass: a soft low knock with a short bright ring off the pane
  knock(e, t, o) {
    e._hit(t, { f0: 240, f1: 150, dur: 0.05, v: 0.26, dest: o });
    e._burst(t, { type: 'bandpass', f: 3100, q: 6, tau: 0.02, dur: 0.06, v: 0.12, dest: o });
    return 0.3;
  },
  door_locked(e, t, o) {
    [0, 0.07, 0.17].forEach((d, k) => {
      e._burst(t + d, { type: 'bandpass', f: 2200 + k * 150, q: 3, tau: 0.008, dur: 0.03, v: 0.3, dest: o });
      e._hit(t + d, { f0: 170, f1: 120, dur: 0.04, v: 0.22, dest: o });
    });
    return 0.6;
  },
  relay_click(e, t, o) {
    [0, 0.014].forEach((d, k) => {
      e._burst(t + d, { type: 'highpass', f: 3200, q: 0.7, tau: 0.003, dur: 0.015, v: k ? 0.18 : 0.28, dest: o });
      e._tone(t + d, { f: 900, dur: 0.004, type: 'square', v: 0.05, atk: 0.001, rel: 0.003, dest: o });
    });
    return 0.3;
  },
  switch(e, t, o) {
    e._burst(t, { type: 'bandpass', f: 2600, q: 1.5, tau: 0.006, dur: 0.03, v: 0.35, dest: o });
    e._hit(t, { f0: 320, f1: 200, dur: 0.03, v: 0.2, dest: o });
    return 0.3;
  },
  lever(e, t, o) {
    for (let k = 0; k < 5; k++) e._burst(t + k * 0.065, { type: 'bandpass', f: 1800 + k * 60, q: 4, tau: 0.006, dur: 0.03, v: 0.18, dest: o });
    const T = t + 0.36;
    e._hit(T, { f0: 85, f1: 50, dur: 0.28, v: 0.6, dest: o });
    e._burst(T, { type: 'bandpass', f: 1250, q: 11, tau: 0.12, dur: 0.6, v: 0.16, dest: o });
    e._burst(T, { type: 'lowpass', f: 500, q: 0.7, tau: 0.04, dur: 0.15, v: 0.3, dest: o });
    return 1.2;
  },
  breaker(e, t, o) {
    e._hit(t, { f0: 65, f1: 40, dur: 0.4, v: 0.85, dest: o });
    e._burst(t, { type: 'lowpass', f: 600, q: 0.7, tau: 0.05, dur: 0.2, v: 0.5, dest: o });
    e._burst(t, { type: 'highpass', f: 2500, q: 0.7, tau: 0.01, dur: 0.05, v: 0.25, dest: o });
    // power coming up: hum swells and settles
    const c = e.ctx, osc = c.createOscillator(), lp = e._filter('lowpass', 380, 0.8), g = e._gain(0);
    osc.type = 'sawtooth'; osc.frequency.setValueAtTime(70, t + 0.05); osc.frequency.exponentialRampToValueAtTime(100, t + 0.6);
    g.gain.setValueAtTime(0, t + 0.05); g.gain.linearRampToValueAtTime(0.12, t + 0.35); g.gain.setTargetAtTime(0, t + 0.6, 0.4);
    osc.connect(lp).connect(g).connect(o); osc.start(t + 0.05); osc.stop(t + 3.5);
    e._burst(t + 0.02, { type: 'bandpass', f: 5000, q: 2, tau: 0.03, dur: 0.1, v: 0.08, dest: o });
    return 3.5;
  },
  points_turn(e, t, o) {
    e._burst(t, { type: 'bandpass', f: 650, f1: 1500, q: 4, atk: 0.1, hold: 0.6, tau: 0.08, dur: 0.85, v: 0.22, dest: o });
    e._burst(t, { type: 'bandpass', f: 2400, f1: 3100, q: 10, atk: 0.1, hold: 0.55, tau: 0.08, dur: 0.85, v: 0.07, dest: o });
    const T = t + 0.88;
    e._hit(T, { f0: 90, f1: 55, dur: 0.25, v: 0.65, dest: o });
    e._burst(T, { type: 'bandpass', f: 1600, q: 9, tau: 0.1, dur: 0.5, v: 0.15, dest: o });
    return 1.8;
  },
  signal_chime(e, t, o) { e._bell(t, 88, 0.1, o, 1.4); e._bell(t + 0.34, 84, 0.09, o, 1.8); return 3; },
  phone_vibrate(e, t, o) {
    [0, 0.5].forEach((d) => {
      e._tone(t + d, { f: 165, dur: 0.33, type: 'square', v: 0.07, atk: 0.01, rel: 0.02, dest: e._chain(o, e._filter('lowpass', 420, 1)), vib: 6, vibRate: 30 });
      e._burst(t + d, { type: 'bandpass', f: 1400, q: 2, atk: 0.01, hold: 0.31, tau: 0.02, dur: 0.33, v: 0.025, dest: o });
    });
    return 1.2;
  },
  phone_call_end(e, t, o) {
    [880, 740, 587].forEach((f, k) => e._tone(t + k * 0.13, { f, dur: 0.085, v: 0.1, dest: o, atk: 0.004, rel: 0.012 }));
    return 0.8;
  },
  pickup(e, t, o) {
    e._burst(t, { type: 'bandpass', f: 1600, q: 1, atk: 0.02, tau: 0.04, dur: 0.12, v: 0.14, dest: o, noise: 'pink' });
    e._tone(t + 0.04, { f: 520, f1: 790, dur: 0.12, v: 0.08, atk: 0.01, rel: 0.05, dest: o });
    e._bell(t + 0.12, 84, 0.04, o, 0.8);
    return 1;
  },
  inspect(e, t, o) { e._bell(t, 91, 0.06, o, 1); e._bell(t + 0.07, 96, 0.04, o, 1.2); return 1.8; },
  item_insert(e, t, o) {
    e._burst(t, { type: 'bandpass', f: 600, f1: 1500, q: 3, atk: 0.04, hold: 0.18, tau: 0.03, dur: 0.24, v: 0.15, dest: o });
    const T = t + 0.26;
    e._burst(T, { type: 'bandpass', f: 2700, q: 3, tau: 0.007, dur: 0.03, v: 0.3, dest: o });
    e._hit(T, { f0: 180, f1: 110, dur: 0.06, v: 0.3, dest: o });
    return 0.7;
  },
  heater_start(e, t, o) {
    SFX.relay_click(e, t, o);
    e._burst(t + 0.15, { type: 'lowpass', f: 150, f1: 800, q: 0.9, atk: 0.6, hold: 0.2, tau: 0.5, dur: 0.9, v: 0.2, dest: o, noise: 'pink' });
    e._tone(t + 0.15, { f: 40, f1: 100, dur: 0.8, type: 'triangle', v: 0.08, atk: 0.4, rel: 0.4, dest: o });
    for (let k = 0; k < 4; k++) e._burst(t + 0.5 + k * rnd(0.15, 0.4), { type: 'bandpass', f: rnd(2500, 4000), q: 4, tau: 0.004, dur: 0.02, v: 0.06, dest: o });
    return 3;
  },
  whistle_distant(e, t, o, opts, room) {
    const c = e.ctx, lp = e._filter('lowpass', 1800, 0.6), g = e._gain(0); lp.connect(g).connect(o);
    const D = 1.7; room.gain.value = 0.9; // far away = mostly reverb
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.1, t + 0.25); g.gain.setValueAtTime(0.1, t + D - 0.4); g.gain.linearRampToValueAtTime(0, t + D);
    [740, 932, 1109].forEach((f) => {
      const osc = c.createOscillator(); osc.frequency.setValueAtTime(f * 0.94, t); osc.frequency.exponentialRampToValueAtTime(f, t + 0.3);
      const og = e._gain(0.25); osc.connect(og).connect(lp); osc.start(t); osc.stop(t + D + 0.1);
      e._burst(t, { type: 'bandpass', f, q: 18, atk: 0.25, hold: D - 0.6, tau: 0.1, dur: D, v: 0.5, dest: lp });
    });
    return D + 3;
  },
  train_horn(e, t, o, opts, room) {
    const c = e.ctx, lp = e._filter('lowpass', 1500, 0.7), g = e._gain(0); lp.connect(g).connect(o);
    const D = opts.duration || 1.4; room.gain.value = 0.45;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22, t + 0.09); g.gain.setValueAtTime(0.2, t + D); g.gain.setTargetAtTime(0, t + D, 0.08);
    [233.1, 277.2, 349.2].forEach((f) => {
      const osc = c.createOscillator(); osc.type = 'sawtooth'; osc.frequency.setValueAtTime(f * 0.97, t); osc.frequency.exponentialRampToValueAtTime(f, t + 0.12);
      const og = e._gain(0.33); osc.connect(og).connect(lp); osc.start(t); osc.stop(t + D + 0.8);
    });
    return D + 2;
  },
  brakes(e, t, o) {
    const D = 2.6;
    e._tone(t + 0.2, { f: 2350, dur: D - 0.5, v: 0.05, atk: 0.6, rel: 0.25, dest: o, vib: 30, vibRate: 7 });
    e._tone(t + 0.5, { f: 3510, dur: D - 1.1, v: 0.025, atk: 0.4, rel: 0.2, dest: o, vib: 40, vibRate: 5.3 });
    e._burst(t, { type: 'bandpass', f: 1800, q: 1.5, atk: 0.4, hold: D - 0.6, tau: 0.2, dur: D, v: 0.06, dest: o });
    e._burst(t + D, { type: 'highpass', f: 2200, q: 0.7, atk: 0.03, hold: 0.4, tau: 0.35, dur: 1.2, v: 0.12, dest: o }); // air release
    return D + 2;
  },
  departure_bell(e, t, o) { for (let k = 0; k < 9; k++) e._bell(t + k * 0.14, 1420 * rnd(0.995, 1.005), 0.07, o, 0.5); return 3; },
  announcement_chime(e, t, o, opts, room) { room.gain.value = 0.5; [72, 76, 79].forEach((m, k) => e._bell(t + k * 0.42, m, 0.12, o, 2)); return 4; },
  tea_pour(e, t, o) {
    const D = 1.9;
    const g = e._burst(t, { type: 'bandpass', f: 480, f1: 1350, q: 5, atk: 0.12, hold: D - 0.3, tau: 0.1, dur: D, v: 0.45, dest: o });
    const lfo = e.ctx.createOscillator(), la = e._gain(0); lfo.frequency.value = 13; la.gain.setValueAtTime(0, t); la.gain.linearRampToValueAtTime(0.15, t + 0.2); la.gain.setValueAtTime(0.15, t + D - 0.35); la.gain.linearRampToValueAtTime(0, t + D - 0.2); lfo.connect(la).connect(g.gain); lfo.start(t); lfo.stop(t + D + 0.5);
    e._burst(t, { type: 'highpass', f: 3000, q: 0.7, atk: 0.1, hold: D - 0.3, tau: 0.1, dur: D, v: 0.03, dest: o });
    return D + 1;
  },
  // receiver dial moving one notch: a soft detent click, then a breath of filtered static as the
  // band slides past. opts.dir = -1 sweeps the static downward instead of up.
  radio_tune(e, t, o, opts, room) {
    room.gain.value = 0.06;
    const up = !(opts.dir < 0);
    e._burst(t, { type: 'highpass', f: 2600, q: 0.7, tau: 0.0025, dur: 0.012, v: 0.2, dest: o });
    e._hit(t, { f0: 1100, f1: 700, dur: 0.014, v: 0.07, dest: o });
    e._burst(t + 0.011, { type: 'bandpass', f: 1900, q: 2, tau: 0.003, dur: 0.012, v: 0.09, dest: o }); // the spring settling
    const T = t + 0.02;
    e._burst(T, { type: 'bandpass', f: up ? 900 : 2300, f1: up ? 2300 : 900, q: 2.5, atk: 0.02, hold: 0.05, tau: 0.045, dur: 0.16, v: 0.11, dest: o });
    e._burst(T, { type: 'highpass', f: 3500, q: 0.7, atk: 0.01, hold: 0.03, tau: 0.03, dur: 0.1, v: 0.025, dest: o });
    // a faint heterodyne whistle gliding past
    const bp = e._filter('bandpass', 1600, 3); bp.connect(o);
    e._tone(T + 0.01, { f: up ? 1250 : 1900, f1: up ? 1900 : 1250, dur: 0.11, v: 0.012, atk: 0.03, rel: 0.03, dest: bp });
    return 0.5;
  },
  // two people holding each other: coats brushing, a slow press of fabric, small creases settling
  hug(e, t, o, opts, room) {
    room.gain.value = 0.06;
    e._burst(t, { type: 'bandpass', f: 1100, f1: 1900, q: 0.8, atk: 0.14, hold: 0.08, tau: 0.1, dur: 0.35, v: 0.15, dest: o, noise: 'pink' });
    e._burst(t + 0.22, { type: 'bandpass', f: 1500, f1: 850, q: 0.7, atk: 0.22, hold: 0.25, tau: 0.22, dur: 0.6, v: 0.13, dest: o, noise: 'pink' });
    e._burst(t + 0.18, { type: 'lowpass', f: 380, q: 0.6, atk: 0.25, hold: 0.2, tau: 0.25, dur: 0.6, v: 0.025, dest: o, noise: 'brown' });
    for (let k = 0; k < 9; k++) {
      e._burst(t + rnd(0.08, 1.05), { type: 'bandpass', f: rnd(2400, 4600), q: 2, atk: 0.004, tau: rnd(0.004, 0.012), dur: 0.04, v: rnd(0.012, 0.035), dest: o });
    }
    e._burst(t + 0.85, { type: 'bandpass', f: 1300, q: 0.9, atk: 0.12, hold: 0.1, tau: 0.2, dur: 0.4, v: 0.04, dest: o, noise: 'pink' }); // settling
    return 1.8;
  },
  ui_move(e, t, o, opts, room) { room.gain.value = 0; e._tone(t, { f: 1320, dur: 0.025, v: 0.06, atk: 0.002, rel: 0.012, dest: o }); return 0.3; },
  ui_select(e, t, o, opts, room) { room.gain.value = 0.05; e._tone(t, { f: 880, dur: 0.05, v: 0.07, dest: o, rel: 0.02 }); e._tone(t + 0.06, { f: 1320, dur: 0.08, v: 0.07, dest: o, rel: 0.04 }); return 0.5; },
  ui_back(e, t, o, opts, room) { room.gain.value = 0.05; e._tone(t, { f: 990, dur: 0.05, v: 0.06, dest: o, rel: 0.02 }); e._tone(t + 0.06, { f: 660, dur: 0.08, v: 0.06, dest: o, rel: 0.04 }); return 0.5; },
  clock_tick(e, t, o) {
    e._tickToggle = !e._tickToggle; const f = e._tickToggle ? 2400 : 2050;
    e._burst(t, { type: 'highpass', f: 3800, q: 0.7, tau: 0.003, dur: 0.015, v: 0.14, dest: o });
    e._tone(t, { f, dur: 0.006, v: 0.05, atk: 0.001, rel: 0.006, dest: o });
    return 0.3;
  },
};

// small helper used by recipes: route src -> node -> dest and return node's input
AudioEngine.prototype._chain = function (dest, node) { node.connect(dest); return node; };
