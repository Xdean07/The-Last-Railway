// J01 optional: the tally marks on the waiting-room wall by the payphone ('Marks on the wall'), then J02: with the
// marks seen, Eli can ask Mara about them right after her "Lost track of the days" line. The brakes choice after it
// must still work as before. Run with --query=scene=J01.
export default async (api) => {
  await api.step(30);
  await api.eval(() => { const g = window.__game, say = g.say.bind(g); window.__said = []; g.say = function* (sp, t, o) { window.__said.push(t); yield* say(sp, t, o); }; });
  const L = await api.eval(() => window.__game.loc.ashfield.x0);
  const T = await api.eval(() => window.__game.train.x);
  // off the train as in tests/act2.mjs, through the clock moment
  if (await api.eval(() => window.__game.player.x > 740)) await api.walk([{ parent: 'main', x: 784, y: 36 }, { parent: 'main', x: 688, y: 36 }]);
  await api.walk([{ parent: 'main', x: 688, y: 60 }, { parent: 'main', x: 688, y: 76 }, { x: T + 688, y: 60 }]);
  await api.step(90);
  await api.until(() => !window.__game.locks.size, 1500);
  // along the platform to the house end by the payphone, facing the house
  await api.walk([{ x: L + 540, y: 100 }, { x: L + 550, y: 190 }, { x: L + 514, y: 200 }]); await api.face('left'); await api.step(2);
  const f0 = await api.eval(() => window.__game.focus?.id);
  await api.shot('tl_00_prompt');
  if (f0 === 'af.tallies') { await api.press('KeyE'); await api.step(40); await api.shot('tl_01_look'); }
  const seen = await api.eval(() => ({ tallies: !!window.__game.choices.tallies, line: window.__said.some((t) => t.startsWith('Tally marks, in fives')) }));
  await api.until(() => !window.__game.overlay.caption, 600);
  // on to Mara, as in tests/act2.mjs
  await api.walk([{ x: L + 600, y: 150 }, { x: L + 1176, y: 150 }, { x: L + 1176, y: 200 }, { x: L + 1170, y: 240 }]);
  await api.until(() => window.__game.sceneId === 'J02', 600);
  await api.walk([{ x: L + 1168, y: 318 }, { x: L + 1205, y: 330 }]);
  const menus = [];
  for (let i = 0; i < 240; i++) {
    const st = await api.state();
    if (st.card) await api.press('KeyE');
    const opts = await api.eval(() => window.__game.overlay.choice?.options || null);
    if (opts) { menus.push(opts); await api.shot(`tl_0${1 + menus.length}_choice`); await api.press('KeyE'); }
    if (st.scene === 'J03') break;
    await api.step(30);
  }
  const r = await api.eval(() => { const g = window.__game, s = window.__said;
    const i = s.findIndex((t) => t.endsWith('Lost track of the days.')), q = s.findIndex((t) => t.startsWith('The marks on the waiting-room wall')), a = s.findIndex((t) => t.startsWith('...I stopped at a hundred'));
    return { scene: g.sceneId, tallies: !!g.choices.tallies, asked: !!g.choices.tallyAsked, tone: g.choices.maraTone, order: i >= 0 && i < q && q < a }; });
  console.log('TALLIES', JSON.stringify({ f0, seen, menus, ...r }));
  const ok = f0 === 'af.tallies' && seen.tallies && seen.line && menus.length === 2 && menus[0][0].includes('waiting-room wall') && menus[1][0].includes('They work')
    && r.asked && r.order && r.tone === 'cautious' && r.scene === 'J03';
  console.log(ok ? 'PASS tallies: seen in J01, asked in J02, brakes choice after' : 'FAIL tallies');
};
