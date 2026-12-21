// C02 optional: climb the North Yard water tower and see the far lamp with its waiting figure.
export default async (api) => {
  await api.step(30);
  await api.until(() => !window.__game.locks.size, 1200);
  const T = await api.eval(() => { const i = window.__game.interactables.find(i => i.id === 'ny.tower'); return { x: i.x, y: i.y }; });
  await api.tp(T.x, T.y + 10); await api.face('up');
  await api.until(() => window.__game.focus?.id === 'ny.tower', 120);
  await api.shot('tw_00_foot');
  await api.press('KeyE');
  await api.until(() => window.__game.overlay.caption?.text?.startsWith('You can see'), 600); await api.shot('tw_01_top');
  await api.until(() => window.__game.overlay.caption?.text?.startsWith('One lamp'), 1200); await api.shot('tw_02_farlamp');
  await api.until(() => !window.__game.locks.size, 1200);
  const r = await api.eval(() => ({ looked: !!window.__game.flags.towerLooked, hidden: window.__game.player.hidden, far: !!window.__game.choices.farLamp }));
  console.log('TOWER', JSON.stringify(r), r.looked && r.far && !r.hidden ? 'PASS' : 'FAIL');
};
