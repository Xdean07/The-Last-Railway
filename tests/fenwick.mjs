// L05 Fenwick: the lit 19:42 on the other line; knock to wake the nurse; the third table slides past; back aboard.
export default async (api) => {
  await api.until(() => window.__game.overlay.caption?.text?.startsWith('Coach A. All lit up'), 3000); await api.shot('fw_00_arrive');
  await api.until(() => window.__game.objective?.text === 'Look at the other train' && !window.__game.locks.size, 3000);
  const E = await api.eval(() => { const e = window.__game.world.trains.echo; return { x: e.x, y0: e.y0 }; });
  // walk there as a player does (island legs at y -48, south of the lamp posts on its centre line): out of the v2 door, east along the platform, over the boards past the front of
  // the train and back west along the island (a teleport only if a leg fails, so the rest of the test still runs)
  const F = await api.eval(() => { const g = window.__game; return { T: g.train.x, cx: g.loc.fenwick.crossing.x }; });
  const onIsland = () => api.eval(() => { const p = window.__game.player; return p.parent === 'world' && p.y < -30 && p.y > -80; });
  const leg = async (pts, x) => {
    await api.walk(pts);
    const p = await api.eval(() => { const q = window.__game.player; return { parent: q.parent, x: q.x, y: q.y }; });
    if (!(p.parent === 'world' && p.y < -30 && p.y > -80 && Math.abs(p.x - x) < 6)) { console.log('FENWICK walk fell back to tp at', x, JSON.stringify(p)); await api.tp(x, -48); }
  };
  // from the cab (or beside the desk) along the corridor to the v2 vestibule first: the cab wall is in the way straight down
  if (await api.eval(() => window.__game.player.x > 740)) await api.walk([{ parent: 'main', x: 784, y: 36 }]);
  await api.walk([{ parent: 'main', x: 688, y: 36 }, { parent: 'main', x: 688, y: 60 }, { parent: 'main', x: 688, y: 76 }, { x: F.T + 688, y: 60 }, { x: F.cx, y: 60 }, { x: F.cx, y: -48 }]);
  if (!(await onIsland())) console.log('FENWICK did not reach the island over the crossing');
  await leg([{ x: E.x + 420, y: -48 }], E.x + 420); await api.face('up'); await api.step(150); await api.shot('fw_01_island');
  await leg([{ x: E.x + 170, y: -48 }], E.x + 170); await api.face('up'); await api.step(90); await api.shot('fw_02_student');
  await leg([{ x: E.x + 50, y: -48 }], E.x + 50); await api.face('up'); await api.step(30);
  await api.until(() => window.__game.focus?.id === 'fw.knock', 200);
  await api.press('KeyE');
  await api.until(() => window.__game.overlay.caption?.text?.startsWith('Fenwick. Oh'), 2400); await api.shot('fw_03_nurse');
  await api.until(() => window.__game.overlay.caption?.text?.startsWith('She walked right past'), 2400);
  await api.step(240); await api.shot('fw_03b_stairs');
  await api.until(() => window.__game.overlay.choice, 3600); await api.shot('fw_04_sleeper');
  await api.press('Enter');
  await api.until(() => window.__game.objective?.text === 'Back to the train', 3600); await api.shot('fw_05_gone');
  await api.eval(() => { const g = window.__game, p = g.player; p.setParent(g.world, 'main'); p.x = 688; p.y = 40; });
  await api.until(() => window.__game.overlay.caption?.text?.startsWith('Good. Somebody'), 3000); await api.shot('fw_06_mara');
  await api.until(() => window.__game.sceneId === 'F01', 3600);
  const r = await api.eval(() => { const g = window.__game; return { woken: !!g.choices.nurseWoken, sleeper: g.choices.fenwickSleeper, fact: g.facts.has('fenwick_passed'), echo: g.world.trains.echo.visible, fw: g.actors.filter(a => String(a.id).startsWith('fw.')).length, loc: g.world.locations.some(l => l.id === 'fenwick') }; });
  console.log('FENWICK', JSON.stringify(r), r.woken && r.sleeper && r.fact && !r.echo && !r.fw && !r.loc ? 'PASS' : 'FAIL');
};
