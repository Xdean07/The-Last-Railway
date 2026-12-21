// F04 -> R01 seam: the train must arrive at Linden when played straight through (no ?scene jump into R01).
const keys = async (api, ks) => { for (const k of ks) await api.press(k); };
export default async (api) => {
  await api.step(30);
  const M = await api.eval(() => { const g = window.__game; return { cx: g.loc.concourse.crossing.x, T: g.train.x, px: g.player.x, py: g.player.y, par: g.player.parent }; });
  console.log('start', JSON.stringify(M));
  await api.until(() => window.__game.objective, 1200);
  const p = await api.eval(() => { const pl = window.__game.player; return { parent: pl.parent, x: pl.x, y: pl.y }; });
  if (p.parent === 'world') await api.walk([{ x: M.cx, y: p.y }, { x: M.cx, y: 70 }, { x: M.T + 688, y: 70 }, { x: M.T + 688, y: 40 }, { parent: 'main', x: 688, y: 40 }, { parent: 'main', x: 688, y: 36 }]);
  await api.walk([{ parent: 'main', x: 784, y: 36 }, { parent: 'main', x: 784, y: 31 }]);
  await api.face('up'); await api.press('KeyE'); await api.step(4);
  await keys(api, ['KeyE', 'ArrowRight', 'KeyE', 'ArrowRight', 'KeyE']);
  await api.step(200);
  await api.walk([{ parent: 'main', x: 700, y: 36 }, { parent: 'main', x: 300, y: 36 }, { parent: 'main', x: 108, y: 34 }]); await api.face('up');
  await api.until(() => window.__game.focus?.id === 'seat23', 600);
  await api.press('KeyE');
  await api.until(() => window.__game.sceneId === 'R01', 4000);
  const ok = await api.until(() => window.__game.overlay.caption?.text?.startsWith('Linden.'), 3000);
  await api.shot('r01_linden');
  console.log(ok ? 'PASS F04->R01 arrives at Linden' : 'FAIL no arrival');
};
