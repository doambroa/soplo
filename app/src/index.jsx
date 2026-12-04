import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import App from './App';
import web from './webapi';
if (!window.soplo) {
  window.soplo = web; document.documentElement.classList.add('web');
  if (/[?&]embed\b/.test(location.search)) document.documentElement.classList.add('embed');
  watchTheme();
}
createRoot(document.getElementById('root')).render(<App />);

// En el navegador, Soplo sigue el tema de GameVault (claro u oscuro). En la web comparten dirección y se lee
// su preferencia ('gv-theme'); dentro de las apps de GameVault llega en la dirección (#tema=) y por mensaje.
function watchTheme() {
  const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;
  let fromApp = (location.hash.match(/[#&]tema=(light|dark)/) || [])[1] || null;
  const current = () => {
    if (fromApp) return fromApp;
    let p = 'dark'; try { p = localStorage.getItem('gv-theme') || 'dark'; } catch (e) { /* nada */ }
    if (p === 'system') return mq && mq.matches ? 'light' : 'dark';
    return p === 'light' ? 'light' : 'dark';
  };
  const apply = () => { document.documentElement.dataset.theme = current(); };
  apply();
  window.addEventListener('storage', (e) => { if (e.key === 'gv-theme' || e.key === null) apply(); });
  if (mq) (mq.addEventListener ? mq.addEventListener('change', apply) : mq.addListener(apply));
  window.addEventListener('message', (e) => { if (e.data && e.data.type === 'gv-theme' && /^(light|dark)$/.test(e.data.theme)) { fromApp = e.data.theme; apply(); } });
  try { window.parent !== window && window.parent.addEventListener('gv-theme', (e) => { fromApp = /^(light|dark)$/.test(e.detail) ? e.detail : null; apply(); }); } catch (e) { /* otro origen */ }
}
