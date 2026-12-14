import React, { useEffect, useMemo, useRef, useState, useCallback, useDeferredValue } from 'react';
import { Menu, Minus, Square, X, Gamepad2, Settings, Home, Search, Download, Loader2, LogOut, FolderOpen, History, LayoutGrid, List, RefreshCw, Library, Check, WifiOff, Star, MonitorDown, Smartphone } from 'lucide-react';
import GamePanel from './GamePanel';
import Shelf from './Shelf';
import { ControlsPage } from './Controls';
import { isWeb, Flag, shownRegion, regionsOf, defaultVersion, fmtSize, fmtWhen, mediaUrl, hue, normSearch, score, ratingTitle, favKey, DesktopHint, desktopUrl, isMobile } from './lib';
import { useGamepadNav } from './gamepad';

const CONSOLES = [
  { id: 'n64', name: 'Nintendo 64', blurb: 'Cartuchos de 64 bits' },
  { id: 'gba', name: 'Game Boy Advance', blurb: 'La portátil de 32 bits' },
  { id: 'gb', name: 'Game Boy / Color', blurb: 'Game Boy y Game Boy Color' },
  { id: 'nes', name: 'NES', blurb: 'Nintendo de 8 bits' },
  { id: 'snes', name: 'Super Nintendo', blurb: 'Nintendo de 16 bits' },
  { id: 'sms', name: 'Master System', blurb: 'Sega de 8 bits' },
  { id: 'gg', name: 'Game Gear', blurb: 'La portátil de Sega' },
  { id: 'md', name: 'Mega Drive', blurb: 'Sega de 16 bits' },
  { id: 'psx', name: 'PlayStation', blurb: 'La gris de Sony' },
  { id: 'mame', name: 'MAME', blurb: 'Recreativas' },
];

function Titlebar({ info }) {
  return (
    <header className="titlebar">
      <div className="tbar-logo"><Gamepad2 size={15} className="tbar-icon" /><span className="tbar-name">Soplo</span></div>
      <div className="tbar-info">{info}</div>
      <div className="tbar-ctrls">
        <button className="tbar-btn" onClick={() => window.soplo.win.min()} aria-label="Minimizar"><Minus size={14} /></button>
        <button className="tbar-btn" onClick={() => window.soplo.win.max()} aria-label="Maximizar"><Square size={12} /></button>
        <button className="tbar-btn tbar-close" onClick={() => window.soplo.win.close()} aria-label="Cerrar"><X size={15} /></button>
      </div>
    </header>
  );
}

function Login({ settings, onDone }) {
  const [user, setUser] = useState(''); const [pass, setPass] = useState('');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [server, setServer] = useState(settings.server); const [showServer, setShowServer] = useState(false);
  const go = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      if (server !== settings.server) await window.soplo.settings.set({ server });
      onDone(await window.soplo.auth.login({ user, pass }));
    } catch (e2) { setErr(e2.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')); }
    setBusy(false);
  };
  return (
    <div className="gate">
      <form className="gate-card" onSubmit={go}>
        <h1>Soplo</h1>
        <p>Entra con tu cuenta de GameVault</p>
        <div className="field"><label htmlFor="u">Usuario</label><input id="u" className="input" value={user} onChange={e => setUser(e.target.value)} autoFocus autoComplete="username" /></div>
        <div className="field"><label htmlFor="p">Contraseña</label><input id="p" type="password" className="input" value={pass} onChange={e => setPass(e.target.value)} autoComplete="current-password" /></div>
        {showServer && <div className="field"><label htmlFor="s">Servidor</label><input id="s" className="input" value={server} onChange={e => setServer(e.target.value)} /></div>}
        {err && <p className="error">{err}</p>}
        <button className="btn btn-primary btn-lg" disabled={busy || !user || !pass}>{busy ? <Loader2 size={16} className="spin" /> : null} Entrar</button>
        {!showServer && !isWeb() && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowServer(true)}>Cambiar de servidor</button>}
      </form>
    </div>
  );
}

function Cart({ sys, game, server, local, progress, selected, onOpen, offline, fav }) {
  const v = defaultVersion(game);
  const have = game.versions.some(x => local[`${sys}/${x.id}`]);
  const prog = game.versions.map(x => progress[`${sys}/${x.id}`]).find(p => p && !p.done && !p.error);
  const [imgOk, setImgOk] = useState(true);
  const h = hue(game.title);
  const sysTag = game._sys && game._sys !== sys ? game._sys.toUpperCase() : null;
  return (
    <button className={`cart ${have ? 'have' : ''} ${!have && offline ? 'off' : ''} ${selected ? 'sel' : ''}`} onClick={() => onOpen(game)} data-nav title={isWeb() ? game.title : have ? `${game.title} · en este PC` : offline ? `${game.title} · sin conexión: no se puede bajar ahora` : game.title}>
      <span className="cart-body">
        <span className="cart-label" style={{ background: `linear-gradient(160deg,hsl(${h} 50% 38%),hsl(${(h + 40) % 360} 45% 18%))` }}>
          {game.media?.box && imgOk ? <img src={mediaUrl(server, game._sys || sys, game.id, 'box')} alt="" loading="lazy" decoding="async" onError={() => setImgOk(false)} /> : <span className="ph">{game.title}</span>}
          {!isWeb() && !have && !prog && <span className="dl-ico" title="Se descarga al jugar"><Download size={13} /></span>}
          {!isWeb() && have && <span className="dl-ico ok" title="En este PC"><Check size={13} /></span>}
          {fav && <span className="fav-ico" title="Favorito"><Star size={12} fill="currentColor" /></span>}
          {prog && <span className="prog"><i style={{ width: `${prog.total ? (prog.got / prog.total) * 100 : 5}%` }} /></span>}
        </span>
        <span className="cart-foot">
          <span className="flags">{regionsOf(game).slice(0, 4).map(r => <Flag key={r} r={r} h={9} />)}{game.versions.length > 1 && <span>×{game.versions.length}</span>}</span>
          <span>{sysTag ? <span className="badge">{sysTag}</span> : game.rating != null ? <span className="rating" title={ratingTitle(game)}>★ {game.rating}</span> : game.year || ''}</span>
        </span>
      </span>
      <span className="cart-title">{game.title}</span>
    </button>
  );
}

// Buscar escribiendo directamente sobre el catálogo: lo que tecleas sale en grande y filtra al momento.
// Tras 1,5 s sin teclear se desvanece; lo siguiente que escribas empieza una búsqueda nueva. Esc la borra.
const TYPE_MS = 1500;
function useTypeSearch(q, setQ) {
  const [st, setSt] = useState({ show: false, fading: false });
  const timers = useRef([]);
  const active = useRef(false);
  const qRef = useRef(q); qRef.current = q;
  useEffect(() => {
    const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };
    const arm = () => {
      clear();
      timers.current.push(setTimeout(() => setSt({ show: true, fading: true }), TYPE_MS));
      timers.current.push(setTimeout(() => { active.current = false; setSt({ show: false, fading: false }); }, TYPE_MS + 260));
    };
    const h = (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (document.querySelector('.jp-panel, .modal')) return;
      const t = document.activeElement;
      if (t && /INPUT|SELECT|TEXTAREA/.test(t.tagName)) return;
      if (e.key === 'Escape') { if (qRef.current) { setQ(''); active.current = false; clear(); setSt({ show: false, fading: false }); } return; }
      if (e.key === 'Backspace') {
        if (!active.current) return;
        e.preventDefault(); setQ(x => x.slice(0, -1)); setSt({ show: true, fading: false }); arm(); return;
      }
      if (e.key.length !== 1 || (e.key === ' ' && !active.current)) return;
      e.preventDefault();
      if (!active.current) { active.current = true; setQ(e.key); } else setQ(x => x + e.key);
      setSt({ show: true, fading: false }); arm();
    };
    window.addEventListener('keydown', h);
    return () => { window.removeEventListener('keydown', h); clear(); };
  }, []);
  return st;
}

// título normalizado de cada juego, calculado una sola vez (la búsqueda va por cada tecla)
const NORM = new WeakMap();
const normTitle = (g) => { let n = NORM.get(g); if (n === undefined) { n = normSearch(g.title); NORM.set(g, n); } return n; };

const SORTS = [['az', 'A–Z'], ['rating', 'Mejor valorados'], ['new', 'Más recientes'], ['old', 'Más antiguos']];
const LSget = (k, d) => { try { const v = localStorage.getItem('soplo.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const LSset = (k, v) => { try { localStorage.setItem('soplo.' + k, JSON.stringify(v)); } catch (e) { /* nada */ } };

function SystemPage({ sys, catalog, settings, setSettings, local, progress, selected, onOpen, onSystem, offline, prefs }) {
  const [q, setQ] = useState('');
  const dq = useDeferredValue(q);   // la lista se filtra sin frenar lo que tecleas
  const typed = useTypeSearch(q, setQ);
  const STEP = isMobile() ? 60 : 120;   // cartuchos que se pintan de cada vez (menos en el móvil)
  const [limit, setLimit] = useState(STEP);
  const showGB = settings.showGB; const only = settings.onlyDownloaded; const view = settings.view;
  const [genre, setGenre] = useState(() => LSget('genre:' + sys, ''));
  const [sort, setSort] = useState(() => LSget('sort', 'az'));
  const pickGenre = (x) => { setGenre(x); LSset('genre:' + sys, x); };
  const pickSort = (x) => { setSort(x); LSset('sort', x); };
  const isFav = sys === 'fav';
  const [gbcOnly, setGbcOnly] = useState(() => LSget('gbcOnly', false));
  // en el navegador, MAME enseña de serie solo lo que FBNeo puede mover
  const [webOnly, setWebOnly] = useState(() => LSget('mameWebOnly', true));
  const all = useMemo(() => {
    if (isFav) {
      const out = [];
      for (const c of Object.keys(catalog.systems)) for (const x of catalog.systems[c] || []) if ((prefs[favKey(c, x.id)] || {}).fav) out.push({ ...x, _sys: c });
      return out.sort((a, b) => a.title.localeCompare(b.title, 'es'));
    }
    let g = (catalog.systems[sys] || []).map(x => ({ ...x, _sys: sys }));
    if (sys === 'gb') {   // Game Boy y Game Boy Color, juntas
      g = g.concat((catalog.systems.gbc || []).map(x => ({ ...x, _sys: 'gbc' })));
      if (gbcOnly) g = g.filter(x => x.gbcOnly);
      g.sort((a, b) => a.title.localeCompare(b.title, 'es'));
    }
    if (sys === 'mame' && isWeb() && webOnly) g = g.filter(x => x.versions.some(v => v.web));
    if (sys === 'gba' && showGB) {
      g = g.concat((catalog.systems.gb || []).map(x => ({ ...x, _sys: 'gb' })), (catalog.systems.gbc || []).map(x => ({ ...x, _sys: 'gbc' })));
      g.sort((a, b) => a.title.localeCompare(b.title, 'es'));
    }
    return g;
  }, [catalog, sys, showGB, gbcOnly, webOnly, isFav ? prefs : null]);
  const list = useMemo(() => {
    const nq = normSearch(dq);
    const l = all.filter(g => (!only || g.versions.some(v => local[`${g._sys}/${v.id}`])) && (!genre || (g.genres || []).includes(genre))
      && (!nq || normTitle(g).includes(nq) || g.versions.some(v => v.mame && v.mame.includes(nq))));
    const yr = (g) => parseInt(g.year, 10) || 0;
    if (sort === 'rating') l.sort((a, b) => score(b) - score(a));
    else if (sort === 'new') l.sort((a, b) => yr(b) - yr(a) || a.title.localeCompare(b.title, 'es'));
    else if (sort === 'old') l.sort((a, b) => (yr(a) || 9999) - (yr(b) || 9999) || a.title.localeCompare(b.title, 'es'));
    return l;
  }, [all, dq, only, local, genre, sort]);
  // géneros que hay en esta consola, con cuántos juegos
  const genres = useMemo(() => {
    const c = {}; for (const g of all) for (const x of g.genres || []) c[x] = (c[x] || 0) + 1;
    return Object.entries(c).sort((a, b) => b[1] - a[1]);
  }, [all]);
  useEffect(() => { setLimit(STEP); }, [sys, q, only, showGB, gbcOnly, genre, sort]);
  const nLocal = all.filter(g => g.versions.some(v => local[`${g._sys}/${v.id}`])).length;
  const name = isFav ? 'Favoritos' : CONSOLES.find(c => c.id === sys).name;
  const set = (p) => window.soplo.settings.set(p).then(setSettings);
  const onScroll = (e) => { const el = e.target; if (el.scrollTop + el.clientHeight > el.scrollHeight - 800) setLimit(l => l + STEP); };
  useEffect(() => { const m = document.querySelector('.main'); m && m.addEventListener('scroll', onScroll); return () => m && m.removeEventListener('scroll', onScroll); }, []);
  return (
    <div className="page">
      <div className="page-header">
        <div><h1 className="page-title">{name}</h1><p className="page-sub">{offline && <span style={{ color: 'var(--gold)' }}><WifiOff size={12} style={{ verticalAlign: -1 }} /> Sin conexión: solo se puede jugar a lo descargado · </span>}{all.length.toLocaleString('es-ES')} juegos{isWeb() ? '' : ` · ${nLocal} descargados`}{list.length !== all.length ? ` · ${list.length.toLocaleString('es-ES')} a la vista` : ''}</p></div>
        <div className="page-actions">
          {sys === 'gba' && <button className={`chip-pic ${showGB ? 'on' : ''}`} aria-pressed={!!showGB} onClick={() => set({ showGB: !showGB })} title="Mezclar en la lista los juegos de Game Boy y Game Boy Color">
            <span className="pics"><img src="consolas/gbdmg.webp" alt="" /><img src="consolas/gbc.webp" alt="" /></span>Con los de Game Boy y Color{showGB && <Check size={13} />}
          </button>}
          {sys === 'mame' && isWeb() && <button className={`chip-pic ${webOnly ? 'on' : ''}`} aria-pressed={webOnly} onClick={() => { setWebOnly(!webOnly); LSset('mameWebOnly', !webOnly); }} title="En el navegador las recreativas van con FBNeo, que no tiene todos los juegos de MAME">
            <span className="pics" style={{ padding: '0 4px' }}><Check size={16} /></span>Solo los que van en el navegador
          </button>}
          {sys === 'gb' && <button className={`chip-pic ${gbcOnly ? 'on' : ''}`} aria-pressed={gbcOnly} onClick={() => { setGbcOnly(!gbcOnly); LSset('gbcOnly', !gbcOnly); }} title="Solo los cartuchos que no funcionan en la Game Boy original">
            <span className="pics"><img src="consolas/gbc.webp" alt="" /></span>Exclusivos de Game Boy Color{gbcOnly && <Check size={13} />}
          </button>}
          {genres.length > 0 && <select className="select" value={genre} onChange={e => pickGenre(e.target.value)} aria-label="Género">
            <option value="">Todos los géneros</option>
            {genres.map(([x, n]) => <option key={x} value={x}>{x} ({n})</option>)}
            {genre && !genres.some(([x]) => x === genre) && <option value={genre}>{genre} (0)</option>}
          </select>}
          <select className="select" value={sort} onChange={e => pickSort(e.target.value)} aria-label="Orden">
            {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <label className="search"><Search size={14} /><input placeholder="Buscar" value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar" /></label>
          {!isWeb() && <div className="seg">
            <button className={`seg-btn ${!only ? 'on' : ''}`} onClick={() => set({ onlyDownloaded: false })}>Todos</button>
            <button className={`seg-btn ${only ? 'on' : ''}`} onClick={() => set({ onlyDownloaded: true })}>Descargados</button>
          </div>}
          <div className="seg">
            <button className={`seg-btn ${view !== 'list' && view !== 'shelf' ? 'on' : ''}`} onClick={() => set({ view: 'grid' })} aria-label="Cartuchos" title="Cartuchos"><LayoutGrid size={14} /></button>
            <button className={`seg-btn ${view === 'shelf' ? 'on' : ''}`} onClick={() => set({ view: 'shelf' })} aria-label="Estantería" title="Estantería"><Library size={14} /></button>
            <button className={`seg-btn ${view === 'list' ? 'on' : ''}`} onClick={() => set({ view: 'list' })} aria-label="Lista" title="Lista"><List size={14} /></button>
          </div>
        </div>
      </div>
      <DesktopHint sys={sys} />
      {typed.show && <div className={`typed ${typed.fading ? 'fade' : ''}`} aria-live="polite"><span>{q || ' '}</span><small>{list.length.toLocaleString('es-ES')} juego{list.length === 1 ? '' : 's'}</small></div>}
      {list.length === 0 && <div className="empty">{isFav && !all.length ? 'Aún no tienes favoritos. Ábrelos desde su ficha con la estrella.' : only ? 'Aún no has descargado ninguno. Pulsa un juego en gris para bajarlo.' : genre ? `No hay juegos de ${genre.toLowerCase()} con ese nombre.` : 'No hay juegos con ese nombre.'}</div>}
      {view === 'shelf' ? (
        <Shelf list={list} server={settings.server} local={local} progress={progress} offline={offline} onOpen={(x) => onOpen(x, x._sys)} consoles={CONSOLES} sys={sys} onSystem={onSystem} />
      ) : view === 'list' ? (
        <div className="list">
          {list.slice(0, limit).map(g => {
            const have = g.versions.some(v => local[`${g._sys}/${v.id}`]);
            return (
              <button key={g._sys + g.id} className={`list-row ${!have && offline ? 'off' : ''}`} onClick={() => onOpen(g)} data-nav>
                {g.media?.box ? <img src={mediaUrl(settings.server, g._sys, g.id, 'box')} alt="" loading="lazy" decoding="async" style={!have && offline ? { filter: 'grayscale(1)', opacity: .5 } : null} /> : <span />}
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{(prefs[favKey(g._sys, g.id)] || {}).fav && !isFav && <Star size={11} fill="currentColor" className="fav-inline" />}{g.title} {g._sys !== sys && <span className="badge">{g._sys.toUpperCase()}</span>}</span>
                <span style={{ display: 'flex', gap: 5 }}>{regionsOf(g).map(r => <Flag key={r} r={r} />)}</span>
                <span className="muted list-genre">{(g.genres || []).slice(0, 2).join(' · ')}</span>
                <span className="rating" title={ratingTitle(g)}>{g.rating != null ? `★ ${g.rating}` : ''}</span>
                <span className="muted" style={have && !isWeb() ? { color: 'var(--green)' } : null}>{isWeb() ? fmtSize(defaultVersion(g).size) : have ? '✓ En este PC' : fmtSize(defaultVersion(g).size)}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="carts">
          {list.slice(0, limit).map(g => <Cart key={g._sys + g.id} sys={isFav ? 'fav' : sys} game={g} server={settings.server} local={local} progress={progress} offline={offline} fav={!isFav && (prefs[favKey(g._sys, g.id)] || {}).fav} selected={selected && selected.game.id === g.id && selected.sys === g._sys} onOpen={(x) => onOpen(x, x._sys)} />)}
        </div>
      )}
    </div>
  );
}

function HomePage({ catalog, settings, local, progress, onSystem, onOpen, offline }) {
  const [hist, setHist] = useState([]);
  useEffect(() => { window.soplo.game.history().then(setHist); }, []);
  const recent = [];
  for (const h of hist) {
    if (recent.some(r => r.sys === h.sys && r.game.id === h.game)) continue;
    const g = (catalog.systems[h.sys] || []).find(x => x.id === h.game);
    if (g) recent.push({ sys: h.sys, game: { ...g, _sys: h.sys }, at: h.end });
    if (recent.length >= 10) break;
  }
  const count = (id) => (catalog.systems[id] || []).length + (id === 'gb' ? (catalog.systems.gbc || []).length : 0);
  const sample = (id) => (catalog.systems[id] || []).filter(g => g.media?.box).filter((g, i, a) => i % Math.max(1, Math.floor(a.length / 5)) === 0).slice(0, 5);
  return (
    <div className="page">
      <div className="page-header"><div><h1 className="page-title">Consolas</h1><p className="page-sub">{isWeb() ? 'Elige una consola y juega directamente en el navegador. Las partidas se guardan en este navegador.' : 'Elige una consola para ver su catálogo. Los juegos se descargan la primera vez que los juegas.'}</p></div></div>
      <div className="consoles">
        {CONSOLES.map(c => (
          <button key={c.id} className="console-card" onClick={() => onSystem(c.id)} data-nav>
            <span className="cc-art">{sample(c.id).map(g => <img key={g.id} src={mediaUrl(settings.server, c.id, g.id, 'box')} alt="" />)}</span>
            <img className="cc-console" src={`consolas/${c.id}.${c.id === 'mame' ? 'svg' : 'webp'}`} alt="" />
            <h3>{c.name}</h3>
            <p>{count(c.id).toLocaleString('es-ES')} juegos · {c.blurb}</p>
          </button>
        ))}
      </div>
      {recent.length > 0 && (<>
        <h2 className="section-title">Seguir jugando</h2>
        <div className="recent">{recent.map(r => <Cart key={r.sys + r.game.id} sys={r.sys} game={r.game} server={settings.server} local={local} progress={progress} offline={offline} onOpen={(g) => onOpen(g, r.sys)} />)}</div>
      </>)}
    </div>
  );
}

function SettingsPage({ settings, setSettings, emuStatus, onLogout, onToast }) {
  const [server, setServer] = useState(settings.server);
  return (
    <div className="page">
      <div className="page-header"><div><h1 className="page-title">Ajustes</h1><p className="page-sub">Soplo {settings.version}</p></div></div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="card">
          <span className="label">Cuenta</span>
          <p>Has entrado como <b>{settings.user?.display || settings.user?.user}</b> (cuenta de GameVault).</p>
          <div><button className="btn btn-secondary btn-md" onClick={onLogout}><LogOut size={14} /> Salir</button></div>
        </div>
        {isWeb() ? <><div className="card"><span className="label">En el navegador</span><p className="muted">Los juegos corren dentro de la página (EmulatorJS). Las partidas se guardan en este navegador; desde la barra del emulador puedes exportarlas e importarlas. Para la Nintendo 64, mejor la app de escritorio.</p></div>
          <div className="card"><span className="label">Apps de Soplo</span>
            <p className="muted">Mismo catálogo y misma cuenta. En Windows los juegos van con emuladores nativos (para N64 y PlayStation, lo mejor); en Android, a pantalla completa y con mando físico o táctil.</p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <a className="btn btn-secondary btn-md" href={desktopUrl()} download><MonitorDown size={15} /> Para Windows</a>
              <a className="btn btn-secondary btn-md" href={desktopUrl().replace('Soplo-Setup.exe', 'Soplo.apk')} download><Smartphone size={15} /> Para Android</a>
            </div>
          </div></> : <>
        <div className="card">
          <span className="label">Servidor</span>
          <div style={{ display: 'flex', gap: 8 }}>
            <input className="input" value={server} onChange={e => setServer(e.target.value)} aria-label="Dirección del servidor" />
            <button className="btn btn-secondary btn-md" onClick={() => window.soplo.settings.set({ server }).then(s => { setSettings(s); onToast('Servidor guardado'); })}>Guardar</button>
          </div>
          <p className="muted">Desde casa también vale <span className="kbd">http://localhost/soplo/api.php</span>.</p>
        </div>
        <div className="card">
          <span className="label">Carpetas</span>
          <p className="muted">ROMs descargadas: {settings.library}</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-secondary btn-md" onClick={() => window.soplo.settings.pickLibrary().then(setSettings)}><FolderOpen size={14} /> Cambiar carpeta de ROMs</button>
            <button className="btn btn-secondary btn-md" onClick={() => window.soplo.settings.openFolder('library')}>Abrir ROMs</button>
            <button className="btn btn-secondary btn-md" onClick={() => window.soplo.settings.openFolder('saves')}>Abrir partidas</button>
          </div>
        </div>
        <div className="card">
          <span className="label">Emuladores</span>
          <p className="muted">Se bajan del servidor la primera vez que juegas a cada consola.</p>
          {[['retroarch', 'RetroArch (consolas)'], ['mame', 'MAME 0.247']].map(([n, label]) => (
            <div key={n} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ flex: 1 }}>{label} — {emuStatus[n]?.installed ? 'instalado' : 'sin instalar'}</span>
              <button className="btn btn-secondary btn-sm" onClick={() => window.soplo.emu.install(n).then(() => onToast('Emulador actualizado')).catch(e => onToast(e.message, true))}><RefreshCw size={13} /> {emuStatus[n]?.installed ? 'Reinstalar' : 'Instalar ya'}</button>
            </div>
          ))}
        </div></>}
      </div>
    </div>
  );
}

export default function App() {
  const [settings, setSettings] = useState(null);
  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState('');
  const [local, setLocal] = useState({});
  const [progress, setProgress] = useState({});
  const [page, setPage] = useState('home');
  const [selected, setSelected] = useState(null);
  const [navOpen, setNavOpen] = useState(false);
  useEffect(() => { setNavOpen(false); }, [page]);
  // botón «atrás» de Android (app de Soplo): juego → ficha → menú → inicio; si no queda nada, sale
  const backRef = useRef(null);
  backRef.current = () => {
    if (window.__soploClosePlayer && window.__soploClosePlayer()) return true;
    if (selected) { setSelected(null); return true; }
    if (navOpen) { setNavOpen(false); return true; }
    if (page !== 'home') { setPage('home'); return true; }
    return false;
  };
  useEffect(() => { window.__soploBack = () => backRef.current(); }, []);
  const [prefs, setPrefs] = useState({});
  const [toast, setToast] = useState(null);
  const [emuStatus, setEmuStatus] = useState({});
  const [emuProgress, setEmuProgress] = useState(null);
  const [running, setRunning] = useState(false);
  const [offline, setOffline] = useState(false);
  // ¿llega el servidor? (cada minuto). Sin conexión, lo no descargado sale en gris porque de verdad no se puede jugar
  useEffect(() => {
    if (!settings?.loggedIn) return;
    const check = () => window.soplo.auth.me().then(r => setOffline(!!(r && r.offline))).catch(() => setOffline(true));
    check(); const t = setInterval(check, 60000); return () => clearInterval(t);
  }, [settings?.loggedIn]);
  const mainRef = useRef(null);

  const showToast = useCallback((msg, err) => { setToast({ msg: String(msg).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), err }); setTimeout(() => setToast(null), 4000); }, []);
  useEffect(() => { window.soplo.settings.get().then(setSettings); window.soplo.emu.status().then(setEmuStatus); }, []);
  const loadCatalog = useCallback(async (refresh) => {
    setError('');
    try { const r = await window.soplo.catalog.get({ refresh }); setCatalog(r.catalog); setLocal(r.local); if (r.offline) { setOffline(true); showToast('Sin conexión: ves la copia guardada', true); } }
    catch (e) { setError(String(e.message).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')); window.soplo.settings.get().then(setSettings); }
  }, []);
  useEffect(() => { if (settings?.loggedIn && !catalog) loadCatalog(); }, [settings?.loggedIn]);
  useEffect(() => window.soplo.catalog.onUpdated(c => setCatalog(c)), []);
  useEffect(() => window.soplo.rom.onProgress(p => {
    setProgress(prev => ({ ...prev, [p.key]: p }));
    if (p.done || p.error) { window.soplo.local.state().then(setLocal); if (p.error) showToast(p.error, true); }
  }), []);
  useEffect(() => window.soplo.emu.onProgress(p => { setEmuProgress(p); if (p.phase === 'done') window.soplo.emu.status().then(setEmuStatus); }), []);
  useEffect(() => window.soplo.game.onExited(info => { setRunning(false); if (info.error) showToast(info.error, true); }), []);
  useEffect(() => { window.soplo.prefs.games().then(setPrefs); }, []);
  useEffect(() => { if (mainRef.current) mainRef.current.scrollTop = 0; }, [page]);
  useGamepadNav({ onBack: () => (selected ? setSelected(null) : setPage('home')) });

  if (!settings) return null;
  const nFav = Object.entries(prefs).filter(([k, v]) => v && v.fav && !k.startsWith('_')).length;
  const counts = catalog ? Object.fromEntries(CONSOLES.map(c => [c.id, (catalog.systems[c.id] || []).length + (c.id === 'gb' ? (catalog.systems.gbc || []).length : 0)])) : {};
  const open = (game, sys) => setSelected({ game, sys: sys || game._sys || page.slice(4) });
  const logout = async () => { setSettings(await window.soplo.auth.logout()); setCatalog(null); };

  return (
    <div className="shell">
      <Titlebar info={settings.user ? `${settings.user.display || settings.user.user} · ${settings.server.replace(/^https?:\/\//, '').replace(/\/api\.php$/, '')}` : ''} />
      {!settings.loggedIn ? <Login settings={settings} onDone={s => { setSettings(s); }} /> : (
        <div className="body">
          {/* móvil: barra de arriba con el menú desplegable */}
          <div className="mbar">
            <button className="mbar-btn" onClick={() => setNavOpen(true)} aria-label="Abrir el menú" aria-expanded={navOpen}><Menu size={20} /></button>
            <span className="mbar-title">{page === 'home' ? 'Soplo' : page === 'sys:fav' ? 'Favoritos' : page.startsWith('sys:') ? (CONSOLES.find(c => c.id === page.slice(4)) || {}).name : page === 'controls' ? 'Controles' : 'Ajustes'}</span>
          </div>
          {navOpen && <div className="nav-scrim" onClick={() => setNavOpen(false)} />}
          <nav className={`sidebar ${navOpen ? 'open' : ''}`} aria-label="Menú">
            <div className="nav">
              <button className={`nav-item ${page === 'home' ? 'active' : ''}`} onClick={() => setPage('home')} data-nav><Home size={15} /> Inicio</button>
              <button className={`nav-item ${page === 'sys:fav' ? 'active' : ''}`} onClick={() => setPage('sys:fav')} data-nav><Star size={15} /> Favoritos<span className="nav-count">{nFav || ''}</span></button>
              <span className="nav-label">Consolas</span>
              {CONSOLES.map(c => (
                <button key={c.id} className={`nav-item ${page === 'sys:' + c.id ? 'active' : ''}`} onClick={() => setPage('sys:' + c.id)} data-nav>
                  <img className="nav-console" src={`consolas/${c.id}.${c.id === 'mame' ? 'svg' : 'webp'}`} alt="" />{c.name}<span className="nav-count">{counts[c.id] ? counts[c.id].toLocaleString('es-ES') : ''}</span>
                </button>
              ))}
              <span className="nav-label">Soplo</span>
              <button className={`nav-item ${page === 'controls' ? 'active' : ''}`} onClick={() => setPage('controls')} data-nav><Gamepad2 size={15} /> Controles</button>
              <button className={`nav-item ${page === 'settings' ? 'active' : ''}`} onClick={() => setPage('settings')} data-nav><Settings size={15} /> Ajustes</button>
            </div>
            <div className="sidebar-footer">
              <button className="accbtn" onClick={() => setPage('settings')}>
                <span className="avatar">{(settings.user?.display || settings.user?.user || '?').slice(0, 1).toUpperCase()}</span>
                <span><b>{settings.user?.display || settings.user?.user}</b><small>Cuenta de GameVault</small></span>
              </button>
            </div>
          </nav>
          <main className="main" ref={mainRef}>
            {error ? (
              <div className="page"><div className="card"><p className="error">{error}</p><div><button className="btn btn-primary btn-md" onClick={() => loadCatalog(true)}><RefreshCw size={14} /> Reintentar</button></div></div></div>
            ) : !catalog ? (
              <div className="empty"><Loader2 className="spin" /> Cargando el catálogo…</div>
            ) : page === 'home' ? <HomePage catalog={catalog} settings={settings} local={local} progress={progress} offline={offline} onSystem={id => setPage('sys:' + id)} onOpen={open} />
              : page.startsWith('sys:') ? <SystemPage key={page} sys={page.slice(4)} catalog={catalog} settings={settings} setSettings={setSettings} local={local} progress={progress} selected={selected} onOpen={open} onSystem={id => setPage('sys:' + id)} offline={offline} prefs={prefs} />
                : page === 'controls' ? <ControlsPage />
                  : <SettingsPage settings={settings} setSettings={setSettings} emuStatus={emuStatus} onLogout={logout} onToast={showToast} />}
          </main>
        </div>
      )}
      {selected && settings.loggedIn && (
        <GamePanel key={selected.sys + selected.game.id} sys={selected.sys} game={selected.game} server={settings.server} local={local} progress={progress}
          prefs={prefs} onPrefs={(k, v) => setPrefs(p => ({ ...p, [k]: v }))} emuProgress={emuProgress} running={running} onToast={showToast} onLaunched={() => setRunning(true)} offline={offline}
          onClose={() => setSelected(null)} />
      )}
      {toast && <div className={`toast ${toast.err ? 'err' : ''}`} role="status">{toast.msg}</div>}
    </div>
  );
}
