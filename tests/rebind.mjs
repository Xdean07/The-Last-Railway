// Controls > Rebind: rebind a key, swap on conflict, refuse leaving Move with no key, reset, persist, prompt labels.
const key = (api, code) => api.eval(`window.dispatchEvent(new KeyboardEvent('keydown', { code: '${code}' })); window.dispatchEvent(new KeyboardEvent('keyup', { code: '${code}' })); 1`);
const check = async (api, what, js) => { const v = await api.eval(js); if (!v) throw new Error('FAILED: ' + what); console.log('ok', what); };
const goRow = async (api, name) => {
  const target = await api.eval(`window.__game.overlay.menu.rows.findIndex(r => r.name === '${name}')`);
  const cur = await api.eval('window.__game.overlay.menu.row');
  for (let i = cur; i < target; i++) await api.press('ArrowDown');
  for (let i = cur; i > target; i--) await api.press('ArrowUp');
};
export default async (api) => {
  await api.step(60);
  await api.eval(`localStorage.removeItem('last-railway-settings-v1'); 1`);
  // title (press a key past the prompt) > Controls > Rebind controls
  await api.press('KeyE'); await api.step(4);
  await api.eval(`window.__game.overlay.menu.items.find(i => i.label === 'Controls').act(); 1`);
  await api.step(2); await api.shot('rebind_00_controls');
  await api.press('KeyE'); await api.step(2);
  await check(api, 'rebind screen open', `window.__game.overlay.menu.constructor.name === 'RebindMenu'`);
  // Flashlight slot 1 -> R
  await goRow(api, 'Flashlight');
  await api.press('KeyE'); await api.step(2);
  await check(api, 'waiting for a key', `!!window.__game.overlay.menu.waiting`);
  await api.shot('rebind_01_waiting');
  await key(api, 'KeyR'); await api.step(2);
  await check(api, 'flashlight is R', `window.__game.input.bindings.light[0] === 'KeyR' && window.__game.input.label('light') === 'R'`);
  await check(api, 'saved to settings', `window.__game.settings.controls.keys.light[0] === 'KeyR'`);
  // Interact slot 1 -> R (used by Flashlight): swap, Flashlight gets E
  await goRow(api, 'Interact, advance');
  await api.press('Enter'); await api.step(2);
  await key(api, 'KeyR'); await api.step(2);
  await check(api, 'swap on conflict', `window.__game.input.bindings.interact[0] === 'KeyR' && window.__game.input.bindings.light[0] === 'KeyE' && window.__game.input.bindings.skip.includes('KeyR')`);
  await api.shot('rebind_02_swapped');
  // Move up: clear both keys -> the second clear is refused
  await goRow(api, 'Move up');
  await api.press('Enter'); await api.step(2); await key(api, 'Delete'); await api.step(2);
  await api.press('ArrowRight'); await api.press('Enter'); await api.step(2); await key(api, 'Delete'); await api.step(2);
  await check(api, 'Move up keeps a key', `window.__game.input.bindings.up.filter(Boolean).length === 1 && window.__game.overlay.menu.warn`);
  await api.shot('rebind_03_refused');
  // Esc cancels a wait without changing anything
  await api.press('Enter'); await api.step(2); await key(api, 'Escape'); await api.step(2);
  await check(api, 'esc cancels', `!window.__game.overlay.menu.waiting && window.__game.input.bindings.up.filter(Boolean).length === 1`);
  // reload the saved bindings into a fresh map
  await check(api, 'persisted bindings load', `(() => { const g = window.__game, s = JSON.parse(localStorage.getItem('last-railway-settings-v1') || 'null') || g.settings; const I = g.input.constructor; const saved = JSON.stringify(g.input.exportBindings()); g.input.resetBindings(); g.input.loadBindings(s.controls); return JSON.stringify(g.input.exportBindings()) === saved; })()`);
  // gamepad page renders
  await goRow(api, 'Move up'); await api.press('ArrowUp'); await api.press('Enter'); await api.step(2);
  await check(api, 'gamepad page', `window.__game.overlay.menu.device === 'gamepad'`);
  // a stubbed standard gamepad: bind LB (button 4) to a free Flashlight slot
  await api.eval(`window.__pad = { buttons: Array.from({ length: 17 }, () => ({ pressed: false })), axes: [0, 0] }; navigator.getGamepads = () => [window.__pad]; 1`);
  await goRow(api, 'Flashlight');
  await api.press('Enter'); await api.step(3);
  await api.eval(`window.__pad.buttons[4].pressed = true; 1`); await api.step(2);
  await api.eval(`window.__pad.buttons[4].pressed = false; 1`); await api.step(2);
  await check(api, 'gamepad button bound', `window.__game.input.pad.light.includes(4) && !window.__game.overlay.menu.waiting`);
  await api.shot('rebind_04_gamepad');
  await api.eval(`navigator.getGamepads = () => []; window.__game.input.lastDevice = 'keyboard'; 1`);
  await goRow(api, 'Move up'); await api.press('ArrowUp');
  await api.press('Enter'); await api.step(2);
  // reset to defaults
  const n = await api.eval(`window.__game.overlay.menu.rows.length`);
  for (let i = 0; i < 2; i++) await api.press('ArrowUp');
  await check(api, 'on reset row', `window.__game.overlay.menu.rows[window.__game.overlay.menu.row].kind === 'reset'`);
  await api.press('Enter'); await api.step(2);
  await check(api, 'reset to defaults', `window.__game.input.bindings.light[0] === 'KeyF' && window.__game.input.bindings.interact[0] === 'KeyE' && window.__game.input.bindings.up.length === 2 && window.__game.input.pad.light.join() === '2'`);
  void n;
  // Esc backs out to Controls, which shows the live bindings
  await api.press('Escape'); await api.step(2);
  await check(api, 'back to controls', `window.__game.overlay.menu.title === 'Controls'`);
  await api.shot('rebind_05_back');
};
