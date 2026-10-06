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
    members = [n for n in z.namelist() if "/fonts/" in n and n.endswith(".pbf") and ("Noto Sans Regular/" in n or "Noto Sans Medium/" in n)]
    if not members:
        raise SystemExit("No Noto Sans glyphs found")
    for name in members:
        rel = name.split("/fonts/", 1)[1]
        target = out / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        with z.open(name) as src, target.open("wb") as dst:
            dst.write(src.read())
PY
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
