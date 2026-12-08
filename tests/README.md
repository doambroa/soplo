# Pruebas de Soplo

Se lanzan contra un servidor de prueba local (`proxy.js` en el puerto 8080, que reenvía el PHP a `php -S` en el 8081)
con ROMs reales copiadas y una cuenta de prueba. Necesitan Playwright (Chromium) y, la de escritorio, `xvfb-run`.

| Fichero | Qué prueba |
|---|---|
| `suite.js` | Web: entrar, las 10 consolas, vistas, búsqueda, géneros, orden, Game Boy, ficha y regiones, favoritos, controles, tema, jugar en las 11 consolas y partidas |
| `mobsuite.js` | Móvil (Pixel 7 en vertical y horizontal, iPhone 13) y dentro de GameVault: menú, botón Jugar visible, mando táctil, botón «atrás» |
| `perf.js` | Tiempos de carga, búsqueda, desplazamiento y memoria, en escritorio y en móvil (CPU 4× más lenta) |
| `desk.js` | App de escritorio (Electron): descarga y lanzamiento en las 11 consolas con emuladores de mentira, filtros, BIOS, controles de MAME |
| `srvtest.sh` | API del servidor: sesiones, catálogo con ETag, ROMs con Range, 7z con «[!]», discos de PS1, BIOS, rutas raras |
