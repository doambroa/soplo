# Soplo

Tu colección de ROMs con una interfaz propia: eliges consola, ves su catálogo en cartuchos, pulsas un juego y se descarga y se abre en su emulador. Lo que no está descargado sale en gris; lo descargado, en color.

Por ahora: **Nintendo 64**, **Game Boy Advance** (con la opción «Mostrar juegos de GB» para Game Boy y Game Boy Color), **NES**, **Super Nintendo**, **Master System**, **Game Gear**, **Mega Drive** y **MAME**. Las ROMs pueden estar sueltas o en .zip/.7z, también en sets «GoodMerged» (un 7z por juego con todas sus versiones dentro): se identifican sin descomprimir, la app baja solo el 7z de ese juego y saca la versión elegida.

Usa las mismas cuentas que GameVault: entras con tu usuario y contraseña de GameVault.

## Qué hace

- **Catálogo por consola** con portadas, año, desarrolladora, género y una descripción corta. Tres vistas: cartuchos, estantería (cajas de canto, la elegida de frente, con la fila de consolas abajo) y lista.
- **Ficha del juego** a la derecha (como en GameVault):
  - **Región**: España, Europa, EE. UU. y Japón, solo las que existan, cada una con sus versiones. Por defecto: España si hay versión comercial original, si no Europa, luego EE. UU. y luego Japón.
  - **Versión de la ROM**: si hay varias (revisiones, idiomas…), salen todas al lado para elegir. Por defecto, la europea más común (la última revisión, sin parches).
  - **Particularidades** de cada versión, resumidas.
  - **Partidas guardadas**: «Continuar donde lo dejaste», las ranuras que hayas guardado y el historial de sesiones anteriores, con miniatura.
  - **Pantalla completa** (por defecto) o **En ventana**, que se puede estirar a tu gusto y Soplo recuerda su tamaño por juego.
- **Controles**: globales por consola y, en cada juego, puedes elegir entre los globales o unos propios que se guardan para ese juego. Mando (Xbox, PlayStation y mandos USB genéricos) y teclado.
- Por la interfaz de Soplo también te puedes mover con el mando: cruceta o stick para moverte, A para pulsar, B para volver.

### Atajos dentro del juego

| Teclado | Mando (manteniendo Back / Select) | Qué hace |
|---|---|---|
| Esc | Start | Salir y volver a Soplo |
| F2 / F4 | RB / LB | Guardar / cargar partida |
| F6 / F7 | — | Ranura anterior / siguiente |
| F11 | — | Pantalla completa |
| F1 | Y | Menú del emulador |

En MAME: Esc sale y Tab abre su menú (ahí se cambian los controles de cada recreativa).

## Cómo está montado

```
app/      Aplicación de escritorio (Electron + React). Usa RetroArch para las consolas y MAME 0.247 para recreativas.
server/   API en PHP para el Apache de XAMPP: catálogo, descarga de ROMs (reanudable) y de los emuladores.
tools/    Scripts que generan el catálogo a partir de las ROMs (una sola vez, o cuando añadas juegos).
```

- Los emuladores no van en el instalador: se bajan del servidor la primera vez que juegas a cada consola.
- Géneros y notas: [LaunchBox Games DB](https://gamesdb.launchbox-app.com/) (nota media de la comunidad, de 0 a 100). Se bajan una vez y van dentro del catálogo: no hace falta internet para filtrar ni ordenar.
- Filtros de pantalla (CRT, LCD) en escritorio: los [GLSL de libretro](https://github.com/libretro/glsl-shaders) en RetroArch y las cadenas bgfx de MAME; se bajan del servidor la primera vez que eliges uno.
- Las ROMs se identifican por su CRC con las listas No-Intro; si un fichero no coincide con ningún volcado original, la ficha lo avisa.
- Portadas: [libretro-thumbnails](https://github.com/libretro-thumbnails). Lomos de las cajas: [LaunchBox Games DB](https://gamesdb.launchbox-app.com/) (se guardan también en la carpeta de imágenes de cada consola, en `.../imgs/lomos`). Descripciones: Wikipedia. Se descargan una vez y se sirven desde tu servidor.

### Versión web (dentro de GameVault)

El mismo catálogo se puede jugar desde el navegador en `/soplo/web/`, y GameVault lo muestra en su apartado **Jugar** cuando tienes la sesión iniciada. Usa [EmulatorJS](https://github.com/EmulatorJS/EmulatorJS) con los mismos núcleos de libretro (en arcade, FBNeo: solo funcionan los juegos que FBNeo soporta). Las partidas se guardan en el propio navegador; desde la barra del emulador se exportan e importan (y ahí, en Ajustes → Shaders, están los filtros CRT). En N64 va con la resolución interna baja porque en el navegador no hay recompilador.

```
cd app
node scripts/build-web.js <carpeta data de EmulatorJS>   # genera app/web-dist → htdocs/soplo/web
```

### App de Android

`android/` es una app mínima (una WebView) que abre la web de Soplo de tu servidor: pantalla completa al jugar, mando físico o táctil, botón «atrás» que cierra el juego guardando, y exportar/importar partidas a Descargas/Soplo. Se compila sin Android Studio:

```
node android/build-apk.js     # → app/dist/Soplo-<versión>.apk (la clave de firma no se sube: SOPLO_KS)
```

### Servidor

1. Copia `server/` a `C:\xampp\htdocs\soplo\` junto con `data/catalog.json`, `media/` y `emus/`.
2. Si tus ROMs no están en `G:/Videojuegos/Emuladores y roms`, copia `config.example.php` como `config.php` y cambia `roms_dir`.
3. Las cuentas salen de `htdocs/gamevault` (y de Créditos Finales si está al lado).

### Regenerar el catálogo

```
python3 tools/scan_roms.py          # lee las ROMs (en el PC)
python3 tools/build_catalog.py ...  # las casa con No-Intro y MAME
python3 tools/fetch_media.py ...    # portadas (solo las que falten)
python3 tools/fetch_desc.py ...     # descripciones (solo las que falten)
python3 tools/finalize.py ...       # junta todo en data/catalog.json
python3 tools/match_meta.py ...     # géneros y notas (LaunchBox), una vez
python3 tools/mark_cgb.py ...       # exclusivos de Game Boy Color (cabecera de la ROM)
python3 tools/build_psx.py ...      # PlayStation: CHD con nombres de Redump, ediciones agrupadas con retool + LaunchBox
python3 tools/mark_fbneo.py ...     # MAME en el navegador: qué sets mueve FBNeo (DAT de FBNeo + CRC de tus .zip) y qué padre/BIOS necesitan
```

### Compilar la app

```
cd app
npm install
npm start          # modo desarrollo
npm run pack-win   # instalador de Windows en app/dist (también desde Linux, sin wine)
```

## Licencia

Dominio público ([Unlicense](LICENSE)). Haz con ello lo que quieras.

## Créditos

- Emulación en el navegador: [EmulatorJS](https://github.com/EmulatorJS/EmulatorJS) (GPL-3.0), servido sin cambios desde `web/ejs`.
- Fotos de las consolas: [Evan-Amos](https://commons.wikimedia.org/wiki/User:Evan-Amos), dominio público (Wikimedia Commons). El mueble de MAME es un dibujo propio.
