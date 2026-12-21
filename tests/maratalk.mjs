// Optional Mara conversations (J03..F02): the prompt follows her, topics unlock with the story, each is had once.
export default async (api) => {
  await api.step(60);
  await api.until(() => { const g = window.__game; return !g.locks.size && g.director.directed <= 0; }, 3000);
  const m = await api.eval(() => { const g = window.__game, a = g.actors.find(a => a.id === 'mara'); return { par: a.parent, x: a.x, y: a.y, pp: g.player.parent }; });
  console.log('mara', JSON.stringify(m));
  await api.walk([{ parent: m.par, x: m.x - 12, y: m.y }]); await api.face('right'); await api.step(4);
  const f = await api.eval(() => window.__game.focus?.id); console.log('focus', f);
  if (f !== 'mara.chat') { console.log('FAIL no chat focus'); return; }
  await api.press('KeyE'); await api.until(() => window.__game.overlay.choice, 200); await api.shot('menu');
  const n0 = await api.eval(() => window.__game.overlay.choice.options?.length ?? window.__game.overlay.choice.items?.length);
  await api.press('KeyE');
  await api.until(() => !window.__game.locks.size, 2000);
  console.log('talks', JSON.stringify(await api.eval(() => window.__game.choices.maraTalks)), 'options', n0);
  console.log((await api.eval(() => (window.__game.choices.maraTalks || []).length)) === 1 ? 'PASS mara talk' : 'FAIL');
};
