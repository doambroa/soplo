"""Descripción corta de cada juego desde Wikipedia (español; si no hay, inglés). Se hace una vez y se guarda.
Uso: python3 fetch_desc.py catalog.json desc.json [segundos]
Busca el artículo cuyo título coincide con el del juego (con o sin «(videojuego)») y guarda su entradilla.
Se puede cortar: la siguiente vez sigue con los que falten."""
import json, re, sys, os, time, urllib.request, urllib.parse, urllib.error
from concurrent.futures import ThreadPoolExecutor
CAT, OUT = sys.argv[1:3]
cat = json.load(open(CAT))
done = json.load(open(OUT)) if os.path.exists(OUT) else {}
UA = {'User-Agent': 'Soplo/1.0 (frontend personal de emuladores; https://github.com/doambroa) python-urllib'}
def norm(s): return re.sub(r'[^a-z0-9]', '', re.sub(r'\([^)]*\)', '', s.lower().replace('&', 'and')))
def strip_art(s): return re.sub(r'^(The|A|An|El|La|Los|Las) ', '', s)
GAME = re.compile(r'videojuego|video game|arcade|juego de|game\b', re.I)

def get(lang, params):
    u = f'https://{lang}.wikipedia.org/w/api.php?' + urllib.parse.urlencode({'format': 'json', **params})
    for _ in range(6):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30))
        except urllib.error.HTTPError as e:
            if e.code == 429: time.sleep(int(e.headers.get('retry-after') or 10) + 1); continue
            time.sleep(2)
        except Exception: time.sleep(2)
    return {}

def find(lang, title, sysw):
    t0 = title.split(' / ')[0]; want = {norm(t0), norm(strip_art(t0))}
    for q in (f'{t0} {sysw}', t0):
        res = get(lang, {'action': 'query', 'list': 'search', 'srsearch': q, 'srlimit': '8'})
        hits = res.get('query', {}).get('search', [])
        # preferir «Título (videojuego)» / «Título (video game)» sobre el título a secas
        best = None
        for h in hits:
            pt = h['title']; base = re.sub(r'\s*\(.*?\)\s*$', '', pt)
            if norm(base) in want or norm(strip_art(base)) in want:
                paren = re.search(r'\((.*?)\)\s*$', pt)
                score = 2 if paren and GAME.search(paren.group(1)) else 1 if not paren else 0
                if GAME.search(h.get('snippet', '')): score += 1
                if not best or score > best[0]: best = (score, pt)
        if best and best[0] > 0: return best[1]
    return None

SYSW = {'n64': 'Nintendo 64', 'gba': 'Game Boy Advance', 'gb': 'Game Boy', 'gbc': 'Game Boy Color', 'mame': 'arcade'}
LIMIT = float(sys.argv[3]) if len(sys.argv) > 3 else 1e9   # segundos como máximo (para ir por tandas)
T0 = time.time()

def extract(lang, pt):
    res = get(lang, {'action': 'query', 'prop': 'extracts', 'exintro': '1', 'explaintext': '1', 'redirects': '1', 'titles': pt})
    p = next(iter(res.get('query', {}).get('pages', {}).values()), {})
    ex = re.sub(r'\s+', ' ', p.get('extract', '') or '').strip()
    if len(ex) < 60 or not GAME.search(ex[:400]): return None
    sents = re.split(r'(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡"«])', ex)
    txt = ''
    for se in sents:
        if len(txt) + len(se) > 480 and txt: break
        txt = (txt + ' ' + se).strip()
    return {'text': txt, 'src': f'https://{lang}.wikipedia.org/wiki/' + urllib.parse.quote(p['title'].replace(' ', '_')), 'lang': lang}

def work(j):
    key, title, sid = j
    if time.time() - T0 > LIMIT: return key, 'skip'
    for lang in ('es', 'en'):
        pt = find(lang, title, SYSW[sid])
        if pt:
            r = extract(lang, pt)
            if r: return key, r
    return key, None

jobs = [(f'{sid}/{g["id"]}', g['title'], sid) for sid, gs in cat['systems'].items() for g in gs if f'{sid}/{g["id"]}' not in done]
print('por buscar:', len(jobs), flush=True)
with ThreadPoolExecutor(3) as ex:
    for i, (key, r) in enumerate(ex.map(work, jobs)):
        if r == 'skip': continue
        done[key] = r
        if i % 25 == 0: json.dump(done, open(OUT, 'w'), ensure_ascii=False)
json.dump(done, open(OUT, 'w'), ensure_ascii=False)
print('OK', sum(1 for v in done.values() if v), 'de', len(done), '· faltan', len(cat and [1 for sid, gs in cat['systems'].items() for g in gs if f'{sid}/{g["id"]}' not in done]))
