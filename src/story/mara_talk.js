// Talking with Mara: optional conversations, available whenever she is nearby and nothing else is happening,
// from the moment she comes aboard (J03) until the Concourse (F02). Topics unlock as the journey goes on and
// each is had once. What she tells Eli here is what the parting in F03 rests on.
import { actor } from './common.js';
import { faceTo } from '../game/npc.js';

function* mara(g, text, o) { yield* g.say('Mara', text, { color: 'mara', ...o }); }
function* eli(g, text, o) { yield* g.say('Eli', text, o); }

const TOPICS = [
  { id: 'nell', label: 'Ask about her daughter', when: (g) => g.fact('mara_aboard'), *run(g) {
    yield* mara(g, 'Nell. She\'s six.');
    yield* mara(g, 'She draws everything twice. Once how it is, and once how she wants it to be.', { gap: 0.4 });
    yield* eli(g, 'Which one is the bus stop?');
    yield* mara(g, '...The second kind.', { gap: 0.8 });
  } },
  { id: 'watch', label: 'Ask about her watch', when: (g) => g.fact('clocks_differ'), *run(g) {
    yield* mara(g, 'Six minutes past six. It\'s said that since I sat down.');
    yield* mara(g, 'The 18:05 was late. It\'s always late. I was going to be home before her bath.', { gap: 0.4 });
    yield* eli(g, 'Mine says 20:16. And it won\'t change either.');
    yield* mara(g, 'Then neither of us is late yet. That\'s something.', { gap: 0.6 });
  } },
  { id: 'halewood', label: 'Ask about Halewood', when: (g) => g.fact('mara_aboard'), *run(g) {
    yield* mara(g, 'End of the H06. Flats, a launderette, a chip shop that closes when it feels like it.');
    yield* mara(g, 'And a bus stop with a bench we painted yellow. Without asking anyone.', { gap: 0.3 });
    yield* mara(g, 'It\'s not much. It\'s where she is.', { gap: 0.6 });
  } },
  { id: 'grandpa', label: 'Tell her about Grandpa', when: (g) => g.fact('mara_aboard'), *run(g) {
    yield* eli(g, 'He meets every train I\'m on. Even when I tell him not to.');
    yield* eli(g, 'He brings an umbrella and never opens it. He says rain\'s only water.', { gap: 0.4 });
    yield* mara(g, 'He sounds like he\'d wait all night.');
    yield* eli(g, '...He would.', { gap: 0.8 });
  } },
  { id: 'howlong', label: 'Ask how long she\'s been here', when: (g) => g.fact('clocks_differ'), *run(g) {
    yield* mara(g, 'I counted, at first. Sleeps, not days. There\'s no night here. Just more of the evening.');
    yield* mara(g, 'Then I stopped. Counting made it a sentence.', { gap: 0.6 });
    yield* eli(g, 'And now?');
    yield* mara(g, 'Now there\'s you. And a train that stops if you ask it nicely.', { gap: 0.6 });
  } },
  { id: 'scared', label: 'Ask if she\'s scared', when: (g) => g.fact('heater_repaired'), *run(g) {
    yield* mara(g, 'Of the cold? No. The cold\'s honest.', { gap: 0.3 });
    yield* mara(g, 'Of getting there and it not being there. Of the door being the wrong colour.', { gap: 0.6 });
    yield* eli(g, 'It\'ll be the right colour.');
    yield* mara(g, 'You don\'t know that.');
    yield* eli(g, 'No. But you painted the bench. You\'d notice.', { gap: 0.6 });
  } },
  { id: 'lamp', label: 'Tell her about Grandpa\'s lamp', when: (g) => g.fact('grandpa_message'), *run(g) {
    yield* eli(g, 'Grandpa keeps a lamp on in the front window when I\'m coming.');
    yield* eli(g, 'He says it\'s so the train knows where to stop.', { gap: 0.3 });
    yield* mara(g, 'Does it work?');
    yield* eli(g, 'Every time.', { gap: 0.8 });
    yield* mara(g, '...Good. Keep it that way.', { gap: 0.4 });
  } },
  { id: 'fenwick', label: 'Ask why she stayed aboard at Fenwick', when: (g) => g.fact('fenwick_passed'), *run(g) {
    yield* mara(g, 'Somebody had to keep us ready.');
    yield* mara(g, 'And I didn\'t want to look in the windows.', { gap: 0.4 });
    yield* mara(g, 'In case none of them were mine.', { gap: 0.8 });
  } },
  { id: 'words', label: 'Ask what she\'ll say to Nell', when: (g) => g.fact('concourse_departure'), *run(g) {
    yield* mara(g, '"Sorry I\'m late." No.', { gap: 0.6 });
    yield* mara(g, 'I\'ll tell her I saw her bus stop. Out of a train window, in the middle of a forest.', { gap: 0.3 });
    yield* mara(g, 'And that it was raining, like in her drawing. She\'ll like that it was raining.', { gap: 0.6 });
  } },
];

export const MARA_TALK_SCENES = new Set(['J03', 'C01', 'C02', 'C03', 'C04', 'L01', 'L02', 'L03', 'L04', 'L05', 'F01', 'F02']);

export function maraTalk(g) {
  const done = () => (g.choices.maraTalks = g.choices.maraTalks || []);
  const open = () => TOPICS.filter(t => t.when(g) && !done().includes(t.id));
  const pos = () => { const m = actor(g, 'mara'); return m ? m.worldPosExact(g.world) : [0, 0]; };
  g.addInteract({
    id: 'mara.chat', x: () => pos()[0], y: () => pos()[1], r: 18, z: 28, label: 'Talk to Mara', priority: -1,
    enabled: () => {
      const m = actor(g, 'mara');
      if (!MARA_TALK_SCENES.has(g.sceneId)) return false;
      if (!m || m.hidden || g.locks.size || g.director.directed > 0 || g.overlay.panel || g.overlay.card) return false;
      if (g.interactables.some(i => i.id === 'talkMara')) return false;   // C04's own talk takes the place of this one
      if (m.parent !== g.player.parent) return false;
      return open().length > 0;
    },
    act: (g) => g.director.run('mara.chat', (function* () {
      const m = actor(g, 'mara'), p = g.player;
      g.lock('marachat');
      const brain = m.brain; m.brain = null;           // she stops for a moment to talk
      const pose = m.pose; if (pose === 'walk') m.pose = 'idle';
      if (pose !== 'operate' && pose !== 'sit') faceTo(m, p.x, p.y);
      faceTo(p, m.x, m.y);
      const list = open();
      const c = yield* g.choose(list.map(t => t.label).concat(['Never mind']));
      if (c < list.length) { done().push(list[c].id); yield* list[c].run(g); }
      m.pose = pose; m.brain = brain;
      g.unlock('marachat');
    })()),
  });
}
