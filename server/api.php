<?php
// Soplo — servidor: catálogo de ROMs, descargas y emuladores. Pensado para XAMPP (PHP 7.4+), sin base de datos.
// Las cuentas son las de GameVault (y Créditos Finales): mismo users.json y mismos tokens, así que
// quien tiene cuenta en GameVault entra en Soplo con el mismo usuario y contraseña.
//
//   ping                     → estado del servidor
//   login {user,pass,device} → token (el mismo tipo de token que usa GameVault)
//   me / logout
//   catalog                  → catálogo completo (consolas, juegos, versiones)
//   rom?sys=&v=&n=           → descarga de un fichero de una versión (admite Range: se puede reanudar)
//   emu?name=retroarch|mame  → paquete del emulador (se baja una vez, la primera vez que se usa)

header('Cache-Control: no-store');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type, X-GV-Token, X-GV, Range');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Expose-Headers: Content-Length, Content-Range, Accept-Ranges');
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') { http_response_code(204); exit; }

$cfg = is_file(__DIR__ . '/config.php') ? (require __DIR__ . '/config.php') : [];
if (!is_array($cfg)) $cfg = [];
$ROMS = rtrim(str_replace('\\', '/', (string)($cfg['roms_dir'] ?? 'G:/Videojuegos/Emuladores y roms')), '/');
$DATA = __DIR__ . '/data';
$EMUS = __DIR__ . '/emus';

// ── Cuentas de GameVault ───────────────────────────────────────────────────────
$GV = rtrim(str_replace('\\', '/', (string)($cfg['gamevault_dir'] ?? (__DIR__ . '/../gamevault'))), '/');
$gvCfg = is_file("$GV/config.php") ? (@include "$GV/config.php") : [];
if (!is_array($gvCfg)) $gvCfg = [];
$CRED = rtrim(str_replace('\\', '/', (string)($gvCfg['creditos_dir'] ?? "$GV/../creditos")), '/');
$SHARED = empty($gvCfg['cuentas_propias']) && is_file("$CRED/api.php") && is_dir("$CRED/data");
$credCfg = [];
if ($SHARED && is_file("$CRED/config.php")) { $c = @include "$CRED/config.php"; if (is_array($c)) $credCfg = $c; }
$USERS  = $SHARED ? "$CRED/data/users.json" : "$GV/data/users.json";
$TOKENS = "$GV/data/tokens.json";
$SESSION = $SHARED ? ($credCfg['session_name'] ?? 'creditos') : ($gvCfg['session_name'] ?? 'gamevault');
$SESSION = preg_replace('/[^A-Za-z0-9_]/', '', (string)$SESSION) ?: 'gamevault';
$PUBLIC = !empty($cfg['publico']);   // true = sin cuentas (no recomendado)

// Rutas «bonitas» para el reproductor del navegador, que nombra la ROM con lo último de la URL:
//   api.php/rom/<consola>/<versión>/<nombre.ext>   (si es un comprimido, se saca la ROM de dentro)
//   api.php/rom/mame/<versión>/<fichero.zip>       (MAME: el set, su padre o su BIOS)
if (!empty($_SERVER['PATH_INFO']) && preg_match('#^/rom/([a-z0-9]+)/([^/]+)/(.+)$#', $_SERVER['PATH_INFO'], $pm)) {
  $_GET['action'] = 'rom'; $_GET['sys'] = $pm[1]; $_GET['v'] = rawurldecode($pm[2]); $_GET['x'] = '1';
  if ($pm[1] === 'mame') $_GET['f'] = rawurldecode($pm[3]);
}
$action = $_GET['action'] ?? '';
$TOKEN = (string)($_SERVER['HTTP_X_GV_TOKEN'] ?? ($_GET['t'] ?? ''));
$IS_POST = ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST';

function out($d, $code = 200) {
  http_response_code($code);
  header('Content-Type: application/json; charset=utf-8');
  echo json_encode($d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PARTIAL_OUTPUT_ON_ERROR);
  exit;
}
function body() { $j = json_decode((string)file_get_contents('php://input'), true); return is_array($j) ? $j : []; }
function readJson($f, $def) { if (!is_file($f)) return $def; $j = json_decode((string)@file_get_contents($f), true); return is_array($j) ? $j : $def; }
function writeJson($f, $d) {
  $s = json_encode($d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
  $tmp = $f . '.tmp' . mt_rand();
  if (file_put_contents($tmp, $s, LOCK_EX) === false) return false;
  if (!@rename($tmp, $f)) { $ok = file_put_contents($f, $s, LOCK_EX) !== false; @unlink($tmp); return $ok; }
  return true;
}
function users() { global $USERS; return readJson($USERS, []); }
function tokens() { global $TOKENS; return readJson($TOKENS, []); }

$ME = null;
if ($TOKEN !== '') {
  $t = tokens(); $h = hash('sha256', $TOKEN);
  if (isset($t[$h]) && isset(users()[$t[$h]['user']])) $ME = $t[$h]['user'];
} else {
  // versión web: la misma sesión que GameVault en este servidor
  session_set_cookie_params(['lifetime' => 60 * 60 * 24 * 90, 'path' => '/', 'httponly' => true, 'samesite' => 'Lax',
    'secure' => (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')]);
  session_name($SESSION);
  @session_start();
  $u = $_SESSION['user'] ?? null;
  if ($u && isset(users()[$u])) $ME = $u;
  if (session_status() === PHP_SESSION_ACTIVE) session_write_close();
}
function requireUser() { global $ME, $PUBLIC; if (!$ME && !$PUBLIC) out(['error' => 'Inicia sesión con tu cuenta de GameVault'], 401); return $ME; }
function display($u) { $a = users(); return $a[$u]['display'] ?? $u; }

function catalog() { global $DATA; static $c = null; if ($c === null) $c = readJson("$DATA/catalog.json", ['systems' => []]); return $c; }
function findVersion($sys, $vid) {
  foreach ((catalog()['systems'][$sys] ?? []) as $g) foreach ($g['versions'] as $v) if ($v['id'] === $vid) return [$g, $v];
  return [null, null];
}
function safeJoin($base, $rel) {
  $rel = str_replace('\\', '/', (string)$rel);
  if ($rel === '' || strpos($rel, '..') !== false || $rel[0] === '/' || preg_match('/^[A-Za-z]:/', $rel)) return null;
  $p = "$base/$rel";
  return is_file($p) ? $p : null;
}
// Envía un fichero grande por trozos, con soporte de Range (descargas reanudables)
function sendFile($path, $name, $type = 'application/octet-stream') {
  @set_time_limit(0); @ini_set('zlib.output_compression', 'Off');
  while (ob_get_level()) ob_end_clean();
  $size = filesize($path); $start = 0; $end = $size - 1;
  header('Accept-Ranges: bytes');
  if (!empty($_SERVER['HTTP_RANGE']) && preg_match('/bytes=(\d*)-(\d*)/', $_SERVER['HTTP_RANGE'], $m)) {
    if ($m[1] !== '') $start = (int)$m[1];
    if ($m[2] !== '') $end = min((int)$m[2], $size - 1);
    if ($start > $end || $start >= $size) { http_response_code(416); header("Content-Range: bytes */$size"); exit; }
    http_response_code(206);
    header("Content-Range: bytes $start-$end/$size");
  }
  header('Content-Type: ' . $type);
  header('Content-Length: ' . ($end - $start + 1));
  header('Content-Disposition: attachment; filename="' . str_replace('"', '', $name) . '"; filename*=UTF-8\'\'' . rawurlencode($name));
  $fp = fopen($path, 'rb'); fseek($fp, $start); $left = $end - $start + 1;
  while ($left > 0 && !feof($fp) && !connection_aborted()) { $chunk = fread($fp, min(1 << 20, $left)); echo $chunk; flush(); $left -= strlen($chunk); }
  fclose($fp); exit;
}

// Saca una ROM de un .zip/.7z con el 7-Zip de bin/ (lo usa el navegador, que no descomprime 7z multi-ROM)
function extractMember($archive, $member) {
  @set_time_limit(0);
  $cache = __DIR__ . '/data/cache';
  if (!is_dir($cache)) @mkdir($cache, 0775, true);
  $dst = $cache . '/' . md5($archive . '|' . $member . '|' . filemtime($archive)) . '.rom';
  if (!is_file($dst)) {
    $z = DIRECTORY_SEPARATOR === '\\' ? __DIR__ . '/bin/7za.exe' : '7z';   // en Linux (pruebas), el 7z del sistema
    if (DIRECTORY_SEPARATOR === '\\' && !is_file($z)) out(['error' => 'Falta bin/7za.exe en el servidor'], 500);
    $tmp = $dst . '.tmp' . mt_rand();
    $cmd = escapeshellarg($z) . ' e -so -y ' . escapeshellarg(str_replace('/', DIRECTORY_SEPARATOR, $archive)) . ' ' . escapeshellarg($member) . ' > ' . escapeshellarg($tmp);
    @exec($cmd, $o, $rc);
    if ($rc !== 0 || !is_file($tmp) || filesize($tmp) === 0) { @unlink($tmp); out(['error' => 'No se pudo descomprimir la ROM'], 500); }
    @rename($tmp, $dst);
    // la caché no pasa de ~2 GB: fuera lo más antiguo
    $fs = glob($cache . '/*.rom'); usort($fs, function ($a, $b) { return filemtime($a) - filemtime($b); });
    $tot = 0; foreach ($fs as $f) $tot += filesize($f);
    while ($tot > 2e9 && $fs) { $f = array_shift($fs); $tot -= filesize($f); @unlink($f); }
  }
  @touch($dst);
  sendFile($dst, basename($member));
}

// ── Partidas en el servidor (por cuenta) ───────────────────────────────────────
// data/saves/<usuario>/<consola>/<clave>/  ·  sram.bin = la pila del cartucho  ·  <hueco>.state (+ .png)
// La clave es el CRC de la ROM (o el set de MAME): así no cambia aunque se rehaga el catálogo.
function saveDir($create = false) {
  global $ME, $DATA;
  $sys = preg_replace('/[^a-z0-9]/', '', (string)($_GET['sys'] ?? ''));
  $k = preg_replace('/[^A-Za-z0-9_-]/', '', (string)($_GET['k'] ?? ''));
  $u = preg_replace('/[^a-z0-9_.~-]/', '', (string)$ME);
  if (!$sys || !$k || !$u) out(['error' => 'Faltan datos'], 400);
  $d = "$DATA/saves/$u/$sys/$k";
  if ($create && !is_dir($d)) @mkdir($d, 0775, true);
  return $d;
}
function slotName() { $s = preg_replace('/[^a-z0-9-]/', '', strtolower((string)($_GET['slot'] ?? 'auto'))); return $s ?: 'auto'; }

switch ($action) {
  case 'save_list':
    if (!requireUser()) out(['error' => 'Sin cuenta no se guardan partidas'], 401);
    $d = saveDir();
    $res = ['sram' => null, 'states' => []];
    if (is_file("$d/sram.bin")) $res['sram'] = ['at' => date('c', filemtime("$d/sram.bin")), 'mtime' => filemtime("$d/sram.bin"), 'size' => filesize("$d/sram.bin")];
    foreach (glob("$d/*.state") ?: [] as $f) {
      $slot = basename($f, '.state');
      $res['states'][] = ['slot' => $slot, 'at' => date('c', filemtime($f)), 'thumb' => is_file("$d/$slot.png")];
    }
    usort($res['states'], function ($a, $b) { return strcmp($b['at'], $a['at']); });
    out($res);

  case 'save_get':
    if (!requireUser()) out(['error' => 'Sin cuenta'], 401);
    $d = saveDir(); $kind = (string)($_GET['kind'] ?? 'sram');
    $f = $kind === 'sram' ? "$d/sram.bin" : ($kind === 'thumb' ? "$d/" . slotName() . '.png' : "$d/" . slotName() . '.state');
    if (!is_file($f)) out(['error' => 'No hay'], 404);
    if ($kind === 'thumb') { header('Content-Type: image/png'); header('Cache-Control: private, max-age=60'); readfile($f); exit; }
    sendFile($f, basename($f));

  case 'save_put':
    if (!$IS_POST) out(['error' => 'POST'], 405);
    if (!requireUser()) out(['error' => 'Sin cuenta'], 401);
    $d = saveDir(true); $kind = (string)($_GET['kind'] ?? 'sram');
    $data = file_get_contents('php://input');
    if ($data === false || strlen($data) === 0) out(['error' => 'Vacío'], 400);
    if (strlen($data) > 64 * 1024 * 1024) out(['error' => 'Demasiado grande'], 413);
    $f = $kind === 'sram' ? "$d/sram.bin" : ($kind === 'thumb' ? "$d/" . slotName() . '.png' : "$d/" . slotName() . '.state');
    // copia de seguridad de la pila anterior, por si acaso
    if ($kind === 'sram' && is_file($f)) @copy($f, "$d/sram.anterior.bin");
    if (file_put_contents($f . '.tmp', $data, LOCK_EX) === false) out(['error' => 'No se pudo guardar'], 500);
    @unlink($f); rename($f . '.tmp', $f);
    out(['ok' => true, 'at' => date('c', filemtime($f)), 'mtime' => filemtime($f)]);

  case 'save_del':
    if (!$IS_POST) out(['error' => 'POST'], 405);
    if (!requireUser()) out(['error' => 'Sin cuenta'], 401);
    $d = saveDir(); $slot = slotName();
    @unlink("$d/$slot.state"); @unlink("$d/$slot.png");
    out(['ok' => true]);

  case 'ping':
    out(['soplo' => true, 'api' => 1, 'cuentas' => is_file($USERS), 'publico' => $PUBLIC]);

  case 'login':
    if (!$IS_POST) out(['error' => 'POST'], 405);
    $b = body(); $u = strtolower(trim((string)($b['user'] ?? ''))); $p = (string)($b['pass'] ?? '');
    $all = users();
    if (!isset($all[$u]) || !password_verify($p, (string)($all[$u]['hash'] ?? ''))) { sleep(1); out(['error' => 'Usuario o contraseña incorrectos'], 401); }
    $tok = bin2hex(random_bytes(24)); $t = tokens();
    $mine = array_filter($t, function ($x) use ($u) { return $x['user'] === $u; });
    if (count($mine) >= 12) { uasort($mine, function ($a, $b) { return strcmp($a['last'] ?? '', $b['last'] ?? ''); }); foreach (array_slice(array_keys($mine), 0, count($mine) - 11) as $k) unset($t[$k]); }
    $t[hash('sha256', $tok)] = ['user' => $u, 'device' => mb_substr('Soplo · ' . (string)($b['device'] ?? ''), 0, 60), 'created' => date('c'), 'last' => date('c')];
    if (!is_dir(dirname($TOKENS)) || !writeJson($TOKENS, $t)) out(['error' => 'No se pudo guardar la sesión en el servidor'], 500);
    out(['user' => $u, 'display' => display($u), 'token' => $tok]);

  case 'me':
    out($ME ? ['user' => $ME, 'display' => display($ME)] : ['user' => null, 'publico' => $PUBLIC]);

  case 'logout':
    if ($TOKEN !== '') { $t = tokens(); unset($t[hash('sha256', $TOKEN)]); writeJson($TOKENS, $t); }
    out(['ok' => true]);

  case 'catalog':
    requireUser();
    $f = "$DATA/catalog.json";
    if (!is_file($f)) out(['error' => 'Falta data/catalog.json'], 500);
    $etag = '"' . md5_file($f) . '"';
    header('ETag: ' . $etag); header('Cache-Control: private, must-revalidate');
    if (trim($_SERVER['HTTP_IF_NONE_MATCH'] ?? '') === $etag) { http_response_code(304); exit; }
    header('Content-Type: application/json; charset=utf-8');
    header('Vary: Accept-Encoding');
    if (is_file("$f.gz") && filemtime("$f.gz") >= filemtime($f) && strpos((string)($_SERVER['HTTP_ACCEPT_ENCODING'] ?? ''), 'gzip') !== false) {
      @ini_set('zlib.output_compression', 'Off');
      header('Content-Encoding: gzip'); header('Content-Length: ' . filesize("$f.gz"));
      readfile("$f.gz"); exit;
    }
    readfile($f); exit;

  case 'rom':
    requireUser();
    [$g, $v] = findVersion((string)($_GET['sys'] ?? ''), (string)($_GET['v'] ?? ''));
    if (!$v) out(['error' => 'No existe esa ROM'], 404);
    if (!empty($v['mame'])) {
      // MAME: el set, sus dependencias (padre/BIOS) y sus CHD van como ficheros sueltos
      $want = (string)($_GET['f'] ?? '');
      $ok = in_array($want, $v['files'], true);
      foreach ($v['deps'] ?? [] as $d) if ($want === "$d.zip") $ok = true;
      if (!$ok) out(['error' => 'Fichero no válido'], 400);
      $p = safeJoin($ROMS . '/' . trim((string)($cfg['mame_roms'] ?? 'MAME/MAMEUI/ROMs'), '/'), $want);
      if (!$p) out(['error' => 'No encuentro el fichero en el disco'], 404);
      sendFile($p, basename($want));
    }
    $p = safeJoin($ROMS, $v['file']);
    if (!$p) out(['error' => 'No encuentro la ROM en el disco: ' . $v['file']], 404);
    if (!empty($_GET['x']) && !empty($v['arc']) && !empty($v['member'])) extractMember($p, $v['member']);
    sendFile($p, basename($v['file']));

  case 'emu':
    requireUser();
    $n = preg_replace('/[^a-z0-9_-]/', '', (string)($_GET['name'] ?? ''));
    $p = "$EMUS/$n.zip";
    if (!$n || !is_file($p)) out(['error' => 'Emulador no disponible en el servidor'], 404);
    $man = readJson("$EMUS/$n.json", []);
    if (($_GET['info'] ?? '') === '1') out(['name' => $n, 'size' => filesize($p), 'version' => $man['version'] ?? date('YmdHis', filemtime($p))]);
    sendFile($p, "$n.zip", 'application/zip');

  default:
    out(['error' => 'Acción desconocida'], 400);
}
