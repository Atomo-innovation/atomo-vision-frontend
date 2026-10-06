#!/usr/bin/env bash
set -euo pipefail

ROOT="$(pwd)"
MAP_DIR="$ROOT/public/maps"
WORK_DIR="$ROOT/.offline-map-build"
PROTOMAPS_DATE="\${PROTOMAPS_DATE:-20261005}"
VECTOR_MAX_ZOOM="\${VECTOR_MAX_ZOOM:-7}"
SATELLITE_MAX_ZOOM="\${SATELLITE_MAX_ZOOM:-6}"
MAX_BYTES=$((200 * 1024 * 1024))

mkdir -p "$MAP_DIR" "$WORK_DIR/tiles"
rm -f "$MAP_DIR/world-vector.pmtiles" "$MAP_DIR/world-satellite.pmtiles"
rm -rf "$MAP_DIR/fonts"

command -v pmtiles >/dev/null 2>&1 || { echo "pmtiles CLI is required: https://github.com/protomaps/go-pmtiles/releases"; exit 1; }
command -v curl >/dev/null 2>&1 || { echo "curl is required"; exit 1; }
command -v python3 >/dev/null 2>&1 || { echo "python3 is required"; exit 1; }

echo "==> Extracting worldwide vector map through zoom $VECTOR_MAX_ZOOM"
pmtiles extract \
  "https://build.protomaps.com/\${PROTOMAPS_DATE}.pmtiles" \
  "$MAP_DIR/world-vector.pmtiles" \
  --maxzoom="$VECTOR_MAX_ZOOM"

echo "==> Downloading local Noto Sans glyph assets"
FONT_ZIP="$WORK_DIR/basemaps-assets.zip"
curl -L --fail --silent --show-error \
  -o "$FONT_ZIP" \
  "https://github.com/protomaps/basemaps-assets/archive/refs/heads/main.zip"

python3 - "$FONT_ZIP" "$MAP_DIR/fonts" <<'PY'
import sys, zipfile
from pathlib import Path
zip_path = Path(sys.argv[1])
out = Path(sys.argv[2])
with zipfile.ZipFile(zip_path) as z:
    members = [
        n for n in z.namelist()
        if "/fonts/" in n and n.endswith(".pbf")
        and ("Noto Sans Regular/" in n or "Noto Sans Medium/" in n)
    ]
    if not members:
        raise SystemExit("No Noto Sans glyphs found")
    for name in members:
        rel = name.split("/fonts/", 1)[1]
        target = out / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        with z.open(name) as src, target.open("wb") as dst:
            dst.write(src.read())
PY

echo "==> Downloading EOxCloudless satellite tiles through zoom $SATELLITE_MAX_ZOOM"
python3 - "$WORK_DIR" "$SATELLITE_MAX_ZOOM" <<'PY'
import sys, urllib.request, concurrent.futures
from pathlib import Path
work = Path(sys.argv[1])
max_z = int(sys.argv[2])
tiles = work / "tiles"

def fetch(item):
    z, x, y = item
    out = tiles / str(z) / str(x) / f"{y}.jpg"
    out.parent.mkdir(parents=True, exist_ok=True)
    if out.exists() and out.stat().st_size > 0:
        return
    url = f"https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/{z}/{y}/{x}.jpg"
    try:
        urllib.request.urlretrieve(url, out)
    except Exception:
        try: out.unlink()
        except FileNotFoundError: pass

jobs = []
for z in range(max_z + 1):
    n = 1 << z
    for x in range(n):
        for y in range(n):
            jobs.append((z, x, y))

with concurrent.futures.ThreadPoolExecutor(max_workers=16) as pool:
    list(pool.map(fetch, jobs))
PY

echo "==> Building satellite MBTiles"
python3 - "$WORK_DIR" "$SATELLITE_MAX_ZOOM" <<'PY'
import sqlite3, sys
from pathlib import Path
work = Path(sys.argv[1])
max_z = int(sys.argv[2])
db = work / "world-satellite.mbtiles"
tiles = work / "tiles"
if db.exists(): db.unlink()

conn = sqlite3.connect(db)
conn.executescript("""
PRAGMA journal_mode=OFF;
PRAGMA synchronous=OFF;
CREATE TABLE metadata (name TEXT PRIMARY KEY, value TEXT);
CREATE TABLE tiles (zoom_level INTEGER, tile_column INTEGER, tile_row INTEGER, tile_data BLOB);
CREATE UNIQUE INDEX tile_index ON tiles (zoom_level, tile_column, tile_row);
""")
meta = {
    "name": "Atomo Worldwide Offline Satellite",
    "type": "baselayer",
    "version": "1",
    "format": "jpg",
    "minzoom": "0",
    "maxzoom": str(max_z),
    "bounds": "-180,-85.05112878,180,85.05112878",
    "center": "0,20,2",
}
conn.executemany("INSERT INTO metadata(name,value) VALUES (?,?)", meta.items())

for zdir in sorted(tiles.iterdir(), key=lambda p: int(p.name)):
    z = int(zdir.name)
    n = 1 << z
    for xdir in zdir.iterdir():
        if not xdir.is_dir(): continue
        x = int(xdir.name)
        for file in xdir.glob("*.jpg"):
            y = int(file.stem)
            if not (0 <= x < n and 0 <= y < n): continue
            data = file.read_bytes()
            if data:
                conn.execute(
                    "INSERT OR REPLACE INTO tiles VALUES (?,?,?,?)",
                    (z, x, n - 1 - y, sqlite3.Binary(data)),
                )
conn.commit()
conn.execute("VACUUM")
conn.close()
PY

echo "==> Converting satellite MBTiles to PMTiles"
pmtiles convert "$WORK_DIR/world-satellite.mbtiles" "$MAP_DIR/world-satellite.pmtiles"

echo "==> Measuring final pack"
TOTAL=$(du -sb "$MAP_DIR" | cut -f1)
echo "Offline map pack size: $TOTAL bytes ($((TOTAL / 1024 / 1024)) MiB)"
if [ "$TOTAL" -gt "$MAX_BYTES" ]; then
  echo "ERROR: map pack exceeds 200 MiB."
  exit 2
fi

cat > "$MAP_DIR/README.txt" <<'EOF'
Atomo worldwide offline GIS map pack.
world-vector.pmtiles = Protomaps/OpenStreetMap-derived vector basemap.
world-satellite.pmtiles = EOxCloudless Sentinel-2 2020 satellite imagery.
fonts/ = Local Protomaps Noto Sans glyph assets.
No live tile provider is contacted at runtime.
EOF

rm -rf "$WORK_DIR"
echo "SUCCESS: offline GIS pack is within the 200 MiB limit."
