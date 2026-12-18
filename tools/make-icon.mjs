// Regenerates electron/icon.ico (16-256) and electron/icon.png (256) from tools/packaging/icon.mjs.
// Usage: node tools/make-icon.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildICO, iconPNG } from './packaging/icon.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
fs.mkdirSync(path.join(root, 'electron'), { recursive: true });
fs.writeFileSync(path.join(root, 'electron', 'icon.ico'), buildICO());
fs.writeFileSync(path.join(root, 'electron', 'icon.png'), iconPNG(256));
console.log('wrote electron/icon.ico and electron/icon.png');
