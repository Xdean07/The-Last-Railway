# The Last Railway

A quiet, cinematic, top-down pixel-art adventure about a night train, a rainy line through the forest, and the
people waiting at the other end.

Eli takes the evening train to visit Grandpa. Somewhere along the way the carriage goes very quiet. Walk the
carriages, explore the stations along the line, solve small practical puzzles, and find out where this train is
going. There is no combat and no fail state. The game is about atmosphere, small puzzles and the story.

Everything in the game is original to this project and made in code: sprites, lighting, music, sound and the
pixel font. See [PROVENANCE.md](PROVENANCE.md).

## How to play

| Action | Keyboard | Gamepad |
| --- | --- | --- |
| Move | WASD or arrow keys | Left stick or D-pad |
| Interact, advance captions | E, Space or Enter | A |
| Hold to skip a directed scene | Hold E, Space or Enter | Hold A |
| Walk faster | Shift | RB |
| Flashlight | F | X |
| Phone and current objective | Tab or Q | Y |
| Hint | H | Select |
| Pause | Esc or P | Start |
| Fullscreen (desktop build) | F11 or Alt+Enter | |

These are the defaults. **Controls** (on the title screen and in the pause menu) shows your current bindings, and
**Controls > Rebind controls** remaps them:

- Each action has up to three keys and two gamepad buttons. Switch between them on the **Device** row.
- Choose a slot and press the new key or button. **Esc** cancels and **Delete** clears the slot.
- If the key already belongs to another action, the two actions swap.
- Move, Interact, Back and Pause always keep at least one key.
- **Reset to defaults** restores this table.
- Your bindings are saved with your settings, and on-screen prompts use them.
- On the rebind screen, the arrow keys, Enter and Esc always work, whatever you've bound.

### Settings

Open **Settings** from the title screen or the pause menu.

- **Volume:** master, music, effects and ambience, each in 10% steps.
- **Text size:** Small, Normal, Large or Huge. This scales captions, menus and prompts.
- **Auto-advance captions:** on by default. Turn it off to advance every line yourself.
- **Hints:** on by default. If you seem stuck, the game offers a gentle nudge, and H asks for one at any time.
- **Reduce flashing:** tones down glow and bright flashes.
- **Camera shake:** turn it off for a steady camera.
- **Graphics quality:** Low, Normal or High.
- **Fullscreen:** toggles fullscreen.

Settings are saved as soon as you change them.

### Saves

The game saves automatically at checkpoints. **Continue** on the title screen resumes from the last one. Once you
have reached a chapter, you can replay it from **Chapters**.

- **Windows (desktop build):** `%APPDATA%\The Last Railway\saves\`. The folder holds `save.json` (with a `.bak` of
  the previous save), `settings.json` and `progress.json`. Writes are atomic, so a crash can't leave a half-written save.
- **Browser build:** the same data is kept in the browser's `localStorage` for the page.

To start over, delete the `saves` folder while the game is closed.

## System requirements

- **OS:** Windows 10 or 11, 64-bit, for the desktop build. The browser build is developed and tested in
  Chromium-based browsers.
- **Graphics:** a GPU with WebGL2. Any integrated GPU from the last decade should do. Choose **Low** graphics quality
  on older laptops.
- **Memory:** 4 GB RAM.
- **Disk:** about 360 MB unpacked (the download is a zip of about 155 MB).
- **Network:** none. The game is fully offline. The desktop shell blocks all network traffic.

## Running the Windows build

1. Unzip `The_Last_Railway_Windows_x64.zip` anywhere you like.
2. Run `The Last Railway.exe` inside the `The Last Railway` folder.

The executable isn't code-signed, so Windows SmartScreen may show "Windows protected your PC". Choose
**More info** and then **Run anyway**. `SHA256SUMS.txt`, published next to the zip, lists the expected hashes.

## Building from source

You need Node.js 20 or newer. 22 is tested.

```sh
npm ci                 # install the pinned dev dependencies
npm run build          # bundle src/main.js into build/game.js and copy index.html into build/
```

To play the build in a browser, serve the `build/` folder with any static file server and open `index.html`.

To package the Windows desktop build, download Electron 45 for Windows x64 from the
[Electron releases](https://github.com/electron/electron/releases) page, then run:

```sh
node tools/package-win.mjs electron-v45.8.1-win32-x64.zip      # runs npm run build first
```

This writes `dist/The_Last_Railway_Windows_x64.zip` and `dist/SHA256SUMS.txt`. See [docs/PACKAGING.md](docs/PACKAGING.md)
for details.

## Repository layout

```
index.html            page shell (copied into build/)
src/main.js           boot: atlas, renderer, audio, menus, fixed-step loop, test hooks
src/art/              procedural sprite art: characters, train, environment, locations; painter + atlas
src/audio/            Web Audio synthesis: music, ambience and sound effects
src/render/           WebGL2 renderer: albedo/height/normal/material buffers, lights, weather, post-processing
src/world/            world layout, ground, train geometry, colliders, drawing
src/game/             game loop, player, NPCs, collisions, puzzles and panels
src/story/            campaign runner, scenes, director, saves
src/ui/               overlay (captions, prompts, menus), pixel font, credits
electron/             desktop shell (main process, preload, icons)
tools/                build, packaging, preview pages and headless test runner
tests/                scripted play-throughs for tools/play.mjs
docs/                 audio and packaging notes
lab.html, src/lab.js  rendering lab for art and lighting work
```

## Testing

The tests are scripted play-throughs that run the real build in headless Chrome with SwiftShader:

```sh
npm run build
node tools/play.mjs tests/title.mjs --size=1920x1080 --out=shots/title
node tools/play.mjs tests/<script>.mjs --query=scene=<ID>    # start directly at a scene, e.g. scene=P01
```

A script prints its checks and the number of page errors, and saves screenshots under `--out`. The runner expects
Chrome at `/usr/bin/google-chrome`.

Preview pages for the art and the credits are in `tools/`. Examples are `tools/env_preview.html`,
`tools/chars_preview.html` and `tools/credits_preview.html`, plus the matching `*_shot.mjs` scripts.

## Licence

© Xander. All rights reserved. See [LICENSE](LICENSE). Third-party components keep their own licences. See
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
