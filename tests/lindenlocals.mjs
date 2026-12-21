// Linden locals in R02: the family and the guard can be talked to; the couple hug, then leave through the house.
export default async (api) => {
  await api.step(30);
  const A = await api.eval(() => { const g = window.__game, f = (id) => { const a = g.actors.find(a => a.id === id); return { x: a.x, y: a.y }; }; return { mum: f('ld.mum'), guard: f('ld.guard'), hug: f('ld.hugA') }; });
  await api.walk([{ x: A.mum.x + 14, y: A.mum.y + 4 }]); await api.face('left');
  await api.shot('ll_00_family');
  await api.until(() => window.__game.focus?.id === 'ld.ld.mum', 120);
  await api.press('KeyE');
  await api.until(() => window.__game.overlay.caption?.text?.startsWith('You were asleep'), 900);
  await api.shot('ll_01_girl');
  await api.until(() => !window.__game.locks.size, 1500);
  await api.walk([{ x: A.hug.x - 30, y: 120 }]);
  await api.shot('ll_02_couple');
  await api.walk([{ x: A.guard.x + 16, y: A.guard.y + 2 }]); await api.face('left');
  await api.until(() => window.__game.focus?.id === 'ld.ld.guard', 120);
  await api.press('KeyE');
  await api.until(() => window.__game.overlay.caption?.text?.startsWith('From Graybridge'), 900);
  await api.shot('ll_03_guard');
  await api.until(() => !window.__game.locks.size, 1500);
  const r = await api.eval(() => { const g = window.__game; return { mum: !!g.flags['ld.ld.mum'], guard: !!g.flags['ld.ld.guard'], hugGone: g.actors.find(a => a.id === 'ld.hugA').hidden }; });
  console.log('LOCALS', JSON.stringify(r), r.mum && r.guard ? 'PASS' : 'FAIL');
};
