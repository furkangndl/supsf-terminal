// Build a Windows app that opens with a double click: dist/Terminalo-win32-<arch>/Terminalo.exe, plus a .zip of it.
// It carries the bundled supsf (supsf.cjs) and runs it on Electron's own Node, so Windows needs only the Claude Code CLI.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { packager } = require('@electron/packager');

const desktop = path.join(__dirname, '..');
const dist = path.join(desktop, 'dist');
const arch = process.argv[2] || 'x64';

(async () => {
  require('./bundle-supsf.cjs');
  const [out] = await packager({
    dir: desktop,
    name: 'Terminalo',
    platform: 'win32',
    arch,
    out: dist,
    overwrite: true,
    icon: path.join(desktop, 'icon.ico'),
    asar: false,
    // root.txt points at this Mac's checkout; the Windows app must use its bundled supsf.cjs.
    // node-pty ships native builds for every platform; keep only this one.
    ignore: [/^\/dist/, /^\/root\.txt$/, new RegExp(`^/node_modules/node-pty/prebuilds/(?!win32-${arch}(/|$))`)],
  });
  const zip = `${out}.zip`;
  fs.rmSync(zip, { force: true });
  if (process.platform === 'win32') {
    execFileSync('powershell.exe', ['-NoProfile', '-Command', `Compress-Archive -Path '${out}' -DestinationPath '${zip}'`], { stdio: 'inherit' });
  } else {
    execFileSync('zip', ['-qry', zip, path.basename(out)], { cwd: dist, stdio: 'inherit' });
  }
  console.log(`App: ${path.join(out, 'Terminalo.exe')}\nZip: ${zip}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
