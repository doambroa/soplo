import { byId as filterById } from '../electron/filters.js';
// Reproductor del navegador: abre EmulatorJS en un marco encima de Soplo. Las partidas se quedan en este navegador
// (las de EmulatorJS: la pila del cartucho y su ranura), y se pueden exportar e importar desde su barra.
// El marco (player.html) lee esta configuración de window.parent.__soploPlayer.
// Opciones de partida de EmulatorJS: guardar en el navegador y la pila cada 30 s.
// En N64 se baja la resolución interna y se repiten fotogramas si no llega: en el navegador no hay recompilador y va justo.
const COMMON = { 'save-state-location': 'browser', 'save-save-interval': '30' };
const OPTIONS = {
  n64: { 'mupen64plus-43screensize': '320x240', 'mupen64plus-EnableNativeResFactor': '0', 'mupen64plus-FrameDuping': 'True', 'mupen64plus-MultiSampling': '0',
    'mupen64plus-txFilterMode': 'None', 'mupen64plus-EnableFBEmulation': 'True', 'mupen64plus-rdp-plugin': 'gliden64', 'mupen64plus-rsp-plugin': 'hle' },
};
const CORE = { n64: 'n64', gba: 'gba', gb: 'gb', gbc: 'gb', nes: 'nes', snes: 'snes', sms: 'segaMS', gg: 'segaGG', md: 'segaMD', mame: 'arcade', psx: 'psx' };
// RetroPad → índice de EmulatorJS
const IDX = { b: 0, y: 1, select: 2, start: 3, up: 4, down: 5, left: 6, right: 7, a: 8, x: 9, l: 10, r: 11, l2: 12, r2: 13, l3: 14, r3: 15,
  l_x_plus: 16, l_x_minus: 17, l_y_plus: 18, l_y_minus: 19, r_x_plus: 20, r_x_minus: 21, r_y_plus: 22, r_y_minus: 23 };
// mando (disposición SDL de Soplo) → nombres de EmulatorJS (disposición estándar del navegador)
const PAD = { 'btn:0': 'BUTTON_1', 'btn:1': 'BUTTON_2', 'btn:2': 'BUTTON_3', 'btn:3': 'BUTTON_4', 'btn:9': 'LEFT_TOP_SHOULDER', 'btn:10': 'RIGHT_TOP_SHOULDER',
  'axis:+4': 'LEFT_BOTTOM_SHOULDER', 'axis:+5': 'RIGHT_BOTTOM_SHOULDER', 'btn:4': 'SELECT', 'btn:6': 'START', 'btn:7': 'LEFT_STICK', 'btn:8': 'RIGHT_STICK',
  'btn:11': 'DPAD_UP', 'btn:12': 'DPAD_DOWN', 'btn:13': 'DPAD_LEFT', 'btn:14': 'DPAD_RIGHT',
  'axis:-1': 'LEFT_STICK_Y:-1', 'axis:+1': 'LEFT_STICK_Y:+1', 'axis:-0': 'LEFT_STICK_X:-1', 'axis:+0': 'LEFT_STICK_X:+1',
  'axis:-3': 'RIGHT_STICK_Y:-1', 'axis:+3': 'RIGHT_STICK_Y:+1', 'axis:-2': 'RIGHT_STICK_X:-1', 'axis:+2': 'RIGHT_STICK_X:+1' };
// teclas (nombres de RetroArch) → nombres de EmulatorJS
const KEY = (k) => {
  if (!k || k === 'nul') return '';
  const m = { up: 'up arrow', down: 'down arrow', left: 'left arrow', right: 'right arrow', rshift: 'shift', ctrl: 'ctrl', rctrl: 'ctrl', alt: 'alt', ralt: 'alt',
    kp_enter: 'enter', del: 'delete', pageup: 'page up', pagedown: 'page down', minus: 'dash', equals: 'equal sign', comma: 'comma', period: 'period',
    slash: 'forward slash', semicolon: 'semi-colon', quote: 'single quote', leftbracket: 'open bracket', rightbracket: 'close braket', backslash: 'back slash', backquote: 'grave accent' };
  if (m[k]) return m[k];
  if (/^num\d$/.test(k)) return k.slice(3);
  if (/^keypad\d$/.test(k)) return 'numpad ' + k.slice(6);
  return k;
};

function ejsControls(sys, binds, buttons) {
  const p0 = {};
  for (const b of buttons) {
    const i = IDX[b.retro]; if (i === undefined) continue;
    const bind = binds[b.id] || {};
    p0[i] = { value: KEY(bind.key), value2: PAD[bind.pad] || '' };
  }
  const padOnly = (src) => Object.fromEntries(Object.entries(src).map(([i, v]) => [i, { value: '', value2: v.value2 }]));
  return { 0: p0, 1: padOnly(p0), 2: padOnly(p0), 3: padOnly(p0) };
}

// ── Partidas en el navegador: la misma base de datos que usa EmulatorJS ─────────
const DB = 'EmulatorJS-states', STORE = 'states';
function idb(mode, fn) {
  return new Promise((resolve) => {
    if (!window.indexedDB) return resolve(null);
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE); };
    r.onerror = () => resolve(null);
    r.onsuccess = () => {
      try { const q = fn(r.result.transaction([STORE], mode).objectStore(STORE)); q.onsuccess = () => resolve(q.result); q.onerror = () => resolve(null); }
      catch (e) { resolve(null); }
    };
  });
}
export const stateGet = (k) => idb('readonly', (st) => st.get(k));
export const statePut = (k, v) => idb('readwrite', (st) => st.put(v, k));
export const stateDel = (k) => idb('readwrite', (st) => st.delete(k));
// nombre con el que EmulatorJS guarda cada juego (quita los mismos caracteres que él)
export const saveBase = (title, key) => `${title} [${key}]`.replace(/[#<$+%>!`&*'|{}/\\?"=@:^\r\n]/ig, '').trim();
// la ranura de EmulatorJS («Guardar partida» de su barra) y la nuestra al salir
export const STATE_SLOT = (b) => b + '.state', STATE_AUTO = (b) => b + ' (auto).state', THUMB_AUTO = (b) => b + ' (auto).png', WHEN_AUTO = (b) => b + ' (auto).at';

let current = null;
// botón «atrás» del móvil: cierra el juego guardando (devuelve si había juego abierto)
export const closePlayer = () => { if (!current) return false; current.close(); return true; };
export async function openPlayer(o) {
  if (current) current.close(true);
  const B = (await import('../electron/buttons.js')).default;
  const S = B.SYSTEMS[o.sys];
  const overlay = document.createElement('div');
  overlay.className = 'player-overlay ' + (o.mode === 'window' ? 'win' : 'full');
  overlay.innerHTML = `<div class="player-box"><div class="player-bar"><b></b><span class="player-msg"></span><button class="player-btn" data-act="full" title="Pantalla completa">⛶</button><button class="player-btn exit" data-act="exit">Salir y guardar</button></div><iframe class="player-frame" allow="autoplay; fullscreen; gamepad" title="Juego"></iframe></div>`;
  overlay.querySelector('b').textContent = o.game.title;
  document.body.appendChild(overlay);
  try { window.SoploAndroid && window.SoploAndroid.playing(true); } catch (e) { /* nada */ }
  const box = overlay.querySelector('.player-box');
  if (o.mode !== 'window' && box.requestFullscreen) box.requestFullscreen().catch(() => {});
  const msg = (t) => { overlay.querySelector('.player-msg').textContent = t || ''; };

  // qué cargar: la ROM (sacada del comprimido en el servidor si hace falta), y en MAME su padre y su BIOS
  const v = o.version;
  let gameUrl, parentUrl = null, biosUrl = null, externalFiles = null;
  if (o.sys === 'mame') {
    gameUrl = o.romUrl('mame', v, `${v.mame}.zip`);
    // el padre y la BIOS (neogeo, skns, pgm…) van tal cual, como .zip al lado del juego: FBNeo los busca así.
    // (EmulatorJS los descomprimiría en ficheros sueltos y FBNeo no los encuentra)
    const deps = v.webDeps || v.deps || [];
    if (deps.length) externalFiles = Object.fromEntries(deps.map(d => [`/${d}.zip`, o.romUrl('mame', v, `${d}.zip`)]));
  } else if (v.discs) {
    // PS1: el disco elegido (en el navegador no se cambia de disco en marcha) y la BIOS del servidor
    const disc = v.discs.includes(o.disc) ? o.disc : v.discs[0];
    gameUrl = o.romUrl(o.sys, v, disc);
    biosUrl = o.biosUrl('scph5502.bin');
  } else {
    gameUrl = o.romUrl(o.sys, v, (v.member || v.file).split('/').pop());
  }
  const base = saveBase(o.game.title, o.saveKey);
  let loadState = null;
  if (o.save && o.save !== 'none') {
    const st = await stateGet(o.save === 'auto' ? STATE_AUTO(base) : STATE_SLOT(base));
    if (st) loadState = URL.createObjectURL(new Blob([st]));
  }
  const shot = async (ejs) => {
    try { const r = await ejs.takeScreenshot('canvas', 'png', 1); return r.blob ? new Uint8Array(await r.blob.arrayBuffer()) : null; } catch (e) { return null; }
  };
  // EmulatorJS guarda la pila en IndexedDB solo; esto lo fuerza y espera a que acabe
  const flushSram = (ejs) => new Promise((res) => {
    try { ejs.gameManager.saveSaveFiles(); ejs.gameManager.FS.syncfs(false, () => res()); setTimeout(res, 3000); } catch (e) { res(); }
  });

  window.__soploPlayer = {
    core: CORE[o.sys], gameUrl, parentUrl, biosUrl, externalFiles, loadState, gameName: base, options: { ...COMMON, ...(OPTIONS[o.sys] || {}), ...(o.filter && filterById(o.filter) && filterById(o.filter).web ? { shader: filterById(o.filter).web } : {}) },
    controls: ejsControls(o.sys, o.binds || {}, S.buttons || []), dataPath: new URL('ejs/', document.baseURI).toString(),
    onStart() { msg(''); },
    requestExit() { current && current.close(); },
  };

  const frame = overlay.querySelector('iframe');
  frame.src = new URL('player.html' + (typeof __SOPLO_V__ !== 'undefined' ? '?v=' + __SOPLO_V__ : ''), document.baseURI).toString();
  const close = async (fast) => {
    if (!current) return;
    const ejs = frame.contentWindow && frame.contentWindow.EJS_emulator;
    if (!fast && ejs && ejs.started) {
      msg('Guardando…');
      await flushSram(ejs);
      try { await statePut(STATE_AUTO(base), ejs.gameManager.getState()); await statePut(WHEN_AUTO(base), new Date().toISOString()); const s = await shot(ejs); if (s) await statePut(THUMB_AUTO(base), s); } catch (e) { /* sin estado */ }
    }
    if (loadState) URL.revokeObjectURL(loadState);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    overlay.remove(); current = null; delete window.__soploPlayer;
    try { window.SoploAndroid && window.SoploAndroid.playing(false); } catch (e) { /* nada */ }
    o.onExit && o.onExit();
  };
  current = { close };
  overlay.addEventListener('click', (e) => {
    const act = e.target.dataset && e.target.dataset.act;
    if (act === 'exit') close();
    if (act === 'full') { if (document.fullscreenElement) document.exitFullscreen(); else box.requestFullscreen && box.requestFullscreen(); }
  });
}
