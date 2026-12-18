# Audio engine

`src/audio/audio.js` is a single ES module that synthesises all of the game's sound with WebAudio at runtime.
It uses no sample files, no libraries and no network, so it runs offline in Electron/Chromium.

Audition everything in `tools/audio_demo.html`. ES modules don't load from `file://`, so serve the repo root first
(for example `python3 -m http.server` and open `http://localhost:8000/tools/audio_demo.html`), then click **Start audio**.

## Quick start

```js
import { AudioEngine } from './audio/audio.js';
const audio = new AudioEngine();
addEventListener('pointerdown', () => audio.unlock(), { once: true });
addEventListener('keydown', () => audio.unlock(), { once: true });

// every frame
audio.update(dt, { trainSpeed, inside, rain, snow, wind, tunnel, liminal, heaterHum, radioStatic, paused });

audio.music('warm_theme', 4);
audio.sfx('footstep', { surface: 'metal' });
```

Calls made before `unlock()` are safe. `music()` remembers the cue and starts it on unlock; `sfx()` is ignored.

## API

| Call | Notes |
| --- | --- |
| `unlock()` | Creates/resumes the AudioContext. Call from the first user input. Returns a promise. |
| `setVolumes({ master, music, sfx, ambience })` | 0..1, any subset. Ramped. Defaults 0.8 / 0.7 / 0.8 / 0.7. |
| `update(dt, state)` | Every frame. State keys are merged, so you can pass a subset. |
| `music(cueId, fadeSec = 2)` | Crossfades to a cue. Same cue again is a no-op. `'none'` fades out. |
| `sfx(id, opts)` | One-shot. `opts.surface` (footstep), `opts.volume` 0..1, `opts.pan` -1..1, `opts.reverb` room send, `opts.duration` (train_horn). |
| `announcement(durationSec)` | Chime, then a filtered station PA murmur with hall reverb and a slap echo. |
| `phoneVoice(on, 'phone' \| 'radio')` | Continuous murmur bed for captioned dialogue. Switching filter replaces the bed. |
| `setWheelMode('normal' \| 'liminal' \| 'double')` | Changes the rail rhythm from the next beat. |

Also exported: `MUSIC_CUES`, `SFX_IDS`, `SURFACES` (arrays of valid ids).

### update() state

| Key | Range | Effect |
| --- | --- | --- |
| `trainSpeed` | px/s, 0..320 (cruise ~250) | Rumble level and colour, rail hiss, wheel rhythm rate (one rail joint every 300 px ~ 18 m). Wheels stop below 12 px/s. |
| `inside` | 0..1 | Lowpasses and lowers rain/wind/snow, darkens the wheels, adds a little floor rumble. |
| `rain` | 0..1 | Pink-noise bed, low wash and randomly scheduled drops. |
| `snow` | 0..1 | Very soft hiss, damps highs on weather and wheels. |
| `wind` | 0..1 | Wandering bandpassed noise with gusts plus low buffeting. |
| `tunnel` | 0..1 | Louder wheels/rumble, short dark boomy reverb, shuts out rain and most wind. |
| `liminal` | 0..1 | Slowly beating detuned drone, long hall reverb on train sounds and sfx. |
| `heaterHum` | 0..1 | 50 Hz mains hum with harmonics plus fan noise. |
| `radioStatic` | 0..1 | Wobbling band-limited static plus crackles. |
| `paused` | bool | Ambience fades to silence, music ducks to 35 %, sfx stay live for menus. Rhythmic schedulers stop and resync on resume. |

## Music cues

All cues are sparse loops with long rests, mixed to sit under dialogue. Music is ducked automatically while a voice bed is active.

- `warm_theme`: piano, D major, 70 bpm. The recurring motif (F#-E-D-A, G-F#-E) answered by a phrase that comes home to D, then a long quiet rest.
- `unease`: low drone a semitone apart, occasional piano clusters, rare high bell.
- `cold`: open-fifth pad with sparse high bells, wide reverb.
- `discovery`: gentle rising lydian piano arpeggios with a bell.
- `concourse`: big soft organ chords, the motif head augmented in distant bells.
- `farewell`: the motif over B minor harmony, settling on B.
- `reunion`: the motif with pad and bass, then the full G - A - D cadence the theme never got, landing warmly on D.
- `still_dreaming`: the motif slightly detuned, the answer phrase lands on E, B, C# or A over a suspended chord. It never resolves.

Probability (`p`) and alternative notes (`alt`) in the cue data give each loop small variations. Cue data lives in `CUES` at the top of `audio.js` and is easy to edit.

## Wheel modes

One rail-joint cycle is four beats: clack, clack, clack, and a heavier joint **knock**.

- `normal`: clack . clack ... clack . KNOCK
- `liminal`: per cycle the knock is either missing or arrives one beat late
- `double`: the knock arrives twice

## SFX ids

`footstep` (wood, metal, stone, snow, gravel), `door_open`, `door_close`, `door_locked`, `relay_click`, `switch`, `lever`, `breaker`,
`points_turn`, `signal_chime`, `phone_vibrate`, `phone_call_end`, `pickup`, `inspect`, `item_insert`, `heater_start`, `whistle_distant`,
`train_horn`, `brakes`, `departure_bell`, `announcement_chime`, `tea_pour`, `ui_move`, `ui_select`, `ui_back`, `clock_tick`.

## Mix and quality rules

- Graph: `master -> compressor -> out`, with `music`, `sfx` and `ambience` buses. Each bus has its own reverb (music hall, sfx room,
  ambience hall for liminal/PA, tunnel).
- Every continuous change uses `setTargetAtTime` on the audio clock, so fades are frame-rate independent and click-free.
  Every one-shot envelope starts from zero with a short ramp.
- Wheels, rain drops, crackles, music and voice beds are scheduled a little ahead on the audio clock. If the clock jumps
  (pause, hidden tab, long frame) they resync and drop the backlog, so nothing retriggers in a burst after pause/resume.
- Voice beds are deliberately unintelligible: a buzzy source through wandering formant filters with syllable rhythm, band-limited
  per channel. Use captions for the actual words.
- Measured in headless Chromium at default volumes: ambience scenes peak around 0.05 to 0.35, music cues 0.06 to 0.23, sfx up to ~0.55
  (breaker), before the master compressor. No NaNs or console errors across every cue, sfx, mode and pause/resume.
