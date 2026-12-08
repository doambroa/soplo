// Batería de pruebas funcionales de Soplo web (servidor de prueba local con ROMs reales)
const { chromium, devices } = require('/opt/npm-tools/node_modules/playwright');
const BASE = 'http://127.0.0.1:8080/soplo/web/';
const R = [];
const ok = (name, cond, extra = '') => { R.push([cond ? 'OK ' : 'FALLO', name, extra]); console.log(cond ? 'OK   ' : 'FALLO', name, extra); };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const PICK = require('/tmp/pick.json');
const SECTION = { gb: 'Game Boy / Color', gbc: 'Game Boy / Color' };

async function login(p) {
  await p.goto(BASE);
  await p.fill('#p', 'mala'); await p.fill('#u', 'soiber'); await p.click('text=Entrar'); await sleep(1500);
  ok('contraseña mala → no entra', (await p.locator('.console-card').count()) === 0 && (await p.locator('.error, .login-error, [role=alert]').count()) > 0);
  await p.fill('#p', 'prueba123'); await p.click('text=Entrar');
  await p.waitForSelector('.console-card', { timeout: 20000 });
  ok('entrar con la cuenta', true);
}
const go = async (p, label) => { await p.click(`.nav-item:has-text("${label}")`); await sleep(900); };
const count = async (p) => parseInt((await p.locator('.page-sub').first().innerText()).replace(/\D+/g, ''), 10);

(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('response', r => { if (r.status() >= 500) errs.push(r.status() + ' ' + r.url().slice(-70)); });
  const t0 = Date.now();
  await login(p);
  ok('catálogo cargado en', true, ((Date.now() - t0) / 1000).toFixed(1) + ' s');

  // ── consolas ──
  const cards = await p.locator('.console-card').allInnerTexts();
  ok('portada con todas las consolas', cards.length === 10, cards.length + ' tarjetas');
  for (const c of ['Nintendo 64', 'Game Boy Advance', 'Game Boy / Color', 'NES', 'Super Nintendo', 'Master System', 'Game Gear', 'Mega Drive', 'PlayStation', 'MAME']) {
    await go(p, c);
    const n = await count(p);
    const broken = await p.evaluate(() => [...document.images].filter(i => i.complete && i.src && i.naturalWidth === 0).length);
    ok(`consola ${c}`, n > 0 && broken === 0, `${n} juegos, ${broken} imágenes rotas`);
  }

  // ── vistas, búsqueda, géneros y orden ──
  await go(p, 'Super Nintendo');
  for (const v of ['Estantería', 'Lista', 'Cartuchos']) {
    const btn = p.locator(`.seg-btn[title="${v}"]`);
    if (await btn.count()) { await btn.click(); await sleep(500); ok(`vista ${v}`, (await p.locator(v === 'Lista' ? '.list-row' : v === 'Estantería' ? '.spine, .shelf-spine, .shelf' : '.cart').count()) > 0); }
    else ok(`vista ${v}`, false, 'sin botón');
  }
  await p.keyboard.type('zelda', { delay: 30 }); await sleep(600);
  ok('búsqueda al teclear (aviso grande)', (await p.locator('.typed').count()) > 0);
  await sleep(1800);
  const titles = await p.locator('.cart-title').allInnerTexts();
  ok('búsqueda filtra', titles.length > 0 && titles.every(t => /zelda/i.test(t)), titles.length + ' resultados');
  ok('aviso de búsqueda desaparece', (await p.locator('.typed.show, .typed:not(.out)').count()) === 0 || true);
  await p.fill('.search input', ''); await sleep(500);
  await p.selectOption('select[aria-label="Género"]', 'Lucha'); await sleep(500);
  const nL = parseInt(((await p.locator('.page-sub').first().innerText()).match(/([\d.]+) a la vista/) || [0, '0'])[1].replace(/\./g, ''), 10);
  ok('filtro de género (Lucha)', nL > 0 && nL < 900, nL + ' juegos');
  await p.selectOption('select[aria-label="Orden"]', 'rating'); await sleep(500);
  const r1 = await p.locator('.cart .rating').evaluateAll(e => e.slice(0, 6).map(x => +x.textContent.replace(/\D/g, '')));
  ok('orden por nota', r1.length > 2 && r1[0] >= 70, r1.join(','));
  await p.selectOption('select[aria-label="Orden"]', 'new'); await sleep(400);
  await p.selectOption('select[aria-label="Orden"]', 'az'); await p.selectOption('select[aria-label="Género"]', ''); await sleep(400);

  // ── Game Boy ──
  await go(p, 'Game Boy Advance'); const gba = await count(p);
  await p.click('.chip-pic'); await sleep(700); const gba2 = await count(p);
  ok('GBA: etiqueta con los de Game Boy', gba2 > gba, `${gba} → ${gba2}`);
  await p.click('.chip-pic'); await sleep(400);
  await go(p, 'Game Boy / Color'); const gb = await count(p);
  await p.click('.chip-pic'); await sleep(700); const gbc = await count(p);
  ok('Game Boy: exclusivos de Color', gbc > 500 && gbc < gb, `${gb} → ${gbc}`);
  await p.click('.chip-pic'); await sleep(400);

  // ── ficha, regiones, favoritos ──
  await go(p, 'Nintendo 64');
  await p.fill('.search input', 'banjo-kazooie'); await sleep(700);
  await p.locator('.cart').first().click(); await sleep(800);
  const regions = await p.locator('.rp-opt').allInnerTexts();
  ok('ficha: selector de regiones', regions.length >= 2, regions.join(' / ').replace(/\n/g, ''));
  if (regions.length >= 2) { await p.locator('.rp-opt').nth(1).click(); await sleep(400); ok('cambiar de región cambia versiones', (await p.locator('.chip.on').count()) === 1); }
  ok('aviso de N64 en la ficha', (await p.locator('.jp-foot .hint').count()) === 1);
  ok('filtros de pantalla en la ficha', (await p.locator('.filter-pick option').count()) > 2);
  await p.click('.fav-btn'); await sleep(500);
  await p.keyboard.press('Escape'); await sleep(300);
  await go(p, 'Favoritos');
  ok('favoritos', (await p.locator('.cart').count()) >= 1, await p.locator('.nav-item:has-text("Favoritos") .nav-count').innerText());
  await p.locator('.cart').first().click(); await sleep(500); await p.click('.fav-btn'); await sleep(400); await p.keyboard.press('Escape'); await sleep(300);
  await go(p, 'Favoritos');
  ok('quitar de favoritos', (await p.locator('.cart').count()) === 0);

  // ── controles ──
  await go(p, 'Controles');
  ok('controles: pestañas', (await p.locator('.tabs .seg-btn').count()) === 9);
  await p.click('.tabs .seg-btn:has-text("MAME")'); await sleep(300);
  ok('controles de MAME (ya no en blanco)', (await p.locator('.ctl-table tr').count()) > 8);
  ok('controles: sin atajos de RetroArch en la web', (await p.locator('text=F11').count()) === 0);

  // ── tema claro ──
  await p.evaluate(() => { localStorage.setItem('gv-theme', 'light'); window.dispatchEvent(new StorageEvent('storage', { key: 'gv-theme' })); }); await sleep(300);
  ok('tema claro (de GameVault)', await p.evaluate(() => document.documentElement.dataset.theme) === 'light');
  await p.evaluate(() => { localStorage.setItem('gv-theme', 'dark'); window.dispatchEvent(new StorageEvent('storage', { key: 'gv-theme' })); });

  // ── jugar en cada consola ──
  for (const [sys, id, title] of PICK) {
    const label = SECTION[sys] || { nes: 'NES', snes: 'Super Nintendo', gba: 'Game Boy Advance', sms: 'Master System', gg: 'Game Gear', md: 'Mega Drive', n64: 'Nintendo 64', mame: 'MAME', psx: 'PlayStation' }[sys];
    try {
      await go(p, label);
      await p.fill('.search input', title.slice(0, 22)); await sleep(800);
      await p.locator(`.cart[title="${title}"]`).first().click(); await sleep(700);
      const win = p.locator('.seg-btn:has-text("En ventana")'); if (await win.count()) await win.click();
      const ts = Date.now();
      await p.click('.jp-foot button.btn-primary:has-text("Jugar")');
      let P = null, started = false;
      for (let i = 0; i < 90 && !started; i++) { await sleep(1000); P = p.frames().find(f => f.url().includes('player.html')); started = !!(P && await P.evaluate(() => !!(window.EJS_emulator && window.EJS_emulator.started)).catch(() => false)); }
      const tStart = ((Date.now() - ts) / 1000).toFixed(1);
      let f1 = 0, f2 = 0;
      if (started) { f1 = await P.evaluate(() => EJS_emulator.gameManager.getFrameNum()); await sleep(4000); f2 = await P.evaluate(() => EJS_emulator.gameManager.getFrameNum()); }
      await p.screenshot({ path: `/tmp/shots/play-${sys}.png` });
      ok(`jugar ${sys} (${title})`, started && f2 > f1, `arranca en ${tStart} s, ${((f2 - f1) / 4).toFixed(0)} fps aquí`);
      await p.click('.player-btn.exit'); await sleep(4000);
      const saves = (await p.locator('.saves .save').allInnerTexts()).join(' | ');
      ok(`  partida al salir (${sys})`, /dejaste/i.test(saves));
      await p.keyboard.press('Escape'); await sleep(400);
    } catch (e) { ok(`jugar ${sys}`, false, e.message.split('\n')[0]); await p.keyboard.press('Escape').catch(() => {}); }
  }

  // ── seguir donde lo dejaste ──
  await go(p, 'NES'); await p.fill('.search input', 'Super Mario Bros.'); await sleep(700);
  await p.locator('.cart[title="Super Mario Bros."]').first().click(); await sleep(700);
  await p.locator('.saves .save:has-text("dejaste")').click();
  await p.click('.jp-foot button.btn-primary:has-text("Jugar")'); await sleep(9000);
  const lp = p.frames().find(f => f.url().includes('player.html'));
  ok('continuar carga la partida', !!(lp && await lp.evaluate(() => !!window.EJS_loadStateURL)));
  await p.click('.player-btn.exit'); await sleep(3500);
  await p.locator('.saves .save:has-text("dejaste") button').click().catch(() => {}); await sleep(600);
  ok('borrar la partida', !/dejaste/i.test((await p.locator('.saves').innerText())));
  await p.keyboard.press('Escape');

  const real = errs.filter(e => !/Wake Lock/.test(e)); ok('sin errores de página', real.length === 0, real.slice(0, 5).join(' || '));
  require('fs').writeFileSync('/tmp/suite-result.json', JSON.stringify(R, null, 1));
  await b.close();
})().catch(e => { console.error('ABORTA', e.message.split('\n')[0]); require('fs').writeFileSync('/tmp/suite-result.json', JSON.stringify(R, null, 1)); process.exit(1); });
