// E01 -> E03 golden path (starts at E01 checkpoint).
export default async (api) => {
  await api.until(() => !window.__game.locks.size, 4000);
  await api.shot('e01_00_awake');
  await api.press('KeyE'); await api.step(10);            // stand up
  await api.walk([{ parent: 'main', x: 200, y: 36 }, { parent: 'main', x: 276, y: 44 }]);
  await api.eval(() => { window.__game.player.dir = 'down'; });
  await api.step(4); await api.shot('e01_01_cabinet');
  await api.press('KeyE'); await api.step(20); await api.shot('e01_02_card');
  await api.press('KeyE');
  await api.until(() => window.__game.sceneId === 'E02', 600);
  await api.step(200); await api.shot('e02_00_dark');
  await api.until(() => window.__game.objective?.text === 'Restore power to the door', 900);
  await api.walk([{ parent: 'main', x: 276, y: 34 }]);
  await api.eval(() => { window.__game.player.dir = 'up'; });
  await api.step(4); await api.shot('e02_01_panel_prompt');
  await api.press('KeyE'); await api.step(4); await api.shot('e02_02_panel');
  await api.press('KeyE');                                // isolator
  await api.press('ArrowRight'); await api.press('KeyE'); // branch I (wrong)
  await api.press('ArrowRight'); await api.press('ArrowRight'); await api.press('ArrowRight'); await api.press('KeyE'); // engage
  await api.step(10); await api.shot('e02_03_wrong');
  await api.press('ArrowLeft'); await api.press('KeyE');  // III
  await api.press('ArrowRight'); await api.press('KeyE'); // engage
  await api.step(20); await api.shot('e02_04_solved');
  await api.step(150); await api.shot('e02_05_sweep');
  await api.until(() => window.__game.sceneId === 'E03', 2400);
  await api.shot('e03_00_start');
  await api.walk([{ parent: 'main', x: 330, y: 36 }, { parent: 'main', x: 600, y: 36 }, { parent: 'main', x: 700, y: 36 }, { parent: 'main', x: 730, y: 36 }]);
  await api.until(() => window.__game.objective?.text === 'Stop the train', 900);
  await api.walk([{ parent: 'main', x: 784, y: 36 }, { parent: 'main', x: 784, y: 31 }]);
  await api.eval(() => { window.__game.player.dir = 'up'; });
  await api.step(4); await api.shot('e03_01_cab');
  await api.press('KeyE'); await api.step(4); await api.shot('e03_02_desk');
  await api.press('KeyE'); await api.press('KeyE');       // throttle 2 -> 1 -> OFF ... (cycles)
  await api.step(4);
  const thr = await api.eval(() => window.__game.overlay.panel?.thr);
  if (thr !== 0) await api.press('KeyE');
  await api.press('ArrowRight'); await api.press('KeyE'); await api.press('KeyE'); // brake HOLD -> SERVICE
  await api.step(120); await api.shot('e03_03_braking');
  await api.step(500); await api.shot('e03_04_approach');
  await api.until(() => window.__game.facts.has('ashfield_stopped'), 3000);
  await api.step(60); await api.shot('e03_05_stopped');
  await api.walk([{ parent: 'main', x: 784, y: 36 }, { parent: 'main', x: 784, y: 31 }]);
  await api.eval(() => { window.__game.player.dir = 'up'; });
  await api.press('KeyE'); await api.press('ArrowRight'); await api.press('ArrowRight'); await api.press('KeyE');
  await api.step(120); await api.shot('e03_06_doors');
  await api.until(() => window.__game.sceneId === 'J01', 600);
  console.log(JSON.stringify(await api.state()));
};
