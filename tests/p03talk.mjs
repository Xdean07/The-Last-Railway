// P03 optional passenger talks, then their echoes on the empty seats in E01 (choices carried over)
export default async (api) => {
  await api.step(120);
  await api.until(() => window.__game.focus?.id === 'stand', 300);
  await api.press('KeyE'); await api.step(10);
  const talk = async (id, pt, dir) => {
    await api.walk([pt]); await api.face(dir); await api.step(4);
    const f = await api.eval(() => window.__game.focus?.id); console.log('focus', id, f);
    await api.press('KeyE'); await api.step(20);
    for (let i = 0; i < 60; i++) { const st = await api.eval(() => ({ ch: !!window.__game.overlay.choice, l: window.__game.locks.size })); if (st.ch) { await api.shot('p03_choice'); await api.press('KeyE'); } if (!st.l) break; await api.step(30); }
  };
  await api.walk([{ parent: 'main', x: 120, y: 36 }]);
  await talk('p3', { parent: 'main', x: 185, y: 36 }, 'up');
  await talk('p4', { parent: 'main', x: 168, y: 38 }, 'down');
  await api.shot('p03_student');
  await talk('p2', { parent: 'main', x: 50, y: 38 }, 'down');
  await talk('p5', { parent: 'main', x: 225, y: 38 }, 'down');
  console.log('met', JSON.stringify(await api.eval(() => window.__game.choices)));
  await api.walk([{ parent: 'main', x: 107, y: 34 }]); await api.face('up');
  await api.until(() => window.__game.focus?.id === 'stand', 200); await api.press('KeyE');
  await api.until(() => window.__game.sceneId === 'E01', 4000);
  await api.until(() => window.__game.objective?.text?.startsWith('Find someone'), 3000);
  await api.until(() => window.__game.focus?.id === 'seat', 300); await api.press('KeyE'); await api.step(20);
  await api.walk([{ parent: 'main', x: 185, y: 34 }]); await api.face('up'); await api.step(4);
  console.log('focus', await api.eval(() => window.__game.focus?.id));
  await api.press('KeyE'); await api.until(() => window.__game.overlay.card, 300); await api.shot('e01_crossword');
  await api.press('KeyE'); await api.step(10);
  await api.walk([{ parent: 'main', x: 168, y: 40 }]); await api.face('down'); await api.press('KeyE'); await api.until(() => window.__game.overlay.card, 300); await api.shot('e01_sketch');
};
