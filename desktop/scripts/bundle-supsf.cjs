// Bundle the supsf terminal app (../src) into one file, supsf.cjs, so a packaged app runs without the repo or Node.
// node-pty stays external: it is a native module, loaded from desktop/node_modules.
const path = require('node:path');
const esbuild = require(require.resolve('esbuild', { paths: [path.join(__dirname, '..', '..')] }));

esbuild.buildSync({
  entryPoints: [path.join(__dirname, '..', '..', 'src', 'index.ts')],
  outfile: path.join(__dirname, '..', 'supsf.cjs'),
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  external: ['node-pty'],
  logLevel: 'warning',
});
console.log('Bundled supsf.cjs');
