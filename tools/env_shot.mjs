// Screenshot of tools/env_preview.html (full page). Usage: node tools/env_shot.mjs <out.png> [query]
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const [, , out = 'shots/env.png', query = ''] = process.argv;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const url = pathToFileURL(path.join(root, 'tools', 'env_preview.html')).href + (query ? '?' + query : '');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--allow-file-access-from-files'] });
const p = await b.newPage();
await p.setViewport({ width: 1800, height: 1000 });
const logs = [];
p.on('console', (m) => { if (m.type() !== 'log') logs.push(m.type() + ': ' + m.text()); });
p.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
await p.goto(url, { waitUntil: 'load' });
await p.waitForSelector('body[data-ready="1"]', { timeout: 30000 }).catch(() => logs.push('preview did not finish'));
await p.screenshot({ path: out, fullPage: true });
if (logs.length) console.log(logs.join('\n'));
await b.close();
