// The Last Railway: preload (sandboxed). Exposes a small, validated API as window.lastRailway.
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

const SAVE_NAME = /^[a-z0-9_.-]+$/;
const ok = (name) => typeof name === 'string' && name.length > 0 && name.length <= 64 && SAVE_NAME.test(name) && name !== '.' && name !== '..';

contextBridge.exposeInMainWorld('lastRailway', {
  isDesktop: true,
  /** Atomically write a save file. Resolves true on success, false otherwise. */
  writeSave: (name, text) => (ok(name) && typeof text === 'string' ? ipcRenderer.invoke('lr:writeSave', name, text) : Promise.resolve(false)),
  /** Read a save file. Resolves its text, or null if missing / invalid name. */
  readSave: (name) => (ok(name) ? ipcRenderer.invoke('lr:readSave', name) : Promise.resolve(null)),
  toggleFullscreen: () => ipcRenderer.send('lr:toggleFullscreen'),
  quit: () => ipcRenderer.send('lr:quit'),
});
