"""Catálogo de PlayStation a partir de la carpeta de CHD (nombres de Redump).
Agrupa las ediciones de cada país en un solo juego (listas de clones de retool y nombres alternativos de LaunchBox)
y junta los discos de cada edición en una sola versión.
Uso: build_psx.py psxfiles.json redump.dat retool.json Metadata.xml catalog.json salida.json"""
import json, re, sys, collections, xml.etree.ElementTree as ET
FILES, DAT, RETOOL, META, CAT, OUT = sys.argv[1:7]
files = json.load(open(FILES))
def base(n): return re.sub(r'\s*\([^)]*\)', '', n).strip()
redump = set(re.findall(r'game \(\s*name "([^"]+)"', open(DAT, encoding='utf-8', errors='replace').read()))
redump_by = collections.defaultdict(list)
for x in redump: redump_by[base(x)].append(x)
grp = {t['searchTerm'].lower(): v['group'] for v in json.load(open(RETOOL))['variants'] for t in v['titles']}

def norm(s): return re.sub(r'[^a-z0-9]', '', re.sub(r'\([^)]*\)', '', s.lower().replace('&', 'and')))
lb, plat, alts = {}, set(), collections.defaultdict(list)
for ev, el in ET.iterparse(META):
    if el.tag == 'Game':
        if el.findtext('Platform') == 'Sony Playstation':
            i = el.findtext('DatabaseID'); plat.add(i); lb.setdefault(norm(el.findtext('Name')), i)
        el.clear()
    elif el.tag == 'GameAlternateName':
        alts[el.findtext('DatabaseID')].append(el.findtext('AlternateName')); el.clear()
for i, ns in alts.items():
    if i in plat:
        for n in ns: lb.setdefault(norm(n), i)

# ── ediciones: los discos de una misma edición van juntos ──
DISC = re.compile(r'\s*\(Disc (\d+)\)')
rel = collections.OrderedDict()
for f, size in files:
    if not f.lower().endswith('.chd'): continue
    name = f[:-4]
    m = DISC.search(name)
    key = DISC.sub('', name)
    r = rel.setdefault(key, {'discs': [], 'size': 0})
    r['discs'].append((int(m.group(1)) if m else 1, f)); r['size'] += size

# ── juegos: unión de ediciones por grupo de retool y por ficha de LaunchBox ──
parent = {}
def find(x):
    while parent.setdefault(x, x) != x: x = parent[x]
    return x
def union(a, b): parent[find(a)] = find(b)
for key in rel:
    b = base(key)
    union(key, 'g:' + grp.get(b.lower(), b))
    i = lb.get(norm(b))
    if i: union(key, 'lb:' + i)
groups = collections.defaultdict(list)
for key in rel: groups[find(key)].append(key)

def regions(name):
    first = (re.findall(r'\(([^)]*)\)', name) or [''])[0]
    out = []
    if 'Spain' in first: out.append('S')
    if re.search(r'Europe|UK|France|Germany|Italy|Netherlands|Scandinavia|Sweden|Portugal|Australia|Belgium|Austria|Switzerland|Greece|Denmark|Finland|Norway|Poland|Russia', first): out.append('EUR')
    if 'USA' in first: out.append('USA')
    if 'Japan' in first: out.append('JPN')
    return out or ['?']
def unarticle(s): return re.sub(r'^(.*?), (The|A|An|El|La|Los|Las|L\')( - |$)', lambda m: f'{m.group(2)} {m.group(1)}{m.group(3)}'.replace("L' ", "L'"), s.strip())
def slug(s): return re.sub(r'[^a-z0-9]', '', s.lower())[:40] or 'juego'
LANG = re.compile(r'^[A-Z][a-z](,[A-Z][a-z])*$')
games, used = [], set()
for keys in groups.values():
    vers = []
    for key in sorted(keys):
        r = rel[key]
        discs = [f for _, f in sorted(r['discs'])]
        parens = re.findall(r'\(([^)]*)\)', key)
        langs = next((p for p in parens[1:] if LANG.match(p)), None)
        tags = [p for p in parens[1:] if p != langs]
        rev = next((t for t in tags if t.startswith('Rev')), None)
        vr = regions(key)
        notes = []
        if 'S' in vr: notes.append('Versión española: textos (y a menudo voces) en castellano.')
        elif langs and 'Es' in langs.split(','): notes.append('Incluye castellano entre sus idiomas.')
        if len(discs) > 1: notes.append(f'{len(discs)} discos: cuando el juego pida el siguiente, cámbialo desde el menú (Back+Y o F1 → Control de discos), o con F9 / F10 en escritorio.')
        if 'EUR' in vr or 'S' in vr: notes.append('PAL (50 Hz).')
        vers.append({'file': discs[0], 'discs': discs, 'root': 'psx', 'size': r['size'], 'name': key, 'regions': vr, 'rev': rev,
                     'langs': langs, 'tags': tags, # los CHD no llevan el CRC de la imagen: los nombres son de Redump y se dan por buenos (salvo demos, betas y discos sin licencia)
                     'verified': not any(re.search(r'Unl|Beta|Proto', t) for t in tags), 'notes': notes})
    def prio(v):
        bad = not v['verified'] or any(re.search(r'Beta|Proto|Demo|Sample|Unl|Kiosk', t) for t in v['tags'])
        return (bad, 0 if 'S' in v['regions'] else 1 if 'EUR' in v['regions'] else 2 if 'USA' in v['regions'] else 3, v['name'])
    vers.sort(key=prio)
    # fuera los discos de trucos (Action Replay, Cheat Master…: sin licencia, no son juegos); las demos se quedan
    if all(any('Unl' in t for t in v['tags']) for v in vers): continue
    demo = all(any('Demo' in t for t in v['tags']) or re.search(r'\bDemos?\b|Sampler|^Station \d|PlayStation Power|Official PlayStation|PSi2|Play ?Zone|Play Fun|Next Station|Planet PSX', v['name']) for v in vers)
    title = unarticle(base(vers[0]['name']))
    gid = slug(title)
    while gid in used: gid += 'x'
    used.add(gid)
    for i, v in enumerate(vers): v['id'] = f'{gid}-{i}'
    games.append({'id': gid, 'title': title, 'versions': vers, **({'demo': True} if demo else {})})
games.sort(key=lambda g: g['title'].lower())
cat = json.load(open(CAT))
cat['systems']['psx'] = games
json.dump(cat, open(OUT, 'w'), ensure_ascii=False)
print(len(rel), 'ediciones →', len(games), 'juegos;', sum(len(v['discs']) > 1 for g in games for v in g['versions']), 'ediciones con varios discos;',
      sum(not v['verified'] for g in games for v in g['versions']), 'sin verificar')

