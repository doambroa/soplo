"""Descarga UNA vez portadas y capturas de libretro-thumbnails y las guarda en WebP pequeñas."""
import json, os, re, sys, io, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
CAT, THUMBS, OUT = sys.argv[1:4]
REPO = {'psx': 'Sony_-_PlayStation', 'n64': 'Nintendo_-_Nintendo_64', 'gba': 'Nintendo_-_Game_Boy_Advance', 'gb': 'Nintendo_-_Game_Boy', 'gbc': 'Nintendo_-_Game_Boy_Color', 'mame': 'MAME',
        'nes': 'Nintendo_-_Nintendo_Entertainment_System', 'sms': 'Sega_-_Master_System_-_Mark_III', 'gg': 'Sega_-_Game_Gear',
        'md': 'Sega_-_Mega_Drive_-_Genesis', 'snes': 'Nintendo_-_Super_Nintendo_Entertainment_System'}
def tn(name): return re.sub(r'[&*/:`<>?\\|"]', '_', name)
def norm(s):
    s = re.sub(r'\([^)]*\)|\[[^\]]*\]', '', s)
    s = re.sub(r'^(.*?), (The|A|An)( - |$)', lambda m: f'{m.group(2)} {m.group(1)}{m.group(3)}', s.strip())   # «Legend of Zelda, The - …»
    return re.sub(r'[^a-z0-9]', '', re.sub(r'\b(the|a|an)\b', '', s.lower()))
cat = json.load(open(CAT))
jobs = []
for sid, games in cat['systems'].items():
    files = [l.strip() for l in open(f'{THUMBS}/{REPO[sid]}.txt')]
    idx = {}
    for kind in ('Named_Boxarts', 'Named_Snaps'):
        exact = {f[len(kind) + 1:-4]: f for f in files if f.startswith(kind + '/') and f.endswith('.png')}
        byn = {}
        # a igualdad de título, mejor la caja europea, luego la de EE. UU., y nunca una beta o un prototipo
        rank = lambda k: (bool(re.search(r'Beta|Proto|Debug|Demo|Sample|Kiosk', k)), 0 if '(Europe' in k else 1 if '(USA' in k else 2, k)
        for k in sorted(exact, key=rank): byn.setdefault(norm(k), exact[k])
        idx[kind] = (exact, byn)
    for g in games:
        for kind, suf in (('Named_Boxarts', 'box'), ('Named_Snaps', 'snap')):
            exact, byn = idx[kind]; hit = None
            for v in g['versions']:
                hit = exact.get(tn(v['name']))
                if hit: break
            if not hit:
                for v in g['versions']:
                    hit = byn.get(norm(v['name']))
                    if hit: break
            if not hit: hit = byn.get(norm(g['title']))
            if hit: jobs.append((sid, g['id'], suf, hit))
print(len(jobs), 'imágenes')
def get(j):
    sid, gid, suf, path = j
    dst = f'{OUT}/{sid}/{gid}.{suf}.webp'
    if os.path.exists(dst): return 1
    url = f'https://raw.githubusercontent.com/libretro-thumbnails/{REPO[sid]}/master/' + urllib.parse.quote(path)
    for _ in range(3):
        try:
            data = urllib.request.urlopen(url, timeout=40).read()
            # algunos ficheros del repo son enlaces simbólicos: el contenido es la ruta a la imagen buena
            if len(data) < 400 and data.strip().lower().endswith(b'.png'):
                tgt = os.path.normpath(os.path.join(os.path.dirname(path), data.strip().decode('utf-8', 'replace'))).replace('\\', '/')
                data = urllib.request.urlopen(f'https://raw.githubusercontent.com/libretro-thumbnails/{REPO[sid]}/master/' + urllib.parse.quote(tgt), timeout=40).read()
            im = Image.open(io.BytesIO(data)).convert('RGBA')
            w = 360 if suf == 'box' else 480
            if im.width > w: im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            im.save(dst, 'WEBP', quality=80)
            return 1
        except Exception as e: err = e
    return 0
ok = 0
with ThreadPoolExecutor(8) as ex:
    for i, r in enumerate(ex.map(get, jobs)):
        ok += r
        if i % 500 == 0: print(i, ok, flush=True)
print('OK', ok, 'de', len(jobs))
