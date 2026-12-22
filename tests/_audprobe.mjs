// probe: audio levels around boarding, real time
export default async (api) => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  await api.step(30);
  await api.eval(() => { const g = window.__game; g.audio.unlock(); });
  await sleep(500);
  await api.eval(() => {
    const g = window.__game, e = g.audio.engine, c = e.ctx;
    const taps = { master: e.master, music: e.musicBus, amb: e.ambBus, sfx: e.sfxBus, extLP: e.extLP, extGain: e.extGain, wheelLP: e.wheelLP, rumble: e.rumbleGain };
    const an = {}; for (const k in taps) { if (!taps[k]) continue; const a = c.createAnalyser(); a.fftSize = 2048; taps[k].connect(a); an[k] = a; }
    const buf = new Float32Array(2048);
    window.__alog = [];
    window.__aint = setInterval(() => {
      const row = { t: +c.currentTime.toFixed(2), st: c.state, inside: +g.world.insideFade.toFixed(2), inTrain: g.inTrain(), parent: g.player.parent };
      for (const k in an) { an[k].getFloatTimeDomainData(buf); let pk = 0, nan = 0; for (const v of buf) { if (!Number.isFinite(v)) nan++; else pk = Math.max(pk, Math.abs(v)); } row[k] = nan ? 'NaN' + nan : +pk.toFixed(3); }
      row.extLPf = +e.extLP.frequency.value.toFixed(0);
      window.__alog.push(row);
    }, 100);
  });
  console.log('state', JSON.stringify(await api.state()));
  // out of the train (manual steps), then back in through the door in real time
  if (await api.eval(() => window.__game.player.x > 740)) await api.walk([{ parent: 'main', x: 784, y: 36 }, { parent: 'main', x: 688, y: 36 }]);
  const T = await api.eval(() => window.__game.train.x);
  await api.walk([{ parent: 'main', x: 688, y: 36 }, { parent: 'main', x: 688, y: 60 }, { parent: 'main', x: 688, y: 76 }, { x: T + 688, y: 80 }]);
  await api.until(() => !window.__game.locks.size, 3000);
  console.log('outside', JSON.stringify(await api.state()));
  // from here the game runs in real time: one tick per 16.7 ms from a page timer (the RAF loop is stopped)
  await api.eval(() => { window.__manual = true; window.__alog.push({ mark: 'outside, waiting' }); window.__tick = setInterval(() => window.__step(1), 1000 / 60); });
  await sleep(4000);
  await api.eval(() => { window.__alog.push({ mark: 'walk in' }); window.__hold('ArrowUp', true); });
  for (let i = 0; i < 40; i++) { await sleep(100); const q = await api.eval(() => { const g = window.__game, p = g.player; return { parent: p.parent, x: +p.x.toFixed(1), y: +p.y.toFixed(1), ctl: g.controllable, mode: g.mode, dir: g.director.directed, ax: g.input.axis, t: +g.simTime.toFixed(2) }; }); if (i % 5 === 0) console.log('hold', JSON.stringify(q)); if (q.parent === 'main') break; }
  await sleep(400);
  await api.eval(() => { window.__hold('ArrowUp', false); window.__alog.push({ mark: 'aboard, stopped' }); });
  await sleep(16000);
  const log = await api.eval(() => window.__alog);
  for (const r of log) console.log(JSON.stringify(r));
};
