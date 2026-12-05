"""Baja los lomos de lomos.json (match_spines.py): el original se guarda en la carpeta de imágenes de cada consola,
dentro de las carpetas de ROMs, y una copia ligera en WebP va a media/ del servidor como <id>.spine.webp.
Uso: python3 fetch_spines.py lomos.json "G:/Videojuegos/Emuladores y roms" "C:/xampp/htdocs/soplo/media"
Se puede cortar (SPINE_LIMIT=segundos): la siguiente vez sigue con los que falten."""
import json, os, re, sys, time, io, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
LIST, ROMS, MEDIA = sys.argv[1:4]
LIMIT = float(os.environ.get('SPINE_LIMIT', '1e9')); T0 = time.time()
FOLDER = {'n64': 'Nintendo/64/roms/images/lomos', 'gba': 'Nintendo/GBA/roms/Game Boy Advance/imgs/lomos', 'gb': 'Nintendo/GBA/roms/Game Boy/imgs/lomos',
          'gbc': 'Nintendo/GBA/roms/Game Boy Color/imgs/lomos', 'nes': 'Nintendo/NES/roms/roms base/imgs/lomos', 'snes': 'Nintendo/SNES/roms/imgs/lomos',
          'sms': 'Sega/Master System/roms/imgs/lomos', 'gg': 'Sega/Game Gear/roms/Imgs/lomos', 'md': 'Sega/Mega-Drive - Genesis/roms/Imgs/lomos', 'mame': 'MAME/imgs/lomos',
          # la PS1 está en otro disco (I:): en el PC conectado se monta al lado de «Emuladores y roms»
          'psx': os.environ.get('PSX_LOMOS', '../PSX EUR ROMS/imgs/lomos')}
UA = {'User-Agent': 'Soplo/1.0 (https://github.com/doambroa)'}
safe = lambda s: re.sub(r'[<>:"/\\|?*]', '', s).strip().rstrip('.')
def work(it):
    if time.time() - T0 > LIMIT: return 'skip'
    web = os.path.join(MEDIA, it['sys'], it['id'] + '.spine.webp')
    if os.path.exists(web): return 'ya'
    ext = os.path.splitext(it['url'])[1] or '.jpg'
    d = os.path.join(ROMS, FOLDER[it['sys']]); os.makedirs(d, exist_ok=True)
    orig = os.path.join(d, safe(it['title']) + ext)
    try:
        data = open(orig, 'rb').read() if os.path.exists(orig) else urllib.request.urlopen(urllib.request.Request(it['url'], headers=UA), timeout=40).read()
        if not os.path.exists(orig): open(orig, 'wb').write(data)
        im = Image.open(io.BytesIO(data)).convert('RGB')
        if im.width > im.height: im = im.rotate(90, expand=True)          # algún lomo viene tumbado
        h = 320; im = im.resize((max(1, round(im.width * h / im.height)), h), Image.LANCZOS)
        os.makedirs(os.path.dirname(web), exist_ok=True); im.save(web, 'WEBP', quality=82)
        return 'ok'
    except Exception as e:
        return 'error'
items = json.load(open(LIST))
from collections import Counter
with ThreadPoolExecutor(6) as ex: c = Counter(ex.map(work, items))
print(dict(c), 'de', len(items))
