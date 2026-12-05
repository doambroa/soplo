"""Busca en LaunchBox Games DB (Metadata.zip, libre y sin cuenta) el lomo («Box - Spine») de cada juego del catálogo.
Uso: python3 match_spines.py catalog.json Metadata.xml lomos.json"""
import xml.etree.ElementTree as ET, json, re, sys, collections
CAT, META, OUT = sys.argv[1:4]
PLAT = {'Sony Playstation': 'psx', 'Nintendo 64': 'n64', 'Nintendo Game Boy Advance': 'gba', 'Nintendo Entertainment System': 'nes', 'Super Nintendo Entertainment System': 'snes',
        'Sega Master System': 'sms', 'Sega Game Gear': 'gg', 'Sega Genesis': 'md', 'Arcade': 'mame', 'Nintendo Game Boy': 'gb', 'Nintendo Game Boy Color': 'gbc'}
# preferencia de región del lomo: España, Europa, mundial, Norteamérica, sin región, Japón
PREF = ['Spain', 'Europe', 'World', 'United Kingdom', 'North America', 'United States', None, 'Japan']
games, alts, spines = {}, collections.defaultdict(list), collections.defaultdict(list)
for ev, el in ET.iterparse(META):
    if el.tag == 'Game':
        p = el.findtext('Platform')
        if p in PLAT: games[el.findtext('DatabaseID')] = (PLAT[p], el.findtext('Name'))
        el.clear()
    elif el.tag == 'GameAlternateName':
        alts[el.findtext('DatabaseID')].append(el.findtext('AlternateName')); el.clear()
    elif el.tag == 'GameImage':
        if el.findtext('Type') == 'Box - Spine': spines[el.findtext('DatabaseID')].append((el.findtext('FileName'), el.findtext('Region')))
        el.clear()
def norm(s): return re.sub(r'[^a-z0-9]', '', re.sub(r'\b(the|a|an)\b', '', re.sub(r'\([^)]*\)|\[[^\]]*\]', '', (s or '').lower().replace('&', 'and'))))
def unarticle(s): return re.sub(r'^(.*?), (The|A|An)( - |$)', lambda m: f'{m.group(2)} {m.group(1)}{m.group(3)}', s.strip())
idx = collections.defaultdict(dict)
for gid, (sid, name) in games.items():
    if gid in spines:
        for n in [name] + alts.get(gid, []): idx[sid].setdefault(norm(n), gid)
cat = json.load(open(CAT)); out = []
for sid, gs in cat['systems'].items():
    for g in gs:
        keys = [norm(g['title'])] + [norm(unarticle(re.sub(r'\s*\([^)]*\)', '', v['name']))) for v in g['versions']]
        gid = next((idx[sid][k] for k in keys if k in idx[sid]), None)
        if not gid: continue
        best = sorted(spines[gid], key=lambda f: PREF.index(f[1]) if f[1] in PREF else len(PREF))[0]
        out.append({'sys': sid, 'id': g['id'], 'title': g['title'], 'url': 'https://images.launchbox-app.com/' + best[0], 'region': best[1]})
json.dump(out, open(OUT, 'w'), ensure_ascii=False)
print(len(out), 'lomos', collections.Counter(o['sys'] for o in out))
