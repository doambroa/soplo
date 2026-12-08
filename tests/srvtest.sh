B=http://127.0.0.1:8080/soplo/api.php
t(){ printf '%-58s %s\n' "$1" "$2"; }
T=$(curl -s -X POST -H 'Content-Type: application/json' -d '{"user":"soiber","pass":"prueba123"}' "$B?action=login" | python3 -c "import sys,json;d=json.load(sys.stdin);print(d.get('token',''))")
t "login devuelve token" "$([ -n "$T" ] && echo OK || echo FALLO)"
t "catálogo sin sesión → 401" "$(curl -s -o /dev/null -w %{http_code} "$B?action=catalog")"
t "catálogo con sesión → 200 (gzip)" "$(curl -s -o /dev/null -w '%{http_code} %{size_download}B' -H 'Accept-Encoding: gzip' "$B?action=catalog&t=$T")"
E=$(curl -sI "$B?action=catalog&t=$T" | grep -i etag | cut -d' ' -f2 | tr -d '\r')
t "catálogo ETag → 304" "$(curl -s -o /dev/null -w %{http_code} -H "If-None-Match: $E" "$B?action=catalog&t=$T")"
t "rom sin sesión → 401" "$(curl -s -o /dev/null -w %{http_code} "$B/rom/nes/supermariobros-0/x.nes")"
NES=$(python3 -c "import json;c=json.load(open('/tmp/srv/soplo/data/catalog.json'));g=[x for x in c['systems']['nes'] if x['id']=='supermariobros'][0];print(g['versions'][0]['id'])")
t "rom NES → 200 + tamaño" "$(curl -s -o /dev/null -w '%{http_code} %{size_download}' "$B/rom/nes/$NES/x.nes?t=$T")"
t "rom con Range → 206" "$(curl -s -o /dev/null -w '%{http_code} %{size_download}' -H 'Range: bytes=0-99' "$B/rom/nes/$NES/x.nes?t=$T")"
SN=$(python3 -c "import json;c=json.load(open('/tmp/srv/soplo/data/catalog.json'));g=[x for x in c['systems']['snes'] if x['id']=='supermarioworld'][0];print(g['versions'][0]['id'])")
rm -rf /tmp/srv/soplo/data/cache/*; S1=$(date +%s.%N)
t "SNES dentro de 7z con [!] → 200" "$(curl -s -o /dev/null -w '%{http_code} %{size_download}' "$B/rom/snes/$SN/x.smc?x=1&t=$T")"
t "  (2ª vez, desde la caché) " "$(curl -s -o /dev/null -w '%{http_code} %{time_total}s' "$B/rom/snes/$SN/x.smc?x=1&t=$T")"
PS=$(python3 -c "import json;c=json.load(open('/tmp/srv/soplo/data/catalog.json'));g=[x for x in c['systems']['psx'] if x['id']=='eltetrisunmagicodesafio'][0];print(g['versions'][0]['id'])")
t "disco PS1 → 200" "$(curl -s -o /dev/null -w '%{http_code} %{size_download}' -r 0-1023 "$B/rom/psx/$PS/Tetris%20Un%20Magico%20Desafio%2C%20El%20(Spain).chd?t=$T")"
t "disco PS1 que no es suyo → 400" "$(curl -s -o /dev/null -w %{http_code} "$B/rom/psx/$PS/..%2F..%2Fetc%2Fpasswd?t=$T")"
t "BIOS con sesión → 200" "$(curl -s -o /dev/null -w '%{http_code} %{size_download}' "$B/bios/scph5502.bin?t=$T")"
t "BIOS sin sesión → 401" "$(curl -s -o /dev/null -w %{http_code} "$B/bios/scph5502.bin")"
t "BIOS con ruta rara → 400/404" "$(curl -s -o /dev/null -w %{http_code} "$B/bios/..%2Fconfig.php?t=$T")"
t "MAME galaga → 200" "$(curl -s -o /dev/null -w '%{http_code} %{size_download}' "$B?action=rom&sys=mame&v=$(python3 -c "import json;c=json.load(open('/tmp/srv/soplo/data/catalog.json'));print([x for x in c['systems']['mame'] if x['id']=='galaga'][0]['versions'][0]['id'])")&t=$T")"
t "emulador (shaders) → 200" "$(curl -s -o /dev/null -w '%{http_code}' "$B?action=emu&name=shaders&t=$T")"
t "acción desconocida → 400" "$(curl -s -o /dev/null -w %{http_code} "$B?action=borratodo&t=$T")"
