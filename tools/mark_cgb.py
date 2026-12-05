"""Marca qué juegos de Game Boy Color son exclusivos (cabecera 0x143 = 0xC0) y cuáles también van en la Game Boy (0x80).
cgb.json lo genera un vistazo a la cabecera de cada ROM: {ruta: byte 0x143}.  Uso: mark_cgb.py catalog.json cgb.json salida.json"""
import json, sys
cat, cgb = json.load(open(sys.argv[1])), json.load(open(sys.argv[2]))
n = 0
for g in cat['systems'].get('gbc', []):
    flags = [cgb.get(v['file']) for v in g['versions']]
    known = [f for f in flags if f is not None]
    g['gbcOnly'] = bool(known) and all(f == 0xC0 for f in known)
    n += g['gbcOnly']
json.dump(cat, open(sys.argv[3], 'w'), ensure_ascii=False)
print('exclusivos de GBC:', n, 'de', len(cat['systems'].get('gbc', [])))
