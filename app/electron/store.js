// Ajustes y estado local de Soplo (un JSON en la carpeta de datos de la app)
const { app } = require('electron');
const path = require('path');
const fs = require('fs');

const DEFAULT_SERVER = 'https://anaydaniboda.es/soplo/api.php';
let cache = null;
const dataDir = () => app.getPath('userData');
const file = () => path.join(dataDir(), 'soplo.json');

function get() {
  if (cache) return cache;
  try { cache = JSON.parse(fs.readFileSync(file(), 'utf8')); } catch (e) { cache = {}; }
  cache.server = cache.server || DEFAULT_SERVER;
  return cache;
}
function update(fn) {
  const s = get(); fn(s);
  fs.mkdirSync(dataDir(), { recursive: true });
  const tmp = file() + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(s, null, 1));
  fs.renameSync(tmp, file());
  return s;
}
const libraryDir = () => get().library || path.join(dataDir(), 'Biblioteca');
const savesDir = () => path.join(dataDir(), 'Partidas');
const emusDir = () => path.join(dataDir(), 'Emuladores');

// Lo que puede cambiar la interfaz directamente
function sanitize(p) {
  const out = {};
  if (typeof p.server === 'string' && /^https?:\/\//.test(p.server.trim())) out.server = p.server.trim();
  if (typeof p.showGB === 'boolean') out.showGB = p.showGB;
  if (typeof p.onlyDownloaded === 'boolean') out.onlyDownloaded = p.onlyDownloaded;
  if (typeof p.view === 'string') out.view = p.view;
  return out;
}
function publicView() {
  const s = get();
  return { server: s.server, user: s.user || null, loggedIn: !!s.token, library: libraryDir(), saves: savesDir(),
    showGB: !!s.showGB, onlyDownloaded: !!s.onlyDownloaded, view: s.view || 'grid', version: app.getVersion() };
}
module.exports = { get, update, sanitize, publicView, dataDir, libraryDir, savesDir, emusDir, DEFAULT_SERVER };
