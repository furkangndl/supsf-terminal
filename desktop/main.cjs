const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('node:path');
const os = require('node:os');
const pty = require('node-pty');

const fs = require('node:fs');
const isWin = process.platform === 'win32';
const isMac = process.platform === 'darwin';

// Repo root holding bin/supsf.js: SUPSF_ROOT, the checkout this app sits in, or the one recorded at package time (root.txt).
const recorded = fs.existsSync(path.join(__dirname, 'root.txt')) ? fs.readFileSync(path.join(__dirname, 'root.txt'), 'utf8').trim() : '';
const repo = [process.env.SUPSF_ROOT, path.resolve(__dirname, '..'), recorded]
  .find((r) => r && fs.existsSync(path.join(r, 'bin', 'supsf.js')));
// No checkout (the Windows build): run the supsf bundled into the app on Electron's own Node.
const bundle = path.join(__dirname, 'supsf.cjs');

// Load the page from the repo when it is there, so edits to desktop/index.html show up without reinstalling.
const PAGE_DIR = repo && fs.existsSync(path.join(repo, 'desktop', 'index.html')) ? path.join(repo, 'desktop') : __dirname;

let win;
let term;

function startPty(cols, rows) {
  // Login shell so nvm / PATH from the user's profile is available (PowerShell on Windows).
  const env = { ...process.env, TERM: 'xterm-256color', COLORTERM: 'truecolor', HOME: os.homedir() };
  let shellPath, shellArgs, cwd;
  if (repo) {
    [shellPath, shellArgs] = isWin
      ? ['powershell.exe', ['-NoLogo', '-Command', 'node bin/supsf.js']]
      : ['/bin/zsh', ['-lic', 'exec node bin/supsf.js']];
    cwd = repo;
  } else if (isWin) {
    [shellPath, shellArgs, cwd] = [process.execPath, [bundle], os.homedir()];
    env.ELECTRON_RUN_AS_NODE = '1';
  } else {
    // macOS: through a login shell so PATH from the profile (claude, nvm) is there.
    [shellPath, shellArgs, cwd] = ['/bin/zsh', ['-lic', 'ELECTRON_RUN_AS_NODE=1 exec "$0" "$1"', process.execPath, bundle], os.homedir()];
  }
  term = pty.spawn(shellPath, shellArgs, { name: 'xterm-256color', cols, rows, cwd, env });
  term.onData((d) => win && !win.isDestroyed() && win.webContents.send('pty:data', d));
  term.onExit(() => app.quit());
}

function createWindow() {
  win = new BrowserWindow({
    width: 1400,
    height: 900,
    title: 'Terminalo',
    backgroundColor: '#1e1e1e',
    ...(isMac ? { titleBarStyle: 'hiddenInset' } : { autoHideMenuBar: true }),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs') },
  });
  win.loadFile(path.join(PAGE_DIR, 'index.html'));
  // Live reload: the pty (and everything running in it) survives, only the page is rebuilt.
  // Only when the content changed: macOS also reports touches and metadata changes, and every reload blanks the screen.
  const pageFile = path.join(PAGE_DIR, 'index.html');
  let pageText = fs.readFileSync(pageFile, 'utf8');
  let reloadTimer;
  fs.watch(pageFile, () => {
    clearTimeout(reloadTimer);
    reloadTimer = setTimeout(() => {
      let text;
      try { text = fs.readFileSync(pageFile, 'utf8'); } catch { return; }
      if (text === pageText) return;
      pageText = text;
      if (win && !win.isDestroyed()) win.webContents.reload();
    }, 200);
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

ipcMain.on('pty:start', (_e, { cols, rows }) => {
  if (!term) return startPty(cols, rows);
  // Page was reloaded: the new terminal is blank, so make supsf repaint everything (SIGWINCH → full redraw).
  term.resize(cols, rows);
  if (isWin) {
    // No SIGWINCH on Windows: a one-row size change makes supsf repaint.
    term.resize(cols, Math.max(1, rows - 1));
    term.resize(cols, rows);
  } else {
    // Signal the whole process group: supsf runs as a child of the `node bin/supsf.js` wrapper (term.pid),
    // so a signal to term.pid alone never reaches it and only changed rows would be drawn on the blank page.
    try { process.kill(-term.pid, 'SIGWINCH'); } catch { try { process.kill(term.pid, 'SIGWINCH'); } catch {} }
  }
});
ipcMain.on('pty:input', (_e, d) => term && term.write(d));
ipcMain.on('pty:resize', (_e, { cols, rows }) => term && term.resize(cols, rows));

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
app.on('before-quit', () => { try { term && term.kill(); } catch {} });

