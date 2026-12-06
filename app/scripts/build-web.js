// Compila Soplo para el navegador en web-dist/ (se sirve en /soplo/web/ del servidor).
// Uso: node scripts/build-web.js [carpeta con la «data» de EmulatorJS]
const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const out = path.join(root, 'web-dist');
const ejsData = process.argv[2];
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'index.html'), `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Soplo</title><link rel="icon" href="consolas/n64.webp"><link rel="stylesheet" href="app.css"></head>
<body><div id="root"></div><script src="app.js"></script></body></html>
`);
esbuild.buildSync({
  entryPoints: [path.join(root, 'src', 'index.jsx')], bundle: true, minify: true, outfile: path.join(out, 'app.js'),
  loader: { '.js': 'jsx' }, jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' }, target: 'es2019', logLevel: 'warning',
});
fs.cpSync(path.join(root, 'assets', 'consolas'), path.join(out, 'consolas'), { recursive: true });
fs.copyFileSync(path.join(root, 'web', 'player.html'), path.join(out, 'player.html'));
fs.copyFileSync(path.join(root, 'web', '.htaccess'), path.join(out, '.htaccess'));
// EmulatorJS (autoalojado): solo los núcleos que usa Soplo
if (ejsData) {
  const dst = path.join(out, 'ejs');
  fs.mkdirSync(path.join(dst, 'cores', 'reports'), { recursive: true });
  for (const f of ['loader.js', 'emulator.min.js', 'emulator.min.css', 'version.json']) fs.copyFileSync(path.join(ejsData, f), path.join(dst, f));
  fs.cpSync(path.join(ejsData, 'compression'), path.join(dst, 'compression'), { recursive: true });
  fs.mkdirSync(path.join(dst, 'localization'), { recursive: true });
  for (const f of ['es-ES.json', 'en-US.json']) fs.copyFileSync(path.join(ejsData, 'localization', f), path.join(dst, 'localization', f));
  const THREADED = ['pcsx_rearmed', 'mupen64plus_next'];
  const cores = ['mupen64plus_next', 'mgba', 'gambatte', 'fceumm', 'snes9x', 'genesis_plus_gx', 'smsplus', 'fbneo', 'pcsx_rearmed'];
  for (const c of cores) {
    // PS1 y N64 también en su versión de varios hilos (solo se usa si el navegador aísla la página)
    const sufs = ['-wasm.data', '-legacy-wasm.data', ...(THREADED.includes(c) ? ['-thread-wasm.data', '-thread-legacy-wasm.data'] : [])];
    for (const suf of sufs) {
      const f = path.join(ejsData, 'cores', c + suf); if (fs.existsSync(f)) fs.copyFileSync(f, path.join(dst, 'cores', c + suf));
    }
    const r = path.join(ejsData, 'cores', 'reports', c + '.json'); if (fs.existsSync(r)) fs.copyFileSync(r, path.join(dst, 'cores', 'reports', c + '.json'));
  }
  fs.copyFileSync(path.join(ejsData, 'cores', 'cores.json'), path.join(dst, 'cores', 'cores.json'));
  fs.copyFileSync(path.join(ejsData, '..', 'LICENSE'), path.join(dst, 'LICENSE-EmulatorJS.txt'));
}
console.log('Soplo web en web-dist/');
