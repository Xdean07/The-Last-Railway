// E03 optional: the driver's log and cap in the empty cab.
export default async (api) => {
  await api.step(30);
  const C = await api.eval(() => window.__game.interactables.length >= 0 && 704);
  await api.walk([{ parent: 'main', x: 600, y: 36 }, { parent: 'main', x: 724, y: 36 }]);
  await api.until(() => window.__game.objective?.text === 'Stop the train', 900);
  await api.walk([{ parent: 'main', x: 732, y: 30 }]); await api.face('up');
  await api.until(() => window.__game.focus?.id === 'cab.log', 120);
  await api.press('KeyE');
  await api.until(() => !!window.__game.overlay.card, 300); await api.shot('cl_00_log');
  await api.press('KeyE');
  await api.until(() => window.__game.overlay.caption?.text?.startsWith('Twenty-sixteen'), 600); await api.shot('cl_01_line');
  await api.until(() => !window.__game.locks.size, 900);
  await api.walk([{ parent: 'main', x: 716, y: 30 }]); await api.face('up');
  const f = await api.eval(() => window.__game.focus?.id);
  console.log('focus near cap:', f);
  // the prompt must sit over the cap in the frame it is drawn in, also while the train runs and the bark plays
  const promptOff = () => api.eval(() => { const g = window.__game, p = g.overlay.prompt, it = g.interactables.find(i => i.id === 'cab.cap');
    if (!p || !it) return null; const [ix, iy] = g._itWorld(it); return Math.round(Math.abs(p.sx - (ix - g.cam.x) * g.renderer.scale)); });
  let offs = [];
  if (f === 'cab.cap') {
    offs.push(await promptOff());
    await api.press('KeyE'); await api.step(30); offs.push(await promptOff()); await api.shot('cl_02_cap');
    await api.step(45); offs.push(await promptOff());
  }
  const speed = await api.eval(() => window.__game.train.speed);
  const anchored = offs.length === 3 && offs.every(o => o != null && o <= 1);
  console.log(`cap prompt offset px (before, bark, bark+45) at train speed ${Math.round(speed)}: ${offs.join(', ')}`);
  console.log(anchored ? 'PASS cap prompt anchored' : 'FAIL cap prompt drifts off the cap');
  console.log((await api.eval(() => window.__game.objective?.text)) === 'Stop the train' ? 'PASS cab finds' : 'FAIL');
};
