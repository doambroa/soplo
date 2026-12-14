"""Qué recreativas funcionan en el navegador (FBNeo de EmulatorJS) y qué .zip necesita cada una.
Cruza la lista de FBNeo (su DAT) con lo que hay de verdad dentro de tus .zip de MAME (CRC de cada fichero):
un juego vale si FBNeo lo tiene, no está marcado como «preliminar» y todos sus ficheros están en su .zip,
en el de su padre o en el de su BIOS. Guarda en cada versión de MAME:
  web      True / False
  webWhy   por qué no (si no vale)
  webDeps  los .zip que hay que darle a FBNeo además del juego (padre, BIOS…)
Uso: mark_fbneo.py catalog.json fbneo.dat mame_crcs.json salida.json"""
import json, sys, collections, xml.etree.ElementTree as ET
CAT, DAT, CRCS, OUT = sys.argv[1:5]
crcs = json.load(open(CRCS))
games = {}
for ev, el in ET.iterparse(DAT):
    if el.tag == 'game':
        roms = [(r.get('name'), (r.get('crc') or '').lower()) for r in el.findall('rom') if r.get('status') != 'nodump' and r.get('crc')]
        drv = el.find('driver')
        games[el.get('name')] = dict(clone=el.get('cloneof'), romof=el.get('romof'), roms=roms, isbios=el.get('isbios') == 'yes',
                                     bad=drv is not None and drv.get('status') == 'preliminary')
        el.clear()

def chain(name):
    """el juego, su padre y la BIOS (y la BIOS del padre), sin repetir"""
    out, seen, todo = [], set(), [name]
    while todo:
        n = todo.pop(0)
        if not n or n in seen or n not in games: continue
        seen.add(n); out.append(n)
        todo += [games[n]['clone'], games[n]['romof']]
    return out

cat = json.load(open(CAT)); why = collections.Counter()
for g in cat['systems']['mame']:
    for v in g['versions']:
        s = v.get('mame')
        if s not in games: ok, reason = False, 'FBNeo no tiene este juego'
        elif games[s]['bad']: ok, reason = False, 'en FBNeo aún no funciona bien'
        else:
            zips = chain(s)
            pool = set()
            for z in zips: pool |= set((crcs.get(z) or {}).keys())
            # las BIOS traen variantes opcionales (Neo Geo: UniBIOS, MVS de cada país…): con tener el .zip de la BIOS basta
            biosroms = set(c for z in zips if games[z]['isbios'] for _, c in games[z]['roms'])
            missing = [n for n, c in games[s]['roms'] if c not in pool and c not in biosroms]
            missing += [z + '.zip' for z in zips[1:] if crcs.get(z) is None]
            ok = not missing
            reason = None if ok else f'tu .zip es de otra versión ({len(missing)} ficheros distintos de los que espera FBNeo)'
            if ok: v['webDeps'] = [z for z in zips[1:]]
        v['web'] = ok
        if ok: v.pop('webWhy', None)
        else: v['webWhy'] = reason; v.pop('webDeps', None)
        why[reason or 'funciona'] += 1
json.dump(cat, open(OUT, 'w'), ensure_ascii=False)
for k, n in why.most_common(): print(f'{n:5}  {k}')
print('juegos con alguna versión que funciona:', sum(any(v.get('web') for v in g['versions']) for g in cat['systems']['mame']), 'de', len(cat['systems']['mame']))
