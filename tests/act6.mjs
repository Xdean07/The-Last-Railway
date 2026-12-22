// Act 6: R01 waking at Linden, off the train; R02 reunion and hug; R03 the clock goes back, credits, title.
export default async (api) => {
  await api.step(30);
  if (await api.eval(() => window.__game.sceneId === 'R01')) {
  await api.shot('r01_00_fadein');
  await api.until(() => window.__game.overlay.caption?.text?.startsWith('Linden.'), 3000);
  await api.shot('r01_01_announce');
  await api.until(() => window.__game.overlay.caption?.text?.startsWith('...What'), 3000);
  await api.shot('r01_02_dream');
  await api.until(() => window.__game.objective?.text?.startsWith('Get off'), 2000);
  await api.step(60); await api.shot('r01_03_empty');
  await api.press('KeyE'); await api.step(20);
  const D = await api.eval(() => { const g = window.__game; return { tx: g.train.x }; });
  await api.walk([{ parent: 'main', x: 200, y: 36 }, { parent: 'main', x: 336, y: 36 }, { parent: 'main', x: 336, y: 62 }, { x: D.tx + 336, y: 80 }]);
  await api.until(() => window.__game.sceneId === 'R02', 600);
  }
  if (await api.eval(() => window.__game.sceneId === 'R02')) {
  await api.step(30); await api.shot('r02_00_platform');
  const P = await api.eval(() => { const l = window.__game.loc.linden; return l.passage; });
  await api.walk([{ x: P.x + 26, y: 166 }, { x: P.x + 26, y: P.y + 14 }], 2400);
  await api.step(30); await api.shot('r02_01_wave');
  await api.walk([{ x: P.x + 26, y: P.y + 38 }]);
  await api.until(() => window.__game.interactables.some(i => i.id === 'hug'), 900);
  const G = await api.eval(() => { const a = window.__game.actors.find(a => a.id === 'grandpa'); return { x: a.x, y: a.y }; });
  await api.walk([{ x: G.x - 10, y: G.y }]); await api.face('right');
  await api.until(() => window.__game.focus?.id === 'hug', 300);
  await api.shot('r02_02_meet');
  await api.press('KeyE'); await api.step(150); await api.shot('r02_03_hug');
  await api.until(() => window.__game.overlay.caption?.text?.startsWith('Hungry'), 3000);
  await api.shot('r02_04_soup');
  // telling Grandpa about the dream: take every topic, then "Let's go home." (api.goHomeAtOnce, set by the plain
  // chain: "Let's go home." straight away, the last option, one up from the first)
  for (let k = 0; k < 5; k++) {
    const st = await api.until(() => window.__game.overlay.choice || window.__game.sceneId === 'R03', 3000);
    const n = await api.eval(() => window.__game.overlay.choice?.options?.length || 0);
    if (!n) break;
    if (k === 0) await api.shot('r02_05_tell');
    if (api.goHomeAtOnce) { await api.press('ArrowUp'); await api.step(2); }
    await api.press('Enter'); await api.step(10);
  }
  console.log('told', JSON.stringify(await api.eval(() => window.__game.choices.toldGrandpa)));
  await api.until(() => window.__game.sceneId === 'R03', 3000);
  }
  await api.step(200); await api.shot('r03_00_leave');
  await api.until(() => window.__game.facts.has('clock_returns_2016'), 3000);
  await api.shot('r03_01_2016');
  await api.until(() => window.__game.forceInside > 0.5, 3000);
  await api.step(200); await api.shot('r03_02_seat');
  await api.until(() => window.__game.overlay.caption?.text?.startsWith('Your arrival'), 3000);
  await api.shot('r03_03_arrival');
  await api.until(() => window.__game.overlay.panel, 1500);
  await api.step(600); await api.shot('r03_04_credits');
  await api.hold('KeyE', true);
  await api.until(() => window.__game.mode === 'title', 12000);
  await api.hold('KeyE', false);
  await api.step(240); await api.shot('r03_05_title');
  console.log(JSON.stringify(await api.state()));
};
