// Entry of the single-file build (Node single executable application).
// node-pty is a native module: its files ride along as SEA assets and are unpacked once into a cache folder.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createRequire } = require('node:module');
const sea = require('node:sea');

const manifest = JSON.parse(sea.getAsset('manifest.json', 'utf8'));
const cacheRoot = process.platform === 'win32'
  ? path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'supsf-terminal')
  : process.platform === 'darwin'
    ? path.join(os.homedir(), 'Library', 'Caches', 'supsf-terminal')
    : path.join(process.env.XDG_CACHE_HOME || path.join(os.homedir(), '.cache'), 'supsf-terminal');
const runtime = path.join(cacheRoot, `runtime-${manifest.hash}`);
const ptyDir = path.join(runtime, 'node_modules', 'node-pty');

if (!fs.existsSync(path.join(runtime, '.complete'))) {
  // Unpack into a fresh folder, then rename: a half-written runtime is never used.
  const tmp = `${runtime}.${process.pid}.tmp`;
  fs.rmSync(tmp, { recursive: true, force: true });
  for (const file of manifest.files) {
    const out = path.join(tmp, 'node_modules', 'node-pty', file);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, Buffer.from(sea.getRawAsset(`node-pty/${file}`)));
    if (path.basename(file) === 'spawn-helper') fs.chmodSync(out, 0o755);
  }
  fs.writeFileSync(path.join(tmp, '.complete'), '');
  try {
    fs.renameSync(tmp, runtime);
  } catch {
    // Another copy finished first.
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

const requireFromDisk = createRequire(path.join(runtime, 'index.js'));

// node-pty on Windows forks lib/conpty_console_list_agent with process.execPath, which is this program:
// run that script instead of the app.
const forked = process.argv.slice(1, 3).find((a) => /conpty_console_list_agent(\.js)?$/.test(a));
if (forked) {
  process.argv.splice(1, process.argv.indexOf(forked) - 1); // -> [exe, agent, pid], as a normal fork sees it
  requireFromDisk(forked);
  return;
}

// Normalize argv to `node script [folder]`, the shape src/index.ts reads (process.argv[2]).
if (process.argv[1] !== process.execPath) process.argv.splice(1, 0, process.execPath);
// Started by a double click (no folder given): start in the home folder, not the Downloads folder.
if (!process.argv[2]) process.chdir(os.homedir());

globalThis.__supsfNodePty = requireFromDisk(ptyDir);

if (process.env.SUPSF_SELFTEST) {
  // CI check: the native module loads, an interactive shell runs in a pty, and (Windows) the forked
  // console-list agent answers, i.e. the program can re-run itself as that script.
  const pty = globalThis.__supsfNodePty;
  const isWin = process.platform === 'win32';
  const t = pty.spawn(isWin ? 'cmd.exe' : '/bin/sh', [], { cols: 80, rows: 24, cwd: os.homedir(), env: process.env });
  const fail = (why) => { console.log(`SELFTEST FAILED: ${why}`); process.exit(1); };
  setTimeout(() => fail('timeout'), 30000);
  let out = '';
  let checked = false;
  t.onData(async (d) => {
    out += d;
    if (checked || !out.includes('supsf-ok')) return;
    checked = true;
    if (isWin && t._agent && t._agent._useConpty) {
      const started = Date.now();
      const list = await t._agent._getConsoleProcessList();
      // On failure node-pty waits 5 s, then falls back to [shell pid].
      if (Date.now() - started > 4500) fail(`console list agent did not answer (${JSON.stringify(list)})`);
      console.log(`console list agent: ${JSON.stringify(list)}`);
    }
    console.log('SELFTEST OK');
    t.kill();
    setTimeout(() => process.exit(0), 500);
  });
  // Split by shell quoting so the typed command line itself does not contain the marker.
  t.write(isWin ? 'echo supsf-o^k\r' : "echo supsf-o''k\r");
  return;
}

require('../../src/index.ts');
