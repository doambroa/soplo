// Peticiones al servidor de Soplo (con el token de la cuenta de GameVault)
const fs = require('fs');
const path = require('path');
const store = require('./store');

function url(action, q = {}) {
  const u = new URL(store.get().server);
  u.searchParams.set('action', action);
  for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v);
  return u.toString();
}
function headers(extra = {}) {
  const h = { ...extra };
  const t = store.get().token; if (t) h['X-GV-Token'] = t;
  return h;
}
async function api(action, { method = 'GET', body, raw, query } = {}) {
  let r;
  try {
    r = await fetch(url(action, query), { method, headers: headers(body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
  } catch (e) {
    const err = new Error('No se puede conectar con el servidor (' + store.get().server + ')'); err.offline = true; throw err;
  }
  const txt = await r.text();
  if (!r.ok) {
    let msg = `Error ${r.status}`;
    try { msg = JSON.parse(txt).error || msg; } catch (e) { /* no era JSON */ }
    const err = new Error(msg); err.status = r.status;
    if (r.status === 401) store.update(s => { s.token = null; });
    throw err;
  }
  return raw ? txt : JSON.parse(txt);
}
// Descarga reanudable: guarda en .part y renombra al terminar
async function download(action, query, dst, onProgress) {
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  const part = dst + '.part';
  let have = 0; try { have = fs.statSync(part).size; } catch (e) { /* empieza de cero */ }
  const h = headers(have ? { Range: `bytes=${have}-` } : {});
  let r;
  try { r = await fetch(url(action, query), { headers: h }); }
  catch (e) { throw new Error('No se puede conectar con el servidor'); }
  if (r.status === 416) { have = 0; fs.rmSync(part, { force: true }); return download(action, query, dst, onProgress); }
  if (!r.ok) { let m = `Error ${r.status}`; try { m = (await r.json()).error || m; } catch (e) { /* nada */ } throw new Error(m); }
  if (r.status !== 206) have = 0;
  const out = fs.createWriteStream(part, { flags: have ? 'a' : 'w' });
  let got = have, last = 0;
  const reader = r.body.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!out.write(Buffer.from(value))) await new Promise(res => out.once('drain', res));
      got += value.length;
      if (Date.now() - last > 150) { last = Date.now(); onProgress && onProgress(got); }
    }
  } finally { await new Promise(res => out.end(res)); }
  onProgress && onProgress(got);
  fs.renameSync(part, dst);
  return dst;
}
// Binarios (partidas del servidor)
async function getBuffer(action, query) {
  const r = await fetch(url(action, query), { headers: headers() });
  if (!r.ok) { const e = new Error(`Error ${r.status}`); e.status = r.status; throw e; }
  return Buffer.from(await r.arrayBuffer());
}
async function putBuffer(action, query, buf) {
  const r = await fetch(url(action, query), { method: 'POST', headers: headers({ 'Content-Type': 'application/octet-stream' }), body: buf });
  if (!r.ok) throw new Error(`Error ${r.status}`);
  return r.json();
}
module.exports = { api, download, url, getBuffer, putBuffer };
