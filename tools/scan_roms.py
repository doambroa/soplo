"""Lee las ROMs de cartucho: CRC (para casarlas con No-Intro) y datos de la cabecera.
Admite ROMs sueltas y comprimidas en .zip o .7z (el CRC se saca del índice del comprimido, sin descomprimir).
Uso: python3 scan_roms.py "G:/Videojuegos/Emuladores y roms" scan.json
Guarda lo ya leído: si lo cortas, la siguiente vez sigue donde lo dejó."""
import os, json, zlib, sys, zipfile, time
T0 = time.time(); LIMIT = float(os.environ.get('SCAN_LIMIT', '1e9'))   # segundos máx. por tanda

R, OUT = sys.argv[1], sys.argv[2]
db = json.load(open(OUT)) if os.path.exists(OUT) else {}
SYSTEMS = {
    'n64': ('Nintendo/64/roms', ('z64', 'v64', 'n64')),
    'gba': ('Nintendo/GBA/roms/Game Boy Advance', ('gba',)),
    'gb': ('Nintendo/GBA/roms/Game Boy', ('gb', 'sgb')),
    'gbc': ('Nintendo/GBA/roms/Game Boy Color', ('gbc',)),
    'nes': ('Nintendo/NES/roms/roms base', ('nes', 'unf', 'unif')),
    'sms': ('Sega/Master System/roms', ('sms',)),
    'gg': ('Sega/Game Gear/roms', ('gg',)),
    'md': ('Sega/Mega-Drive - Genesis/roms', ('md', 'bin', 'gen', 'smd')),
    'snes': ('Nintendo/SNES/roms', ('smc', 'sfc', 'swc', 'fig')),
}
# Sets «GoodMerged»: un 7z por juego con todas sus versiones dentro → una entrada por cada ROM de dentro
MULTI = {'snes'}
ARCHIVES = ('zip', '7z')
import re
IGNORE = re.compile(os.environ.get('SCAN_IGNORE', r'biohazard'), re.I)   # carpetas que no entran (aún a medio bajar, etc.)
ext = lambda f: f.rsplit('.', 1)[-1].lower() if '.' in f else ''

def to_z64(b, mode):
    if mode == 'v64':
        a = bytearray(b); a[0::2], a[1::2] = b[1::2], b[0::2]; return bytes(a)
    if mode == 'n64':
        a = bytearray(len(b)); a[0::4] = b[3::4]; a[1::4] = b[2::4]; a[2::4] = b[1::4]; a[3::4] = b[0::4]; return bytes(a)
    return b

def header_info(sysid, b, e):
    if sysid == 'n64':
        m = b[:4]
        mode = 'z64' if m == b'\x80\x37\x12\x40' else 'v64' if m == b'\x37\x80\x40\x12' else 'n64' if m == b'\x40\x12\x37\x80' else '?'
        b = to_z64(b, mode); e['fmt'] = mode
        e['country'] = chr(b[0x3E]) if b[0x3E] >= 32 else ''; e['rev'] = b[0x3F]; e['code'] = b[0x3B:0x3F].decode('latin1')
    elif sysid == 'gba':
        e['code'] = b[0xAC:0xB0].decode('latin1', 'replace'); e['rev'] = b[0xBC]
    elif sysid in ('gb', 'gbc') and len(b) > 0x150:
        e['rev'] = b[0x14C]; e['dest'] = b[0x14A]
    elif sysid == 'md' and len(b) > 0x200:
        e['mdreg'] = b[0x1F0:0x1F3].decode('latin1', 'replace').strip()
    e['crc'] = '%08X' % (zlib.crc32(b) & 0xffffffff)
    if sysid == 'nes' and b[:4] == b'NES\x1a':    # No-Intro cuenta el CRC sin la cabecera iNES
        e['crc2'] = '%08X' % (zlib.crc32(b[16:]) & 0xffffffff)

for sysid, (d, exts) in SYSTEMS.items():
    base = os.path.join(R, d)
    for root, _, fs in os.walk(base):
        for f in fs:
            x = ext(f)
            if x not in exts and x not in ARCHIVES: continue
            p = os.path.join(root, f); rel = os.path.relpath(p, R).replace('\\', '/')
            if IGNORE.search(rel): continue
            st = os.stat(p)
            if rel in db and db[rel]['size'] == st.st_size and db[rel]['mtime'] == int(st.st_mtime): continue
            if time.time() - T0 > LIMIT:
                json.dump(db, open(OUT, 'w')); print('PARCIAL', len(db)); sys.exit(2)
            e = {'sys': sysid, 'size': st.st_size, 'mtime': int(st.st_mtime)}
            try:
                if x in ARCHIVES:
                    # comprimido: el fichero de dentro con extensión de ROM
                    if x == 'zip':
                        with zipfile.ZipFile(p) as z:
                            ms = [i for i in z.infolist() if ext(i.filename) in exts]
                            if not ms: continue
                            m = max(ms, key=lambda i: i.file_size)
                            e.update(arc='zip', member=m.filename, usize=m.file_size, crc='%08X' % m.CRC)
                            if sysid in ('n64', 'nes', 'gba', 'md'): header_info(sysid, z.read(m.filename), e)
                    elif sysid in MULTI:
                        import py7zr
                        with py7zr.SevenZipFile(p) as z:
                            for m in z.list():
                                if m.is_directory or ext(m.filename) not in exts: continue
                                k = f'{rel}::{m.filename}'
                                db[k] = {'sys': sysid, 'size': st.st_size, 'mtime': int(st.st_mtime), 'arc': '7z', 'member': m.filename,
                                         'usize': m.uncompressed, 'crc': '%08X' % (m.crc32 or 0), 'file': rel}
                                if m.uncompressed % 1024 == 512: db[k]['copier'] = True   # cabecera de copiadora (512 bytes)
                        db[rel] = {'sys': sysid, 'size': st.st_size, 'mtime': int(st.st_mtime), 'container': True}
                        continue
                    else:
                        import py7zr
                        with py7zr.SevenZipFile(p) as z:
                            ms = [i for i in z.list() if not i.is_directory and ext(i.filename) in exts]
                            if not ms: continue
                            m = max(ms, key=lambda i: i.uncompressed)
                            e.update(arc='7z', member=m.filename, usize=m.uncompressed, crc='%08X' % (m.crc32 or 0))
                            if sysid in ('n64', 'nes', 'gba', 'md'):
                                z.reset(); data = z.read([m.filename])[m.filename].read(); header_info(sysid, data, e)
                                e['crc'] = '%08X' % (m.crc32 or zlib.crc32(data))
                else:
                    header_info(sysid, open(p, 'rb').read(), e)
            except Exception as ex:
                e['error'] = str(ex)[:120]
            db[rel] = e
    # fuera lo que ya no existe (movido, borrado) o lo que ahora se ignora
    for k in [k for k, v in db.items() if v['sys'] == sysid]:
        rel = db[k].get('file') or k
        if IGNORE.search(rel) or not os.path.exists(os.path.join(R, rel)): del db[k]
    json.dump(db, open(OUT, 'w'))
    print(sysid, sum(1 for v in db.values() if v['sys'] == sysid), flush=True)
print('ROMs leídas:', len(db))
