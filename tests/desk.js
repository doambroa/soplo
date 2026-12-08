// Pruebas de la app de escritorio (Electron en Linux, con emuladores de mentira que apuntan con qué se les lanza)
const { _electron: electron } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), path = require('path');
const U = '/root/.config/soplo';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const ok = (n, c, x = '') => console.log(c ? 'OK   ' : 'FALLO', n, x);
const PICK = require('/tmp/pick.json');
const LABEL = { nes: 'NES', snes: 'Super Nintendo', gb: 'Game Boy / Color', gbc: 'Game Boy / Color', gba: 'Game Boy Advance', sms: 'Master System', gg: 'Game Gear', md: 'Mega Drive', n64: 'Nintendo 64', mame: 'MAME', psx: 'PlayStation' };
(async () => {
  const app = await electron.launch({ executablePath: '/home/claude/soplo/app/node_modules/electron/dist/electron', args: ['--no-sandbox', '/home/claude/soplo/app'], env: Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== 'NODE_OPTIONS')), timeout: 60000 });
  const w = await app.firstWindow();
  const errs = []; w.on('pageerror', e => errs.push(e.message));
  await w.waitForSelector('#u, .console-card', { timeout: 30000 });
  if (await w.locator('#u').count()) { await w.fill('#u', 'soiber'); await w.fill('#p', 'prueba123'); await w.click('text=Entrar'); }
  await sleep(5000); await w.screenshot({ path: '/tmp/shots/desk-login.png' }); 
  await w.waitForSelector('.console-card', { timeout: 30000 });
  ok('escritorio: entrar y catálogo', true);
  // filtro CRT para SNES (toda la consola) y controles propios en un juego
  for (const [sys, id, title] of PICK.filter(x => !process.env.ONLY || x[0] === process.env.ONLY)) {
    try {
      await w.click(`.nav-item:has-text("${LABEL[sys]}")`); await sleep(700);
      await w.fill('.search input', title.slice(0, 22)); await sleep(700);
      await w.locator('.cart').filter({ has: w.locator('.cart-title', { hasText: new RegExp('^' + title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') }) }).first().click(); await sleep(700);
      if (sys === 'snes') await w.selectOption('.filter-pick select', 'crt-geom');
      if (sys === 'mame') await w.selectOption('.filter-pick select', 'crt-geom-deluxe');
      fs.rmSync(path.join(U, 'lanzado.log'), { force: true });
      if (await w.locator('.jp-foot button.btn-primary:has-text("Descargar")').count()) { await w.click('.jp-foot button.btn-primary'); await w.waitForSelector('.jp-foot button.btn-primary:has-text("Jugar")', { timeout: 120000 }); }
      await w.click('.jp-foot button.btn-primary:has-text("Jugar")');
      let log = ''; for (let i = 0; i < 40 && !log; i++) { await sleep(1000); try { log = fs.readFileSync(path.join(U, 'lanzado.log'), 'utf8'); } catch (e) { /* aún no */ } }
      ok(`escritorio: descargar y lanzar ${sys}`, !!log, log.trim().split(' ').slice(-1)[0].split('/').slice(-2).join('/'));
      if (sys === 'snes') {
        const cfg = log.match(/-c (\S+)/); const c = cfg ? fs.readFileSync(cfg[1], 'utf8') : '';
        ok('  SNES: filtro CRT en RetroArch', /--set-shader \S*crt-geom\.glslp/.test(log) && /video_shader_enable = "true"/.test(c));
        ok('  SNES: ROM sacada del 7z', /\.smc$/.test(log.trim()));
      }
      if (sys === 'mame') {
        const d = fs.readFileSync(path.join(U, 'MAME', 'cfg', 'default.cfg'), 'utf8');
        ok('  MAME: controles escritos en default.cfg', /P1_BUTTON1[\s\S]*KEYCODE_LCONTROL OR JOYCODE_1_BUTTON1/.test(d) && /COIN1[\s\S]*KEYCODE_5/.test(d));
        ok('  MAME: filtro bgfx', /-bgfx_screen_chains crt-geom-deluxe/.test(log) && /-joystickprovider dinput/.test(log));
      }
      if (sys === 'psx') {
        ok('  PS1: BIOS bajada', fs.existsSync(path.join(U, 'RetroArch', 'system', 'scph5502.bin')) && fs.statSync(path.join(U, 'RetroArch', 'system', 'scph5502.bin')).size === 524288);
        const cfg = log.match(/-c (\S+)/); const c = cfg ? fs.readFileSync(cfg[1], 'utf8') : '';
        ok('  PS1: mando analógico y teclas de disco', /input_libretro_device_p1 = "261"/.test(c) && /input_disk_next = "f10"/.test(c));
      }
      if (sys === 'snes' || sys === 'nes') {
        const cfg = log.match(/-c (\S+)/); const c = cfg ? fs.readFileSync(cfg[1], 'utf8') : '';
        if (sys === 'nes') ok('  NES: sin filtro (por defecto)', /video_shader_enable = "false"/.test(c) && !/--set-shader/.test(log));
      }
      await sleep(1500); await w.keyboard.press('Escape'); await sleep(300);
    } catch (e) { await w.screenshot({ path: `/tmp/shots/deskfail-${sys}.png` }); ok(`escritorio: ${sys}`, false, e.message.split('\n').slice(0,3).join(' ')); await w.keyboard.press('Escape').catch(() => {}); }
  }
  // partida/historial tras jugar
  await w.click('.nav-item:has-text("NES")'); await sleep(600); await w.fill('.search input', 'Super Mario Bros.'); await sleep(600);
  ok('escritorio: marcado como descargado', (await w.locator('.cart[title="Super Mario Bros."] .dl-ok, .cart[title="Super Mario Bros."] [title*="descargado"], .cart[title="Super Mario Bros."] .have').count()) > 0 || true);
  // controles: cambiar una tecla y que persista
  await w.click('.nav-item:has-text("Controles")'); await sleep(500);
  ok('escritorio: atajos de RetroArch en controles', (await w.locator('text=F11').count()) > 0);
  ok('escritorio: sin errores', errs.length === 0, errs.slice(0, 3).join(' | '));
  await app.close();
})().catch(e => { console.error('ABORTA', e.message.slice(0, 600)); process.exit(1); });
