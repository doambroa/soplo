// Emuladores: instalación (se bajan del servidor la primera vez), lanzamiento y partidas guardadas.
// N64, GBA, GB y GBC van con RetroArch (sin su interfaz: Soplo le pasa todo); MAME va con MAME 0.247,
// la versión con la que encaja el romset.
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const store = require('./store');
const net = require('./net');
const { SYSTEMS, RETRO, resolve, mameSeqs } = require('./buttons');
const { byId: filterById } = require('./filters');

const EXE = { retroarch: 'retroarch.exe', mame: 'mame.exe' };
const emuDir = (name) => path.join(store.emusDir(), name);
const installed = (name) => fs.existsSync(path.join(emuDir(name), EXE[name]));

function status() {
  const res = {};
  for (const n of Object.keys(EXE)) {
    let v = null; try { v = JSON.parse(fs.readFileSync(path.join(emuDir(n), 'soplo-version.json'), 'utf8')).version; } catch (e) { /* nada */ }
    res[n] = { installed: installed(n), version: v };
  }
  return res;
}

async function install(name, onProgress) {
  const info = await net.api('emu', { query: { name, info: '1' } });
  const zip = path.join(store.emusDir(), `${name}.zip`);
  onProgress && onProgress({ phase: 'download', got: 0, total: info.size });
  await net.download('emu', { name }, zip, got => onProgress && onProgress({ phase: 'download', got, total: info.size }));
  onProgress && onProgress({ phase: 'extract' });
  const extract = require('extract-zip');
  const dst = emuDir(name);
  // la configuración y las partidas no viven aquí, así que se puede reemplazar entero
  fs.rmSync(dst, { recursive: true, force: true });
  await extract(zip, { dir: dst });
  fs.rmSync(zip, { force: true });
  fs.writeFileSync(path.join(dst, 'soplo-version.json'), JSON.stringify({ version: info.version }));
  onProgress && onProgress({ phase: 'done' });
  return status();
}
async function ensure(name, onProgress) {
  if (installed(name)) return;
  await install(name, p => onProgress && onProgress({ name, ...p }));
}

// ── Configuración de RetroArch (un .cfg por juego: guarda también el tamaño de la ventana) ──
function readCfg(f) {
  const o = {};
  try {
    for (const l of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
      const m = l.match(/^\s*([^#=\s]+)\s*=\s*"(.*)"\s*$/);
      if (m) o[m[1]] = m[2];
    }
  } catch (e) { /* todavía no existe */ }
  return o;
}
function writeCfg(f, o) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, Object.entries(o).map(([k, v]) => `${k} = "${v}"`).join('\n') + '\n');
}
const OFF_HOTKEYS = ['reset', 'frame_advance', 'rewind', 'netplay_game_watch', 'netplay_player_chat', 'toggle_slowmotion', 'hold_slowmotion',
  'cheat_index_plus', 'cheat_index_minus', 'cheat_toggle', 'shader_next', 'shader_prev', 'shader_toggle', 'movie_record_toggle', 'toggle_fast_forward',
  'hold_fast_forward', 'ai_service', 'close_content', 'grab_mouse_toggle', 'disk_eject_toggle', 'disk_next', 'disk_prev', 'recording_toggle',
  'streaming_toggle', 'runahead_toggle', 'preempt_toggle', 'turbo_fire_toggle', 'toggle_statistics', 'overlay_next', 'toggle_vrr_runloop',
  'netplay_ping_toggle', 'netplay_fade_chat_toggle', 'netplay_host_toggle', 'game_focus_toggle', 'desktop_menu_toggle', 'audio_mute', 'fps_toggle',
  'send_debug_info', 'osk_toggle', 'volume_up', 'volume_down', 'screenshot', 'state_slot_increase', 'state_slot_decrease', 'pause_toggle',
  'toggle_fullscreen', 'save_state', 'load_state', 'menu_toggle', 'exit_emulator', 'enable_hotkey', 'replay_slot_increase', 'replay_slot_decrease',
  'play_replay', 'record_replay', 'halt_replay'];

// opciones de núcleo que pone Soplo si aún no están (las que cambies en RetroArch se respetan)
function setCoreOptions(o) {
  const f = path.join(store.dataDir(), 'RetroArch', 'core-options.cfg');
  const c = readCfg(f); let changed = false;
  for (const [k, v] of Object.entries(o)) if (c[k] == null) { c[k] = v; changed = true; }
  if (changed) writeCfg(f, c);
}
function retroarchConfig(sys, gameKey, binds, opts) {
  const ra = emuDir('retroarch');
  const sv = path.join(store.savesDir(), sys);
  const f = path.join(store.dataDir(), 'RetroArch', sys, `${gameKey}.cfg`);
  const c = readCfg(f);
  Object.assign(c, {
    libretro_directory: path.join(ra, 'cores'), libretro_info_path: path.join(ra, 'info'), assets_directory: path.join(ra, 'assets'),
    system_directory: path.join(store.dataDir(), 'RetroArch', 'system'), savefile_directory: path.join(sv, 'sram'),
    savestate_directory: path.join(sv, 'states'), screenshot_directory: path.join(sv, 'capturas'),
    core_options_path: path.join(store.dataDir(), 'RetroArch', 'core-options.cfg'), global_core_options: 'true',
    input_remapping_directory: path.join(store.dataDir(), 'RetroArch', 'remaps'), joypad_autoconfig_dir: path.join(ra, 'autoconfig'),
    sort_savefiles_enable: 'false', sort_savestates_enable: 'false', sort_savefiles_by_content_enable: 'false', sort_savestates_by_content_enable: 'false',
    savestates_in_content_dir: 'false', savefiles_in_content_dir: 'false', systemfiles_in_content_dir: 'false',
    savestate_auto_save: 'true', savestate_auto_load: opts.save === 'none' ? 'false' : 'true', savestate_thumbnail_enable: 'true', savestate_auto_index: 'false',
    config_save_on_exit: 'true', video_window_save_positions: 'true', video_windowed_fullscreen: 'true',
    video_fullscreen: opts.mode === 'window' ? 'false' : 'true', ui_menubar_enable: 'false', pause_nonactive: 'false',
    menu_driver: 'ozone', user_language: '3', menu_show_core_updater: 'false', menu_show_online_updater: 'false',
    input_joypad_driver: 'sdl2', input_autodetect_enable: 'true', input_max_users: '4', all_users_control_menu: 'true',
    check_firmware_before_loading: 'false', video_driver: 'gl',   // los filtros de Soplo son GLSL
    video_shader_enable: opts._shader ? 'true' : 'false', auto_shaders_enable: 'false', video_shader_dir: path.join(emuDir('shaders'), 'shaders_glsl'),
  });
  for (const h of OFF_HOTKEYS) { c[`input_${h}`] = 'nul'; c[`input_${h}_btn`] = 'nul'; c[`input_${h}_axis`] = 'nul'; }
  Object.assign(c, {
    input_exit_emulator: 'escape', input_menu_toggle: 'f1', input_save_state: 'f2', input_load_state: 'f4', input_state_slot_decrease: 'f6',
    input_state_slot_increase: 'f7', input_toggle_fullscreen: 'f11', input_pause_toggle: 'p', input_screenshot: 'f8',
    // mando: Back/Select + … (Start = salir, RB = guardar, LB = cargar, Y = menú)
    input_enable_hotkey_btn: '4', input_exit_emulator_btn: '6', input_save_state_btn: '10', input_load_state_btn: '9', input_menu_toggle_btn: '3',
    quit_press_twice: 'false',
    input_disk_eject_toggle: 'f9', input_disk_next: 'f10',
  });
  // PS1: mando analógico (DualShock) en vez del digital
  if (sys === 'psx') { c.input_libretro_device_p1 = '261'; setCoreOptions({ swanstation_GPU_ResolutionScale: '3', swanstation_Console_Region: 'Auto', swanstation_MemoryCards_Card1Type: 'PerGameTitle' }); }
  // jugador 1: lo que no se asigna queda vacío (el mando usa su perfil para el resto; jugadores 2-4, perfil automático)
  for (const r of RETRO) for (const suf of ['', '_btn', '_axis']) c[`input_player1_${r}${suf}`] = 'nul';
  const def = SYSTEMS[sys].buttons;
  for (const b of def) {
    const bind = binds[b.id] || {};
    if (bind.key && bind.key !== 'nul') c[`input_player1_${b.retro}`] = bind.key;
    if (bind.pad && bind.pad.startsWith('btn:')) c[`input_player1_${b.retro}_btn`] = bind.pad.slice(4);
    if (bind.pad && bind.pad.startsWith('axis:')) c[`input_player1_${b.retro}_axis`] = bind.pad.slice(5);
  }
  writeCfg(f, c);
  return f;
}

// ── Partidas guardadas ─────────────────────────────────────────────────────────
// nombre de la ROM ya en disco (si venía comprimida, el del fichero de dentro)
// (los de varios discos se juegan con una lista .m3u que lleva el nombre de la edición)
const romName = (version) => (version.discs && version.discs.length > 1 ? version.name + '.m3u' : path.basename(version.member || version.file));
const contentName = (version) => romName(version).replace(/\.[^.]+$/, '');

// Saca un fichero de un .zip/.7z con el 7-Zip que lleva la app
function sevenZip() {
  const p = require('7zip-bin').path7za;
  return p.replace('app.asar', 'app.asar.unpacked');
}
function extractMember(archive, member, outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  return new Promise((res, rej) => {
    const c = spawn(sevenZip(), ['e', archive, `-o${outDir}`, member, '-y', '-bso0', '-bsp0'], { windowsHide: true });
    let err = ''; c.stderr && c.stderr.on('data', d => { err += d; });
    c.on('error', rej);
    c.on('exit', code => (code === 0 ? res() : rej(new Error('No se pudo descomprimir la ROM ' + err.trim()))));
  });
}
function statesDir(sys) { return path.join(store.savesDir(), sys, 'states'); }
function histDir(sys, version) { return path.join(store.savesDir(), sys, 'historial', version.mame || contentName(version)); }
const fileUrl = (p) => (fs.existsSync(p) ? pathToFileURL(p).toString() + '?t=' + Math.floor(fs.statSync(p).mtimeMs) : null);

function listSaves(sys, game, version) {
  const res = [];
  if (sys === 'mame') {
    const d = path.join(store.savesDir(), 'mame', 'sta', version.mame);
    let fsList = []; try { fsList = fs.readdirSync(d); } catch (e) { /* sin partidas */ }
    for (const f of fsList.filter(x => x.endsWith('.sta'))) {
      const id = f.slice(0, -4); const st = fs.statSync(path.join(d, f));
      res.push({ id: id === 'auto' ? 'auto' : `slot:${id}`, label: id === 'auto' ? 'Donde lo dejaste' : `Ranura ${id}`, at: st.mtime.toISOString(), thumb: null });
    }
  } else {
    const n = contentName(version); const d = statesDir(sys);
    let list = []; try { list = fs.readdirSync(d); } catch (e) { /* sin partidas */ }
    for (const f of list) {
      const m = f.match(/^(.*)\.state(\d*|\.auto)$/);
      if (!m || m[1] !== n) continue;
      const st = fs.statSync(path.join(d, f));
      const slot = m[2] === '.auto' ? 'auto' : (m[2] || '0');
      res.push({ id: slot === 'auto' ? 'auto' : `slot:${slot}`, label: slot === 'auto' ? 'Donde lo dejaste' : `Ranura ${slot}`,
        at: st.mtime.toISOString(), thumb: fileUrl(path.join(d, f + '.png')) });
    }
  }
  // historial: copia de cada «donde lo dejaste» anterior (no se pierde nada al empezar otra partida)
  try {
    const hd = histDir(sys, version);
    for (const f of fs.readdirSync(hd).filter(x => /\.(state|sta)$/.test(x))) {
      const st = fs.statSync(path.join(hd, f));
      res.push({ id: `hist:${f}`, label: 'Sesión anterior', at: st.mtime.toISOString(), thumb: fileUrl(path.join(hd, f + '.png')), old: true });
    }
  } catch (e) { /* sin historial */ }
  res.sort((a, b) => (a.id === 'auto' ? -1 : b.id === 'auto' ? 1 : b.at.localeCompare(a.at)));
  return res;
}
function deleteSave(sys, game, version, save) {
  if (!save.startsWith('hist:')) return listSaves(sys, game, version);
  const f = path.join(histDir(sys, version), path.basename(save.slice(5)));
  fs.rmSync(f, { force: true }); fs.rmSync(f + '.png', { force: true });
  return listSaves(sys, game, version);
}
// Guarda una copia del «donde lo dejaste» actual en el historial (máximo 12)
function archiveAuto(sys, version) {
  const isMame = sys === 'mame';
  const src = isMame ? path.join(store.savesDir(), 'mame', 'sta', version.mame, 'auto.sta') : path.join(statesDir(sys), contentName(version) + '.state.auto');
  if (!fs.existsSync(src)) return;
  const hd = histDir(sys, version); fs.mkdirSync(hd, { recursive: true });
  const stamp = new Date(fs.statSync(src).mtime).toISOString().replace(/[:.]/g, '-');
  const dst = path.join(hd, `${stamp}.${isMame ? 'sta' : 'state'}`);
  if (fs.existsSync(dst)) return;
  fs.copyFileSync(src, dst);
  if (fs.existsSync(src + '.png')) fs.copyFileSync(src + '.png', dst + '.png');
  const all = fs.readdirSync(hd).filter(x => /\.(state|sta)$/.test(x)).sort();
  for (const old of all.slice(0, Math.max(0, all.length - 12))) { fs.rmSync(path.join(hd, old), { force: true }); fs.rmSync(path.join(hd, old + '.png'), { force: true }); }
}
// Prepara la partida elegida para que el emulador la cargue al arrancar
function prepareSave(sys, version, save) {
  if (!save || save === 'auto' || save === 'none') return;
  archiveAuto(sys, version);
  const isMame = sys === 'mame';
  const autoF = isMame ? path.join(store.savesDir(), 'mame', 'sta', version.mame, 'auto.sta') : path.join(statesDir(sys), contentName(version) + '.state.auto');
  let src = null;
  if (save.startsWith('hist:')) src = path.join(histDir(sys, version), path.basename(save.slice(5)));
  else if (save.startsWith('slot:') && !isMame) { const s = save.slice(5); src = path.join(statesDir(sys), contentName(version) + '.state' + (s === '0' ? '' : s)); }
  if (src && fs.existsSync(src)) {
    fs.mkdirSync(path.dirname(autoF), { recursive: true });
    fs.copyFileSync(src, autoF);
    if (fs.existsSync(src + '.png')) fs.copyFileSync(src + '.png', autoF + '.png');
  }
}

// ── MAME: los controles de Soplo mandan ──
// Se escriben en «Input (General)» (cfg/default.cfg) y se quita lo que hubiera en «Input (This Machine)»
// del juego (cfg/<juego>.cfg), para que valga lo que configuras en Soplo, global o del juego.
const xmlEsc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
function writeMameInput(dir, set, binds) {
  fs.mkdirSync(dir, { recursive: true });
  const input = '    <input>\n' + mameSeqs(binds).map(([type, seq]) =>
    `      <port type="${type}">\n        <newseq type="standard">${xmlEsc(seq)}</newseq>\n      </port>`).join('\n') + '\n    </input>';
  const def = path.join(dir, 'default.cfg');
  let x = '';
  try { x = fs.readFileSync(def, 'utf8'); } catch (e) { /* no hay */ }
  if (!/<system name="default">/.test(x)) x = '<?xml version="1.0"?>\n<!-- Soplo -->\n<mameconfig version="10">\n    <system name="default">\n    </system>\n</mameconfig>\n';
  x = x.replace(/(<system name="default">)([\s\S]*?)(\n\s*<\/system>)/, (m, a, body, c) => a + body.replace(/\s*<input>[\s\S]*?<\/input>/, '') + '\n' + input + c);
  fs.writeFileSync(def, x);
  const own = path.join(dir, set + '.cfg');
  try {
    const y = fs.readFileSync(own, 'utf8');
    // fuera las teclas cambiadas en ese juego (<newseq>); los DIP switches y demás se quedan
    const z = y.replace(/\s*<port\b[^>]*[^/]>(?:(?!<\/port>)[\s\S])*?<newseq[\s\S]*?<\/port>/g, '').replace(/\s*<input>\s*<\/input>/g, '');
    if (z !== y) fs.writeFileSync(own, z);
  } catch (e) { /* el juego aún no tiene configuración */ }
}

// ── Lanzar ─────────────────────────────────────────────────────────────────────
let running = null;
async function launch(opts, { onProgress, onExit }) {
  if (running) throw new Error('Ya hay un juego abierto. Ciérralo antes de abrir otro.');
  const { sys, game, version } = opts;
  const S = SYSTEMS[sys]; if (!S) throw new Error('Consola desconocida');
  await ensure(S.emu, onProgress);
  const lib = path.join(store.libraryDir(), sys);
  const gameKey = game.id;
  let exe, args, cwd;
  // controles: los globales de la consola o los propios del juego
  const controls = store.get().controls || {};
  const k = `${sys}/${gameKey}`;
  const own = (controls.use || {})[k] ? controls.use[k] === 'game' : Object.keys((controls.games || {})[k] || {}).length > 0;
  const binds = resolve(sys, controls.general || {}, own ? (controls.games || {})[k] : null);
  if (S.emu === 'retroarch') {
    const rom = path.join(lib, romName(version));
    // núcleo nuevo que aún no tiene la copia instalada de RetroArch → se actualiza sola
    if (!fs.existsSync(path.join(emuDir('retroarch'), 'cores', S.core))) await install('retroarch', p => onProgress && onProgress({ name: 'retroarch', ...p }));
    if (version.discs && version.discs.length > 1) fs.writeFileSync(rom, version.discs.join('\n') + '\n');
    if (!fs.existsSync(rom)) throw new Error('La ROM no está descargada');
    // BIOS (PS1): se baja del servidor la primera vez
    if (S.bios) {
      const b = path.join(store.dataDir(), 'RetroArch', 'system', S.bios);
      if (!fs.existsSync(b)) { fs.mkdirSync(path.dirname(b), { recursive: true }); await net.download('bios', { name: S.bios }, b, () => {}); }
    }
    if (opts.save === 'none') archiveAuto(sys, version);
    prepareSave(sys, version, opts.save);
    if (opts.save === 'none') fs.rmSync(path.join(statesDir(sys), contentName(version) + '.state.auto'), { force: true });
    // filtro de pantalla: los shaders se bajan del servidor la primera vez que se elige uno
    const flt = filterById(opts.filter);
    if (flt && flt.ra && !fs.existsSync(path.join(emuDir('shaders'), 'soplo-version.json'))) await install('shaders', p => onProgress && onProgress({ name: 'shaders', ...p }));
    opts._shader = flt && flt.ra ? path.join(emuDir('shaders'), 'shaders_glsl', ...flt.ra.split('/')) : null;
    const cfg = retroarchConfig(sys, gameKey, binds, opts);
    cwd = emuDir('retroarch'); exe = path.join(cwd, EXE.retroarch);
    args = ['-c', cfg, '-L', path.join(cwd, 'cores', S.core), rom];
    if (opts._shader) args.unshift('--set-shader', opts._shader);
  } else {
    const home = path.join(store.savesDir(), 'mame');
    for (const d of ['cfg', 'nvram', 'sta', 'snap', 'diff', 'inp']) fs.mkdirSync(path.join(home, d), { recursive: true });
    if (opts.save === 'none') { archiveAuto(sys, version); fs.rmSync(path.join(home, 'sta', version.mame, 'auto.sta'), { force: true }); }
    else prepareSave(sys, version, opts.save);
    writeMameInput(path.join(home, 'cfg'), version.mame, binds);
    cwd = emuDir('mame'); exe = path.join(cwd, EXE.mame);
    args = [version.mame, '-rompath', lib, '-cfg_directory', path.join(home, 'cfg'), '-nvram_directory', path.join(home, 'nvram'),
      '-state_directory', path.join(home, 'sta'), '-snapshot_directory', path.join(home, 'snap'), '-diff_directory', path.join(home, 'diff'),
      '-input_directory', path.join(home, 'inp'), '-homepath', home, '-skip_gameinfo', '-autosave', '-joystick', '-joystickprovider', 'dinput',
      opts.mode === 'window' ? '-window' : '-nowindow'];
    if (opts.mode === 'window') args.push('-nomaximize');
    if (opts.save && opts.save.startsWith('slot:')) args.push('-state', opts.save.slice(5));
    const flt = filterById(opts.filter);
    if (flt && flt.mame) args.push('-video', 'bgfx', '-bgfx_path', path.join(cwd, 'bgfx'), '-bgfx_screen_chains', flt.mame);
  }
  const started = new Date();
  const child = spawn(exe, args, { cwd, detached: false, windowsHide: false, stdio: 'ignore' });
  running = child;
  child.on('error', e => { running = null; onExit && onExit({ sys, game: game.id, error: e.message }); });
  child.on('exit', async code => {
    running = null;
    try { archiveAuto(sys, version); } catch (e) { /* nada */ }
    const ended = new Date();
    store.update(s => {
      s.history = s.history || [];
      s.history.unshift({ sys, game: game.id, title: game.title, version: version.id, versionName: version.name, start: started.toISOString(),
        end: ended.toISOString(), minutes: Math.round((ended - started) / 60000) });
      s.history = s.history.slice(0, 500);
    });
    onExit && onExit({ sys, game: game.id, version: version.id, code });
  });
  return { ok: true };
}

module.exports = { status, install, launch, listSaves, deleteSave, extractMember, _retroarchConfig: retroarchConfig };
