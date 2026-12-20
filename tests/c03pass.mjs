export default async (api) => {
  await api.step(30);
  const cr = await api.eval(() => window.__game.loc.yard.crossing);
  await api.tp(cr.x, 50); await api.walk([{ x: cr.x, y: -46 }, { x: cr.x + 90, y: -50 }]);
  await api.until(() => window.__game.world.trains.echo.visible, 600, 5);
  await api.until(() => { const g = window.__game; return g.world.trains.echo.x + 200 > g.player.x - 150; }, 900, 5);
  for (let i = 0; i < 5; i++) { await api.shot('pass' + i); await api.step(20); }
};
