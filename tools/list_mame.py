"""Lista los sets de MAME (zips y carpetas de CHD) con su tamaño.
Uso: python3 list_mame.py "G:/Videojuegos/Emuladores y roms/MAME/MAMEUI/ROMs" mame_roms.json"""
import os, json, sys
R, OUT = sys.argv[1], sys.argv[2]
d = {}
for f in os.listdir(R):
    p = os.path.join(R, f)
    if os.path.isdir(p): d[f + '/'] = {g: os.path.getsize(os.path.join(p, g)) for g in os.listdir(p)}
    else: d[f] = os.path.getsize(p)
json.dump(d, open(OUT, 'w'))
print(len(d), 'entradas')
