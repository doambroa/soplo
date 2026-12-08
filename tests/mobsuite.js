// Pruebas en móvil: Soplo suelto (vertical y horizontal) y dentro de GameVault
const { chromium, devices } = require('/opt/npm-tools/node_modules/playwright');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const ok = (n, c, x = '') => console.log(c ? 'OK   ' : 'FALLO', n, x);
async function visible(p, frame, sel) {
  const b = await frame.locator(sel).first().boundingBox(); if (!b) return false;
  let off = { x: 0, y: 0 }; if (frame !== p.mainFrame()) { const f = await p.locator('iframe').first().boundingBox(); off = f; }
  const vp = p.viewportSize(); const y2 = off.y + b.y + b.height;
  // y que no lo tape nada (la barra de GameVault): el elemento de arriba en ese punto es el botón
  const top = await p.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? (e.tagName + '.' + e.className) : ''; }, [off.x + b.x + b.width / 2, off.y + b.y + b.height / 2]);
  return y2 <= vp.height && (frame === p.mainFrame() ? true : /IFRAME/.test(top));
}
async function soplo(p, S, tag) {
  await S.locator('.mbar-btn').click(); await sleep(500);
  ok(`${tag}: menú desplegable`, await S.locator('.sidebar.open').count() === 1);
  await S.locator('.nav-item:has-text("PlayStation")').click(); await sleep(1200);
  ok(`${tag}: menú se cierra al elegir`, await S.locator('.sidebar.open').count() === 0);
  ok(`${tag}: aviso PS1 en móvil sin botón de Windows`, (await S.locator('.hint').count()) > 0 && (await S.locator('.hint a').count()) === 0);
  await S.locator('.search input').fill('tetris'); await sleep(800);
  await S.locator('.cart').first().click(); await sleep(1000);
  ok(`${tag}: botón Jugar a la vista`, await visible(p, S, '.jp-foot button.btn-primary'));
  ok(`${tag}: sin «En ventana» en móvil`, (await S.locator('text=En ventana').count()) === 0);
  await p.screenshot({ path: `/tmp/shots/mob-${tag}.png` });
  await S.locator('.jp-foot button.btn-primary').click(); 
  let P = null, st = false; for (let i = 0; i < 60 && !st; i++) { await sleep(1000); P = p.frames().find(f => f.url().includes('player.html')); st = !!(P && await P.evaluate(() => !!(window.EJS_emulator && window.EJS_emulator.started)).catch(() => false)); }
  ok(`${tag}: el juego arranca (PS1)`, st);
  if (st) ok(`${tag}: mando táctil`, await P.evaluate(() => !!document.querySelector('.ejs_virtualGamepad_parent') && getComputedStyle(document.querySelector('.ejs_virtualGamepad_parent')).display !== 'none'));
  await p.screenshot({ path: `/tmp/shots/mob-${tag}-play.png` });
  await S.locator('.player-btn.exit').click(); await sleep(3500);
  ok(`${tag}: atrás de Android cierra la ficha`, await S.evaluate(() => window.__soploBack && window.__soploBack()) && await S.locator('.jp-panel').count() === 0);
}
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const dev of ['Pixel 7', 'Pixel 7 landscape', 'iPhone 13']) {
    const ctx = await b.newContext({ ...devices[dev] }); const p = await ctx.newPage();
    await p.goto('http://127.0.0.1:8080/soplo/web/'); await p.fill('#u', 'soiber'); await p.fill('#p', 'prueba123'); await p.click('text=Entrar');
    await p.waitForSelector('.console-card', { timeout: 20000 });
    await soplo(p, p.mainFrame(), dev.replace(/ /g, '_'));
    await ctx.close();
  }
  // dentro de GameVault (móvil)
  const ctx = await b.newContext({ ...devices['Pixel 7'] }); const p = await ctx.newPage();
  await p.goto('http://127.0.0.1:8080/gamevault/'); await sleep(2500);
  const inp = p.locator('input'); await inp.nth(0).fill('soiber'); await inp.nth(1).fill('prueba123'); await p.locator('button:has-text("Entrar")').last().click(); await sleep(3500);
  const ahora = p.locator('text=Ahora no'); if (await ahora.count()) { await ahora.first().click(); await sleep(1500); }
  await p.locator('.nav-more').click(); await sleep(400); await p.locator('.sidebar-footer :text("Jugar")').first().click(); await sleep(5000);
  ok('GameVault móvil: el aviso del tema no tapa', (await p.locator('.theme-hint').count()) === 0 || !(await p.locator('.theme-hint').isVisible()));
  const S = p.frames().find(f => f.url().includes('/soplo/web/'));
  await soplo(p, S, 'GameVault_movil');
  await b.close();
})().catch(e => { console.error('ABORTA', e.message.split('\n')[0]); process.exit(1); });
