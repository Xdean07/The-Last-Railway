# Continuing The Last Railway

This is the hand-over for whoever picks the project up next. The README covers playing, building and packaging. This
file covers where the game stands, how the code is put together, and what is left.

## Where it stands (v0.9.6)

- **The whole story is playable end to end.** All 25 scenes, P01 to R03, run in one seamless world with no loading
  screens. The credits roll at the end, and the game then returns to the title, which changes slightly once the game
  has been finished.
- **Each act has a scripted play-through test** under `tests/`, and each one passes on its own with 0 page errors in
  headless Chrome.
- **One continuous run, P01 to the title, passes** (`tests/chain.mjs`, about 33 minutes wall time in SwiftShader; add `--curious` to take every optional item too). Its
  report covers per-scene timings and a play-length estimate: about 44 minutes at reading pace for a plain run (v0.9.6), about 53 for a curious
  one, and realistically 45 to 55 minutes for a first play.
- **The Windows x64 portable zip builds** with `tools/package-win.mjs`. Its hashes are in `SHA256SUMS.txt`, `unzip -t`
  passes, and the bundled `game.js` is byte-identical to `build/game.js`.
- **Windows status:** the zip has **not been run on real Windows hardware**. Until someone does, treat the desktop
  build as untested on Windows. The desktop shell itself has been run under Electron for Linux (see
  `docs/PACKAGING.md`).

## Paused (2026-12-22, owner's request): state at this commit

- On main since v0.9.6 (not packaged): R02 tell-Grandpa menu, C04 tea, F03 walk two-shot, the R03 seat shot holds
  longer, and art PRs 53 to 60 (Concourse uplights and floor, Ashfield canopy, E02 moonlight, Signal Station lamps,
  tea steam, ending grade).
- In flight when paused: the helper's fix for the audio glitch on entering the train (reported by the owner, needed
  for v0.9.7), then a first-player readability pass. The art thread offered to scale the exterior window emissive by the
  R03 interior fade (draw.js). An R03 clock close-up would need a camera zoom, which the renderer doesn't have yet.
- Next: the audio fix, both chains, then package v0.9.7. The owner's recording (v0.9.6) ran at about 30 fps at 1080p.

## Added in v0.9.6

- New scene **L05 Fenwick** between L04 and F01 (`act4.js`, `buildFenwick` in `locations.js`). The lit duplicate
  train stands on track 2; Eli wakes the nurse and the 19:42 leaves with a sleeper at the third table. A scene can
  open a train the player is outside with `train.viewInside` (0..1). Test: `tests/fenwick.mjs`; `act4.mjs` plays on
  through it. The L04 to F01 desk handover now happens at the start of L05.
- Three more Mara talks (`mara_talk.js`). Plan and status: `docs/DEPTH_PLAN.md`.

## Recent additions (v0.9.5)

- Optional: C03 sketchbook page and radio talk; C02 water-tower lookout (recalled in F01); E03 driver's log and cap.
  Tests: `tests/act3.mjs`, `tests/tower.mjs`, `tests/cablog.mjs`; all are in `tests/chain.mjs --curious`.
- Renderer performance pass (PR 36): haze and shadow steps scale with light size; tiny lights cast no shadows.
  Any new per-pixel cost needs before/after numbers from `/mnt/project-files/helper/perf/` harness.

## Story anchors (do not change)

- **The departure:** Eli's exact line, "Alright, Grandpa, I'll be there soon!", sets the journey going.
  - Departure is 19:42 from Graybridge, platform 2, route L17 to Linden.
- **The liminal railway:** he falls asleep and wakes in the liminal railway, where the clock reads 20:16.
- **The arrival:** he seems to arrive at Linden on time, at 20:17, and meets Grandpa. Grandpa is alive and well.
- **The final shot:** the clock goes from 20:17 back to 20:16, and the sleeping Eli is in the original seat.
- **Never:** a jumpscare, a dead-protagonist twist, or a dead Grandpa.
- **Mara:**
  - Her watch reads 18:05/18:06.
  - She carries her daughter's drawing.
  - Her ticket is Marsh End to Halewood, route H06.
- **Motifs:**
  - "Your arrival has not yet occurred."
  - "Still waiting for you."
  - "Keep the lamp on; we're leaving now."
  - The duplicate passing train.
  - The log line containing "liminal space".
  - The same seat composition at P03, E01, R01 and R03. This is `SEAT_SHOT` in `src/story/common.js`.

## Scene map

| Act | Scenes | File | Notes |
| --- | --- | --- | --- |
| Prologue | P01–P03 | `src/story/act0.js` | Graybridge, phone call, boarding, ordinary ride, falling asleep |
| Empty Carriage | E01–E03 | `src/story/act1.js` | waking at 20:16, flashlight, emergency power, driverless cab |
| No Scheduled Arrival | J01–J03 | `src/story/act2.js` | Ashfield, Mara, junction route puzzle |
| The Cold Mile | C01–C04 | `src/story/act3.js` | heater failure, yard parts, duplicate train, brass lamp |
| Between Departures | L01–L04 | `src/story/act4.js` | radio broadcast, listening post (walk-in), receiver, logbook, phone, points, transmission |
| The Final Junction | F01–F04 | `src/story/act5.js` | remembered landscape, Concourse console, signal cut, parting, last tunnel |
| Right on Time | R01–R03 | `src/story/act6.js` | Linden, reunion and hug, walk home, the clock goes back, credits |

`src/story/scenes_data.js` holds the scene table: the facts each scene requires and guarantees, and the checkpoints.
`src/story/campaign.js` runs scenes in order, saves checkpoints and resets state between scenes (`resetForScene`).

## How the code fits together

- **Rendering:**
  - A custom WebGL2 deferred renderer (`src/render/`). Sprites carry albedo, height, normal and material data.
  - Lights, occluders, fog, haze, weather and the grade are applied on top.
  - Square pixels at an integer scale.
  - The projection is `screenY = groundY - z`, and the camera looks north. Anything north of a tall object is hidden
    behind it, so place things the player must see south of tall props, or use a cutaway.
  - `hole: true` cuts a window around the player, and it only works on `layer: 'fwd'` sprites.
- **World:**
  - `src/world/world.js` streams the biomes and locations along x.
  - Locations are built with `Loc(id, x0, x1, {y0, y1})` from `src/world/loc.js`, using:
    - `prop`
    - `light`
    - `block`, with `when`, `edge` and `track`
    - `region`
    - `occlude`
    - `roof`
    - `update`
  - A `Loc`'s bounds also clear procedural scenery inside its rectangle.
  - Edge colliders open only at the open south doors of a stopped train whose track matches `c.track ?? 0`.
- **Trains:**
  - `src/world/train.js` defines the coach in train-local coordinates. `world.trains` holds `main`, `echo` and `mara`.
  - Actors and interactables can belong to a train (`parent: 'main'`) and then move with it.
- **Director:**
  - Scenes are generator coroutines (`src/story/director.js`).
  - `yield <number>` waits that many seconds, `yield () => cond` waits until `cond` is true, and `yield null` waits
    one frame.
  - Use `yield* g.say(...)`, `g.choose(...)` and `g.cardWait(...)` for dialogue and cards.
  - Use `g.lock(name)` / `g.unlock(name)` for control and `g.director.directed++/--` for cutscene state.
  - `g.bark(...)` is a non-blocking line.
- **NPCs:**
  - `pathBrain(points)` in `src/game/npc.js` moves an actor directly, without collisions.
  - **Always give `parent: 'world'` or `'main'` on a point where the actor changes parent.** Otherwise the coordinates
    are read in the actor's current frame.
- **Panels and puzzles:**
  - Panels live in `src/game/puzzles.js`: Lever, Cab, Depart, Receiver, Route, Platform and others.
  - Footers show the player's bound keys through `g.input.label(...)`.
- **Environments:** grades and lighting presets live in `src/game/envs.js` and are switched with
  `g.setEnv(name, seconds)`.
- **Audio:**
  - Everything is synthesised in `src/audio/audio.js`: no recordings.
  - Use `g.audio.sfx(id)` for effects and `g.audio.music(cue, fade)` for music.
  - `g.radioStatic` and `g.crowd` are levels that the game loop feeds to the engine every frame.
  - See `docs/AUDIO.md`.
- **Hooks used by the ending:**
  - `g.forceInside` (0..1) shows the main coach's interior when the player is outside it.
  - `g.toTitle()` returns to the title after the credits.

## Testing

```sh
npm run build
node tools/play.mjs tests/act6.mjs --out=shots/a6 --query=scene=R01 > /tmp/a6.log 2>&1
```

- **Scripts:** `tests/prologue.mjs` and `tests/act1.mjs` to `tests/act6.mjs`, plus focused ones: `c03.mjs`,
  `c03pass.mjs`, `e03.mjs`, `j03.mjs`, `title.mjs`, `title_flow.mjs` and `rebind.mjs`.
- **Runner API** (`tools/play.mjs`):
  - Stepping and input: `step`, `press`, `hold`.
  - Screenshots: `shot`.
  - Waiting: `until(cond, maxFrames)`.
  - Moving the player: `walk(points)`, `tp`, `face`. `walk` reports a failure when it gets blocked.
  - Inspecting state: `eval`, `state`.
- **Debug:** open the page with `?debug=1`. Chapters then lists every scene, and F2 in play opens the debug menu:
  lighting views (albedo, G-buffer, emissive, light, haze, occlusion, HDR), a performance overlay and a jump to every
  scene. You can also start at a scene with `?scene=ID`.
- **Long runs:** send the output to a log file. Piping through `tail` hides everything until the run ends.

## Next steps

1. **Continuous-play state.** `resetForScene()` only runs on checkpoint and chapter starts. Anything a scene sets up
   (survival, crowd, interactables, sceneTick, extraDraw) must be cleared by the scene that follows it, or it leaks.
   Re-run `tests/chain.mjs` after any story change.
2. **Real Windows check.** Unzip, run, play the first ten minutes and the ending, and check saves in `%APPDATA%`. Then
   update the status lines in this file, the README, `RELEASE_NOTES.md` and `docs/PACKAGING.md`.
3. **Polish candidates:**
   - The station canopy grid is busy over the train at Graybridge and Linden. It eases to 45% when you look into the
     train; consider an art pass.
   - Linden now has incidental locals (`lindenLocals` in act6.js); Graybridge's forecourt could use the same.
4. **Collaboration.** See `docs/COLLABORATION.md`. An external R&D collaborator (ChatGPT) works through issue 17 and
   `chatgpt/*` branches; the lead reviews and merges.
5. **Length.** The target is about 60 minutes, and the estimate is 45 to 55. The best places to add depth are more
   optional exploration at Ashfield and Linden, and a longer remembered-landscape ride in F01.
