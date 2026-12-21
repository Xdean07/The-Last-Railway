// Check the current sources, even if docs/SCRIPT.md is stale.
import { extract } from './script-extract.mjs';

const { rows, warnings } = extract();
const errors = new Set(warnings.filter(w => w.includes(' unresolved ')));
const review = new Map();
function requireLine(scene, who, expected) {
  if (!rows.some(r => r.scene === scene && r.who === who &&
    (typeof expected === 'string' ? expected === r.text : expected.test(r.text)))) {
    errors.add(scene + ' missing or changed ' + who + ' — ' + expected);
  }
}

requireLine('P02', 'Eli', "Alright, Grandpa, I'll be there soon!");
requireLine('P02', 'Announcement', /7:42 service to Linden .*platform two\./);
requireLine('P02', 'Card', /^ROUTE L17$/);
requireLine('P02', 'Card', /^GRAYBRIDGE\s+→\s+LINDEN$/);
requireLine('P02', 'Card', /^DEPARTS 19:42\s+ARRIVES 20:17$/);
requireLine('P02', 'Card', /^PLATFORM 2\b/);
requireLine('E02', 'Announcement', /Your arrival has not yet occurred\./);
requireLine('R03', 'Announcement', 'Your arrival has not yet occurred.');
requireLine('J02', 'Mara', /Six-oh-six for me\./);
requireLine('Mara / watch', 'Mara', /Six minutes past six\./);
requireLine('Mara / watch', 'Mara', /The 18:05 was late\./);
requireLine('Mara / watch', 'Eli', /Mine says 20:16\./);
requireLine('L02', 'Card', /^L17\s+GRAYBRIDGE 19:42 → LINDEN 20:17$/);
requireLine('L02', 'Card', /^H06\s+MARSH END \d\d:\d\d → HALEWOOD 18:06$/);
requireLine('L03', 'Card', /^PHONE\s+20:16\b/);
requireLine('L03', 'Card', /TICKET\s+ROUTE L17$/);
requireLine('L03', 'Card', /ARRIVES 20:17$/);
requireLine('L03', 'Grandpa (phone)', 'Still waiting for you.');
requireLine('F02', 'Mara', /My ticket says Marsh End to Halewood\./);
requireLine('Mara / halewood', 'Mara', /End of the H06\./);
const lamp = "Keep the lamp on; we're leaving now.";
requireLine('L02', 'Recording', lamp);
requireLine('L04', 'Eli', lamp);

const known = new Set(['19:42', '20:16', '20:17', '18:05', '18:06', 'L17', 'H06']);
for (const { scene, text, at } of rows) {
  for (const token of text.match(/\b(?:\d{1,2}:\d{2}|[A-Z]{1,3}\d{1,4})\b/g) ?? []) {
    if (known.has(token)) continue;
    if (!review.has(token)) review.set(token, new Set());
    review.get(token).add(at);
  }
  // Catch conflicting duplicates even when the correct ticket still exists.
  const line = text.trim().replace(/\s+/g, ' ').toUpperCase();
  function check(condition, expected) {
    if (condition && !expected.test(line)) errors.add(at + ' conflict — ' + text);
  }
  check(scene === 'P01' && /\bL17\b.*PLATFORM/.test(line), /^19:42 L17 LINDEN .*PLATFORM 2\b/);
  check(scene === 'P02' && /^PLATFORM /.test(line), /^PLATFORM 2\b/);
  check(scene === 'P02' && /^DEPARTS /.test(line), /^DEPARTS 19:42 ARRIVES 20:17$/);
  check(/^(TICKET )?ROUTE [A-Z]+[0-9]/.test(line),
    /^(TICKET )?ROUTE L17\b/);
  check(/\bL17 GRAYBRIDGE\b/.test(line), /\bL17 GRAYBRIDGE(?: 19:42)? [→—] LINDEN\b/);
  check(/\bH06 MARSH END\b/.test(line), /\bH06 MARSH END(?: \d\d:\d\d)? [→—] HALEWOOD\b/);
  check(/^(?:ROUTE \w+ )?GRAYBRIDGE →/.test(line), /GRAYBRIDGE → LINDEN\b/);
  check(scene === 'Mara / watch' && /\d:\d\d/.test(line),
    /^(?:THE 18:05 WAS LATE|MINE SAYS 20:16)\b/);
  if (scene === 'F02' && line.includes('(YOUR TICKET)')) check(true, /L17 GRAYBRIDGE → LINDEN/);
  if (scene === 'F02' && line.includes("(MARA'S TICKET)")) check(true, /H06 MARSH END → HALEWOOD/);
}
for (const [token, places] of review) console.warn('Review', token, [...places].join(', '));
for (const error of errors) console.error(error);
if (errors.size) process.exitCode = 1;
else console.log('Continuity anchors passed. Review values are informational.');
