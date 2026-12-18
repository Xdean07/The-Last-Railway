// Screenshots of the credits at several points, plus the sequence length at 1x and with interact held.
// Usage: node tools/credits_shot.mjs <outDir> [--size=1920x1080] [--times=2,10,25,40,55,64,67,70]
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'fs';
import { resolve } from 'path';
import { pathToFileURL } from 'url';
const args = process.argv.slice(2);
const out = args.find(a => !a.startsWith('--')) || 'shots/credits';
const opt = (k, d) => { const a = args.find(a => a.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const [W, H] = opt('size', '1920x1080').split('x').map(Number);
const times = opt('times', '2,10,25,40,55,64,67,70').split(',').map(Number);
mkdirSync(out, { recursive: true });
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--allow-file-access-from-files'] });
const p = await b.newPage();
await p.setViewport({ width: W, height: H });
const errors = [];
p.on('pageerror', e => errors.push(e.message));
p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
const url = pathToFileURL(resolve('tools/credits_preview.html')).href;
for (const t of times) {
  await p.goto(`${url}?t=${t}`, { waitUntil: 'load' });
  await p.waitForSelector('body[data-ready="1"]');
  await p.screenshot({ path: `${out}/credits_${String(t).padStart(2, '0')}s.png` });
}
console.log('timing (s):', JSON.stringify(await p.evaluate(() => window.__timing())));
console.log(errors.length ? 'errors:\n' + errors.join('\n') : '0 page errors');
await b.close();
