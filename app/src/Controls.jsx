import React, { useEffect, useState } from 'react';
import { Gamepad2, Keyboard, Info, RotateCcw, X } from 'lucide-react';
import B from '../electron/buttons.js';
import { isWeb } from './lib';
const { SYSTEMS, PAD, RESERVED_KEYS, keyFromCode, KEY_LABEL, controlGroup } = B;

// Tabla para editar los botones de una consola. base = lo que se hereda (por defecto o general)
export function ControlsEditor({ sys, value, base, onChange }) {
  const [waiting, setWaiting] = useState(null);
  const [warn, setWarn] = useState('');
  const buttons = SYSTEMS[sys].buttons;
  useEffect(() => {
    if (!waiting) return;
    const h = (e) => {
      e.preventDefault(); e.stopPropagation();
      if (e.code === 'Escape') { setWaiting(null); return; }
      const k = keyFromCode(e.code);
      if (!k) { setWarn('Esa tecla no se puede usar'); return; }
      if (RESERVED_KEYS[k]) { setWarn(`${KEY_LABEL(k)} está reservada: ${RESERVED_KEYS[k]}`); return; }
      setWarn(''); onChange({ ...value, [waiting]: { ...(value[waiting] || {}), key: k } }); setWaiting(null);
    };
    window.addEventListener('keydown', h, true);
    return () => window.removeEventListener('keydown', h, true);
  }, [waiting, value, onChange]);
  return (
    <div>
      <table className="ctl-table">
        <thead><tr><th>Botón</th><th><Gamepad2 size={13} style={{ verticalAlign: -2 }} /> Mando</th><th><Keyboard size={13} style={{ verticalAlign: -2 }} /> Teclado</th></tr></thead>
        <tbody>
          {buttons.map(b => {
            const own = value[b.id] || {};
            const pad = own.pad || (base[b.id] || {}).pad || b.pad;
            const key = own.key || (base[b.id] || {}).key || b.key;
            return (
              <tr key={b.id}>
                <td>{b.label}</td>
                <td>
                  <select className={own.pad ? 'changed' : ''} value={pad} aria-label={`Mando para ${b.label}`}
                    onChange={e => onChange({ ...value, [b.id]: { ...own, pad: e.target.value } })}>
                    {PAD.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                  </select>
                </td>
                <td>
                  <button className={`keycap ${waiting === b.id ? 'wait' : ''} ${own.key ? 'changed' : ''}`} onClick={() => { setWarn(''); setWaiting(b.id); }}>
                    {waiting === b.id ? 'Pulsa una tecla…' : KEY_LABEL(key)}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {warn && <p className="error" style={{ marginTop: 8 }}>{warn}</p>}
    </div>
  );
}

// en el navegador no hay atajos de RetroArch: lo del emulador del navegador
const HOTKEYS_WEB = (
  <div className="hint"><Info size={16} /><div>
    Dentro del juego: <span className="kbd">Esc</span> sale guardando dónde lo dejaste. En la barra de abajo del emulador tienes guardar y cargar partida,
    exportar e importar el archivo de guardado, ajustes (filtros de pantalla incluidos) y pantalla completa.
    Valen los mandos de Xbox, PlayStation y la mayoría de mandos USB o Bluetooth; en el móvil sale un mando táctil.
  </div></div>
);
const HOTKEYS_DESK = (
  <div className="hint"><Info size={16} /><div>
    Dentro del juego: <span className="kbd">Esc</span> sale · <span className="kbd">F2</span> guarda · <span className="kbd">F4</span> carga ·
    <span className="kbd">F6</span>/<span className="kbd">F7</span> cambian de ranura · <span className="kbd">F11</span> pantalla completa · <span className="kbd">F1</span> menú.
    Con mando, manteniendo <b>Back / Select</b>: <b>Start</b> sale · <b>RB</b> guarda · <b>LB</b> carga · <b>Y</b> menú.
    Valen los mandos de Xbox, PlayStation y la mayoría de mandos USB (se reconocen solos).
  </div></div>
);

// Página «Controles generales»
export function ControlsPage() {
  const [controls, setControls] = useState(null);
  const [tab, setTab] = useState('n64');
  useEffect(() => { window.soplo.controls.get().then(c => setControls({ general: {}, games: {}, ...c })); }, []);
  if (!controls) return null;
  const grp = controlGroup(tab);
  const save = (val) => { const c = { ...controls, general: { ...controls.general, [grp]: val } }; setControls(c); window.soplo.controls.set(c); };
  const perGame = Object.keys(controls.games || {}).filter(k => (k.startsWith(tab + '/') || (tab === 'gb' && k.startsWith('gbc/')) || (tab === 'sms' && k.startsWith('gg/'))) && usesOwn(controls, k)).length;
  return (
    <div className="page">
      <div className="page-header"><div><h1 className="page-title">Controles</h1><p className="page-sub">Los de cada consola. Cada juego puede cambiarlos desde su ficha.</p></div></div>
      <div className="tabs seg" style={{ maxWidth: 860 }}>
        {[['n64', 'N64'], ['gba', 'GBA'], ['gb', 'GB / GBC'], ['nes', 'NES'], ['snes', 'SNES'], ['sms', 'Master System / Game Gear'], ['md', 'Mega Drive'], ['psx', 'PS1'], ['mame', 'MAME']].map(([id, n]) =>
          <button key={id} className={`seg-btn ${tab === id ? 'on' : ''}`} onClick={() => setTab(id)}>{n}</button>)}
      </div>
      <div className="card">
        {tab === 'mame' && <div className="hint" style={{ marginBottom: 14 }}><Info size={16} /><div>{isWeb()
            ? 'En el navegador las recreativas van con FBNeo, no con MAME: el menú de MAME (Tab) no existe aquí. Los controles son estos.'
            : <>Estos controles se escriben en el <i>Input (General)</i> de MAME cada vez que juegas, y quitan lo que cambiaras con <span className="kbd">Tab</span> en <i>Input (This Machine)</i>: lo que vale es lo de Soplo. Para un juego en concreto, cámbialos desde su ficha. El mando, por DirectInput (tipo Xbox: A=1, B=2, X=3, Y=4, LB=5, RB=6).</>}</div></div>}
        {<>
            <ControlsEditor sys={tab} value={controls.general[grp] || {}} base={{}} onChange={save} />
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <button className="btn btn-secondary btn-sm" onClick={() => save({})}><RotateCcw size={13} /> Volver a los de fábrica</button>
              {perGame > 0 && <span className="muted">{perGame} juego{perGame > 1 ? 's usan' : ' usa'} controles propios.</span>}
            </div>
            {tab !== 'mame' && (isWeb() ? HOTKEYS_WEB : HOTKEYS_DESK)}
          </>}
      </div>
    </div>
  );
}

// Ventana «Controles de este juego»: dos configuraciones, la global de la consola y una propia del juego.
// Por defecto el juego usa la global; si eliges «Propios», se guardan solo para él (y la global sigue igual).
export const usesOwn = (controls, key) => {
  const u = (controls.use || {})[key];
  return u ? u === 'game' : Object.keys((controls.games || {})[key] || {}).length > 0;
};
export function GameControlsModal({ sys, game, onClose }) {
  const [controls, setControls] = useState(null);
  const key = `${sys}/${game.id}`;
  useEffect(() => { window.soplo.controls.get().then(c => setControls({ general: {}, games: {}, use: {}, ...c })); }, []);
  if (!controls) return null;
  const grp = controlGroup(sys);
  const own = usesOwn(controls, key);
  const general = controls.general[grp] || {};
  const save = (c) => { setControls(c); window.soplo.controls.set(c); };
  const setMode = (m) => {
    const c = { ...controls, use: { ...(controls.use || {}), [key]: m } };
    // la primera vez que se eligen propios, se parte de los globales
    if (m === 'game' && !Object.keys((controls.games || {})[key] || {}).length) {
      c.games = { ...controls.games, [key]: JSON.parse(JSON.stringify(B.resolve(sys, controls.general, null))) };
    }
    save(c);
  };
  const editGame = (v) => save({ ...controls, games: { ...controls.games, [key]: v } });
  const editGeneral = (v) => save({ ...controls, general: { ...controls.general, [grp]: v } });
  return (
    <div className="modal-bg" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-label={`Controles de ${game.title}`}>
        <div className="modal-head"><h3>Controles · {game.title}</h3><button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Cerrar"><X size={16} /></button></div>
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="seg" role="radiogroup" aria-label="Qué controles usa este juego">
            <button role="radio" aria-checked={!own} className={`seg-btn ${!own ? 'on' : ''}`} onClick={() => setMode('global')}>Globales de {SYSTEMS[sys].name}</button>
            <button role="radio" aria-checked={own} className={`seg-btn ${own ? 'on' : ''}`} onClick={() => setMode('game')}>Propios de este juego</button>
          </div>
          {own ? (<>
            <p className="muted">Solo para este juego. Los globales de {SYSTEMS[sys].name} no cambian, y puedes volver a ellos cuando quieras sin perder estos.</p>
            <ControlsEditor sys={sys} value={(controls.games || {})[key] || {}} base={general} onChange={editGame} />
          </>) : (<>
            <p className="muted">Este juego usa los controles globales de {SYSTEMS[sys].name}. Si los cambias aquí, cambian para todos los juegos que los usan.</p>
            <ControlsEditor sys={sys} value={general} base={{}} onChange={editGeneral} />
          </>)}
          {isWeb() ? HOTKEYS_WEB : HOTKEYS_DESK}
        </div>
        <div className="modal-foot">
          {own && <button className="btn btn-secondary btn-md" onClick={() => editGame(JSON.parse(JSON.stringify(B.resolve(sys, controls.general, null))))}><RotateCcw size={14} /> Copiar de nuevo los globales</button>}
          <button className="btn btn-primary btn-md" onClick={onClose}>Hecho</button>
        </div>
      </div>
    </div>
  );
}
