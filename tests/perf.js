const { chromium, devices } = require('/opt/npm-tools/node_modules/playwright');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  for (const mode of ['escritorio', 'móvil']) {
    const ctx = await b.newContext(mode === 'móvil' ? { ...devices['Pixel 7'] } : { viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage();
    const cdp = await ctx.newCDPSession(p);
    if (mode === 'móvil') await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });   // móvil de gama media ≈ 4× más lento
    await p.goto('http://127.0.0.1:8080/soplo/web/');
    await p.fill('#u', 'soiber'); await p.fill('#p', 'prueba123');
    let t = Date.now(); await p.click('text=Entrar'); await p.waitForSelector('.console-card', { timeout: 60000 });
    console.log(`[${mode}] entrar y cargar el catálogo (9,7 MB): ${Date.now() - t} ms`);
    for (const c of ['MAME', 'Game Boy / Color', 'PlayStation']) {
      if (mode === 'móvil') { await p.click('.mbar-btn'); await sleep(300); }
      t = Date.now(); await p.click(`.nav-item:has-text("${c}")`); await p.waitForSelector('.cart'); await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
      console.log(`[${mode}] abrir ${c}: ${Date.now() - t} ms`);
    }
    // búsqueda: tiempo por tecla
    const box = p.locator('.search input'); await box.click();
    t = Date.now(); await box.type('street fighter', { delay: 0 }); await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    console.log(`[${mode}] buscar «street fighter» (14 teclas, 1.587 juegos): ${Date.now() - t} ms`);
    await box.fill(''); await sleep(500);
    // desplazamiento: tareas largas y fotogramas
    await p.evaluate(() => { window.__lt = []; new PerformanceObserver(l => l.getEntries().forEach(e => window.__lt.push(e.duration))).observe({ entryTypes: ['longtask'] }); });
    const sc = await p.evaluate(async () => {
      const el = document.querySelector('.main, .content, .page').closest('[class]'); const s = document.querySelector('.page')?.parentElement || document.scrollingElement;
      let frames = 0, t0 = performance.now(); const tick = () => { frames++; if (performance.now() - t0 < 4000) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
      for (let i = 0; i < 40; i++) { s.scrollTop += 600; await new Promise(r => setTimeout(r, 100)); }
      await new Promise(r => setTimeout(r, 200));
      return { fps: Math.round(frames / ((performance.now() - t0) / 1000)), cards: document.querySelectorAll('.cart').length };
    });
    const lt = await p.evaluate(() => window.__lt);
    console.log(`[${mode}] desplazar PlayStation 4 s: ${sc.fps} fps, ${sc.cards} cartuchos pintados, tareas largas: ${lt.length} (máx ${Math.round(Math.max(0, ...lt))} ms)`);
    const m = await cdp.send('Performance.getMetrics').catch(() => null);
    await cdp.send('Performance.enable'); const mm = (await cdp.send('Performance.getMetrics')).metrics;
    const heap = mm.find(x => x.name === 'JSHeapUsedSize').value / 1048576, nodes = mm.find(x => x.name === 'Nodes').value;
    console.log(`[${mode}] memoria JS: ${heap.toFixed(0)} MB, nodos: ${nodes}`);
    // abrir ficha
    t = Date.now(); await p.locator('.cart').first().click(); await p.waitForSelector('.jp-panel'); console.log(`[${mode}] abrir ficha: ${Date.now() - t} ms`);
    await ctx.close();
  }
  await b.close();
})().catch(e => { console.error('ABORTA', e.message.split('\n')[0]); process.exit(1); });
