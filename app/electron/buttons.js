// Botones de cada consola y cómo se traducen a RetroArch. Lo usan la interfaz (editor de controles)
// y el proceso principal (al escribir la configuración antes de lanzar el juego).
//
// pad: botón del mando en la disposición estándar de SDL (la misma para Xbox, PlayStation y la mayoría
//      de mandos USB): «btn:N» = botón N, «axis:+N/-N» = eje N (gatillos y sticks).
// key: tecla con el nombre que usa RetroArch.

const PAD = [
  ['btn:0', 'A  ·  ✕'], ['btn:1', 'B  ·  ○'], ['btn:2', 'X  ·  □'], ['btn:3', 'Y  ·  △'],
  ['btn:9', 'LB  ·  L1'], ['btn:10', 'RB  ·  R1'], ['axis:+4', 'LT  ·  L2'], ['axis:+5', 'RT  ·  R2'],
  ['btn:4', 'Back  ·  Select'], ['btn:6', 'Start'], ['btn:7', 'Clic stick izq.'], ['btn:8', 'Clic stick der.'],
  ['btn:11', 'Cruceta ↑'], ['btn:12', 'Cruceta ↓'], ['btn:13', 'Cruceta ←'], ['btn:14', 'Cruceta →'],
  ['axis:-1', 'Stick izq. ↑'], ['axis:+1', 'Stick izq. ↓'], ['axis:-0', 'Stick izq. ←'], ['axis:+0', 'Stick izq. →'],
  ['axis:-3', 'Stick der. ↑'], ['axis:+3', 'Stick der. ↓'], ['axis:-2', 'Stick der. ←'], ['axis:+2', 'Stick der. →'],
  ['nul', '— Sin asignar —'],
];
const PAD_LABEL = Object.fromEntries(PAD);

const dpad = (keys) => [
  { id: 'up', label: 'Cruceta ↑', retro: 'up', pad: 'btn:11', key: keys[0] },
  { id: 'down', label: 'Cruceta ↓', retro: 'down', pad: 'btn:12', key: keys[1] },
  { id: 'left', label: 'Cruceta ←', retro: 'left', pad: 'btn:13', key: keys[2] },
  { id: 'right', label: 'Cruceta →', retro: 'right', pad: 'btn:14', key: keys[3] },
];
const gameboy = (withLR) => [
  { id: 'a', label: 'A', retro: 'a', pad: 'btn:1', key: 'x' },
  { id: 'b', label: 'B', retro: 'b', pad: 'btn:0', key: 'z' },
  ...(withLR ? [{ id: 'l', label: 'L', retro: 'l', pad: 'btn:9', key: 'a' }, { id: 'r', label: 'R', retro: 'r', pad: 'btn:10', key: 's' }] : []),
  { id: 'start', label: 'Start', retro: 'start', pad: 'btn:6', key: 'enter' },
  { id: 'select', label: 'Select', retro: 'select', pad: 'btn:4', key: 'rshift' },
  ...dpad(['up', 'down', 'left', 'right']),
];

// Master System y Game Gear: dos botones (en el núcleo, botón 1 = RetroPad B y botón 2 = RetroPad A)
const segaMaster = (startLabel) => [
  { id: 'b1', label: 'Botón 1', retro: 'b', pad: 'btn:0', key: 'z' },
  { id: 'b2', label: 'Botón 2', retro: 'a', pad: 'btn:1', key: 'x' },
  { id: 'start', label: startLabel, retro: 'start', pad: 'btn:6', key: 'enter' },
  ...dpad(['up', 'down', 'left', 'right']),
];
const SYSTEMS = {
  n64: {
    name: 'Nintendo 64', short: 'N64', emu: 'retroarch', core: 'mupen64plus_next_libretro.dll',
    buttons: [
      { id: 'a', label: 'A', retro: 'b', pad: 'btn:0', key: 'x' },
      { id: 'b', label: 'B', retro: 'y', pad: 'btn:2', key: 'z' },
      { id: 'z', label: 'Z', retro: 'l2', pad: 'axis:+4', key: 'a' },
      { id: 'l', label: 'L', retro: 'l', pad: 'btn:9', key: 'q' },
      { id: 'r', label: 'R', retro: 'r', pad: 'btn:10', key: 'w' },
      { id: 'start', label: 'Start', retro: 'start', pad: 'btn:6', key: 'enter' },
      { id: 'su', label: 'Stick ↑', retro: 'l_y_minus', pad: 'axis:-1', key: 'up' },
      { id: 'sd', label: 'Stick ↓', retro: 'l_y_plus', pad: 'axis:+1', key: 'down' },
      { id: 'sl', label: 'Stick ←', retro: 'l_x_minus', pad: 'axis:-0', key: 'left' },
      { id: 'sr', label: 'Stick →', retro: 'l_x_plus', pad: 'axis:+0', key: 'right' },
      { id: 'cu', label: 'C ↑', retro: 'r_y_minus', pad: 'axis:-3', key: 'i' },
      { id: 'cd', label: 'C ↓', retro: 'r_y_plus', pad: 'axis:+3', key: 'k' },
      { id: 'cl', label: 'C ←', retro: 'r_x_minus', pad: 'axis:-2', key: 'j' },
      { id: 'cr', label: 'C →', retro: 'r_x_plus', pad: 'axis:+2', key: 'l' },
      ...dpad(['t', 'g', 'f', 'h']),
    ],
  },
  gba: { name: 'Game Boy Advance', short: 'GBA', emu: 'retroarch', core: 'mgba_libretro.dll', buttons: gameboy(true) },
  gb: { name: 'Game Boy', short: 'GB', emu: 'retroarch', core: 'gambatte_libretro.dll', buttons: gameboy(false) },
  gbc: { name: 'Game Boy Color', short: 'GBC', emu: 'retroarch', core: 'gambatte_libretro.dll', buttons: gameboy(false) },
  nes: {
    name: 'NES', short: 'NES', emu: 'retroarch', core: 'mesen_libretro.dll',
    buttons: [
      { id: 'a', label: 'A', retro: 'a', pad: 'btn:1', key: 'x' },
      { id: 'b', label: 'B', retro: 'b', pad: 'btn:0', key: 'z' },
      { id: 'start', label: 'Start', retro: 'start', pad: 'btn:6', key: 'enter' },
      { id: 'select', label: 'Select', retro: 'select', pad: 'btn:4', key: 'rshift' },
      ...dpad(['up', 'down', 'left', 'right']),
    ],
  },
  snes: {
    name: 'Super Nintendo', short: 'SNES', emu: 'retroarch', core: 'snes9x_libretro.dll',
    buttons: [
      { id: 'a', label: 'A', retro: 'a', pad: 'btn:1', key: 'x' },
      { id: 'b', label: 'B', retro: 'b', pad: 'btn:0', key: 'z' },
      { id: 'x', label: 'X', retro: 'x', pad: 'btn:3', key: 's' },
      { id: 'y', label: 'Y', retro: 'y', pad: 'btn:2', key: 'a' },
      { id: 'l', label: 'L', retro: 'l', pad: 'btn:9', key: 'q' },
      { id: 'r', label: 'R', retro: 'r', pad: 'btn:10', key: 'w' },
      { id: 'start', label: 'Start', retro: 'start', pad: 'btn:6', key: 'enter' },
      { id: 'select', label: 'Select', retro: 'select', pad: 'btn:4', key: 'rshift' },
      ...dpad(['up', 'down', 'left', 'right']),
    ],
  },
  sms: { name: 'Master System', short: 'SMS', emu: 'retroarch', core: 'genesis_plus_gx_libretro.dll', buttons: segaMaster('Pausa') },
  gg: { name: 'Game Gear', short: 'GG', emu: 'retroarch', core: 'genesis_plus_gx_libretro.dll', buttons: segaMaster('Start') },
  md: {
    name: 'Mega Drive', short: 'MD', emu: 'retroarch', core: 'genesis_plus_gx_libretro.dll',
    buttons: [
      { id: 'a', label: 'A', retro: 'y', pad: 'btn:2', key: 'a' },
      { id: 'b', label: 'B', retro: 'b', pad: 'btn:0', key: 's' },
      { id: 'c', label: 'C', retro: 'a', pad: 'btn:1', key: 'd' },
      { id: 'x', label: 'X (6 botones)', retro: 'l', pad: 'btn:9', key: 'q' },
      { id: 'y', label: 'Y (6 botones)', retro: 'x', pad: 'btn:3', key: 'w' },
      { id: 'z', label: 'Z (6 botones)', retro: 'r', pad: 'btn:10', key: 'e' },
      { id: 'start', label: 'Start', retro: 'start', pad: 'btn:6', key: 'enter' },
      { id: 'mode', label: 'Mode', retro: 'select', pad: 'btn:4', key: 'rshift' },
      ...dpad(['up', 'down', 'left', 'right']),
    ],
  },
  // PlayStation: mando DualShock (con sticks analógicos). Núcleo SwanStation con la BIOS europea (SCPH-5502).
  psx: {
    name: 'PlayStation', short: 'PS1', emu: 'retroarch', core: 'swanstation_libretro.dll', bios: 'scph5502.bin',
    buttons: [
      { id: 'cross', label: '✕', retro: 'b', pad: 'btn:0', key: 'x' },
      { id: 'circle', label: '○', retro: 'a', pad: 'btn:1', key: 'c' },
      { id: 'square', label: '□', retro: 'y', pad: 'btn:2', key: 'z' },
      { id: 'triangle', label: '△', retro: 'x', pad: 'btn:3', key: 's' },
      { id: 'l1', label: 'L1', retro: 'l', pad: 'btn:9', key: 'q' },
      { id: 'r1', label: 'R1', retro: 'r', pad: 'btn:10', key: 'e' },
      { id: 'l2', label: 'L2', retro: 'l2', pad: 'axis:+4', key: 'num1' },
      { id: 'r2', label: 'R2', retro: 'r2', pad: 'axis:+5', key: 'num3' },
      { id: 'start', label: 'Start', retro: 'start', pad: 'btn:6', key: 'enter' },
      { id: 'select', label: 'Select', retro: 'select', pad: 'btn:4', key: 'rshift' },
      ...dpad(['up', 'down', 'left', 'right']),
      { id: 'lu', label: 'Stick izq. ↑', retro: 'l_y_minus', pad: 'axis:-1', key: 't' },
      { id: 'ld', label: 'Stick izq. ↓', retro: 'l_y_plus', pad: 'axis:+1', key: 'g' },
      { id: 'll', label: 'Stick izq. ←', retro: 'l_x_minus', pad: 'axis:-0', key: 'f' },
      { id: 'lr', label: 'Stick izq. →', retro: 'l_x_plus', pad: 'axis:+0', key: 'h' },
      { id: 'ru', label: 'Stick der. ↑', retro: 'r_y_minus', pad: 'axis:-3', key: 'i' },
      { id: 'rd', label: 'Stick der. ↓', retro: 'r_y_plus', pad: 'axis:+3', key: 'k' },
      { id: 'rl', label: 'Stick der. ←', retro: 'r_x_minus', pad: 'axis:-2', key: 'j' },
      { id: 'rr', label: 'Stick der. →', retro: 'r_x_plus', pad: 'axis:+2', key: 'l' },
      { id: 'l3', label: 'L3', retro: 'l3', pad: 'btn:7', key: 'nul' },
      { id: 'r3', label: 'R3', retro: 'r3', pad: 'btn:8', key: 'nul' },
    ],
  },
  // MAME: los controles de siempre de MAME (Ctrl, Alt, Espacio, Mayús, Z, X; 5 moneda, 1 empezar).
  // En escritorio se escriben en su «Input (General)»; en el navegador (FBNeo) van al RetroPad como espera FBNeo.
  mame: {
    name: 'MAME', short: 'MAME', emu: 'mame',
    buttons: [
      { id: 'b1', label: 'Botón 1', retro: 'b', mame: 'P1_BUTTON1', pad: 'btn:0', key: 'ctrl' },
      { id: 'b2', label: 'Botón 2', retro: 'a', mame: 'P1_BUTTON2', pad: 'btn:1', key: 'alt' },
      { id: 'b3', label: 'Botón 3', retro: 'y', mame: 'P1_BUTTON3', pad: 'btn:2', key: 'space' },
      { id: 'b4', label: 'Botón 4', retro: 'x', mame: 'P1_BUTTON4', pad: 'btn:3', key: 'shift' },
      { id: 'b5', label: 'Botón 5', retro: 'l', mame: 'P1_BUTTON5', pad: 'btn:9', key: 'z' },
      { id: 'b6', label: 'Botón 6', retro: 'r', mame: 'P1_BUTTON6', pad: 'btn:10', key: 'x' },
      { id: 'coin', label: 'Moneda', retro: 'select', mame: 'COIN1', pad: 'btn:4', key: 'num5' },
      { id: 'start', label: 'Empezar (1 jugador)', retro: 'start', mame: 'START1', pad: 'btn:6', key: 'num1' },
      { id: 'up', label: 'Palanca ↑', retro: 'up', mame: 'P1_JOYSTICK_UP', pad: 'btn:11', key: 'up' },
      { id: 'down', label: 'Palanca ↓', retro: 'down', mame: 'P1_JOYSTICK_DOWN', pad: 'btn:12', key: 'down' },
      { id: 'left', label: 'Palanca ←', retro: 'left', mame: 'P1_JOYSTICK_LEFT', pad: 'btn:13', key: 'left' },
      { id: 'right', label: 'Palanca →', retro: 'right', mame: 'P1_JOYSTICK_RIGHT', pad: 'btn:14', key: 'right' },
    ],
  },
};
// Game Boy y Game Boy Color se configuran juntos, igual que Master System y Game Gear
const controlGroup = (sys) => (sys === 'gbc' ? 'gb' : sys === 'gg' ? 'sms' : sys);

// Todos los botones de RetroPad: lo que no se usa se deja vacío para que no choque con nada
const RETRO = ['b', 'y', 'select', 'start', 'up', 'down', 'left', 'right', 'a', 'x', 'l', 'r', 'l2', 'r2', 'l3', 'r3',
  'l_x_plus', 'l_x_minus', 'l_y_plus', 'l_y_minus', 'r_x_plus', 'r_x_minus', 'r_y_plus', 'r_y_minus'];

// Teclas que Soplo reserva para sí (atajos dentro del juego)
const RESERVED_KEYS = { f9: 'Abrir la tapa (cambiar disco)', f10: 'Siguiente disco', escape: 'Salir del juego', f1: 'Menú de RetroArch', f2: 'Guardar partida', f4: 'Cargar partida', f6: 'Ranura anterior', f7: 'Ranura siguiente', f11: 'Pantalla completa', p: 'Pausa' };

// Combina los controles por defecto, los generales y los del juego: {botón: {pad, key}}
function resolve(sys, general = {}, game = null) {
  const def = SYSTEMS[sys] ? SYSTEMS[sys].buttons : [];
  const out = {};
  for (const b of def) {
    const g = (general[controlGroup(sys)] || {})[b.id] || {};
    const p = (game && game[b.id]) || {};
    out[b.id] = { pad: p.pad || g.pad || b.pad, key: p.key || g.key || b.key };
  }
  return out;
}

// Nombre de tecla de RetroArch a partir de un KeyboardEvent.code
function keyFromCode(code) {
  if (/^Key[A-Z]$/.test(code)) return code.slice(3).toLowerCase();
  if (/^Digit\d$/.test(code)) return 'num' + code.slice(5);
  if (/^Numpad\d$/.test(code)) return 'keypad' + code.slice(6);
  if (/^F\d+$/.test(code)) return code.toLowerCase();
  const m = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'enter', NumpadEnter: 'kp_enter', Space: 'space',
    ShiftLeft: 'shift', ShiftRight: 'rshift', ControlLeft: 'ctrl', ControlRight: 'rctrl', AltLeft: 'alt', AltRight: 'ralt', Tab: 'tab',
    Backspace: 'backspace', Escape: 'escape', Minus: 'minus', Equal: 'equals', Comma: 'comma', Period: 'period', Slash: 'slash',
    Semicolon: 'semicolon', Quote: 'quote', BracketLeft: 'leftbracket', BracketRight: 'rightbracket', Backslash: 'backslash',
    Backquote: 'backquote', Insert: 'insert', Delete: 'del', Home: 'home', End: 'end', PageUp: 'pageup', PageDown: 'pagedown',
    NumpadAdd: 'add', NumpadSubtract: 'subtract', NumpadMultiply: 'multiply', NumpadDivide: 'divide', NumpadDecimal: 'kp_period' };
  return m[code] || null;
}
const KEY_LABEL = (k) => {
  if (!k || k === 'nul') return '—';
  const m = { up: '↑', down: '↓', left: '←', right: '→', enter: 'Intro', space: 'Espacio', shift: 'Mayús', rshift: 'Mayús dcha.', ctrl: 'Ctrl', rctrl: 'Ctrl dcha.', alt: 'Alt', ralt: 'Alt Gr', tab: 'Tab', backspace: 'Retroceso', escape: 'Esc', kp_enter: 'Intro (num.)' };
  if (m[k]) return m[k];
  if (/^num\d$/.test(k)) return k.slice(3);
  if (/^keypad\d$/.test(k)) return 'Num ' + k.slice(6);
  return k.length === 1 ? k.toUpperCase() : k.toUpperCase();
};

// ── MAME (escritorio): de los controles de Soplo a las secuencias de MAME ──
// Mandos por DirectInput (los ve todos): en un mando tipo Xbox A=1, B=2, X=3, Y=4, LB=5, RB=6, Back=7, Start=8.
const MAME_PAD = { 'btn:0': 'BUTTON1', 'btn:1': 'BUTTON2', 'btn:2': 'BUTTON3', 'btn:3': 'BUTTON4', 'btn:9': 'BUTTON5', 'btn:10': 'BUTTON6',
  'btn:4': 'BUTTON7', 'btn:6': 'BUTTON8', 'btn:7': 'BUTTON9', 'btn:8': 'BUTTON10', 'btn:11': 'HAT1UP', 'btn:12': 'HAT1DOWN', 'btn:13': 'HAT1LEFT', 'btn:14': 'HAT1RIGHT',
  'axis:-1': 'YAXIS_UP_SWITCH', 'axis:+1': 'YAXIS_DOWN_SWITCH', 'axis:-0': 'XAXIS_LEFT_SWITCH', 'axis:+0': 'XAXIS_RIGHT_SWITCH',
  'axis:-3': 'RYAXIS_NEG_SWITCH', 'axis:+3': 'RYAXIS_POS_SWITCH', 'axis:-2': 'RXAXIS_NEG_SWITCH', 'axis:+2': 'RXAXIS_POS_SWITCH',
  'axis:+4': 'ZAXIS_POS_SWITCH', 'axis:+5': 'ZAXIS_NEG_SWITCH' };
const MAME_KEY = { ctrl: 'LCONTROL', rctrl: 'RCONTROL', alt: 'LALT', ralt: 'RALT', shift: 'LSHIFT', rshift: 'RSHIFT', enter: 'ENTER', kp_enter: 'ENTER_PAD',
  space: 'SPACE', tab: 'TAB', backspace: 'BACKSPACE', escape: 'ESC', minus: 'MINUS', equals: 'EQUALS', comma: 'COMMA', period: 'STOP', slash: 'SLASH',
  semicolon: 'COLON', quote: 'QUOTE', leftbracket: 'OPENBRACE', rightbracket: 'CLOSEBRACE', backslash: 'BACKSLASH', backquote: 'TILDE', insert: 'INSERT',
  del: 'DEL', home: 'HOME', end: 'END', pageup: 'PGUP', pagedown: 'PGDN', add: 'PLUS_PAD', subtract: 'MINUS_PAD', multiply: 'ASTERISK', divide: 'SLASH_PAD',
  kp_period: 'DEL_PAD', up: 'UP', down: 'DOWN', left: 'LEFT', right: 'RIGHT' };
function mameKey(k) {
  if (!k || k === 'nul') return null;
  if (MAME_KEY[k]) return 'KEYCODE_' + MAME_KEY[k];
  if (/^[a-z]$/.test(k)) return 'KEYCODE_' + k.toUpperCase();
  if (/^num\d$/.test(k)) return 'KEYCODE_' + k.slice(3);
  if (/^keypad\d$/.test(k)) return 'KEYCODE_' + k.slice(6) + '_PAD';
  if (/^f\d+$/.test(k)) return 'KEYCODE_' + k.toUpperCase();
  return null;
}
// la palanca responde también al stick izquierdo, como en MAME de serie
const STICK = { P1_JOYSTICK_UP: 'YAXIS_UP_SWITCH', P1_JOYSTICK_DOWN: 'YAXIS_DOWN_SWITCH', P1_JOYSTICK_LEFT: 'XAXIS_LEFT_SWITCH', P1_JOYSTICK_RIGHT: 'XAXIS_RIGHT_SWITCH' };
function mameSeqs(binds) {
  const out = [];
  for (const b of SYSTEMS.mame.buttons) {
    const x = binds[b.id] || {};
    const parts = [mameKey(x.key)];
    if (MAME_PAD[x.pad]) parts.push('JOYCODE_1_' + MAME_PAD[x.pad]);
    if (STICK[b.mame] && 'JOYCODE_1_' + STICK[b.mame] !== parts[1]) parts.push('JOYCODE_1_' + STICK[b.mame]);
    out.push([b.mame, parts.filter(Boolean).join(' OR ') || 'NONE']);
  }
  return out;
}

module.exports = { mameSeqs, SYSTEMS, PAD, PAD_LABEL, RETRO, RESERVED_KEYS, resolve, keyFromCode, KEY_LABEL, controlGroup };
