#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MAP_DIR="$ROOT/public/maps"
WORK_DIR="$ROOT/.offline-map-build"
PMTILES_IMAGE="${PMTILES_IMAGE:-ghcr.io/protomaps/go-pmtiles:v1.31.2}"
VECTOR_MAX_ZOOM="${VECTOR_MAX_ZOOM:-6}"
DETAIL_MIN_ZOOM="${DETAIL_MIN_ZOOM:-7}"
DETAIL_MAX_ZOOM="${DETAIL_MAX_ZOOM:-14}"
DETAIL_BBOX="${DETAIL_BBOX:-}"
DETAIL_NAME="${DETAIL_NAME:-camera-area}"
MAX_BYTES=$((200 * 1024 * 1024))

mkdir -p "$MAP_DIR" "$WORK_DIR/tiles"
rm -f "$MAP_DIR/world-vector.pmtiles" "$MAP_DIR/detail-${DETAIL_NAME}.pmtiles" "$MAP_DIR/offline-map-manifest.json"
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

DETAIL_FILE=""
if [ -n "$DETAIL_BBOX" ]; then
  echo "==> Extracting detailed offline region"
  echo "    Name: $DETAIL_NAME"
  echo "    BBOX: $DETAIL_BBOX"
  echo "    Zoom: $DETAIL_MIN_ZOOM-$DETAIL_MAX_ZOOM"

  DETAIL_FILE="$MAP_DIR/detail-${DETAIL_NAME}.pmtiles"
  pmtiles extract \
    "https://build.protomaps.com/${PROTOMAPS_DATE}.pmtiles" \
    "$DETAIL_FILE" \
    --bbox="$DETAIL_BBOX" \
    --minzoom="$DETAIL_MIN_ZOOM" \
    --maxzoom="$DETAIL_MAX_ZOOM" \
    --overfetch=0

  pmtiles verify "$DETAIL_FILE"
else
  echo "==> No DETAIL_BBOX supplied; generating worldwide-only pack."
fi

echo "==> Verifying PMTiles archives"
pmtiles verify "$MAP_DIR/world-vector.pmtiles"
if [ -n "$DETAIL_FILE" ]; then
  pmtiles verify "$DETAIL_FILE"
fi

echo "==> Writing offline map manifest"
python3 - "$MAP_DIR/offline-map-manifest.json" "$DETAIL_NAME" "$DETAIL_FILE" "$DETAIL_MIN_ZOOM" "$DETAIL_MAX_ZOOM" <<'PY'
import json
import sys
from pathlib import Path

path = Path(sys.argv[1])
name = sys.argv[2]
detail_file = sys.argv[3]
min_zoom = int(sys.argv[4])
max_zoom = int(sys.argv[5])

details = []
if detail_file:
    details.append({
        "name": name,
        "url": "/maps/detail-" + name + ".pmtiles",
        "minZoom": min_zoom,
        "maxDataZoom": max_zoom,
        "maxZoom": 18,
    })

manifest = {
    "version": 1,
    "base": {
        "url": "/maps/world-vector.pmtiles",
        "maxDataZoom": 6,
        "maxZoom": 18,
    },
    "details": details,
}
path.write_text(json.dumps(manifest, indent=2) + "\n")
PY

echo "==> Measuring final pack"
TOTAL=$(du -sb "$MAP_DIR" | cut -f1)
MIB=$((TOTAL / 1024 / 1024))
echo "Offline map pack size: $TOTAL bytes ($MIB MiB)"

if [ "$TOTAL" -gt "$MAX_BYTES" ]; then
  echo "ERROR: map pack exceeds 200 MiB."
  echo "Use a smaller DETAIL_BBOX or lower DETAIL_MAX_ZOOM."
  exit 2
fi

cat > "$MAP_DIR/README.txt" <<'EOF'
Atomo worldwide offline GIS map pack.

world-vector.pmtiles = Worldwide Protomaps/OpenStreetMap-derived vector basemap through z0-z6.
detail-*.pmtiles = Optional high-detail regional extract, normally z7-z14.
fonts/ = Local Protomaps Noto Sans glyph assets.
offline-map-manifest.json = Tells the application which local PMTiles archives to load.

No live tile service or satellite imagery is required at runtime.

To add high-detail roads/buildings without downloading the whole world at high zoom:
  DETAIL_BBOX="west,south,east,north" DETAIL_NAME="camera-area" DETAIL_MAX_ZOOM=14 $0

The build fails if the complete public/maps pack exceeds 200 MiB.
EOF

rm -rf "$WORK_DIR"
echo
echo "SUCCESS: offline GIS pack is within the 200 MiB limit."
echo "Generated files:"
du -h "$MAP_DIR"/* "$MAP_DIR"/fonts 2>/dev/null || true
