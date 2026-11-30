const { contextBridge, ipcRenderer } = require('electron');
const call = (ch) => (...a) => ipcRenderer.invoke(ch, ...a);
const on = (ch) => (fn) => { const h = (_e, d) => fn(d); ipcRenderer.on(ch, h); return () => ipcRenderer.removeListener(ch, h); };
contextBridge.exposeInMainWorld('soplo', {
  platform: 'desktop',
  win: { min: call('win:min'), max: call('win:max'), close: call('win:close'), onState: on('win:state') },
  settings: { get: call('settings:get'), set: call('settings:set'), pickLibrary: call('settings:pickLibrary'), openFolder: call('settings:openFolder') },
  auth: { login: call('auth:login'), logout: call('auth:logout'), me: call('auth:me') },
  catalog: { get: call('catalog:get'), onUpdated: on('catalog:updated') },
  local: { state: call('local:state') },
  rom: { download: call('rom:download'), remove: call('rom:delete'), onProgress: on('rom:progress') },
  emu: { status: call('emu:status'), install: call('emu:install'), onProgress: on('emu:progress') },
  game: { launch: call('game:launch'), saves: call('game:saves'), deleteSave: call('game:deleteSave'), history: call('game:history'), onExited: on('game:exited') },
  controls: { get: call('controls:get'), set: call('controls:set') },
  prefs: { game: call('prefs:game'), games: call('prefs:games') },
});
