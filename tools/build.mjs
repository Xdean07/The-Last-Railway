// Reproducible web build: bundles src/main.js into build/game.js and copies index.html.
import { build } from 'esbuild';
import { mkdirSync, copyFileSync } from 'fs';
mkdirSync('build', { recursive: true });
await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', outfile: 'build/game.js', target: 'chrome120', minify: process.argv.includes('--min'), sourcemap: false, legalComments: 'none', logLevel: 'warning' });
copyFileSync('index.html', 'build/index.html');
console.log('built build/game.js');
