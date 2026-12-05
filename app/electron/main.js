// Soplo — proceso principal de Electron
// Habla con el servidor (catálogo, ROMs, emuladores), guarda la biblioteca local y lanza los emuladores.
const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const store = require('./store');
const net = require('./net');
const emu = require('./emu');

let win = null;
const send = (ch, data) => { if (win && !win.isDestroyed()) win.webContents.send(ch, data); };

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

function createWindow() {
  const st = store.get();
  const b = st.window || {};
  win = new BrowserWindow({
    width: b.width || 1440, height: b.height || 900, x: b.x, y: b.y, minWidth: 980, minHeight: 640,
    frame: false, backgroundColor: '#080810', title: 'Soplo', show: false,
    icon: path.join(__dirname, '..', 'buildres', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: false },
  });
  if (b.maximized) win.maximize();
  win.once('ready-to-show', () => win.show());
  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  const save = () => {
    if (!win || win.isDestroyed()) return;
    store.update(s => { s.window = { ...win.getNormalBounds(), maximized: win.isMaximized() }; });
  };
  win.on('close', save);
  win.on('maximize', () => send('win:state', { maximized: true }));
  win.on('unmaximize', () => send('win:state', { maximized: false }));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());

// ── Ventana ────────────────────────────────────────────────────────────────────
ipcMain.handle('win:min', () => win.minimize());
ipcMain.handle('win:max', () => (win.isMaximized() ? win.unmaximize() : win.maximize()));
ipcMain.handle('win:close', () => win.close());

// ── Ajustes y cuenta ───────────────────────────────────────────────────────────
ipcMain.handle('settings:get', () => store.publicView());
ipcMain.handle('settings:set', (_e, patch) => { store.update(s => Object.assign(s, store.sanitize(patch))); return store.publicView(); });
ipcMain.handle('settings:pickLibrary', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Carpeta donde guardar las ROMs descargadas', properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled || !r.filePaths[0]) return store.publicView();
  store.update(s => { s.library = r.filePaths[0]; });
  return store.publicView();
});
ipcMain.handle('settings:openFolder', (_e, which) => {
  const p = which === 'saves' ? store.savesDir() : which === 'emus' ? store.emusDir() : store.libraryDir();
  fs.mkdirSync(p, { recursive: true });
  return shell.openPath(p);
});

ipcMain.handle('auth:login', async (_e, { user, pass }) => {
  const r = await net.api('login', { method: 'POST', body: { user, pass, device: require('os').hostname() } });
  store.update(s => { s.token = r.token; s.user = { user: r.user, display: r.display }; });
  return store.publicView();
});
ipcMain.handle('auth:logout', async () => {
  try { await net.api('logout'); } catch (e) { /* da igual */ }
  store.update(s => { s.token = null; s.user = null; });
  return store.publicView();
});
ipcMain.handle('auth:me', async () => {
  try { const r = await net.api('me'); return r; } catch (e) { return { error: e.message, offline: e.offline }; }
});

// ── Catálogo ───────────────────────────────────────────────────────────────────
// Se guarda una copia local: así la app abre al instante y funciona sin conexión con lo ya descargado.
ipcMain.handle('catalog:get', async (_e, { refresh } = {}) => {
  const cacheFile = path.join(store.dataDir(), 'catalog.json');
  let cached = null;
  try { cached = JSON.parse(fs.readFileSync(cacheFile, 'utf8')); } catch (e) { /* no hay copia */ }
  if (cached && !refresh) {
    net.api('catalog', { raw: true }).then(txt => {
      if (txt && txt.length > 100) { fs.writeFileSync(cacheFile, txt); send('catalog:updated', JSON.parse(txt)); }
    }).catch(() => {});
    return { catalog: cached, local: localState() };
  }
  try {
    const txt = await net.api('catalog', { raw: true });
    fs.mkdirSync(store.dataDir(), { recursive: true });
    fs.writeFileSync(cacheFile, txt);
    return { catalog: JSON.parse(txt), local: localState() };
  } catch (e) {
    if (cached) return { catalog: cached, local: localState(), offline: true };
    throw e;
  }
});

// Qué hay descargado: { "<sys>/<versionId>": true }
function localState() {
  const lib = store.get().downloaded || {};
  const res = {};
  for (const [k, info] of Object.entries(lib)) {
    if (info.files.every(f => fs.existsSync(path.join(store.libraryDir(), f)))) res[k] = { size: info.size, at: info.at };
  }
  return res;
}
ipcMain.handle('local:state', () => localState());

// ── Descargas ──────────────────────────────────────────────────────────────────
const downloading = new Map();
ipcMain.handle('rom:download', async (_e, { sys, version }) => {
  const key = `${sys}/${version.id}`;
  if (downloading.has(key)) return downloading.get(key);
  const job = (async () => {
    // Ficheros a bajar: la ROM; en MAME, el set, sus CHD y sus dependencias (padre, BIOS)
    // ROM comprimida (.zip / .7z): se baja el comprimido, se saca la ROM y se borra el comprimido
    const arc = !version.mame && version.arc;
    const files = version.mame
      ? [...version.files, ...(version.deps || []).map(d => `${d}.zip`)].map(f => ({ f, dst: path.join(sys, f) }))
      : version.discs ? version.discs.map(f => ({ f, dst: path.join(sys, f) }))   // varios discos (PS1): todos
      : [{ f: null, dst: path.join(sys, arc ? path.join('.comprimidos', path.basename(version.file)) : path.basename(version.file)) }];
    const total = version.size || 0; let doneBytes = 0;
    for (const it of files) {
      const dst = path.join(store.libraryDir(), it.dst);
      if (version.mame && fs.existsSync(dst) && it.f.endsWith('.zip') && !version.files.includes(it.f)) continue;   // BIOS ya bajada
      if (arc && fs.existsSync(dst)) continue;   // el mismo 7z trae las otras versiones del juego: ya lo tenemos
      const q = { sys, v: version.id }; if (it.f) q.f = it.f;
      await net.download('rom', q, dst, (got) => send('rom:progress', { key, got: doneBytes + got, total }));
      try { doneBytes += fs.statSync(dst).size; } catch (e) { /* nada */ }
    }
    if (arc) {
      const archive = path.join(store.libraryDir(), files[0].dst);
      send('rom:progress', { key, got: total, total, phase: 'extract' });
      await emu.extractMember(archive, version.member, path.join(store.libraryDir(), sys));
      files[0].dst = path.join(sys, path.basename(version.member));
      files[0].archive = path.join(sys, '.comprimidos', path.basename(version.file));
    }
    store.update(s => {
      s.downloaded = s.downloaded || {};
      s.downloaded[key] = { files: files.map(x => x.dst), archive: files[0].archive, size: doneBytes, at: new Date().toISOString() };
    });
    send('rom:progress', { key, done: true });
    return localState();
  })();
  downloading.set(key, job);
  try { return await job; } catch (e) { send('rom:progress', { key, error: e.message }); throw e; } finally { downloading.delete(key); }
});
ipcMain.handle('rom:delete', (_e, { sys, versionId }) => {
  const key = `${sys}/${versionId}`;
  const info = (store.get().downloaded || {})[key];
  if (info) {
    // los ficheros compartidos (BIOS, padres) se quedan si otro juego descargado los usa
    const enUso = new Set(Object.entries(store.get().downloaded).filter(([k]) => k !== key).flatMap(([, v]) => v.files));
    for (const f of info.files) if (!enUso.has(f)) { try { fs.unlinkSync(path.join(store.libraryDir(), f)); } catch (e) { /* ya no estaba */ } }
    // el comprimido se queda mientras haya otra versión del mismo juego descargada
    if (info.archive && !Object.entries(store.get().downloaded).some(([k, v]) => k !== key && v.archive === info.archive)) {
      try { fs.unlinkSync(path.join(store.libraryDir(), info.archive)); } catch (e) { /* ya no estaba */ }
    }
    store.update(s => { delete s.downloaded[key]; });
  }
  return localState();
});

// ── Jugar ──────────────────────────────────────────────────────────────────────
ipcMain.handle('emu:status', () => emu.status());
ipcMain.handle('emu:install', async (_e, name) => emu.install(name, p => send('emu:progress', { name, ...p })));
ipcMain.handle('game:launch', async (_e, opts) => {
  const r = await emu.launch(opts, {
    onProgress: p => send('emu:progress', p),
    onExit: info => { send('game:exited', info); if (win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.focus(); } },
  });
  if (win && opts.mode === 'full') win.minimize();
  return r;
});
ipcMain.handle('game:saves', (_e, { sys, game, version }) => emu.listSaves(sys, game, version));
ipcMain.handle('game:deleteSave', (_e, { sys, game, version, save }) => emu.deleteSave(sys, game, version, save));
ipcMain.handle('game:history', () => store.get().history || []);

// ── Controles ──────────────────────────────────────────────────────────────────
ipcMain.handle('controls:get', () => store.get().controls || { general: {}, games: {} });
ipcMain.handle('controls:set', (_e, controls) => { store.update(s => { s.controls = controls; }); return controls; });
ipcMain.handle('prefs:game', (_e, { key, patch }) => {
  store.update(s => { s.games = s.games || {}; s.games[key] = { ...(s.games[key] || {}), ...patch }; });
  return store.get().games[key];
});
ipcMain.handle('prefs:games', () => store.get().games || {});
