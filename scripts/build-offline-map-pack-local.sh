#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MAP_DIR="$ROOT/public/maps"
WORK_DIR="$ROOT/.offline-map-build"
PMTILES_IMAGE="${PMTILES_IMAGE:-ghcr.io/protomaps/go-pmtiles:v1.31.2}"
VECTOR_MAX_ZOOM="${VECTOR_MAX_ZOOM:-6}"
SATELLITE_MAX_ZOOM="${SATELLITE_MAX_ZOOM:-5}"
MAX_BYTES=$((200 * 1024 * 1024))

mkdir -p "$MAP_DIR" "$WORK_DIR/tiles"
rm -f "$MAP_DIR/world-vector.pmtiles" "$MAP_DIR/world-satellite.pmtiles"
rm -rf "$MAP_DIR/fonts"

command -v docker >/dev/null 2>&1 || { echo "Docker is required"; exit 1; }
command -v curl >/dev/null 2>&1 || { echo "curl is required"; exit 1; }
command -v python3 >/dev/null 2>&1 || { echo "python3 is required"; exit 1; }

if ! sudo docker image inspect "$PMTILES_IMAGE" >/dev/null 2>&1; then
  echo "==> Pulling PMTiles image: $PMTILES_IMAGE"
  sudo docker pull "$PMTILES_IMAGE"
fi

pmtiles() {
  sudo docker run --rm \
    -u "$(id -u):$(id -g)" \
    -v "$ROOT:$ROOT" \
    -w "$ROOT" \
    "$PMTILES_IMAGE" "$@"
}

PROTOMAPS_DATE="${PROTOMAPS_DATE:-20261005}"

echo "==> Extracting worldwide vector map through zoom $VECTOR_MAX_ZOOM"
echo "    Protomaps build date: $PROTOMAPS_DATE"
pmtiles extract \
  "https://build.protomaps.com/${PROTOMAPS_DATE}.pmtiles" \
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
import sys
import urllib.request
import concurrent.futures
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
    url = (
        "https://tiles.maps.eox.at/wmts/1.0.0/"
        f"s2cloudless-2020_3857/default/g/{z}/{y}/{x}.jpg"
    )
    try:
        urllib.request.urlretrieve(url, out)
    except Exception:
        try:
            out.unlink()
        except FileNotFoundError:
            pass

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
import sqlite3
import sys
from pathlib import Path

work = Path(sys.argv[1])
max_z = int(sys.argv[2])
db = work / "world-satellite.mbtiles"
tiles = work / "tiles"

if db.exists():
    db.unlink()

conn = sqlite3.connect(db)
conn.executescript("""
PRAGMA journal_mode=OFF;
PRAGMA synchronous=OFF;
CREATE TABLE metadata (name TEXT PRIMARY KEY, value TEXT);
CREATE TABLE tiles (
    zoom_level INTEGER,
    tile_column INTEGER,
    tile_row INTEGER,
    tile_data BLOB
);
CREATE UNIQUE INDEX tile_index
ON tiles (zoom_level, tile_column, tile_row);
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
        if not xdir.is_dir():
            continue
        x = int(xdir.name)
        for file in xdir.glob("*.jpg"):
            y = int(file.stem)
            if not (0 <= x < n and 0 <= y < n):
                continue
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

echo "==> Verifying PMTiles archives"
pmtiles verify "$MAP_DIR/world-vector.pmtiles"
pmtiles verify "$MAP_DIR/world-satellite.pmtiles"

echo "==> Measuring final pack"
TOTAL=$(du -sb "$MAP_DIR" | cut -f1)
MIB=$((TOTAL / 1024 / 1024))
echo "Offline map pack size: $TOTAL bytes ($MIB MiB)"

if [ "$TOTAL" -gt "$MAX_BYTES" ]; then
  echo "ERROR: map pack exceeds 200 MiB."
  echo "Try lower zooms, for example:"
  echo "  VECTOR_MAX_ZOOM=5 SATELLITE_MAX_ZOOM=4 $0"
  exit 2
fi

cat > "$MAP_DIR/README.txt" <<'EOF'
Atomo worldwide offline GIS map pack.

world-vector.pmtiles = Protomaps/OpenStreetMap-derived vector basemap.
world-satellite.pmtiles = EOxCloudless Sentinel-2 2020 satellite imagery.
fonts/ = Local Protomaps Noto Sans glyph assets.

The application does not need a live tile provider at runtime.
EOF

rm -rf "$WORK_DIR"
echo
echo "SUCCESS: offline GIS pack is within the 200 MiB limit."
echo "Generated files:"
du -h "$MAP_DIR"/* "$MAP_DIR"/fonts 2>/dev/null || true
