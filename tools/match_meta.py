"""Géneros y nota de cada juego, sacados de LaunchBox Games DB (Metadata.zip, libre y sin cuenta).
Se hace una vez: es un catálogo retro y las notas ya no se mueven. La app no necesita internet para esto.
  genres  lista de géneros en español (los de Soplo, ver GEN)
  rating  nota media de la comunidad de LaunchBox, de 0 a 100   ·   votes  cuántos votos
  year / dev / players  se rellenan si el catálogo no los tenía
Uso: python3 match_meta.py catalog.json Metadata.xml Mame.xml salida.json"""
import xml.etree.ElementTree as ET, json, re, sys, collections
CAT, META, MAMEX, OUT = sys.argv[1:5]
PLAT = {'Sony Playstation': 'psx', 'Nintendo 64': 'n64', 'Nintendo Game Boy Advance': 'gba', 'Nintendo Entertainment System': 'nes', 'Super Nintendo Entertainment System': 'snes',
        'Sega Master System': 'sms', 'Sega Game Gear': 'gg', 'Sega Genesis': 'md', 'Arcade': 'mame', 'Nintendo Game Boy': 'gb', 'Nintendo Game Boy Color': 'gbc'}
GEN = {'Action': 'Acción', 'Adventure': 'Aventura', 'Shooter': 'Disparos', 'Platform': 'Plataformas', 'Puzzle': 'Puzle', 'Role-Playing': 'Rol',
       'Strategy': 'Estrategia', 'Sports': 'Deportes', 'Racing': 'Carreras', 'Fighting': 'Lucha', "Beat 'em Up": "Beat 'em up", 'Education': 'Educativo',
       'Board Game': 'Tablero', 'Construction and Management Simulation': 'Simulación', 'Life Simulation': 'Simulación', 'Flight Simulator': 'Simulación',
       'Vehicle Simulation': 'Simulación', 'Casino': 'Casino', 'Horror': 'Terror', 'Pinball': 'Pinball', 'Music': 'Música', 'Quiz': 'Preguntas',
       'Party': 'Party', 'Stealth': 'Sigilo', 'Compilation': 'Recopilatorio', 'Visual Novel': 'Novela visual'}
# MAME trae su propio género («Fighter / 2D», «Driving / Race»…): sirve cuando LaunchBox no lo tiene
MGEN = {'Shooter': 'Disparos', 'Fighter': 'Lucha', 'Sports': 'Deportes', 'Platform': 'Plataformas', 'Driving': 'Carreras', 'Maze': 'Laberinto',
        'Puzzle': 'Puzle', 'Board Game': 'Tablero', 'Quiz': 'Preguntas', 'Music': 'Música', 'Music Game': 'Música', 'Ball & Paddle': 'Habilidad',
        'Climbing': 'Plataformas', 'Gambling': 'Casino', 'Card Games': 'Casino', 'Tabletop': 'Tablero', 'Whac-A-Mole': 'Habilidad'}

games, alts = {}, collections.defaultdict(list)
for ev, el in ET.iterparse(META):
    if el.tag == 'Game':
        p = el.findtext('Platform')
        if p in PLAT:
            games[el.findtext('DatabaseID')] = dict(sys=PLAT[p], name=el.findtext('Name'), genres=el.findtext('Genres') or '',
                rating=el.findtext('CommunityRating'), votes=el.findtext('CommunityRatingCount'),
                year=(el.findtext('ReleaseYear') or (el.findtext('ReleaseDate') or '')[:4]) or None,
                dev=el.findtext('Developer'), players=el.findtext('MaxPlayers'))
        el.clear()
    elif el.tag == 'GameAlternateName':
        alts[el.findtext('DatabaseID')].append(el.findtext('AlternateName')); el.clear()
mame = {}
for ev, el in ET.iterparse(MAMEX):
    if el.tag == 'MameFile':
        mame[el.findtext('FileName')] = (el.findtext('Name'), el.findtext('Genre') or ''); el.clear()

def norm(s): return re.sub(r'[^a-z0-9]', '', re.sub(r'\b(the|a|an)\b', '', re.sub(r'\([^)]*\)|\[[^\]]*\]', '', (s or '').lower().replace('&', 'and'))))
def unarticle(s): return re.sub(r'^(.*?), (The|A|An)( - |$)', lambda m: f'{m.group(2)} {m.group(1)}{m.group(3)}', s.strip())
idx = collections.defaultdict(dict)
# los que tienen más votos ganan si dos fichas se llaman igual
for gid, g in sorted(games.items(), key=lambda kv: -int(kv[1]['votes'] or 0)):
    for n in [g['name']] + alts.get(gid, []): idx[g['sys']].setdefault(norm(n), gid)

cat = json.load(open(CAT)); stats = collections.Counter(); tot = collections.Counter()
for sid, gs in cat['systems'].items():
    look = [sid] + (['gb', 'gbc'] if sid == 'gba' else [])
    for g in gs:
        tot[sid] += 1
        names = [g['title']] + [unarticle(re.sub(r'\s*\([^)]*\)', '', v.get('name') or '')) for v in g['versions']]
        mg = ''
        if sid == 'mame':
            for v in g['versions']:
                m = mame.get(v.get('mame'))
                if m: names.insert(0, m[0]); mg = mg or m[1]
        gid = next((idx[s][norm(n)] for n in names for s in look + (['gb', 'gbc'] if sid in ('gb', 'gbc') else []) if norm(n) in idx[s]), None)
        genres = []
        if gid:
            m = games[gid]
            genres = [GEN[x.strip()] for x in m['genres'].split(';') if x.strip() in GEN]
            if m['rating'] and int(m['votes'] or 0) >= 1:
                g['rating'] = round(float(m['rating']) * 20); g['votes'] = int(m['votes'])
            for k in ('year', 'dev', 'players'):
                if not g.get(k) and m[k]: g[k] = m[k]
            stats[sid] += 1
        if not genres and mg:
            x = MGEN.get(mg.split(' / ')[0].replace('&amp;', '&'))
            if x: genres = [x]
        if g.get('demo'): genres = ['Demos'] + [x for x in genres if x != 'Recopilatorio']
        if genres: g['genres'] = list(dict.fromkeys(genres))
        elif 'genres' in g: del g['genres']
json.dump(cat, open(OUT, 'w'), ensure_ascii=False)
for s in tot: print(s, f'{stats[s]}/{tot[s]} con ficha,', sum(1 for g in cat['systems'][s] if g.get('genres')), 'con género,', sum(1 for g in cat['systems'][s] if g.get('rating') is not None), 'con nota')
print(collections.Counter(x for gs in cat['systems'].values() for g in gs for x in g.get('genres', [])).most_common())
