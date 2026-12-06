// Soplo en el navegador: la misma interfaz que la app de escritorio, pero en lugar de RetroArch juega con
// EmulatorJS dentro de la página. Este fichero imita window.soplo (lo que en escritorio da Electron).
import B from '../electron/buttons.js';
import { closePlayer, openPlayer, saveBase, stateGet, stateDel, STATE_AUTO, STATE_SLOT, THUMB_AUTO, WHEN_AUTO } from './player';

const API = new URL('../api.php', document.baseURI).toString();   // la web vive en /soplo/web/
const LS = {
  get: (k, d) => { try { const v = localStorage.getItem('soplo.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem('soplo.' + k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } },
};
// Dentro de GameVault (apps de Windows/Android) llega el token de la cuenta en el #t=… de la dirección
(() => { const m = location.hash.match(/[#&]t=([^&]+)/); if (m) { LS.set('token', decodeURIComponent(m[1])); const rest = location.hash.slice(1).split('&').filter(p => p && !p.startsWith('t=')).join('&'); history.replaceState(null, '', location.pathname + location.search + (rest ? '#' + rest : '')); } })();
window.__soploClosePlayer = () => closePlayer();
const listeners = {};
const emit = (ch, d) => (listeners[ch] || []).forEach(f => f(d));
const on = (ch) => (fn) => { (listeners[ch] = listeners[ch] || []).push(fn); return () => { listeners[ch] = listeners[ch].filter(f => f !== fn); }; };

export function apiUrl(action, q = {}) {
  const u = new URL(API);
  if (action) u.searchParams.set('action', action);
  for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v);
  const t = LS.get('token', null); if (t) u.searchParams.set('t', t);
  return u.toString();
}
// URL con el nombre del fichero al final (el emulador lo usa para saber qué es)
export function romUrl(sys, version, file) {
  const u = new URL(API + `/rom/${sys}/${encodeURIComponent(version.id)}/${encodeURIComponent(file)}`);
  const t = LS.get('token', null); if (t) u.searchParams.set('t', t);
  return u.toString();
}
export function biosUrl(name) {
  const u = new URL(API + `/bios/${encodeURIComponent(name)}`);
  const t = LS.get('token', null); if (t) u.searchParams.set('t', t);
  return u.toString();
}
async function api(action, { method = 'GET', body, query, raw } = {}) {
  let r;
  try {
    r = await fetch(apiUrl(action, query), { method, credentials: 'same-origin', headers: body && !(body instanceof Blob) && !(body instanceof Uint8Array) ? { 'Content-Type': 'application/json' } : {}, body: body && !(body instanceof Blob) && !(body instanceof Uint8Array) ? JSON.stringify(body) : body });
  } catch (e) { const err = new Error('No se puede conectar con el servidor'); err.offline = true; throw err; }
  if (raw === 'buffer' && r.ok) return new Uint8Array(await r.arrayBuffer());
  const txt = await r.text();
  if (!r.ok) {
    let msg = `Error ${r.status}`; try { msg = JSON.parse(txt).error || msg; } catch (e) { /* no era JSON */ }
    const err = new Error(msg); err.status = r.status; throw err;
  }
  return raw ? txt : JSON.parse(txt);
}

let me = null;
const settings = () => ({
  server: API, user: me, loggedIn: !!me, library: '', saves: '', web: true,
  showGB: LS.get('showGB', false), onlyDownloaded: false, view: LS.get('view', 'grid'), version: 'web',
});
const ALWAYS = new Proxy({}, { get: (t, k) => (typeof k === 'string' && k.includes('/') ? { web: true } : undefined) });
const saveKey = (sys, version) => (version.mame || version.crc || version.id).replace(/[^A-Za-z0-9_-]/g, '');

const web = {
  platform: 'web',
  win: { min() {}, max() {}, close() {}, onState: () => () => {} },
  settings: {
    async get() {
      if (me === null) { try { const r = await api('me'); me = r.user ? { user: r.user, display: r.display } : false; } catch (e) { me = false; } }
      return settings();
    },
    async set(p) { if ('showGB' in p) LS.set('showGB', !!p.showGB); if ('view' in p) LS.set('view', p.view); return settings(); },
    async pickLibrary() { return settings(); }, async openFolder() {},
  },
  auth: {
    async login({ user, pass }) {
      const r = await api('login', { method: 'POST', body: { user, pass, device: 'Navegador' } });
      LS.set('token', r.token); me = { user: r.user, display: r.display }; return settings();
    },
    async logout() { try { await api('logout'); } catch (e) { /* da igual */ } LS.set('token', null); me = false; return settings(); },
    async me() { try { return await api('me'); } catch (e) { return { error: e.message, offline: e.offline }; } },
  },
  catalog: {
    async get() { const txt = await api('catalog', { raw: true }); return { catalog: JSON.parse(txt), local: ALWAYS }; },
    onUpdated: on('catalog:updated'),
  },
  local: { async state() { return ALWAYS; } },
  rom: { async download() { return ALWAYS; }, async remove() { return ALWAYS; }, onProgress: on('rom:progress') },
  emu: { async status() { return {}; }, async install() { return {}; }, onProgress: on('emu:progress') },
  game: {
    async launch(opts) {
      const controls = LS.get('controls', { general: {}, games: {}, use: {} });
      const k = `${opts.sys}/${opts.game.id}`;
      const own = (controls.use || {})[k] ? controls.use[k] === 'game' : Object.keys((controls.games || {})[k] || {}).length > 0;
      const binds = B.resolve(opts.sys, controls.general || {}, own ? (controls.games || {})[k] : null);
      const started = new Date();
      await openPlayer({ ...opts, binds, saveKey: saveKey(opts.sys, opts.version), api, apiUrl, romUrl, biosUrl,
        onExit: () => {
          const h = LS.get('history', []);
          h.unshift({ sys: opts.sys, game: opts.game.id, title: opts.game.title, version: opts.version.id, start: started.toISOString(), end: new Date().toISOString() });
          LS.set('history', h.slice(0, 300));
          emit('game:exited', { sys: opts.sys, game: opts.game.id });
        } });
      return { ok: true };
    },
    async saves({ sys, game, version }) {
      const base = saveBase(game.title, saveKey(sys, version));
      const out = [];
      if (await stateGet(STATE_AUTO(base))) {
        const png = await stateGet(THUMB_AUTO(base));
        out.push({ id: 'auto', label: 'Donde lo dejaste', at: (await stateGet(WHEN_AUTO(base))) || null, del: true, thumb: png ? URL.createObjectURL(new Blob([png], { type: 'image/png' })) : null });
      }
      if (await stateGet(STATE_SLOT(base))) out.push({ id: 'slot:1', label: 'Partida guardada desde el emulador', at: null, thumb: null, del: true });
      return out;
    },
    async deleteSave({ sys, game, version, save }) {
      const base = saveBase(game.title, saveKey(sys, version));
      if (save === 'auto') { await stateDel(STATE_AUTO(base)); await stateDel(THUMB_AUTO(base)); await stateDel(WHEN_AUTO(base)); } else await stateDel(STATE_SLOT(base));
      return web.game.saves({ sys, game, version });
    },
    async history() { return LS.get('history', []); },
    onExited: on('game:exited'),
  },
  controls: { async get() { return LS.get('controls', { general: {}, games: {}, use: {} }); }, async set(c) { LS.set('controls', c); return c; } },
  prefs: {
    async game({ key, patch }) { const g = LS.get('games', {}); g[key] = { ...(g[key] || {}), ...patch }; LS.set('games', g); return g[key]; },
    async games() { return LS.get('games', {}); },
  },
};
export default web;
