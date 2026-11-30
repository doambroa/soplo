// Moverse por Soplo con el mando: cruceta o stick para ir de un elemento a otro, A para pulsar, B para volver.
import { useEffect, useRef } from 'react';

function candidates() {
  const sel = 'button:not([disabled]), [data-nav], input, select, a[href]';
  const panel = document.querySelector('.modal') || document.querySelector('.jp-panel');
  const root = panel || document;
  return [...root.querySelectorAll(sel)].filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
}
function move(dir) {
  const els = candidates(); if (!els.length) return;
  const cur = document.activeElement;
  if (!cur || !els.includes(cur)) { (els.find(e => e.matches('.cart, .console-card')) || els[0]).focus(); return; }
  const a = cur.getBoundingClientRect(); const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best = null, bestD = Infinity;
  for (const el of els) {
    if (el === cur) continue;
    const b = el.getBoundingClientRect(); const bx = b.left + b.width / 2, by = b.top + b.height / 2;
    const dx = bx - ax, dy = by - ay;
    const ok = dir === 'left' ? dx < -4 : dir === 'right' ? dx > 4 : dir === 'up' ? dy < -4 : dy > 4;
    if (!ok) continue;
    const main = dir === 'left' || dir === 'right' ? Math.abs(dx) : Math.abs(dy);
    const cross = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
    const d = main + cross * 2.5;
    if (d < bestD) { bestD = d; best = el; }
  }
  if (best) { best.focus(); best.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
}
export function useGamepadNav({ onBack }) {
  const back = useRef(onBack); back.current = onBack;
  useEffect(() => {
    let prev = {}, repeatAt = 0, raf;
    const loop = () => {
      const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
      // solo cuando Soplo está delante (con el juego abierto la ventana pierde el foco)
      if (pads.length && document.hasFocus()) {
        const p = pads[0]; const b = (i) => !!(p.buttons[i] && p.buttons[i].pressed);
        const now = performance.now();
        const st = { up: b(12) || p.axes[1] < -0.6, down: b(13) || p.axes[1] > 0.6, left: b(14) || p.axes[0] < -0.6, right: b(15) || p.axes[0] > 0.6, a: b(0), b: b(1) };
        for (const d of ['up', 'down', 'left', 'right']) {
          if (st[d] && (!prev[d] || now > repeatAt)) { document.body.classList.add('pad-mode'); move(d); repeatAt = now + (prev[d] ? 110 : 380); }
        }
        if (st.a && !prev.a && document.activeElement && document.activeElement !== document.body) document.activeElement.click();
        if (st.b && !prev.b) back.current && back.current();
        prev = st;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const off = () => document.body.classList.remove('pad-mode');
    window.addEventListener('mousemove', off);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('mousemove', off); };
  }, []);
}
