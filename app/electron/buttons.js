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
  mame: { name: 'MAME', short: 'MAME', emu: 'mame', buttons: [] },
};
// Game Boy y Game Boy Color se configuran juntos, igual que Master System y Game Gear
const controlGroup = (sys) => (sys === 'gbc' ? 'gb' : sys === 'gg' ? 'sms' : sys);

// Todos los botones de RetroPad: lo que no se usa se deja vacío para que no choque con nada
const RETRO = ['b', 'y', 'select', 'start', 'up', 'down', 'left', 'right', 'a', 'x', 'l', 'r', 'l2', 'r2', 'l3', 'r3',
  'l_x_plus', 'l_x_minus', 'l_y_plus', 'l_y_minus', 'r_x_plus', 'r_x_minus', 'r_y_plus', 'r_y_minus'];

// Teclas que Soplo reserva para sí (atajos dentro del juego)
const RESERVED_KEYS = { escape: 'Salir del juego', f1: 'Menú de RetroArch', f2: 'Guardar partida', f4: 'Cargar partida', f6: 'Ranura anterior', f7: 'Ranura siguiente', f11: 'Pantalla completa', p: 'Pausa' };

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

module.exports = { SYSTEMS, PAD, PAD_LABEL, RETRO, RESERVED_KEYS, resolve, keyFromCode, KEY_LABEL, controlGroup };
