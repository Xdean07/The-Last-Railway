// probe: peak level of each sfx at the master input, rendered offline
const IDS = ['footstep', 'door_open', 'door_close', 'door_locked', 'relay_click', 'switch', 'lever', 'breaker',
  'points_turn', 'signal_chime', 'phone_vibrate', 'phone_call_end', 'pickup', 'inspect', 'item_insert', 'heater_start',
  'whistle_distant', 'train_horn', 'brakes', 'departure_bell', 'announcement_chime', 'tea_pour', 'ui_move', 'ui_select',
  'ui_back', 'clock_tick', 'radio_tune', 'hug', 'knock'];
export default async (api) => {
  await api.step(5);
  const res = await api.page.evaluate(async (IDS) => {
    const Eng = window.__game.audio.engine.constructor, out = [];
    for (const id of IDS) {
      const e = new Eng(); const c = new OfflineAudioContext(2, 48000 * 4, 48000);
      Object.defineProperty(c, 'state', { value: 'running' });
      e.ctx = c; e._build();
      const tap = c.createGain(); e.master.disconnect(); e.master.connect(tap); tap.connect(c.destination);   // pre-compressor
      e.sfx(id);
      const b = await c.startRendering(); let pk = 0, nan = 0, at = 0;
      for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < d.length; i++) { const v = d[i]; if (!Number.isFinite(v)) nan++; else if (Math.abs(v) > pk) { pk = Math.abs(v); at = i / 48000; } } }
      out.push({ id, peak: +pk.toFixed(3), at: +at.toFixed(3), nan });
    }
    return out;
  }, IDS);
  for (const r of res.sort((a, b) => b.peak - a.peak)) console.log(JSON.stringify(r));
};
