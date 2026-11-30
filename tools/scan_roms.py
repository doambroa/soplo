"""Lee las ROMs de N64, GBA, GB y GBC: CRC (para casarlas con No-Intro) y datos de la cabecera.
Uso: python3 scan_roms.py "G:/Videojuegos/Emuladores y roms" scan.json
Guarda lo ya leído: si lo cortas, la siguiente vez sigue donde lo dejó."""
import os, json, zlib, sys

R, OUT = sys.argv[1], sys.argv[2]
db = json.load(open(OUT)) if os.path.exists(OUT) else {}
DIRS = {'n64': 'Nintendo/64/roms', 'gba': 'Nintendo/GBA/roms/Game Boy Advance', 'gb': 'Nintendo/GBA/roms/Game Boy', 'gbc': 'Nintendo/GBA/roms/Game Boy Color'}

def to_z64(b, mode):
    if mode == 'v64':
        a = bytearray(b); a[0::2], a[1::2] = b[1::2], b[0::2]; return bytes(a)
    if mode == 'n64':
        a = bytearray(len(b)); a[0::4] = b[3::4]; a[1::4] = b[2::4]; a[2::4] = b[1::4]; a[3::4] = b[0::4]; return bytes(a)
    return b

for sysid, d in DIRS.items():
    for root, _, fs in os.walk(os.path.join(R, d)):
        for f in fs:
            p = os.path.join(root, f); rel = os.path.relpath(p, R).replace('\\', '/')
            st = os.stat(p)
            if rel in db and db[rel]['size'] == st.st_size and db[rel]['mtime'] == int(st.st_mtime): continue
            b = open(p, 'rb').read()
            e = {'sys': sysid, 'size': st.st_size, 'mtime': int(st.st_mtime)}
            if sysid == 'n64':
                m = b[:4]
                mode = 'z64' if m == b'\x80\x37\x12\x40' else 'v64' if m == b'\x37\x80\x40\x12' else 'n64' if m == b'\x40\x12\x37\x80' else '?'
                b = to_z64(b, mode); e['fmt'] = mode
                e['country'] = chr(b[0x3E]) if b[0x3E] >= 32 else ''; e['rev'] = b[0x3F]; e['code'] = b[0x3B:0x3F].decode('latin1')
                e['intname'] = b[0x20:0x34].decode('latin1', 'replace').strip()
            elif sysid == 'gba':
                e['code'] = b[0xAC:0xB0].decode('latin1', 'replace'); e['rev'] = b[0xBC]
                e['intname'] = b[0xA0:0xAC].decode('latin1', 'replace').strip('\x00 ')
            else:
                e['intname'] = b[0x134:0x143].decode('latin1', 'replace').strip('\x00 '); e['rev'] = b[0x14C]; e['dest'] = b[0x14A]
            e['crc'] = '%08X' % (zlib.crc32(b) & 0xffffffff)
            db[rel] = e
    json.dump(db, open(OUT, 'w'))
print('ROMs leídas:', len(db))
