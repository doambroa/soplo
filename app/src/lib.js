import React from 'react';
import { MonitorDown } from 'lucide-react';

// Banderas dibujadas (sin emoji, para que se vean igual en todas partes)
export function Flag({ r, h = 12 }) {
  const w = Math.round(h * 1.47);
  const p = { width: w, height: h, viewBox: '0 0 22 15', className: 'flag', 'aria-hidden': true };
  if (r === 'EUR') return <svg {...p}><rect width="22" height="15" rx="2" fill="#1e3a8a" /><circle cx="11" cy="7.5" r="4" fill="none" stroke="#facc15" strokeWidth="1.6" strokeDasharray="1 1.1" /></svg>;
  if (r === 'USA') return <svg {...p}><rect width="22" height="15" rx="2" fill="#b91c1c" /><rect y="2.2" width="22" height="2.1" fill="#fff" /><rect y="6.4" width="22" height="2.1" fill="#fff" /><rect y="10.6" width="22" height="2.1" fill="#fff" /><rect width="10" height="8.5" fill="#1e3a8a" /></svg>;
  if (r === 'S') return <svg {...p}><rect width="22" height="15" rx="2" fill="#c60b1e" /><rect y="3.75" width="22" height="7.5" fill="#ffc400" /></svg>;
  if (r === 'JPN') return <svg {...p}><rect width="22" height="15" rx="2" fill="#f4f4f4" /><circle cx="11" cy="7.5" r="4" fill="#bc002d" /></svg>;
  return <svg {...p}><rect width="22" height="15" rx="2" fill="#4a4a6a" /><text x="11" y="11" fontSize="9" textAnchor="middle" fill="#fff">?</text></svg>;
}
export const REGION_NAME = { EUR: 'EUR', S: 'S', USA: 'USA', JPN: 'JPN', '?': '¿?' };

// Regiones del selector: cada una con sus propias versiones de ROM
export const REGION_ORDER = ['S', 'EUR', 'USA', 'JPN', '?'];
export const REGION_LONG = { S: 'España', EUR: 'Europa', USA: 'EE. UU.', JPN: 'Japón', '?': 'Otra' };
export function sidesOf(game) {
  const s = new Set(game.versions.flatMap(v => v.regions));
  return REGION_ORDER.filter(x => s.has(x));
}
const BAD = /Beta|Proto|Demo|Sample|Hack|Pirate|Unl|Kiosk|Aftermarket/i;
const isCommercial = (v) => v.verified && !v.tags.some(t => BAD.test(t));
export function versionsIn(game, side) {
  const vs = game.versions.filter(v => v.regions.includes(side));
  const revn = (v) => (v.rev ? (/^\d+$/.test(v.rev) ? +v.rev : v.rev.charCodeAt(0) - 64) : 0);
  // la más común: original comercial verificada y la última revisión
  return [...vs].sort((a, b) => (isCommercial(b) - isCommercial(a)) || (b.verified - a.verified) || (revn(b) - revn(a)) ||
    (game.versions.indexOf(a) - game.versions.indexOf(b)));
}
// Prioridad: España (si hay versión comercial original) > Europa > EE. UU. > Japón > lo demás
export function defaultSide(game) {
  const sides = sidesOf(game);
  if (sides.includes('S') && game.versions.some(v => v.regions.includes('S') && isCommercial(v))) return 'S';
  return ['EUR', 'USA', 'JPN', 'S', '?'].find(x => sides.includes(x)) || sides[0];
}
export function defaultVersion(game, side) { return versionsIn(game, side || defaultSide(game))[0] || game.versions[0]; }
// Todas las regiones que tiene un juego, en el orden de preferencia (para las banderitas del catálogo)
export const regionsOf = (game) => REGION_ORDER.filter(r => game.versions.some(v => v.regions.includes(r)));
// Región que se enseña de una versión (S antes que EUR)
export const shownRegion = (v) => (v.regions.includes('S') ? 'S' : v.regions[0]);

export function versionLabel(v, sys) {
  if (sys === 'mame') {
    const m = v.name.match(/\(([^)]*)\)\s*$/);
    return { main: v.mame, sub: m ? m[1] : (v.parent ? 'Original' : '') };
  }
  const bits = [];
  if (v.rev) bits.push(/^\d/.test(v.rev) && v.rev.includes('.') ? 'v' + v.rev : 'Rev ' + v.rev);
  else bits.push('v1.0');
  for (const t of v.tags) bits.push(t);
  if (!v.verified) bits.push('sin verificar');
  return { main: bits.join(' · '), sub: (v.langs ? v.langs.replace(/,/g, ', ') : '') || v.name };
}
export const fmtSize = (b) => (!b ? '' : b >= 1e9 ? (b / 1e9).toFixed(1).replace('.', ',') + ' GB' : b >= 1e6 ? Math.round(b / 1e6) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB');
export function fmtWhen(iso) {
  if (!iso) return '';
  const d = new Date(iso); const now = new Date();
  const hm = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return 'hoy ' + hm;
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return 'ayer ' + hm;
  return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) + ' ' + hm;
}
export function mediaUrl(server, sys, id, kind) {
  try { const u = new URL(server); u.search = ''; u.pathname = u.pathname.replace(/[^/]*$/, '') + `media/${sys}/${encodeURIComponent(id)}.${kind}.webp`; return u.toString(); }
  catch (e) { return null; }
}
export function hue(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }
export const normSearch = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

// ¿Soplo en el navegador? (allí todo se juega al momento: no hay descargas)
export const isWeb = () => !!(window.soplo && window.soplo.platform === 'web');

// Nota (LaunchBox, 0-100) ponderada por votos: un 100 con 2 votos no adelanta a un 94 con 1.700
export function score(g) {
  if (g.rating == null) return -1;
  const v = g.votes || 0;
  return (g.rating * v + 60 * 8) / (v + 8);
}
export const ratingTitle = (g) => g.rating == null ? '' : `Nota de la comunidad de LaunchBox: ${g.rating}/100 (${(g.votes || 0).toLocaleString('es-ES')} voto${g.votes === 1 ? '' : 's'})`;
export const favKey = (sys, id) => `${sys}/${id}`;
// la app de escritorio, para las consolas que van justas en el navegador
export const HEAVY = { n64: 'La Nintendo 64 va justa en el navegador: muchos juegos se ralentizan.', psx: 'La PlayStation va justa en el navegador, y cada disco (cientos de MB) se baja entero antes de empezar.' };
// móvil (o la app de Android de Soplo): pantalla táctil, sin instalador de Windows
export const isMobile = () => /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
export const HEAVY_MOBILE = { n64: 'La Nintendo 64 va justa en el móvil: en la mayoría se ralentiza.', psx: 'La PlayStation depende mucho del móvil, y cada disco (cientos de MB) se baja entero: mejor con wifi.' };
export const desktopUrl = () => new URL('../descargas/Soplo-Setup.exe', document.baseURI).toString();

// En el navegador, las consolas que van justas recomiendan la app de escritorio
export function DesktopHint({ sys, compact }) {
  if (!isWeb() || !HEAVY[sys]) return null;
  if (isMobile()) return (
    <div className={`hint ${compact ? 'compact' : ''}`} role="note">
      <MonitorDown size={compact ? 16 : 20} />
      <div><b>{HEAVY_MOBILE[sys]}</b> {compact ? '' : 'Va mucho mejor en la app de Soplo para Windows, en el PC.'}</div>
    </div>
  );
  return (
    <div className={`hint ${compact ? 'compact' : ''}`} role="note">
      <MonitorDown size={compact ? 16 : 20} />
      <div><b>{HEAVY[sys]}</b> {compact ? 'Va mucho mejor en la app de Soplo para Windows.' : 'Para jugarlos a toda velocidad, usa la app de Soplo para Windows: mismo catálogo y misma cuenta, y los juegos corren con el emulador nativo.'}</div>
      <a className="btn btn-primary btn-sm" href={desktopUrl()} download>Descargar para Windows</a>
    </div>
  );
}

