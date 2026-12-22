// C04 optional: tea from the galley flask with Mara, after the heater is back.
export default async (api) => {
  await api.until(() => window.__game.interactables.some(i => i.id === 'install'), 600);
  await api.eval(() => { const g = window.__game; g.overlay.panel = null; });
  await api.eval(() => { const g = window.__game; const i = g.interactables.find(i => i.id === 'install'); });
  // solve the install directly (the panel is covered by act3.mjs)
  await api.eval(() => { const g = window.__game, i = g.interactables.find(i => i.id === 'install'); i.act(g); g.overlay.panel.o.onSolve(); g.overlay.panel = null; });
  await api.until(() => window.__game.interactables.some(i => i.id === 'tea') && !window.__game.locks.size, 3000);
  const T = await api.eval(() => { const i = window.__game.interactables.find(i => i.id === 'tea'); return { x: i.x, y: i.y }; });
  await api.tp(T.x, T.y + 12, 'main'); await api.face('up'); await api.step(6);
  await api.until(() => window.__game.focus?.id === 'tea', 200);
  await api.press('KeyE');
  const ok = await api.until(() => window.__game.overlay.caption?.text?.startsWith('You sound like Nell'), 2400);
  await api.shot('c04_tea');
  await api.until(() => !window.__game.locks.size, 1200);
  console.log(ok && await api.eval(() => window.__game.choices.c04tea) ? 'PASS c04 tea' : 'FAIL c04 tea');
};
