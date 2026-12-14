import React, { useEffect, useMemo, useState } from 'react';
import { X, Download, Play, Trash2, Gamepad2, Maximize, AppWindow, Loader2, Info, Star, Tv } from 'lucide-react';
import { isWeb, Flag, REGION_NAME, REGION_LONG, sidesOf, versionsIn, defaultSide, defaultVersion, shownRegion, versionLabel, fmtSize, fmtWhen, mediaUrl, ratingTitle, DesktopHint, isMobile } from './lib';
import { filtersFor, byId as filterById } from '../electron/filters.js';
import { GameControlsModal, usesOwn } from './Controls';
import { useRef, useLayoutEffect } from 'react';

// Selector de región: una pastilla que se desliza hasta la región elegida (solo salen las que existen)
function RegionPicker({ sides, side, count, onPick }) {
  const box = useRef(null);
  const [pill, setPill] = useState(null);
  useLayoutEffect(() => {
    const el = box.current && box.current.querySelector(`[data-r="${side}"]`);
    if (el) setPill({ left: el.offsetLeft, width: el.offsetWidth, top: el.offsetTop, height: el.offsetHeight });
  }, [side, sides.join()]);
  const move = (d) => { const i = sides.indexOf(side) + d; if (i >= 0 && i < sides.length) onPick(sides[i]); };
  return (
    <div className="region-picker" ref={box} role="radiogroup" aria-label="Región"
      onKeyDown={(e) => { if (e.key === 'ArrowRight') { e.preventDefault(); move(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); } }}>
      {pill && <span className="rp-pill" style={pill} aria-hidden="true" />}
      {sides.map(r => (
        <button key={r} data-r={r} role="radio" aria-checked={side === r} className={`rp-opt ${side === r ? 'on' : ''}`} onClick={() => onPick(r)} disabled={sides.length === 1}>
          <Flag r={r} /> <span>{REGION_LONG[r]}</span>{count(r) > 1 && <small>{count(r)}</small>}
        </button>
      ))}
    </div>
  );
}

export default function GamePanel({ sys, game, server, local, progress, prefs, onPrefs, emuProgress, running, onClose, onToast, onLaunched, offline }) {
  const key = `${sys}/${game.id}`;
  const sides = sidesOf(game);
  const pref = prefs[key] || {};
  const [side, setSide] = useState(pref.side && sides.includes(pref.side) ? pref.side : defaultSide(game));
  const list = useMemo(() => versionsIn(game, side), [game, side]);
  const [vid, setVid] = useState(() => {
    const v = pref.versionId && game.versions.find(x => x.id === pref.versionId);
    if (v && list.includes(v)) return v.id;
    // en el navegador, en MAME, mejor una versión que FBNeo sepa mover
    const d = defaultVersion(game, side);
    if (isWeb() && sys === 'mame' && d.web === false) { const w = list.find(x => x.web) || game.versions.find(x => x.web); if (w) return w.id; }
    return d.id;
  });
  const version = game.versions.find(v => v.id === vid) || list[0] || game.versions[0];
  const [mode, setMode] = useState(pref.mode || 'full');
  const [saves, setSaves] = useState([]);
  const [save, setSave] = useState('auto');
  const [ctl, setCtl] = useState(false);
  const [ownCtl, setOwnCtl] = useState(false);
  useEffect(() => { if (!ctl) window.soplo.controls.get().then(c => setOwnCtl(usesOwn({ use: {}, games: {}, ...c }, key))); }, [ctl]);
  const [busy, setBusy] = useState(false);
  const vkey = `${sys}/${version.id}`;
  const isLocal = !!local[vkey];
  const prog = progress[vkey];

  const remember = (patch, k = key) => window.soplo.prefs.game({ key: k, patch }).then(v => { onPrefs && onPrefs(k, v); return v; });
  const [fav, setFav] = useState(!!pref.fav);
  const [disc, setDisc] = useState(null);
  const toggleFav = () => { setFav(!fav); remember({ fav: !fav }); };
  // filtro de pantalla: uno por consola (lo que elijas aquí vale para todos sus juegos)
  const fkey = `_sys/${sys}`;
  const filters = useMemo(() => filtersFor(sys, isWeb()), [sys]);
  const [filter, setFilter] = useState(() => { const f = (prefs[fkey] || {}).filter; return f && filters.some(x => x.id === f) ? f : 'none'; });
  const pickFilter = (f) => { setFilter(f); remember({ filter: f }, fkey); };
  const pickSide = (s) => { setSide(s); const v = defaultVersion(game, s); setVid(v.id); remember({ side: s, versionId: v.id }); };
  const pickVersion = (v) => { setVid(v.id); remember({ versionId: v.id }); };
  const pickMode = (m) => { setMode(m); remember({ mode: m }); };

  const loadSaves = () => window.soplo.game.saves({ sys, game, version }).then(s => {
    setSaves(s); setSave(s.some(x => x.id === 'auto') ? 'auto' : s.length && !s[0].old ? s[0].id : 'none');
  });
  useEffect(() => { loadSaves(); }, [vid]);
  useEffect(() => window.soplo.game.onExited(() => loadSaves()), [vid]);
  useEffect(() => { const h = (e) => { if (e.key === 'Escape' && !ctl) onClose(); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [ctl]);

  const download = async () => {
    try { await window.soplo.rom.download({ sys, version }); onToast(`${game.title} descargado`); }
    catch (e) { onToast(e.message, true); }
  };
  const play = async () => {
    setBusy(true);
    try { await window.soplo.game.launch({ sys, game: { id: game.id, title: game.title }, version, mode, save, disc, filter: filter === 'none' ? null : filter, ...(isMobile() ? { mode: 'full' } : {}) }); onLaunched && onLaunched(); }
    catch (e) { onToast(e.message, true); }
    setBusy(false);
  };
  const remove = async () => { await window.soplo.rom.remove({ sys, versionId: version.id }); onToast('Copia local borrada (las partidas se conservan)'); };

  // en el lado europeo, si la versión es española se ve «S» con su bandera
  const notes = version.notes || [];
  const box = game.media?.box ? mediaUrl(server, sys, game.id, 'box') : null;
  const snap = game.media?.snap ? mediaUrl(server, sys, game.id, 'snap') : null;
  const meta = [game.dev, game.year, game.players && `${game.players} jugador${game.players === '1' ? '' : 'es'}`].filter(Boolean).join(' · ');
  const emuP = emuProgress && emuProgress.phase !== 'done' ? emuProgress : null;

  return (
    <>
      <div className="jp-overlay" onClick={onClose} />
      <aside className="jp-panel" aria-label={game.title}>
        <div className="jp-header">
          <span className="muted">{({ n64: 'Nintendo 64', gba: 'Game Boy Advance', gb: 'Game Boy', gbc: 'Game Boy Color', nes: 'NES', snes: 'Super Nintendo', sms: 'Master System', gg: 'Game Gear', md: 'Mega Drive', psx: 'PlayStation', mame: 'MAME' })[sys] || sys}</span>
          <span style={{ display: 'flex', gap: 4 }}>
            <button className={`btn btn-ghost btn-sm fav-btn ${fav ? 'on' : ''}`} onClick={toggleFav} aria-pressed={fav} aria-label={fav ? 'Quitar de favoritos' : 'Añadir a favoritos'} title={fav ? 'Quitar de favoritos' : 'Añadir a favoritos'}><Star size={16} fill={fav ? 'currentColor' : 'none'} /></button>
            <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Cerrar"><X size={16} /></button>
          </span>
        </div>
        <div className="jp-body">
          <div className="jp-hero">
            {snap && <img className="snap" src={snap} alt="" />}
            {box && <img className="box" src={box} alt="" />}
          </div>
          <div className="jp-sec">
            <h2 className="jp-title">{game.title}</h2>
            {meta && <p className="jp-meta">{meta}</p>}
            {(game.genres || game.rating != null) && <div className="jp-tags">
              {game.rating != null && <span className="rating big" title={ratingTitle(game)}>★ {game.rating}<small>/100</small></span>}
              {(game.genres || []).map(g => <span key={g} className="tag">{g}</span>)}
            </div>}
            {game.desc && <p className="jp-desc">{game.desc.text}<small>Fuente: <a href={game.desc.src} target="_blank" rel="noreferrer">Wikipedia{game.desc.lang === 'en' ? ' (en inglés)' : ''}</a></small></p>}
          </div>

          <div className="jp-sec">
            <span className="label">Región</span>
            <RegionPicker sides={sides} side={side} count={(r) => versionsIn(game, r).length} onPick={pickSide} />
          </div>

          <div className="jp-sec">
            <span className="label">Versión de la ROM</span>
            <div className="chips">
              {list.map(v => {
                const l = versionLabel(v, sys); const here = !!local[`${sys}/${v.id}`];
                return (
                  <button key={v.id} className={`chip ${v.id === version.id ? 'on' : ''}`} onClick={() => pickVersion(v)} title={v.name}>
                    <b><Flag r={shownRegion(v)} h={10} /> {l.main}{here && !isWeb() ? ' ·  ✓' : ''}</b>{l.sub && <small>{l.sub}</small>}
                  </button>
                );
              })}
            </div>
          </div>

          {notes.length > 0 && (
            <div className="jp-sec">
              <span className="label">Particularidades</span>
              <ul className="notes">{notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
            </div>
          )}

          {isWeb() && version.discs && version.discs.length > 1 && (
            <div className="jp-sec">
              <span className="label">Disco</span>
              <div className="seg" role="radiogroup">
                {version.discs.map((d, i) => <button key={d} className={`seg-btn ${(disc || version.discs[0]) === d ? 'on' : ''}`} role="radio" aria-checked={(disc || version.discs[0]) === d} onClick={() => setDisc(d)}>Disco {i + 1}</button>)}
              </div>
              <p className="muted">En el navegador no se cambia de disco en marcha: cuando el juego pida el siguiente, guarda en la tarjeta de memoria, sal y entra con el otro disco. La tarjeta es la misma para todos.</p>
            </div>
          )}

          <div className="jp-sec">
            <span className="label">Partidas guardadas</span>
            <div className="saves" role="radiogroup">
              {saves.map(s => (
                <label key={s.id} className={`save ${save === s.id ? 'on' : ''}`}>
                  <input type="radio" name="save" checked={save === s.id} onChange={() => setSave(s.id)} />
                  {s.thumb ? <img src={s.thumb} alt="" /> : null}
                  <span>{s.id === 'auto' ? 'Continuar donde lo dejaste' : s.label}</span>
                  <span className="when">{fmtWhen(s.at)}</span>
                  {(s.old || s.del) && <button className="btn btn-ghost btn-sm" aria-label="Borrar esta partida" onClick={(e) => { e.preventDefault(); window.soplo.game.deleteSave({ sys, game, version, save: s.id }).then(setSaves); }}><Trash2 size={13} /></button>}
                </label>
              ))}
              <label className={`save ${save === 'none' ? 'on' : ''}`}>
                <input type="radio" name="save" checked={save === 'none'} onChange={() => setSave('none')} />
                <span>{saves.length ? 'Empezar sin cargar partida' : 'Todavía no hay partidas: empieza de cero'}</span>
              </label>
            </div>
            {isWeb()
              ? <p className="muted">Las partidas se guardan en este navegador. Para llevarlas a otro sitio, usa «Exportar/Importar archivo de guardado» en la barra del emulador.</p>
              : saves.length > 0 && <p className="muted">Las partidas del propio juego (las de la pila del cartucho) se cargan siempre.</p>}
          </div>
        </div>

        <div className="jp-foot">
          <DesktopHint sys={sys} compact />
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {!isMobile() && <div className="seg" style={{ flex: '1 1 250px' }}>
              <button className={`seg-btn ${mode === 'full' ? 'on' : ''}`} onClick={() => pickMode('full')}><Maximize size={14} /> Pantalla completa</button>
              <button className={`seg-btn ${mode === 'window' ? 'on' : ''}`} onClick={() => pickMode('window')}><AppWindow size={14} /> En ventana</button>
            </div>}
            <button className="btn btn-secondary btn-md" onClick={() => setCtl(true)} title={ownCtl ? 'Este juego usa controles propios' : 'Este juego usa los controles globales de la consola'}><Gamepad2 size={15} /> {ownCtl ? 'Propios' : 'Globales'}</button>
          </div>
          {filters.length > 0 && <label className="filter-pick">
            <Tv size={15} />
            <select className="select" value={filter} onChange={e => pickFilter(e.target.value)} aria-label="Filtro de pantalla (para toda la consola)">
              <option value="none">Sin filtro de pantalla</option>
              {filters.map(f => <option key={f.id} value={f.id}>{f.name}{f.recommended ? ' · recomendado' : ''}</option>)}
            </select>
            <small className="muted">{filter !== 'none' ? (filterById(filter) || {}).desc : 'Para toda la consola'}</small>
          </label>}
          {mode === 'window' && !isMobile() && <p className="muted">{isWeb() ? 'Se juega en un recuadro que puedes estirar desde la esquina.' : 'La ventana se puede estirar a tu gusto; Soplo recuerda su tamaño para este juego.'}</p>}
          {prog && !prog.done && !prog.error ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div className="bar"><i style={{ width: `${prog.total ? Math.min(100, (prog.got / prog.total) * 100) : 5}%` }} /></div>
              <span className="muted">{prog.phase === 'extract' ? 'Descomprimiendo…' : `Descargando… ${fmtSize(prog.got)} de ${fmtSize(prog.total)}`}</span>
            </div>
          ) : emuP ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div className="bar"><i style={{ width: `${emuP.total ? (emuP.got / emuP.total) * 100 : 100}%` }} /></div>
              <span className="muted">{emuP.phase === 'extract' ? 'Preparando el emulador…' : `Bajando el emulador (solo la primera vez)… ${fmtSize(emuP.got)} de ${fmtSize(emuP.total)}`}</span>
            </div>
          ) : isWeb() && sys === 'mame' && version.web === false ? (
            <div className="hint compact" role="note"><Info size={16} /><div>
              <b>Esta versión no funciona en el navegador:</b> {version.webWhy || 'FBNeo no la reconoce'}.{' '}
              {game.versions.some(x => x.web) ? 'Prueba otra versión de las de arriba, o juégala en la app de Soplo para Windows (va con MAME).' : 'En la app de Soplo para Windows sí funciona (va con MAME).'}
            </div></div>
          ) : isLocal ? (
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-primary btn-lg" style={{ flex: 1 }} onClick={play} disabled={busy || running} autoFocus>
                {busy ? <Loader2 size={17} className="spin" /> : <Play size={17} fill="currentColor" />} {running ? 'Hay un juego abierto' : 'Jugar'}
              </button>
              {!isWeb() && <button className="btn btn-secondary btn-lg" onClick={remove} aria-label="Borrar la copia descargada" title="Borrar la copia descargada"><Trash2 size={16} /></button>}
            </div>
          ) : (
            <button className="btn btn-primary btn-lg" onClick={download} autoFocus disabled={offline}><Download size={17} /> {offline ? 'Sin conexión con el servidor' : `Descargar · ${fmtSize(version.size)}`}</button>
          )}
          {!version.verified && sys !== 'mame' && <p className="muted" style={{ display: 'flex', gap: 6 }}><Info size={14} /> Esta ROM no coincide con ningún volcado original conocido: puede estar modificada.</p>}
        </div>
      </aside>
      {ctl && <GameControlsModal sys={sys} game={game} onClose={() => setCtl(false)} />}
    </>
  );
}
