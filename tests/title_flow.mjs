// Title screen: fade-in, prompt, menu, chapter select, and the finished-game variant with Credits.
const check = async (api, what, js) => { const v = await api.eval(js); if (!v) throw new Error('FAILED: ' + what); console.log('ok', what); };
const PKEY = 'last-railway-save-v1.progress';
const reTitle = (api) => api.eval(`window.__game.makePauseMenu().items.find(i => i.label === 'Quit to title').act(); 1`);
const pick = (api, label) => api.eval(`(() => { const m = window.__game.overlay.menu; const i = m.items.findIndex(x => x.label === '${label}'); m.index = i; return i; })()`);
export default async (api) => {
  await api.eval(`localStorage.removeItem('${PKEY}'); 1`);
  await reTitle(api); await api.step(2);
  await api.step(60); await api.shot('title_00_fadein');
  await check(api, 'prompt stage first', `window.__game.overlay.menu.constructor.name === 'TitlePrompt'`);
  await api.step(300); await api.shot('title_01_prompt');
  await api.press('KeyE'); await api.step(4);
  await check(api, 'menu after a key', `window.__game.overlay.menu.isTitle && !!window.__game.overlay.menu.items`);
  await check(api, 'no Credits before finishing', `!window.__game.overlay.menu.items.some(i => i.label === 'Credits')`);
  await api.step(30); await api.shot('title_02_menu');
  await check(api, 'clock held at 19:41', `window.__game.world.clockText === '19:41'`);
  // camera drifts
  const x0 = await api.eval('window.__game.cam.x'); await api.step(600); const x1 = await api.eval('window.__game.cam.x');
  if (Math.abs(x1 - x0) < 20) throw new Error('FAILED: camera drift'); console.log('ok camera drift', Math.round(x1 - x0));
  // part-way through: chapter select lists all seven, later ones locked and unnamed
  await api.eval(`localStorage.setItem('${PKEY}', JSON.stringify({ furthest: 12 })); 1`);
  await reTitle(api); await api.step(40); await api.press('KeyE'); await api.step(4);
  await pick(api, 'Chapters'); await api.press('KeyE'); await api.step(4);
  await check(api, 'seven chapters listed', `window.__game.overlay.menu.items.length === 8`);
  await check(api, 'locked ones unnamed', `window.__game.overlay.menu.items.filter(i => i.disabled).every(i => i.label.endsWith('· · ·')) && window.__game.overlay.menu.items.some(i => i.disabled)`);
  await api.shot('title_03_chapters');
  await api.press('Escape'); await api.step(4);
  // finished: the clock has moved on, Credits appears and plays, Back returns to the title
  await api.eval(`localStorage.setItem('${PKEY}', JSON.stringify({ furthest: 99, completed: true })); 1`);
  await reTitle(api); await api.step(400); await api.press('KeyE'); await api.step(30);
  await check(api, 'clock moved on after finishing', `window.__game.world.clockText === '19:42'`);
  await check(api, 'Credits in the menu', `window.__game.overlay.menu.items.some(i => i.label === 'Credits')`);
  await api.shot('title_04_finished');
  await pick(api, 'Chapters'); await api.press('KeyE'); await api.step(4);
  await check(api, 'all chapters named after finishing', `window.__game.overlay.menu.items.every(i => !i.disabled)`);
  await api.shot('title_05_chapters_all');
  await api.press('Escape'); await api.step(4);
  await pick(api, 'Credits'); await api.press('KeyE'); await api.step(4);
  await check(api, 'credits rolling', `window.__game.overlay.menu.constructor.name === 'CreditsRoll'`);
  await api.step(900); await api.shot('title_06_credits');
  await api.press('Escape'); await api.step(4);
  await check(api, 'back to the title menu', `window.__game.overlay.menu.isTitle && window.__game.overlay.menu.items.some(i => i.label === 'Credits')`);
  // and the roll ends by itself (held interact plays it 4x)
  await pick(api, 'Credits'); await api.press('KeyE'); await api.step(4);
  await api.eval(`window.__hold('KeyE', true); 1`); await api.step(60 * 20); await api.eval(`window.__hold('KeyE', false); 1`);
  await check(api, 'roll ends and returns', `window.__game.overlay.menu.isTitle === true`);
  await api.eval(`localStorage.removeItem('${PKEY}'); 1`);
};
