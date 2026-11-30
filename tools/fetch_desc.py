"""Descripción corta de cada juego desde Wikipedia (español; si no hay, inglés). Se hace una vez."""
import json, re, sys, os, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor
CAT, OUT = sys.argv[1:3]
cat = json.load(open(CAT))
done = json.load(open(OUT)) if os.path.exists(OUT) else {}
UA = {'User-Agent': 'Soplo/1.0 (frontend personal de emuladores; github.com/doambroa)'}
def norm(s): return re.sub(r'[^a-z0-9]', '', re.sub(r'\([^)]*\)', '', s.lower().replace('&', 'and')))
SYSW = {'n64': ('Nintendo 64', 'Nintendo 64'), 'gba': ('Game Boy Advance', 'Game Boy Advance'), 'gb': ('Game Boy', 'Game Boy'), 'gbc': ('Game Boy Color', 'Game Boy Color'), 'mame': ('arcade', 'arcade')}
def q(lang, title, sysw):
    kw = 'videojuego' if lang == 'es' else 'video game'
    p = {'action': 'query', 'format': 'json', 'generator': 'search', 'gsrsearch': f'{title} {kw} {sysw}', 'gsrlimit': '5',
         'prop': 'extracts', 'exintro': '1', 'explaintext': '1', 'exsentences': '3', 'exlimit': '5', 'redirects': '1'}
    u = f'https://{lang}.wikipedia.org/w/api.php?' + urllib.parse.urlencode(p)
    for _ in range(3):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30))
        except Exception: pass
    return {}
def pick(res, title, lang):
    pages = sorted(res.get('query', {}).get('pages', {}).values(), key=lambda p: p.get('index', 99))
    t0 = title.split(' / ')[0]
    full = norm(t0); alt = norm(re.sub(r'^(The|A|An) ', '', t0))
    kw = ('videojuego', 'juego') if lang == 'es' else ('video game', 'game')
    for p in pages:
        pt = norm(p.get('title', '')); ex = p.get('extract', '') or ''
        pt2 = norm(re.sub(r'^(The|A|An|El|La|Los|Las) ', '', re.sub(r'\s*\(.*?\)', '', p.get('title', ''))))
        if (pt in (full, alt) or pt2 in (full, alt)) and any(k in ex.lower() for k in kw) and len(ex) > 60:
            return {'text': ex.strip(), 'src': f'https://{lang}.wikipedia.org/wiki/' + urllib.parse.quote(p['title'].replace(' ', '_')), 'lang': lang}
    return None
def work(j):
    key, title, sid = j
    if key in done: return key, done[key]
    sw = SYSW[sid][0]
    t0 = title.split(' / ')[0]
    r = (pick(q('es', t0, sw), title, 'es') or pick(q('es', t0, ''), title, 'es')
         or pick(q('en', t0, SYSW[sid][1]), title, 'en') or pick(q('en', t0, ''), title, 'en'))
    return key, r
jobs = [(f'{sid}/{g["id"]}', g['title'], sid) for sid, gs in cat['systems'].items() for g in gs]
print(len(jobs))
n = 0
with ThreadPoolExecutor(8) as ex:
    for key, r in ex.map(work, jobs):
        done[key] = r; n += 1
        if n % 300 == 0:
            json.dump(done, open(OUT, 'w'), ensure_ascii=False); print(n, sum(1 for v in done.values() if v), flush=True)
json.dump(done, open(OUT, 'w'), ensure_ascii=False)
print('OK', sum(1 for v in done.values() if v), 'de', len(done))
