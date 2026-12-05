<?php
// Copia este fichero como config.php y ajusta lo que necesites.
return [
  // Carpeta con las ROMs y los emuladores (la misma estructura que G:\Videojuegos\Emuladores y roms)
  'roms_dir' => 'G:/Videojuegos/Emuladores y roms',
  // Dónde están los sets de MAME, relativo a roms_dir
  'mame_roms' => 'MAME/MAMEUI/ROMs',
  // Consolas que están en otra carpeta u otro disco
  'roots' => ['psx' => 'I:/ROMs pesadas/PSX EUR ROMS'],
  // Carpeta de GameVault (de ahí salen las cuentas). Por defecto, la de al lado: ../gamevault
  // 'gamevault_dir' => 'C:/xampp/htdocs/gamevault',
  // true = cualquiera puede ver y descargar sin cuenta (no recomendado)
  'publico' => false,
];
