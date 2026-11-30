"""Descripciones desde Wikipedia por lotes (mucho más rápido que buscar juego a juego).
Prueba títulos exactos —«Título (videojuego)», «Título»— de 50 en 50 y baja las entradillas de 20 en 20.
Uso: python3 fetch_desc_fast.py catalog.json desc.json
Solo rellena los juegos que aún no tienen descripción; se puede repetir sin miedo."""
import json, re, sys, os, time, urllib.request, urllib.parse, urllib.error
CAT, OUT = sys.argv[1:3]
cat = json.load(open(CAT))
done = json.load(open(OUT)) if os.path.exists(OUT) else {}
UA = {'User-Agent': 'Soplo/1.0 (frontend personal de emuladores; https://github.com/doambroa) python-urllib'}
GAME = re.compile(r'videojuego|video game|arcade|juego de|game\b', re.I)

def get(lang, params):
    body = urllib.parse.urlencode({'format': 'json', 'formatversion': '2', **params}).encode()
    for _ in range(8):
        try:
            req = urllib.request.Request(f'https://{lang}.wikipedia.org/w/api.php', data=body, headers=UA)
            return json.load(urllib.request.urlopen(req, timeout=40))
        except urllib.error.HTTPError as e:
            time.sleep(int(e.headers.get('retry-after') or 5) + 1 if e.code == 429 else 3)
        except Exception: time.sleep(3)
    return {}

def variants(title, lang):
    t0 = title.split(' / ')[0].strip()
    bases = [t0]
    if ' - ' in t0: bases.append(t0.replace(' - ', ': ', 1))
    tag = 'videojuego' if lang == 'es' else 'video game'
    out = []
    for b in bases: out += [f'{b} ({tag})', b]
    return out

def clean(ex):
    ex = re.sub(r'\s+', ' ', ex or '').strip()
    sents = re.split(r'(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡"«])', ex)
    txt = ''
    for s in sents:
        if len(txt) + len(s) > 480 and txt: break
        txt = (txt + ' ' + s).strip()
    return txt

games = [(f'{sid}/{g["id"]}', g['title']) for sid, gs in cat['systems'].items() for g in gs]
for lang in ('es', 'en'):
    todo = [(k, t) for k, t in games if not done.get(k)]
    print(lang, 'por mirar:', len(todo), flush=True)
    # 1) ¿qué títulos existen? (con redirecciones)
    cand = []
    for k, t in todo:
        for v in variants(t, lang): cand.append((k, v))
    exists = {}
    titles = sorted({v for _, v in cand})
    for i in range(0, len(titles), 50):
        chunk = titles[i:i + 50]
        r = get(lang, {'action': 'query', 'titles': '|'.join(chunk), 'redirects': '1'})
        q = r.get('query', {})
        mp = {}
        for n in q.get('normalized', []): mp[n['from']] = n['to']
        red = {x['from']: x['to'] for x in q.get('redirects', [])}
        pages = {p['title']: p for p in q.get('pages', []) if not p.get('missing') and not p.get('invalid')}
        for t in chunk:
            tt = mp.get(t, t); tt = red.get(tt, tt)
            if tt in pages: exists[t] = tt
        if i % 1000 == 0: print(' títulos', i, len(titles), flush=True)
    # 2) el primer candidato que exista, por juego
    pick = {}
    for k, v in cand:
        if k not in pick and v in exists: pick[k] = exists[v]
    # 3) entradillas
    want = sorted(set(pick.values()))
    extracts = {}
    for i in range(0, len(want), 20):
        chunk = want[i:i + 20]
        r = get(lang, {'action': 'query', 'prop': 'extracts', 'exintro': '1', 'explaintext': '1', 'exlimit': '20', 'titles': '|'.join(chunk)})
        for p in r.get('query', {}).get('pages', []): extracts[p['title']] = p.get('extract', '')
    n = 0
    for k, pt in pick.items():
        ex = extracts.get(pt, '')
        # que hable de un juego (y no sea una desambiguación)
        strict = re.compile(r'videojuego|video game', re.I)
        ok = (GAME if re.search(r'\((videojuego|video game)\)', pt) else strict).search(ex[:500])
        if len(ex) > 60 and ok and 'puede referirse a' not in ex[:200] and 'may refer to' not in ex[:200]:
            done[k] = {'text': clean(ex), 'src': f'https://{lang}.wikipedia.org/wiki/' + urllib.parse.quote(pt.replace(' ', '_')), 'lang': lang}; n += 1
    json.dump(done, open(OUT, 'w'), ensure_ascii=False)
    print(lang, 'nuevas:', n, flush=True)
print('OK', sum(1 for v in done.values() if v), 'de', len(games))
