import React, { useEffect, useRef, useState } from 'react';
import { Flag, shownRegion, regionsOf, defaultVersion, fmtSize, mediaUrl, hue } from './lib';

// Vista «Estantería»: las cajas de pie como en una balda; la elegida se ve de frente y el resto de canto.
// Abajo, la fila de consolas para cambiar de una a otra.
const N = 16;   // lomos que se ven a cada lado

function Spine({ g, server, have, onPick, offline }) {
  const h = hue(g.title);
  const img = g.media?.box ? mediaUrl(server, g._sys, g.id, 'box') : null;
  return (
    <button className={`spine ${!have && offline ? 'off' : ''} ${have ? 'have' : ''} ${g.media?.spine ? 'real' : ''}`} onClick={onPick} onFocus={onPick} data-nav title={g.title}
      style={{ background: `linear-gradient(180deg,hsl(${h} 45% 34%),hsl(${(h + 40) % 360} 40% 16%))` }}>
      {g.media?.spine ? <img className="spine-real" src={mediaUrl(server, g._sys, g.id, 'spine')} alt="" loading="lazy" decoding="async" /> : (<>
        {img && <span className="spine-art" style={{ backgroundImage: `url("${img}")` }} />}
        <span className="spine-band" />
        <span className="spine-title">{g.title}</span>
      </>)}
    </button>
  );
}

export default function Shelf({ list, server, local, progress, onOpen, consoles, sys, onSystem, offline }) {
  const [sel, setSel] = useState(0);
  const front = useRef(null);
  useEffect(() => { setSel(0); }, [list]);
  const i = Math.min(sel, Math.max(0, list.length - 1));
  const g = list[i];
  const isLocal = (x) => x.versions.some(v => local[`${x._sys}/${v.id}`]);
  const go = (d) => setSel(s => Math.max(0, Math.min(list.length - 1, s + d)));

  useEffect(() => {
    const h = (e) => {
      if (document.querySelector('.jp-panel, .modal') || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || '')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      else if (e.key === 'PageDown') { e.preventDefault(); go(10); }
      else if (e.key === 'PageUp') { e.preventDefault(); go(-10); }
      else if (e.key === 'Enter' && g && document.activeElement === document.body) { e.preventDefault(); onOpen(g); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [list, g]);
  const wheelAt = useRef(0);
  const onWheel = (e) => { const now = Date.now(); if (now - wheelAt.current < 60) return; wheelAt.current = now; go((e.deltaY || e.deltaX) > 0 ? 1 : -1); };

  if (!g) return <div className="empty">No hay juegos que enseñar.</div>;
  const left = list.slice(Math.max(0, i - N), i);
  const right = list.slice(i + 1, i + 1 + N);
  const v = defaultVersion(g);
  const prog = g.versions.map(x => progress[`${g._sys}/${x.id}`]).find(p => p && !p.done && !p.error);
  const have = isLocal(g);
  const img = g.media?.box ? mediaUrl(server, g._sys, g.id, 'box') : null;
  const h = hue(g.title);
  return (
    <div className="shelf-wrap">
      <div className="shelf" onWheel={onWheel}>
        <div className="shelf-side left">{left.map((x, k) => <Spine key={x._sys + x.id} g={x} server={server} have={isLocal(x)} offline={offline} onPick={() => setSel(i - left.length + k)} />)}</div>
        <button ref={front} className={`shelf-front ${!have && offline ? 'off' : ''}`} onClick={() => onOpen(g)} data-nav title={`Abrir ${g.title}`}>
          {img ? <img key={g._sys + g.id} src={img} alt="" /> : <span className="ph" style={{ background: `linear-gradient(160deg,hsl(${h} 50% 38%),hsl(${(h + 40) % 360} 45% 18%))` }}>{g.title}</span>}
          {prog && <span className="prog"><i style={{ width: `${prog.total ? (prog.got / prog.total) * 100 : 5}%` }} /></span>}
        </button>
        <div className="shelf-side right">{right.map((x, k) => <Spine key={x._sys + x.id} g={x} server={server} have={isLocal(x)} offline={offline} onPick={() => setSel(i + 1 + k)} />)}</div>
      </div>
      <div className="shelf-plank" />
      <div className="shelf-info">
        <h2>{g.title}</h2>
        <p>
          <span style={{ display: 'inline-flex', gap: 4, verticalAlign: -1 }}>{regionsOf(g).map(r => <Flag key={r} r={r} />)}</span>
          {[g.year, g.dev, g.versions.length > 1 && `${g.versions.length} versiones`, have ? '✓ En este PC' : offline ? 'Sin conexión' : fmtSize(v.size)].filter(Boolean).map((t, k) => <span key={k}> · {t}</span>)}
          <span className="muted"> · {i + 1} de {list.length.toLocaleString('es-ES')}</span>
        </p>
        <p className="muted">← → para moverte · Intro o A para abrir · la rueda del ratón también pasa cajas</p>
      </div>
      <nav className="console-bar" aria-label="Consolas">
        {consoles.map(c => (
          <button key={c.id} className={`cbar-item ${c.id === sys ? 'on' : ''}`} onClick={() => onSystem(c.id)} title={c.name} data-nav>
            <img src={`consolas/${c.id}.${c.id === 'mame' ? 'svg' : 'webp'}`} alt={c.name} />
          </button>
        ))}
      </nav>
    </div>
  );
}
