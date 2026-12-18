// Saves: atomic via the desktop shell (with .bak), localStorage fallback in browsers.
const KEY = 'last-railway-save-v1', SKEY = 'last-railway-settings-v1';
export const SAVE_VERSION = 1;
const shell = () => (typeof window !== 'undefined' && window.lastRailway) || null;

export async function writeSave(data) {
  const payload = JSON.stringify({ version: SAVE_VERSION, savedAt: Date.now(), ...data });
  const sh = shell();
  if (sh && sh.writeSave) return sh.writeSave('save.json', payload);
  try { const prev = localStorage.getItem(KEY); if (prev) localStorage.setItem(KEY + '.bak', prev); localStorage.setItem(KEY, payload); return true; } catch (e) { console.warn('save failed', e); return false; }
}
export async function readSave() {
  const sh = shell();
  let raw = null;
  try { raw = sh && sh.readSave ? await sh.readSave('save.json') : localStorage.getItem(KEY); } catch (e) { raw = null; }
  const parse = (r) => { try { const d = JSON.parse(r); if (d && d.version === SAVE_VERSION && d.scene) return d; } catch (e) { } return null; };
  let d = raw && parse(raw);
  if (!d) { // fall back to backup
    try { const b = sh && sh.readSave ? await sh.readSave('save.json.bak') : localStorage.getItem(KEY + '.bak'); d = b && parse(b); } catch (e) { }
  }
  return d;
}
export async function writeSettings(s) { const sh = shell(); const p = JSON.stringify(s); if (sh && sh.writeSave) return sh.writeSave('settings.json', p); try { localStorage.setItem(SKEY, p); } catch (e) { } }
export async function readSettings() { const sh = shell(); try { const r = sh && sh.readSave ? await sh.readSave('settings.json') : localStorage.getItem(SKEY); return r ? JSON.parse(r) : null; } catch (e) { return null; } }
export async function writeProgress(p) { const sh = shell(); const s = JSON.stringify(p); if (sh && sh.writeSave) return sh.writeSave('progress.json', s); try { localStorage.setItem(KEY + '.progress', s); } catch (e) { } }
export async function readProgress() { const sh = shell(); try { const r = sh && sh.readSave ? await sh.readSave('progress.json') : localStorage.getItem(KEY + '.progress'); return r ? JSON.parse(r) : {}; } catch (e) { return {}; } }
