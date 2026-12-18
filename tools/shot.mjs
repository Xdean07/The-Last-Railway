// Headless capture of an HTML page at 1920x1080 (SwiftShader WebGL2). Usage: node tools/shot.mjs <url> <out.png> [waitMs] [evalJS]
import puppeteer from 'puppeteer-core';
const [, , url, out, wait = '1500', js] = process.argv;
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--allow-file-access-from-files'] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080 });
const logs = [];
p.on('console', m => logs.push(m.type() + ': ' + m.text()));
p.on('pageerror', e => logs.push('PAGEERROR: ' + e.message));
await p.goto(url, { waitUntil: 'load' });
await new Promise(r => setTimeout(r, +wait));
if (js) { const res = await p.evaluate(js); if (res !== undefined) logs.push('eval: ' + JSON.stringify(res)); }
await p.screenshot({ path: out });
console.log(logs.join('\n'));
await b.close();
