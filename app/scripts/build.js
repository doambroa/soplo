// Compila la interfaz (React) a renderer/ con esbuild
const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');
const out = path.join(__dirname, '..', 'renderer');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'index.html'), `<!doctype html>
<html lang="es"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' https: http: file: data:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; connect-src https: http:">
<title>Soplo</title><link rel="stylesheet" href="app.css"></head>
<body><div id="root"></div><script src="app.js"></script></body></html>
`);
esbuild.buildSync({
  entryPoints: [path.join(__dirname, '..', 'src', 'index.jsx')], bundle: true, minify: true, outfile: path.join(out, 'app.js'),
  loader: { '.js': 'jsx' }, jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' }, target: 'chrome120', logLevel: 'warning',
});
console.log('Interfaz compilada en renderer/');
