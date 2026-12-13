// Build the single-file app for this machine's platform: dist/supsf-<os>-<arch>[.exe].
// Node single executable application: the bundled app and node-pty's files are injected into a copy of this node binary.
// Run it on each target platform (CI does Windows and macOS); a build cannot target another platform.
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const work = path.join(root, 'dist', 'sea');
const isWin = process.platform === 'win32';
const isMac = process.platform === 'darwin';
const osName = isWin ? 'windows' : isMac ? 'macos' : 'linux';
const out = path.join(root, 'dist', `supsf-${osName}-${process.arch}${isWin ? '.exe' : ''}`);
const run = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit' });

fs.rmSync(work, { recursive: true, force: true });
fs.mkdirSync(work, { recursive: true });

// 1. One CommonJS file; `node-pty` resolves to the copy main.cjs loads from the unpacked runtime.
await esbuild.build({
  entryPoints: [path.join(root, 'scripts', 'sea', 'main.cjs')],
  outfile: path.join(work, 'supsf.cjs'),
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  logLevel: 'warning',
  plugins: [{
    name: 'node-pty-from-runtime',
    setup(b) {
      b.onResolve({ filter: /^node-pty$/ }, () => ({ path: 'node-pty', namespace: 'runtime' }));
      b.onLoad({ filter: /.*/, namespace: 'runtime' }, () => ({ contents: 'module.exports = globalThis.__supsfNodePty;', loader: 'js' }));
    },
  }],
});

// 2. node-pty files this platform needs: its JS and its native build (no tests, maps or debug symbols).
const ptyRoot = path.join(root, 'node_modules', 'node-pty');
const walk = (dir) => fs.readdirSync(path.join(ptyRoot, dir), { withFileTypes: true })
  .flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const files = ['package.json', ...walk('lib'), ...walk(path.join('prebuilds', `${process.platform}-${process.arch}`))]
  .map((f) => f.split(path.sep).join('/'))
  .filter((f) => !/\.(test\.js|map|pdb)$/.test(f));
const hash = crypto.createHash('sha256');
for (const f of files) hash.update(f).update(fs.readFileSync(path.join(ptyRoot, f)));
const manifest = { hash: hash.digest('hex').slice(0, 16), files };
fs.writeFileSync(path.join(work, 'manifest.json'), JSON.stringify(manifest));

// 3. SEA blob.
const assets = { 'manifest.json': path.join(work, 'manifest.json') };
for (const f of files) assets[`node-pty/${f}`] = path.join(ptyRoot, f);
const blob = path.join(work, 'sea-prep.blob');
fs.writeFileSync(path.join(work, 'sea-config.json'), JSON.stringify({
  main: path.join(work, 'supsf.cjs'),
  output: blob,
  disableExperimentalSEAWarning: true,
  assets,
}));
run(process.execPath, ['--experimental-sea-config', path.join(work, 'sea-config.json')]);

// 4. Copy node, inject the blob, sign again on macOS (an unsigned arm64 binary does not start).
fs.rmSync(out, { force: true });
fs.copyFileSync(process.execPath, out);
fs.chmodSync(out, 0o755);
if (isMac) run('codesign', ['--remove-signature', out]);
run(process.execPath, [
  path.join(root, 'node_modules', 'postject', 'dist', 'cli.js'), out, 'NODE_SEA_BLOB', blob,
  '--sentinel-fuse', 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2',
  ...(isMac ? ['--macho-segment-name', 'NODE_SEA'] : []),
]);
if (isMac) run('codesign', ['--sign', '-', out]);
console.log(`Built ${out} (${(fs.statSync(out).size / 1048576).toFixed(0)} MB, ${files.length} node-pty files)`);
