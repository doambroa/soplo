// Filtros de pantalla (los shaders más conocidos). El mismo nombre sirve en escritorio (RetroArch, GLSL)
// y en el navegador (EmulatorJS), aunque allí no estén todos.
const FILTERS = [
  { id: 'crt-royale', name: 'CRT Royale', desc: 'El más fiel a una tele de tubo; pide una gráfica decente', ra: 'crt/crt-royale.glslp' },
  { id: 'crt-geom', name: 'CRT Geom', desc: 'Tubo curvo con líneas de barrido, el clásico', ra: 'crt/crt-geom.glslp', web: 'crt-geom.glslp', mame: 'crt-geom' },
  { id: 'crt-geom-deluxe', name: 'CRT Geom Deluxe', desc: 'CRT Geom con brillo y reflejos del cristal (el de MAME)', mame: 'crt-geom-deluxe', only: ['mame'] },
  { id: 'crt-lottes', name: 'CRT Lottes', desc: 'Rejilla de fósforo marcada, muy de recreativa', ra: 'crt/crt-lottes.glslp', web: 'crt-lottes' },
  { id: 'crt-guest', name: 'CRT Guest (Dr. Venom)', desc: 'Muy completo y nítido, con brillo de tubo', ra: 'crt/crt-guest-dr-venom.glslp' },
  { id: 'crt-easymode', name: 'CRT Easymode', desc: 'Suave y ligero, con líneas de barrido', ra: 'crt/crt-easymode.glslp', web: 'crt-easymode.glslp' },
  { id: 'crt-aperture', name: 'CRT Aperture', desc: 'Rejilla de apertura, como un Trinitron', ra: 'crt/crt-aperture.glslp', web: 'crt-aperture.glslp' },
  { id: 'crt-hyllian', name: 'CRT Hyllian', desc: 'Nítido, con poca curva', ra: 'crt/crt-hyllian.glslp' },
  { id: 'crt-caligari', name: 'CRT Caligari', desc: 'Puntos de fósforo que brillan', ra: 'crt/crt-caligari.glslp', web: 'crt-caligari' },
  { id: 'zfast-crt', name: 'zfast CRT', desc: 'Muy ligero: para equipos justos', ra: 'crt/zfast-crt.glslp', web: 'crt-zfast' },
  { id: 'gameboy', name: 'Game Boy (verde)', desc: 'La pantalla verdosa de la Game Boy original', ra: 'handheld/gameboy.glslp', only: ['gb'] },
  { id: 'lcd-gbc', name: 'LCD de Game Boy Color', desc: 'Rejilla de píxeles y colores de la pantalla real', ra: 'handheld/lcd-grid-v2-gbc-color.glslp', only: ['gbc', 'gb'] },
  { id: 'lcd-gba', name: 'LCD de Game Boy Advance', desc: 'Rejilla de píxeles y colores apagados de la GBA', ra: 'handheld/lcd-grid-v2-gba-color.glslp', only: ['gba'] },
  { id: 'lcd3x', name: 'LCD', desc: 'Rejilla de píxeles de pantalla portátil', ra: 'handheld/lcd3x.glslp', only: ['gba', 'gb', 'gbc', 'gg'] },
];
// los recomendados de cada consola salen primero
const RECOMMENDED = {
  nes: ['crt-royale', 'crt-geom'], snes: ['crt-royale', 'crt-guest'], md: ['crt-royale', 'crt-geom'], sms: ['crt-geom', 'crt-royale'],
  n64: ['crt-guest', 'crt-easymode'], psx: ['crt-royale', 'crt-guest'], mame: ['crt-geom-deluxe', 'crt-geom'], gb: ['gameboy', 'lcd-gbc'], gbc: ['lcd-gbc', 'lcd3x'], gba: ['lcd-gba', 'lcd3x'], gg: ['lcd3x', 'crt-geom'],
};
// en escritorio, MAME solo tiene sus cadenas bgfx (no los shaders de RetroArch)
function filtersFor(sys, web) {
  const rec = RECOMMENDED[sys] || [];
  const list = FILTERS.filter(f => (!f.only || f.only.includes(sys)) && (web ? f.web : sys === 'mame' ? f.mame : f.ra));
  return list.map(f => ({ ...f, recommended: rec.includes(f.id) }))
    .sort((a, b) => (rec.includes(a.id) ? rec.indexOf(a.id) : 99) - (rec.includes(b.id) ? rec.indexOf(b.id) : 99));
}
const byId = (id) => FILTERS.find(f => f.id === id) || null;
module.exports = { FILTERS, RECOMMENDED, filtersFor, byId };
