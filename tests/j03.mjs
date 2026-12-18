export default async (api) => {
  await api.step(30);
  const loc = await api.eval(() => { const l = window.__game.loc.ashfield; return { x0: l.x0, cab: l.cab, dg: l.diagram, lv: l.lever, T: window.__game.train.x }; });
  await api.walk([{ x: loc.x0 + 1178, y: 240 }, { x: loc.x0 + 1178, y: 180 }, { x: loc.x0 + 1000, y: 100 }, { x: loc.cab.x + 30, y: 100 }, { x: loc.cab.x + 30, y: 136 }, { x: loc.cab.x, y: 136 }]);
  await api.face('up'); await api.step(4); await api.shot('j03_01_west');
  await api.press('KeyE'); await api.step(4); await api.shot('j03_02_cabinet');
  await api.press('KeyE'); await api.press('ArrowRight'); await api.press('ArrowRight'); await api.press('KeyE'); await api.press('ArrowRight'); await api.press('ArrowRight'); await api.press('KeyE');
  await api.step(150);
  await api.walk([{ x: loc.cab.x + 30, y: 150 }, { x: loc.dg.x, y: 150 }]); await api.face('up');
  await api.step(4); await api.press('KeyE'); await api.step(4); await api.shot('j03_03_diagram'); await api.press('Escape');
  await api.walk([{ x: loc.lv.x, y: 150 }, { x: loc.lv.x, y: 128 }]); await api.face('up');
  await api.step(4); await api.press('KeyE'); await api.step(4);
  await api.press('ArrowRight'); await api.press('ArrowRight'); await api.press('KeyE'); await api.press('ArrowLeft'); await api.press('ArrowLeft'); await api.press('ArrowLeft'); await api.press('KeyE');
  await api.step(30); await api.shot('j03_04_loop');
  await api.step(100); await api.press('KeyE'); // lever 1 back
  await api.press('ArrowRight'); await api.press('KeyE'); // A reverse
  await api.press('ArrowRight'); await api.press('ArrowRight'); await api.press('KeyE'); // B normal
  await api.press('ArrowLeft'); await api.press('ArrowLeft'); await api.press('ArrowLeft'); await api.press('KeyE'); // lever1
  await api.step(40); await api.shot('j03_05_levers');
  await api.until(() => window.__game.objective?.text?.startsWith('Return'), 900);
  await api.shot('j03_06_green');
  await api.walk([{ x: loc.lv.x, y: 140 }, { x: loc.cab.x + 30, y: 140 }, { x: loc.cab.x + 30, y: 100 }, { x: loc.T + 688, y: 100 }, { x: loc.T + 688, y: 60 }, { x: loc.T + 688, y: 32 }, { parent: 'main', x: 688, y: 36 }, { parent: 'main', x: 784, y: 36 }]);
  await api.step(240); await api.shot('j03_07_aboard');
  await api.walk([{ parent: 'main', x: 784, y: 31 }]); await api.face('up');
  await api.press('KeyE'); await api.step(4); await api.shot('j03_08_desk');
  await api.press('KeyE'); await api.press('ArrowRight'); await api.press('KeyE'); await api.press('ArrowRight'); await api.press('KeyE');
  await api.step(300); await api.shot('j03_09_moving');
  await api.walk([{ parent: 'main', x: 700, y: 36 }, { parent: 'main', x: 300, y: 36 }, { parent: 'main', x: 108, y: 34 }]); await api.face('up');
  await api.until(() => window.__game.focus?.id === 'seat', 900);
  await api.press('KeyE'); await api.step(400); await api.shot('j03_10_tea');
  await api.until(() => window.__game.sceneId === 'C01', 4000);
  console.log(JSON.stringify(await api.state()));
};
