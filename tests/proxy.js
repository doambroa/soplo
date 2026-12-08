// Servidor de pruebas: como Apache con los .htaccess de Soplo (cabeceras de aislamiento solo en /soplo/web/)
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = '/tmp/srv', MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.data': 'application/octet-stream' };
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname.includes('.php')) {
    const p = http.request({ host: '127.0.0.1', port: 8081, path: req.url, method: req.method, headers: req.headers }, r => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
    p.on('error', () => { res.writeHead(502); res.end(); }); req.pipe(p); return;
  }
  let f = path.join(ROOT, decodeURIComponent(u.pathname)); if (f.endsWith('/')) f += 'index.html';
  if (u.pathname.startsWith('/soplo/web/') && process.env.ISO === '1') {
    res.setHeader('Document-Isolation-Policy', 'isolate-and-credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  }
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(d); });
}).listen(8080);
