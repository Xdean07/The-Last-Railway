// Packages The Last Railway as a portable Windows x64 build.
//
//   node tools/package-win.mjs <electron-v45.x.y-win32-x64.zip> [--skip-build]
//
// 1. runs `npm run build` (expects build/index.html + build/game.js; --skip-build uses the existing build/)
// 2. unzips Electron into dist/The Last Railway/, renames electron.exe -> "The Last Railway.exe",
//    removes resources/default_app.asar
// 3. writes the app into resources/app/ (package.json, electron/, app/)
// 4. sets the exe icon and version info with resedit (pure JS, no wine)
// 5. zips to dist/The_Last_Railway_Windows_x64.zip (top folder "The Last Railway") + dist/SHA256SUMS.txt
//
// Needs the `resedit` npm package (npm i -D resedit). No other dependencies.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readZip, ZipWriter } from './packaging/zip.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PRODUCT = 'The Last Railway';
const EXE = `${PRODUCT}.exe`;
const DIST = path.join(ROOT, 'dist');
const OUT_DIR = path.join(DIST, PRODUCT);
const ZIP = path.join(DIST, 'The_Last_Railway_Windows_x64.zip');
const BUILD = path.join(ROOT, 'build');

const args = process.argv.slice(2);
const electronZip = args.find((a) => !a.startsWith('--'));
const skipBuild = args.includes('--skip-build');
const die = (msg) => { console.error('package-win: ' + msg); process.exit(1); };
const step = (msg) => console.log('• ' + msg);

if (!electronZip) die('usage: node tools/package-win.mjs <electron-v45.x.y-win32-x64.zip> [--skip-build]');
if (!fs.existsSync(electronZip)) die('Electron zip not found: ' + electronZip);
const ev = /electron-v(\d+)\.(\d+)\.(\d+)-win32-x64\.zip$/.exec(path.basename(electronZip));
if (!ev) console.warn('warning: zip name does not look like electron-vX.Y.Z-win32-x64.zip');
else if (ev[1] !== '45') console.warn(`warning: expected Electron 45.x, got ${ev[1]}.${ev[2]}.${ev[3]}`);

let resedit;
try { resedit = await import('resedit'); } catch { die('missing dependency: run `npm i -D resedit` first'); }

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const version = /^\d+\.\d+\.\d+/.exec(pkg.version || '')?.[0] || '1.0.0';

// 1. build ---------------------------------------------------------------------------------------
if (!skipBuild) {
  step('npm run build');
  const r = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'build'], { cwd: ROOT, stdio: 'inherit', shell: process.platform === 'win32' });
  if (r.status !== 0) die('`npm run build` failed (use --skip-build to package an existing build/)');
}
for (const f of ['index.html', 'game.js']) if (!fs.existsSync(path.join(BUILD, f))) die(`build/${f} is missing`);

// 2. Electron ------------------------------------------------------------------------------------
step(`unpacking ${path.basename(electronZip)}`);
fs.rmSync(OUT_DIR, { recursive: true, force: true });
fs.rmSync(ZIP, { force: true });
fs.mkdirSync(OUT_DIR, { recursive: true });
const entries = readZip(electronZip);
let sawExe = false;
for (const e of entries) {
  const name = e.name.replace(/\\/g, '/');
  if (name.split('/').some((p) => p === '..') || path.isAbsolute(name)) die('unsafe path in Electron zip: ' + name);
  if (name === 'resources/default_app.asar') continue;
  const dest = path.join(OUT_DIR, name === 'electron.exe' ? EXE : name);
  if (e.isDir) { fs.mkdirSync(dest, { recursive: true }); continue; }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, e.read());
  if (name === 'electron.exe') sawExe = true;
}
entries.close();
if (!sawExe) die('electron.exe not found in the zip (is this the win32-x64 build?)');

// 3. app -----------------------------------------------------------------------------------------
step('writing resources/app');
const APP = path.join(OUT_DIR, 'resources', 'app');
fs.mkdirSync(path.join(APP, 'electron'), { recursive: true });
fs.writeFileSync(path.join(APP, 'package.json'), JSON.stringify({
  name: 'the-last-railway', productName: PRODUCT, version, private: true, main: 'electron/main.js',
}, null, 2) + '\n');
for (const f of ['main.js', 'preload.js', 'icon.png', 'icon.ico']) fs.copyFileSync(path.join(ROOT, 'electron', f), path.join(APP, 'electron', f));
fs.cpSync(BUILD, path.join(APP, 'app'), { recursive: true });

// 4. exe resources ---------------------------------------------------------------------------------
step('setting exe icon and version info');
const exePath = path.join(OUT_DIR, EXE);
const exe = resedit.NtExecutable.from(fs.readFileSync(exePath), { ignoreCert: true });
const res = resedit.NtExecutableResource.from(exe);
const iconFile = resedit.Data.IconFile.from(fs.readFileSync(path.join(ROOT, 'electron', 'icon.ico')));
const groups = resedit.Resource.IconGroupEntry.fromEntries(res.entries);
const gid = groups.length ? groups[0].id : 1, glang = groups.length ? groups[0].lang : 1033;
resedit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, gid, glang, iconFile.icons.map((i) => i.data));

const vi = resedit.Resource.VersionInfo.fromEntries(res.entries)[0] || resedit.Resource.VersionInfo.createEmpty();
const langs = vi.getAllLanguagesForStringValues();
const lang = langs[0] || { lang: 1033, codepage: 1200 };
const [maj, min, pat] = version.split('.').map(Number);
vi.setFileVersion(maj, min, pat, 0, lang.lang);
vi.setProductVersion(maj, min, pat, 0, lang.lang);
vi.removeAllStringValues(lang, false); // drop Electron's own strings (copyright, SquirrelAwareVersion)
vi.setStringValues(lang, {
  ProductName: PRODUCT, FileDescription: PRODUCT, CompanyName: PRODUCT, InternalName: PRODUCT,
  OriginalFilename: EXE, FileVersion: version, ProductVersion: version,
});
vi.outputToResourceEntries(res.entries);
res.outputResource(exe);
fs.writeFileSync(exePath, Buffer.from(exe.generate()));

// 5. zip + checksums -------------------------------------------------------------------------------
step('zipping');
const zw = new ZipWriter(ZIP);
const walk = (dir, rel) => {
  zw.addDir(rel + '/');
  for (const d of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const p = path.join(dir, d.name), r = `${rel}/${d.name}`;
    if (d.isDirectory()) walk(p, r);
    else zw.add(r, fs.readFileSync(p));
  }
};
walk(OUT_DIR, PRODUCT);
zw.close();

const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const sums = [[ZIP, path.basename(ZIP)], [exePath, `${PRODUCT}/${EXE}`]].map(([f, n]) => `${sha(f)} *${n}`).join('\n') + '\n';
fs.writeFileSync(path.join(DIST, 'SHA256SUMS.txt'), sums);
const mb = (fs.statSync(ZIP).size / 1048576).toFixed(1);
console.log(`done: dist/${path.basename(ZIP)} (${mb} MB), dist/SHA256SUMS.txt, unpacked in dist/${PRODUCT}/ (v${version})`);
