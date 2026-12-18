// The Last Railway: Electron main process (Electron 45.x).
// - One 1280x720 window, no menu, black background, offline only.
// - The game is served from the bundled app/ folder over a private app:// scheme (ES modules and fetch work,
//   nothing outside that folder is reachable). In a dev checkout it falls back to ../build.
// - Saves are written atomically into <userData>/saves via IPC (see preload.js).
// - DevTools only with --debug.
'use strict';
const { app, BrowserWindow, Menu, ipcMain, protocol, net, session } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const { pathToFileURL } = require('node:url');

const DEBUG = process.argv.includes('--debug');
const TITLE = 'The Last Railway';
const SCHEME = 'app';
const HOST = 'game';
const SAVE_NAME = /^[a-z0-9_.-]+$/;

app.setName(TITLE);
// Offline only: no component updates, safe-browsing pings or other background traffic from Chromium.
for (const sw of ['disable-component-update', 'disable-background-networking', 'no-pings', 'disable-domain-reliability'])
  app.commandLine.appendSwitch(sw);

function appRoot() {
  const packaged = path.join(__dirname, '..', 'app');
  if (fs.existsSync(path.join(packaged, 'index.html'))) return packaged;
  return path.join(__dirname, '..', 'build'); // running from the repo: `npx electron electron/main.js`
}
const ROOT = appRoot();

protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: false, stream: true } },
]);

// ---------------------------------------------------------------------------------------------
// Saves
const savesDir = () => path.join(app.getPath('userData'), 'saves');
const queues = new Map(); // serialise writes per file name

function validName(name) {
  return typeof name === 'string' && name.length > 0 && name.length <= 64 && SAVE_NAME.test(name) && name !== '.' && name !== '..';
}

async function atomicWrite(name, text) {
  const dir = savesDir();
  await fsp.mkdir(dir, { recursive: true });
  const file = path.join(dir, name), tmp = file + '.tmp', bak = file + '.bak';
  const fh = await fsp.open(tmp, 'w');
  try { await fh.writeFile(text, 'utf8'); await fh.sync(); } finally { await fh.close(); }
  // keep the previous good save as .bak (copy, so `file` never disappears), then atomically replace it
  if (fs.existsSync(file)) await fsp.copyFile(file, bak);
  await fsp.rename(tmp, file);
  return true;
}

ipcMain.handle('lr:writeSave', (_e, name, text) => {
  if (!validName(name) || typeof text !== 'string') return false;
  const prev = queues.get(name) || Promise.resolve();
  const next = prev.catch(() => {}).then(() => atomicWrite(name, text)).catch((err) => { console.error('writeSave failed', name, err); return false; });
  queues.set(name, next);
  return next;
});

ipcMain.handle('lr:readSave', async (_e, name) => {
  if (!validName(name)) return null;
  try { return await fsp.readFile(path.join(savesDir(), name), 'utf8'); } catch { return null; }
});

ipcMain.on('lr:toggleFullscreen', (e) => { const w = BrowserWindow.fromWebContents(e.sender); if (w) w.setFullScreen(!w.isFullScreen()); });
ipcMain.on('lr:quit', () => app.quit());

// ---------------------------------------------------------------------------------------------
function createWindow() {
  const win = new BrowserWindow({
    width: 1280, height: 720, minWidth: 640, minHeight: 360,
    resizable: true, fullscreen: false, fullscreenable: true,
    backgroundColor: '#000000', title: TITLE, show: false, autoHideMenuBar: true,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, sandbox: true, nodeIntegration: false, webviewTag: false,
      devTools: DEBUG, spellcheck: false, backgroundThrottling: false,
    },
  });
  win.setMenuBarVisibility(false);
  win.once('ready-to-show', () => win.show());
  win.on('page-title-updated', (e) => e.preventDefault()); // keep "The Last Railway"

  const wc = win.webContents;
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  wc.on('will-navigate', (e, url) => { if (!url.startsWith(`${SCHEME}://${HOST}/`)) e.preventDefault(); });
  wc.on('will-redirect', (e, url) => { if (!url.startsWith(`${SCHEME}://${HOST}/`)) e.preventDefault(); });
  wc.on('will-attach-webview', (e) => e.preventDefault());

  wc.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11' || (input.key === 'Enter' && input.alt)) { e.preventDefault(); win.setFullScreen(!win.isFullScreen()); return; }
    if (DEBUG && (input.key === 'F12' || (input.control && input.shift && input.key.toLowerCase() === 'i'))) { e.preventDefault(); wc.toggleDevTools(); }
  });

  win.loadURL(`${SCHEME}://${HOST}/index.html`);
  return win;
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { const w = BrowserWindow.getAllWindows()[0]; if (w) { if (w.isMinimized()) w.restore(); w.focus(); } });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);

    // Serve only files inside ROOT.
    protocol.handle(SCHEME, (req) => {
      const u = new URL(req.url);
      if (u.host !== HOST) return new Response('not found', { status: 404 });
      const rel = decodeURIComponent(u.pathname).replace(/^\/+/, '') || 'index.html';
      const file = path.resolve(ROOT, rel);
      if (file !== ROOT && !file.startsWith(ROOT + path.sep)) return new Response('forbidden', { status: 403 });
      return net.fetch(pathToFileURL(file).toString());
    });

    // Offline only: refuse anything that isn't the app itself or inline data.
    const allowed = /^(app|data|blob|file|devtools):/i;
    session.defaultSession.webRequest.onBeforeRequest((details, cb) => cb({ cancel: !allowed.test(details.url) }));
    session.defaultSession.setPermissionRequestHandler((_wc, perm, cb) => cb(perm === 'fullscreen' || perm === 'pointerLock'));

    createWindow();
  });

  app.on('web-contents-created', (_e, contents) => {
    contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  });
  app.on('window-all-closed', () => app.quit());
}

