// Reproductor del navegador: abre EmulatorJS en un marco encima de Soplo, con las partidas guardadas en el servidor.
// El marco (player.html) lee esta configuración de window.parent.__soploPlayer.
const CORE = { n64: 'n64', gba: 'gba', gb: 'gb', gbc: 'gb', nes: 'nes', snes: 'snes', sms: 'segaMS', gg: 'segaGG', md: 'segaMD', mame: 'arcade' };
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

let current = null;
export async function openPlayer(o) {
  if (current) current.close(true);
  const B = (await import('../electron/buttons.js')).default;
  const S = B.SYSTEMS[o.sys];
  const overlay = document.createElement('div');
  overlay.className = 'player-overlay ' + (o.mode === 'window' ? 'win' : 'full');
  overlay.innerHTML = `<div class="player-box"><div class="player-bar"><b></b><span class="player-msg"></span><button class="player-btn" data-act="full" title="Pantalla completa">⛶</button><button class="player-btn exit" data-act="exit">Salir y guardar</button></div><iframe class="player-frame" allow="autoplay; fullscreen; gamepad" title="Juego"></iframe></div>`;
  overlay.querySelector('b').textContent = o.game.title;
  document.body.appendChild(overlay);
  const box = overlay.querySelector('.player-box');
  if (o.mode !== 'window' && box.requestFullscreen) box.requestFullscreen().catch(() => {});
  const msg = (t) => { overlay.querySelector('.player-msg').textContent = t || ''; };

  // qué cargar: la ROM (sacada del comprimido en el servidor si hace falta), y en MAME su padre y su BIOS
  const v = o.version;
  let gameUrl, parentUrl = null, biosUrl = null;
  if (o.sys === 'mame') {
    gameUrl = o.romUrl('mame', v, `${v.mame}.zip`);
    const deps = v.deps || [];
    if (!v.parent && deps[0]) parentUrl = o.romUrl('mame', v, `${deps[0]}.zip`);
    const bios = deps.find((d, i) => !( !v.parent && i === 0));
    if (bios) biosUrl = o.romUrl('mame', v, `${bios}.zip`);
  } else {
    gameUrl = o.romUrl(o.sys, v, (v.member || v.file).split('/').pop());
  }
  const q = { sys: o.sys, k: o.saveKey };
  // la pila del cartucho guardada en el servidor (la misma que usa la app de escritorio)
  let sram = null;
  try { sram = await o.api('save_get', { query: { ...q, kind: 'sram' }, raw: 'buffer' }); } catch (e) { /* aún no hay */ }
  const loadState = o.save && o.save !== 'none' ? o.apiUrl('save_get', { ...q, kind: 'state', slot: o.save === 'auto' ? 'auto' : o.save.replace(/^slot:/, ''), v: Date.now() }) : null;

  const upload = (kind, slot, data) => o.api('save_put', { method: 'POST', query: { ...q, kind, ...(slot ? { slot } : {}) }, body: data });
  let lastSram = null;
  const hash = (u8) => { let h = 0; for (let i = 0; i < u8.length; i += 7) h = (h * 31 + u8[i]) | 0; return h + ':' + u8.length; };
  const pushSram = async (ejs) => {
    try {
      const d = ejs && ejs.gameManager && ejs.gameManager.getSaveFile(true);
      if (d && d.length && hash(d) !== lastSram) { await upload('sram', null, d); lastSram = hash(d); }
    } catch (e) { /* el núcleo no tiene pila */ }
  };
  const shot = async (ejs) => {
    try { const r = await ejs.takeScreenshot('canvas', 'png', 1); return r.blob ? new Uint8Array(await r.blob.arrayBuffer()) : null; } catch (e) { return null; }
  };
  let timer = null;

  window.__soploPlayer = {
    core: CORE[o.sys], gameUrl, parentUrl, biosUrl, loadState, gameName: o.game.title,
    controls: ejsControls(o.sys, o.binds || {}, S.buttons || []), dataPath: new URL('ejs/', document.baseURI).toString(),
    onStart(ejs) {
      try {
        if (sram && sram.length) {
          const p = ejs.gameManager.getSaveFilePath(); const parts = p.split('/'); let cp = '';
          for (let i = 0; i < parts.length - 1; i++) { if (!parts[i]) continue; cp += '/' + parts[i]; if (!ejs.gameManager.FS.analyzePath(cp).exists) ejs.gameManager.FS.mkdir(cp); }
          if (ejs.gameManager.FS.analyzePath(p).exists) ejs.gameManager.FS.unlink(p);
          ejs.gameManager.FS.writeFile(p, sram); ejs.gameManager.loadSaveFiles(); lastSram = hash(sram);
        }
      } catch (e) { console.warn('No se pudo cargar la partida de la pila', e); }
      timer = setInterval(() => pushSram(ejs), 20000);
      msg('');
    },
    async onSaveState(ejs) {
      msg('Guardando en el servidor…');
      try { await upload('state', '1', ejs.gameManager.getState()); const s = await shot(ejs); if (s) await upload('thumb', '1', s); msg('Guardado en la ranura 1'); }
      catch (e) { msg('No se pudo guardar: ' + e.message); }
      setTimeout(() => msg(''), 2500);
    },
    async onLoadState(ejs) {
      try { const st = await o.api('save_get', { query: { ...q, kind: 'state', slot: '1' }, raw: 'buffer' }); ejs.gameManager.loadState(st); msg('Cargada la ranura 1'); }
      catch (e) { msg('No hay nada en la ranura 1'); }
      setTimeout(() => msg(''), 2500);
    },
    requestExit() { current && current.close(); },
  };

  const frame = overlay.querySelector('iframe');
  frame.src = new URL('player.html', document.baseURI).toString();
  const close = async (fast) => {
    if (!current) return;
    const ejs = frame.contentWindow && frame.contentWindow.EJS_emulator;
    if (!fast && ejs && ejs.started) {
      msg('Guardando…');
      await pushSram(ejs);
      try { await upload('state', 'auto', ejs.gameManager.getState()); const s = await shot(ejs); if (s) await upload('thumb', 'auto', s); } catch (e) { /* sin estado */ }
    }
    clearInterval(timer);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    overlay.remove(); current = null; delete window.__soploPlayer;
    o.onExit && o.onExit();
  };
  current = { close };
  overlay.addEventListener('click', (e) => {
    const act = e.target.dataset && e.target.dataset.act;
    if (act === 'exit') close();
    if (act === 'full') { if (document.fullscreenElement) document.exitFullscreen(); else box.requestFullscreen && box.requestFullscreen(); }
  });
}
