# Desktop shell and Windows packaging

> **Status:** the Windows package has been built and inspected on Linux only. It has **not been run on real Windows yet.**
> The same `electron/` shell was run with Electron 45.8.1 for Linux (see Verification).

## Layout

```
electron/main.js       main process: window, app:// file server, save IPC, offline lock-down
electron/preload.js    exposes window.lastRailway (sandboxed, context-isolated)
electron/icon.ico      16, 24, 32, 48, 64, 128, 256 px (PNG-compressed entries)
electron/icon.png      256 px
tools/make-icon.mjs    regenerates both icons from tools/packaging/icon.mjs (procedural pixel art)
tools/package-win.mjs  builds the portable Windows zip
tools/packaging/       crc32, PNG and ZIP helpers (pure JS, node:zlib only)
```

Packaged result (`dist/The Last Railway/`, also the top folder inside the zip):

```
The Last Railway.exe           renamed electron.exe, with our icon + version info
resources/app/package.json     { main: "electron/main.js", productName: "The Last Railway", version }
resources/app/electron/        main.js, preload.js, icon.png, icon.ico
resources/app/app/             everything in build/ (index.html, game.js, ...)
... the rest of Electron (DLLs, locales, .pak files). resources/default_app.asar is removed.
```

## Building the Windows zip

```sh
npm i -D resedit                     # once; only needed for packaging (pure JS, no wine)
# Electron 45 for Windows x64, from GitHub releases:
curl -LO https://github.com/electron/electron/releases/download/v45.8.1/electron-v45.8.1-win32-x64.zip
node tools/package-win.mjs electron-v45.8.1-win32-x64.zip           # runs `npm run build` first
node tools/package-win.mjs electron-v45.8.1-win32-x64.zip --skip-build
```

Outputs `dist/The_Last_Railway_Windows_x64.zip` (~154 MB) and `dist/SHA256SUMS.txt` (hashes of the zip and of the exe,
in `sha256sum -c` format). The exe gets ProductName / FileDescription / InternalName "The Last Railway", OriginalFilename
"The Last Railway.exe", and file/product version from the root `package.json`. Electron's own version strings are replaced.
The exe is unsigned (Electron's signature is dropped when resources are rewritten), so SmartScreen will warn on first run.

`npm run build` must produce `build/index.html` and `build/game.js`; the script stops if either is missing.

## Shell behaviour

- One 1280x720 resizable window, black background, no menu bar, title fixed to "The Last Railway". Fullscreen is off at start;
  **F11** and **Alt+Enter** toggle it.
- The game is served from `resources/app/app/` over a private `app://game/` scheme (standard + secure), so ES modules and
  `fetch()` of local files work. Only files inside that folder can be served. Running from a repo checkout
  (`npx electron electron/main.js`) serves `build/` instead.
- Offline only: every request that isn't `app:`, `data:`, `blob:`, `file:` or `devtools:` is cancelled; Chromium background
  networking and component updates are switched off. Navigation away from the app, `window.open` and `<webview>` are blocked.
- DevTools are disabled unless started with `--debug` (then F12 / Ctrl+Shift+I toggle them).
- Single instance: a second launch focuses the existing window.
- Renderer runs with `contextIsolation`, `sandbox` and no Node integration.

## window.lastRailway

| Member | Returns | Notes |
| --- | --- | --- |
| `isDesktop` | `true` | |
| `writeSave(name, text)` | `Promise<boolean>` | Atomic: writes `name.tmp`, fsyncs, copies the current file to `name.bak`, then renames over it. Writes to the same name are serialised. |
| `readSave(name)` | `Promise<string \| null>` | `null` if missing or the name is invalid. |
| `toggleFullscreen()` | | |
| `quit()` | | |

Names must match `/^[a-z0-9_.-]+$/` (max 64 chars); anything else returns `false` / `null` without touching disk.
Files live in `app.getPath('userData')/saves`, i.e. `%APPDATA%\The Last Railway\saves` on Windows.
`src/story/save.js` already uses this API with `await` and reads `save.json.bak` as a fallback.

## Icon

An original procedural pixel-art icon: a warmly lit coach window with a hanging lamp and rain flecks, a sill and maroon coach
body, on a dark blue night with a few stars. It is drawn on a 32 px grid (16 px grid for the 16/48 sizes, native 24 px
grid for 24) and scaled with nearest neighbour so every size stays crisp. Edit `tools/packaging/icon.mjs`, then run
`node tools/make-icon.mjs`.

## Verification done

- Packaged Electron 45.8.1 win32-x64 with a placeholder `build/` whose page calls `window.lastRailway`.
- `unzip -t` passes; top folder is `The Last Railway/`; exe is renamed; `default_app.asar` is absent; `sha256sum -c` passes.
- Read the exe back with resedit: version strings and 1.0.0 file/product version are set, icon group 1 holds 7 sizes
  (16-256) byte-identical to `electron/icon.ico`.
- Ran `resources/app` with Electron 45.8.1 **for Linux** under Xvfb: window 1280x720, not fullscreen, no menu, devtools closed
  and F12 ignored without `--debug`, F11 and Alt+Enter toggle fullscreen, saves are written with `.bak`, invalid names are
  refused, `fetch` to the internet and `window.open` are blocked, navigation away is blocked, `require` is not exposed.
- **Not done:** launching on Windows (DPI scaling, SmartScreen, the Windows icon cache and save paths under `%APPDATA%`).
