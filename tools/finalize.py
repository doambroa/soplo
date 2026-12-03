"""Junta catálogo + descripciones + portadas + particularidades → catalog.json definitivo (y .gz)."""
import json, sys, os, re, gzip
CAT, DESC, MEDIA, NOTES, OUT = sys.argv[1:6]
# lomos.json (match_spines.py): juegos con lomo de LaunchBox ya bajado al servidor
SPINES = {(x['sys'], x['id']) for x in json.load(open(sys.argv[6]))} if len(sys.argv) > 6 and os.path.exists(sys.argv[6]) else set()
cat = json.load(open(CAT)); desc = json.load(open(DESC)) if os.path.exists(DESC) else {}
notes = json.load(open(NOTES))
GEN = {'Platform': 'Plataformas', 'Sports': 'Deportes', 'Role-playing (RPG)': 'Rol', 'Racing': 'Carreras', 'Action': 'Acción', 'Puzzle': 'Puzle',
       'Shooter': 'Disparos', 'Adventure': 'Aventura', 'Strategy': 'Estrategia', 'Fighting': 'Lucha', 'Board': 'Tablero', 'Compilation': 'Recopilatorio',
       'Simulation': 'Simulación', "Beat'em Up": "Beat 'em up", "Shoot'em Up": "Shoot 'em up", 'Card': 'Cartas', 'Hunting and Fishing': 'Caza y pesca',
       'Gambling': 'Azar', 'Casual Game': 'Casual', 'Pinball': 'Pinball', 'Music / Dancing': 'Música y baile', 'Educational': 'Educativo', 'Quiz': 'Preguntas',
       'Sports with Animals': 'Deportes con animales', 'Various': 'Varios', 'Thinking': 'Ingenio', 'Lightgun Shooter': 'Pistola de luz'}
for sid, games in cat['systems'].items():
    for g in games:
        if g.get('genre'): g['genre'] = GEN.get(g['genre'], g['genre'])
        d = desc.get(f'{sid}/{g["id"]}')
        if d:
            # fuera los paréntesis con japonés/pronunciación que meten las entradillas de Wikipedia
            t = re.sub(r'\s*\([^()]*[\u3040-\u30ff\u4e00-\u9fff\uff00-\uffef][^()]*\)', '', d['text'])
            t = re.sub(r'\s+([,.;:])', r'\1', re.sub(r'\s{2,}', ' ', t)).strip()
            g['desc'] = {**d, 'text': t}
        m = {k: os.path.exists(f'{MEDIA}/{sid}/{g["id"]}.{k}.webp') for k in ('box', 'snap')}
        if (sid, g['id']) in SPINES: m['spine'] = True
        if any(m.values()): g['media'] = m
        for v in g['versions']:
            n = []
            if sid == 'n64' and any(r in ('EUR', 'S') for r in v['regions']) and 'USA' not in v['regions']:
                n.append('PAL (50 Hz): suele ir algo más lenta que la versión NTSC.')
            if 'S' in v['regions']: n.append('Versión española: textos en castellano.')
            elif v.get('langs') and 'Es' in v['langs'].split(','): n.append('Incluye castellano entre sus idiomas.')
            if v.get('rev'): n.append(f'Revisión {v["rev"]}: tirada posterior a la original.')
            for t in v.get('tags', []):
                if t == 'GameCube': n.append('Sacada del disco recopilatorio de GameCube.')
                elif re.search(r'Virtual Console|Switch Online', t): n.append(f'Sacada de {t}.')
            n += notes.get(v['name'], []) + notes.get('title:' + g['title'], [])
            if not v.get('verified') and sid != 'mame':
                n.append('No coincide con ningún volcado original conocido: puede llevar parches (traducción, mejoras…).')
            if sid == 'mame' and v.get('status') == 'imperfect': n.append('MAME la emula con algún fallo menor.')
            if n: v['notes'] = n
            v.pop('fmt', None)
json.dump(cat, open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
with gzip.open(OUT + '.gz', 'wb', 9) as f: f.write(open(OUT, 'rb').read())
print('ok', os.path.getsize(OUT), os.path.getsize(OUT + '.gz'))
