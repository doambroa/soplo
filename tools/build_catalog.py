"""Genera catalog.json a partir del escaneo de ROMs (scan.json, mame_roms.json, BIOS.ini)
y de las DAT de libretro-database (No-Intro + MAME)."""
import json, re, os, sys, xml.etree.ElementTree as ET
SCAN, MAMEROMS, BIOSINI, LRDB, OUT = sys.argv[1:6]

def parse_dat(path):
    """clrmamepro → lista de dicts {campo: valor, roms:[{name,crc,size}]}"""
    txt = open(path, encoding='utf-8', errors='replace').read()
    games = []
    for blk in re.finditer(r'\ngame \((.*?)\n\)', txt, re.S):
        b = blk.group(1); g = {'roms': []}
        for m in re.finditer(r'^\t(\w+) (?:"([^"]*)"|([^\s(][^\n]*))$', b, re.M): g.setdefault(m.group(1), m.group(2) if m.group(2) is not None else m.group(3).strip())
        for m in re.finditer(r'rom \( (.*?) \)', b):
            r = {}
            for kv in re.finditer(r'(\w+) ("[^"]*"|\S+)', m.group(1)): r[kv.group(1)] = kv.group(2).strip('"')
            g['roms'].append(r)
        games.append(g)
    return games

def meta_by_crc(sysname, field):
    p = f'{LRDB}/metadat/{"maxusers" if field == "users" else field}/{sysname}.dat'
    if not os.path.exists(p): return {}
    out = {}
    for g in parse_dat(p):
        for r in g['roms']:
            if 'crc' in r and field in g: out[r['crc'].upper()] = g[field]
    return out

REG_MAP = [('Spain', 'S'), ('Europe', 'EUR'), ('USA', 'USA'), ('Japan', 'JPN'), ('World', 'EUR'), ('Germany', 'EUR'), ('France', 'EUR'),
           ('Italy', 'EUR'), ('UK', 'EUR'), ('Australia', 'EUR'), ('Netherlands', 'EUR'), ('Sweden', 'EUR'), ('Korea', 'JPN'), ('Asia', 'JPN'), ('Brazil', 'USA'), ('Canada', 'USA')]
def regions_from_tags(name):
    tags = re.findall(r'\(([^)]*)\)', name)
    out = []
    if tags:
        for part in [p.strip() for p in tags[0].split(',')]:
            for k, v in REG_MAP:
                if part == k and v not in out: out.append(v)
    return out
SCENE = {'E': 'EUR', 'U': 'USA', 'UE': 'USA', 'S': 'S', 'J': 'JPN', 'EU': 'EUR', 'Spain': 'S', 'Europe': 'EUR', 'USA': 'USA', 'Japan': 'JPN', 'JU': 'USA',
         'FR': 'EUR', 'DE': 'EUR', 'IT': 'EUR', 'ES': 'S', 'NL': 'EUR', 'UK': 'EUR', 'PAL': 'EUR', 'JAP': 'JPN', 'JP': 'JPN', 'US': 'USA'}
def regions_from_filename(fn):
    out = []
    for t in re.findall(r'[\(\[]([^\)\]]*)[\)\]]', fn):
        t = t.strip()
        if t in ('Brazil', 'Korea', 'Asia', 'World', 'Australia', 'Germany', 'France'):
            for k, v2 in REG_MAP:
                if k == t and v2 not in out: out.append(v2)
        elif t in SCENE:
            v = SCENE[t]; out += [x for x in ([v] if t != 'UE' else ['USA', 'EUR']) if x not in out]
        elif re.fullmatch(r'[UEJWBKFGIS]{2,4}', t):          # códigos GoodTools combinados: (JUE), (UE), (EB)…
            for ch in t:
                for x in GOOD[ch]:
                    if x not in out: out.append(x)
        elif t in GOOD:
            for x in GOOD[t]:
                if x not in out: out.append(x)
    return out
GOOD = {'U': ['USA'], 'E': ['EUR'], 'J': ['JPN'], 'W': ['EUR', 'USA'], 'B': ['USA'], 'K': ['JPN'], 'F': ['EUR'], 'G': ['EUR'], 'I': ['EUR'], 'S': ['S']}
GBA_CC = {'P': 'EUR', 'X': 'EUR', 'Y': 'EUR', 'D': 'EUR', 'F': 'EUR', 'I': 'EUR', 'S': 'S', 'E': 'USA', 'J': 'JPN', 'U': 'EUR'}
N64_CC = {'P': 'EUR', 'X': 'EUR', 'Y': 'EUR', 'D': 'EUR', 'F': 'EUR', 'I': 'EUR', 'S': 'S', 'U': 'EUR', 'E': 'USA', 'J': 'JPN', 'A': 'USA'}

def base_title(nointro):
    t = re.sub(r'\s*\([^)]*\)', '', nointro).strip()
    m = re.match(r'^(.*), (The|A|An|El|La|Los|Las|Die|Le|Les)( - .*)?$', t)
    if m: t = f'{m.group(2)} {m.group(1)}{m.group(3) or ""}'
    return t
def norm(t):
    t = t.lower().replace('&', 'and')
    t = re.sub(r'\b(the|a|an)\b', ' ', t)
    return re.sub(r'[^a-z0-9]', '', t)
def rev_of(name, hdr_rev):
    m = re.search(r'\(Rev (\w+)\)', name)
    if m: return m.group(1)
    m = re.search(r'\(v(\d[\d.]*)\)', name, re.I)
    if m: return m.group(1)
    return None
def clean_filename_title(fn):
    t = os.path.splitext(fn)[0]
    t = re.sub(r'^\d{4} - ', '', t)                 # «0263 - Advance Wars»
    t = re.sub(r'\s*[\(\[][^\)\]]*[\)\]]', '', t)
    t = re.sub(r'\s*#.*$', '', t).strip(' -_.')
    return re.sub(r'\s+', ' ', t)

scan = json.load(open(SCAN))
SYSNAME = {'n64': 'Nintendo - Nintendo 64', 'gba': 'Nintendo - Game Boy Advance', 'gb': 'Nintendo - Game Boy', 'gbc': 'Nintendo - Game Boy Color',
           'nes': 'Nintendo - Nintendo Entertainment System', 'sms': 'Sega - Master System - Mark III', 'gg': 'Sega - Game Gear',
           'md': 'Sega - Mega Drive - Genesis', 'snes': 'Nintendo - Super Nintendo Entertainment System'}
# Marcas de GoodTools que no queremos: malos volcados, hacks, traducciones, arreglos, piratas, sobrevolcados…
GOOD_JUNK = re.compile(r'\[(b|h|t|T|f|o|p|x|cr|tr|hI|BF)[^\]]*\]|\((Hack|PD|Unl)\)|Hack\)', re.I)
catalog = {'version': 1, 'systems': {}}
for sid, sysname in SYSNAME.items():
    nointro = {}
    for g in parse_dat(f'{LRDB}/metadat/no-intro/{sysname}.dat'):
        for r in g['roms']:
            if 'crc' in r: nointro[r['crc'].upper()] = g
    meta = {f: meta_by_crc(sysname, f) for f in ('releaseyear', 'developer', 'publisher', 'genre', 'users')}
    # mapa título normalizado → título No-Intro (para casar ROMs no verificadas por nombre)
    known = {}
    for g in nointro.values(): known.setdefault(norm(base_title(g['name'])), base_title(g['name']))
    groups = {}
    for rel, e in scan.items():
        if e['sys'] != sid: continue
        if 'crc' not in e or e.get('container'): continue
        fn = os.path.basename(e.get('member') or rel)
        g = nointro.get(e['crc']) or nointro.get(e.get('crc2', ''))
        if g:
            name = g['name']; title = base_title(name); regs = regions_from_tags(name); verified = True
        else:
            if GOOD_JUNK.search(fn): continue                    # sin parches: fuera hacks, traducciones y malos volcados
            name = os.path.splitext(fn)[0]; verified = False
            ct = base_title(clean_filename_title(fn)); title = known.get(norm(ct), ct)
            regs = regions_from_filename(fn)
            if not regs:
                cc = (e.get('code') or '')[-1:] if sid == 'gba' else e.get('country', '') if sid == 'n64' else ''
                r = (GBA_CC if sid == 'gba' else N64_CC).get(cc)
                if r: regs = [r]
                if sid == 'md' and e.get('mdreg'):
                    regs = [x for ch, x in (('E', 'EUR'), ('U', 'USA'), ('J', 'JPN')) if ch in e['mdreg']]
            if not regs: regs = ['?']
        langs = re.findall(r'\(((?:[A-Z][a-z](?:-[A-Z][a-z])?,?)+)\)', name)
        tags = re.findall(r'\(([^)]*)\)', name)
        extra = [t for t in tags[1:] if not re.match(r'^((?:[A-Z][a-z](?:-[A-Z][a-z])?,?)+|Rev \w+|v[\d.]+)$', t)]
        v = {'file': (e.get('file') or rel).replace('\\', '/'), 'size': e['size'], 'crc': e['crc'], 'name': name, 'regions': regs,
             'rev': rev_of(name, e.get('rev')), 'langs': langs[0] if langs else None, 'tags': extra, 'verified': verified,
             'fmt': e.get('fmt')}
        if e.get('arc'): v.update(arc=e['arc'], member=e['member'], usize=e.get('usize'))
        code = e.get('code') or ''
        if sid == 'n64' and len(code) == 4 and 'kiosk' not in name.lower() and re.fullmatch(r'[A-Z0-9]{2}', code[1:3]) and code[1:3] not in ('00', 'XX', '  ') \
                and ((sid == 'n64' and code[0] in 'NCDE') or (sid == 'gba' and code[0] in 'ABUVK')):
            if 'kiosk' in name.lower(): code = ''
            mq = sid == 'n64' and (('master quest' in name.lower()) or (code[1:3] == 'ZL' and e.get('rev') == 15))
            v['cid'] = code[1:3] + ('-mq' if mq else '')
        key = norm(title)
        if e.get('file'):   # set «GoodMerged»: todo lo que va en el mismo 7z es el mismo juego (también la versión japonesa)
            key = norm(base_title(clean_filename_title(os.path.basename(e['file']))))
        if any(x['crc'] == e['crc'] for x in groups.get(key, {}).get('versions', [])): continue   # copia idéntica
        gg = groups.setdefault(key, {'title': title, 'versions': [], 'year': None, 'dev': None, 'pub': None, 'genre': None, 'players': None})
        if verified and gg['title'] != title and not any(x['verified'] for x in gg['versions']): gg['title'] = title
        gg['versions'].append(v)
        for f, k in (('releaseyear', 'year'), ('developer', 'dev'), ('publisher', 'pub'), ('genre', 'genre'), ('users', 'players')):
            if not gg[k] and meta[f].get(e['crc']): gg[k] = meta[f][e['crc']]
    # juntar grupos con el mismo id de cabecera (p. ej. Banjo-Kazooie y «Banjo to Kazooie no Daibouken»)
    owner = {}
    for key in list(groups):
        for v in groups[key]['versions']:
            c = v.get('cid')
            if not c: continue
            if c in owner and owner[c] != key and owner[c] in groups and key in groups:
                dst = groups[owner[c]]; src = groups.pop(key)
                for x in src['versions']:
                    if not any(y['crc'] == x['crc'] for y in dst['versions']): dst['versions'].append(x)
                for k2 in ('year', 'dev', 'pub', 'genre', 'players'):
                    dst[k2] = dst[k2] or src[k2]
                for x in src['versions']:
                    if x.get('cid'): owner.setdefault(x['cid'], owner[c])
                break
            owner.setdefault(c, key)
    out = []
    for key, gg in sorted(groups.items(), key=lambda kv: kv[1]['title'].lower()):
        vs = gg['versions']
        # orden de preferencia: verificada, sin etiquetas raras (Beta, Proto, Hack...), última revisión
        bad = re.compile(r'Beta|Proto|Demo|Sample|Hack|Pirate|Unl|Kiosk|Aftermarket|GameCube|Virtual Console|Switch Online', re.I)
        def score(v):
            r = v['rev']; rn = 0
            if r: rn = int(r) if r.isdigit() else (ord(r[0]) - 64 if r.isalpha() else 0)
            return (v['verified'], not any(bad.search(t) for t in v['tags']), rn)
        vs.sort(key=score, reverse=True)
        for i, v in enumerate(vs): v['id'] = f'{key}-{i}'
        # título: el de la versión europea verificada; si no, la americana; si no, la que haya
        for want in (('S',), ('EUR',), ('USA',)):
            cand = [v for v in vs if v['verified'] and any(r in want for r in v['regions'])]
            hit = next((v for v in cand if re.search(r'\((Spain|Europe|World|USA)[,)]', v['name'])), None) or (cand[0] if cand else None)
            if hit: gg['title'] = base_title(hit['name']); break
        gid = key
        out.append({'id': gid, 'title': gg['title'], 'year': gg['year'], 'dev': gg['dev'] or gg['pub'], 'genre': gg['genre'],
                    'players': gg['players'], 'versions': vs})
    catalog['systems'][sid] = out
    print(sid, len(out), 'juegos,', sum(len(g['versions']) for g in out), 'ROMs,', sum(1 for g in out for v in g['versions'] if v['verified']), 'verificadas')

# ── MAME ──
mroms = json.load(open(MAMEROMS))
desc = {}; year = {}; dev = {}
for g in parse_dat(f'{LRDB}/metadat/mame/MAME.dat'):
    for r in g['roms']:
        n = r.get('name', '')
        if n.endswith('.zip'): desc[n[:-4]] = g.get('name'); year[n[:-4]] = g.get('year'); dev[n[:-4]] = g.get('developer')
biosnames = set()
for g in parse_dat(f'{LRDB}/metadat/mame/MAME BIOS.dat'):
    for r in g['roms']:
        if r.get('name', '').endswith('.zip'): biosnames.add(r['name'][:-4])
cloneof = {}; romof = {}; status = {}; isdev = set(); players = {}; mech = set()
for ev, el in ET.iterparse(f'{LRDB}/metadat/mame/MAME 2016 XML (Arcade Only).xml'):
    if el.tag in ('machine', 'game'):
        n = el.get('name')
        if el.get('cloneof'): cloneof[n] = el.get('cloneof')
        if el.get('romof'): romof[n] = el.get('romof')
        if el.get('isbios') == 'yes': biosnames.add(n)
        if el.get('isdevice') == 'yes': isdev.add(n)
        if el.get('ismechanical') == 'yes': mech.add(n)
        d = el.find('driver'); i = el.find('input')
        if d is not None: status[n] = d.get('status')
        if i is not None: players[n] = i.get('players')
        if not desc.get(n) and el.findtext('description'): desc[n] = el.findtext('description'); year[n] = el.findtext('year'); dev[n] = el.findtext('manufacturer')
        el.clear()
# BIOS de MAMEUI 0.247: sección → juegos
bios_of = {}; sec = None
bios_desc2name = {}
for g in parse_dat(f'{LRDB}/metadat/mame/MAME BIOS.dat'):
    for r in g['roms']:
        if r.get('name', '').endswith('.zip'): bios_desc2name[g.get('name')] = r['name'][:-4]
for line in open(BIOSINI, encoding='latin1'):
    line = line.strip()
    if line.startswith('['): sec = line[1:-1]; continue
    if sec and line and sec not in ('FOLDER_SETTINGS', 'ROOT_FOLDER') and '=' not in line and ' ' not in line:
        bios_of.setdefault(line, sec)
present = {k[:-4] if k.endswith('.zip') else k.rstrip('/') for k in mroms if k.endswith('.zip') or k.endswith('/')}
present.discard('dir.txt')
def mreg(d):
    m = re.search(r'\(([^)]*)\)', d or ''); s = (m.group(1) if m else '').lower()
    if 'world' in s or 'euro' in s or 'uk' in s or 'germany' in s or 'spain' in s or 'italy' in s or 'france' in s: return 'EUR'
    if 'us' in s.split(',')[0].split(' ') or s.startswith('us') or 'america' in s: return 'USA'
    if 'japan' in s or 'jpn' in s or 'asia' in s or 'korea' in s or 'taiwan' in s or 'hong kong' in s: return 'JPN'
    return 'EUR' if not m else '?'
SKIP = re.compile(r'mahjong|mah-jong|slot|poker|pachi|medal|quiz|bingo|roulette|casino', re.I)
mgroups = {}
for n in sorted(present):
    if n in biosnames or n in isdev or n in mech: continue
    d = desc.get(n)
    if not d: d = n
    parent = cloneof.get(n, n)
    if parent not in present: parent = n
    if SKIP.search(d) or status.get(n) == 'preliminary': continue
    deps = []
    rp = romof.get(n)
    while rp and rp in present and rp not in deps: deps.append(rp); rp = romof.get(rp)
    b = bios_of.get(n)
    if b:
        bn = bios_desc2name.get(b)
        if bn and bn in present and bn not in deps: deps.append(bn)
    for k in list(deps):
        if k + '/' in mroms: pass
    files = [f'{n}.zip'] if f'{n}.zip' in mroms else []
    if n + '/' in mroms: files += [f'{n}/{f}' for f in mroms[n + '/']]
    size = sum((mroms.get(f) if '/' not in f else mroms[n + '/'][f.split('/', 1)[1]]) for f in files)
    g = mgroups.setdefault(parent, {'versions': []})
    g['versions'].append({'id': n, 'file': None, 'mame': n, 'files': files, 'deps': deps, 'size': size, 'name': d,
                          'regions': [mreg(d)], 'rev': None, 'tags': [], 'verified': True, 'parent': n == parent,
                          'status': status.get(n)})
    if n == parent: g.update(title=re.sub(r'\s*\(.*$', '', d), year=year.get(n), dev=dev.get(n), players=players.get(n))
mout = []
for p, g in mgroups.items():
    if 'title' not in g:
        v = g['versions'][0]; g.update(title=re.sub(r'\s*\(.*$', '', v['name']), year=year.get(v['mame']), dev=dev.get(v['mame']), players=players.get(v['mame']))
    g['versions'].sort(key=lambda v: (v['parent'], v['status'] == 'good', {'EUR': 2, 'USA': 1}.get(v['regions'][0], 0)), reverse=True)
    mout.append({'id': p, 'title': g['title'], 'year': g['year'], 'dev': g['dev'], 'genre': None, 'players': g['players'], 'versions': g['versions']})
mout.sort(key=lambda g: g['title'].lower())
catalog['systems']['mame'] = mout
print('mame', len(mout), 'juegos,', sum(len(g['versions']) for g in mout), 'sets')
json.dump(catalog, open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
