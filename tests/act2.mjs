// J01 -> J03 golden path.
export default async (api) => {
  await api.step(30);
  const L = await api.eval(() => window.__game.loc.ashfield.x0);
  const T = await api.eval(() => window.__game.train.x);
  // arriving from E03 Eli is still at the cab desk: along the corridor first, then out of the v2 door
  if (await api.eval(() => window.__game.player.x > 740)) await api.walk([{ parent: 'main', x: 784, y: 36 }, { parent: 'main', x: 688, y: 36 }]);
  await api.walk([{ parent: 'main', x: 688, y: 60 }, { parent: 'main', x: 688, y: 76 }, { x: T + 688, y: 60 }]);
  await api.step(90); await api.shot('j01_00_clock');
  await api.until(() => !window.__game.locks.size, 1500);
  await api.shot('j01_01_platform');
  await api.walk([{ x: L + 1176, y: 150 }, { x: L + 1176, y: 200 }, { x: L + 1170, y: 240 }]);
  await api.until(() => window.__game.sceneId === 'J02', 600);
  await api.walk([{ x: L + 1168, y: 318 }, { x: L + 1205, y: 330 }]);
  await api.step(60); await api.shot('j02_00_meet');
  for (let i = 0; i < 80; i++) {
    const st = await api.state();
    if (st.card) { await api.shot('j02_01_drawing'); await api.press('KeyE'); }
    if (await api.eval(() => !!window.__game.overlay.choice)) { await api.shot('j02_02_choice'); await api.press('KeyE'); }
    if (st.scene === 'J03') break;
    await api.step(60);
  }
  await api.step(30); await api.shot('j03_00_follow');
  await api.walk([{ x: L + 1168, y: 318 }, { x: L + 1170, y: 240 }, { x: L + 1178, y: 180 }, { x: L + 1000, y: 128 }, { x: L + 620, y: 128 }, { x: L + 260, y: 128 }]);
  await api.shot('j03_01_west');
  await api.eval(() => { window.__game.player.dir = 'up'; });
  // cabinet at loc.cab
  const cab = await api.eval(() => window.__game.loc.ashfield.cab);
  await api.walk([{ x: cab.x, y: cab.y + 20 }]); await api.eval(() => { window.__game.player.dir = 'up'; });
  await api.step(4); await api.press('KeyE'); await api.step(4); await api.shot('j03_02_cabinet');
  await api.press('KeyE'); await api.press('ArrowRight'); await api.press('ArrowRight'); await api.press('KeyE'); await api.press('ArrowRight'); await api.press('ArrowRight'); await api.press('KeyE');
  await api.step(120);
  const dg = await api.eval(() => window.__game.loc.ashfield.diagram);
  await api.walk([{ x: dg.x, y: dg.y + 14 }]); await api.eval(() => { window.__game.player.dir = 'up'; });
  await api.step(4); await api.press('KeyE'); await api.step(4); await api.shot('j03_03_diagram'); await api.press('Escape');
  const lv = await api.eval(() => window.__game.loc.ashfield.lever);
  await api.walk([{ x: lv.x, y: lv.y + 14 }]); await api.eval(() => { window.__game.player.dir = 'up'; });
  await api.step(4); await api.press('KeyE'); await api.step(4);
  // lever 2 (cursor starts on lever 2), pull: A reverse
  await api.press('KeyE');
  await api.press('ArrowLeft'); await api.press('KeyE'); // lever 1
  await api.step(40); await api.shot('j03_04_levers');
  await api.step(200);
  await api.until(() => window.__game.objective?.text?.startsWith('Return'), 900);
  await api.shot('j03_05_green');
  await api.walk([{ x: T + 688, y: 60 }, { x: T + 688, y: 30 }, { parent: 'main', x: 688, y: 36 }, { parent: 'main', x: 784, y: 36 }]);
  await api.step(200);
  await api.walk([{ parent: 'main', x: 784, y: 31 }]); await api.eval(() => { window.__game.player.dir = 'up'; });
  await api.press('KeyE'); await api.step(4); await api.shot('j03_06_depart');
  await api.press('KeyE'); await api.press('ArrowRight'); await api.press('KeyE'); await api.press('ArrowRight'); await api.press('KeyE');
  await api.step(200); await api.shot('j03_07_moving');
  await api.walk([{ parent: 'main', x: 700, y: 36 }, { parent: 'main', x: 300, y: 36 }, { parent: 'main', x: 108, y: 34 }]);
  await api.eval(() => { window.__game.player.dir = 'up'; });
  await api.until(() => window.__game.focus?.id === 'seat', 600);
  await api.press('KeyE'); await api.step(300); await api.shot('j03_08_tea');
  await api.until(() => window.__game.sceneId === 'C01', 3000);
  console.log(JSON.stringify(await api.state()));
};
