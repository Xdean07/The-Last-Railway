const pressAll = async (api, keys) => { for (const k of keys) await api.press(k); };
export default async (api) => {
  await api.step(30);
  await api.shot('c03_00_whistle');
  const cr = await api.eval(() => window.__game.loc.yard.crossing);
  await api.tp(cr.x, 50); await api.walk([{ x: cr.x, y: -40 }, { x: cr.x + 100, y: -50 }]);
  await api.until(() => window.__game.world.trains.echo.visible, 600);
  for (let i = 0; i < 6; i++) { await api.step(70); await api.shot('c03_01_pass' + i); }
  await api.until(() => window.__game.sceneId === 'C04', 2400);
  await api.shot('c03_03_after');
  await api.tp(560, 36, 'main', 'up'); await api.walk([{ parent: 'main', x: 576, y: 30 }]); await api.face('up');
  await api.press('KeyE'); await api.step(4);
  await pressAll(api, ['KeyE', 'ArrowRight', 'KeyE', 'ArrowLeft', 'KeyE', 'ArrowRight', 'ArrowRight', 'KeyE']);
  await api.step(200); await api.shot('c04_00_warm');
  await api.until(() => window.__game.objective?.text?.startsWith('Talk to Mara'), 2400);
  const mp = await api.eval(() => { const m = window.__game.actors.find(a => a.id === 'mara'); return { x: m.x, y: m.y }; });
  await api.walk([{ parent: 'main', x: mp.x - 14, y: 36 }]); await api.face('right');
  await api.step(4); await api.shot('c04_01_prompt');
  await api.press('KeyE'); await api.step(4); await api.shot('c04_02_choice'); await api.press('ArrowDown'); await api.press('KeyE');
  await api.until(() => window.__game.sceneId === 'L01', 3000);
  await api.shot('c04_02_depart');
  console.log(JSON.stringify(await api.state()));
};
