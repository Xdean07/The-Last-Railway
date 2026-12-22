// L05 Fenwick: the lit 19:42 on the other line; knock to wake the nurse; the third table slides past; back aboard.
export default async (api) => {
  await api.until(() => window.__game.overlay.caption?.text?.startsWith('Coach A. All lit up'), 3000); await api.shot('fw_00_arrive');
  await api.until(() => window.__game.objective?.text === 'Look at the other train' && !window.__game.locks.size, 3000);
  const E = await api.eval(() => { const e = window.__game.world.trains.echo; return { x: e.x, y0: e.y0 }; });
  await api.tp(E.x + 420, -54); await api.face('up'); await api.step(150); await api.shot('fw_01_island');
  await api.tp(E.x + 170, -54); await api.face('up'); await api.step(90); await api.shot('fw_02_student');
  await api.tp(E.x + 50, -54); await api.face('up'); await api.step(30);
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
