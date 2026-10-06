#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MAP_DIR="$ROOT/public/maps"
WORK_DIR="$ROOT/.offline-map-build"
PMTILES_IMAGE="${PMTILES_IMAGE:-ghcr.io/protomaps/go-pmtiles:v1.31.2}"
MAX_ZOOM="${MAX_ZOOM:-10}"

mkdir -p "$MAP_DIR" "$WORK_DIR"
rm -f "$MAP_DIR/world-vector.pmtiles" "$MAP_DIR/world-satellite.pmtiles" "$MAP_DIR/offline-map-manifest.json"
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

echo "==> Building worldwide ROAD-FOCUSED offline map through zoom $MAX_ZOOM"
echo "    Protomaps build date: $PROTOMAPS_DATE"
echo "    Includes worldwide roads, road names and place names."
echo "    Does not use satellite imagery or camera-area extraction."

pmtiles extract \
  "https://build.protomaps.com/${PROTOMAPS_DATE}.pmtiles" \
  "$MAP_DIR/world-vector.pmtiles" \
  --maxzoom="$MAX_ZOOM"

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

echo "==> Verifying PMTiles archive"
pmtiles verify "$MAP_DIR/world-vector.pmtiles"

cat > "$MAP_DIR/offline-map-manifest.json" <<EOF
{
  "version": 1,
  "base": {
    "url": "/maps/world-vector.pmtiles",
    "maxDataZoom": $MAX_ZOOM,
    "maxZoom": $MAX_ZOOM
  },
  "details": []
}
EOF

cat > "$MAP_DIR/README.txt" <<EOF
Atomo worldwide offline road map pack.

The PMTiles archive is extracted from the worldwide Protomaps/OpenStreetMap-derived
vector dataset through z0-z$MAX_ZOOM.

The MapLibre style displays:
- highways and major roads
- secondary/tertiary roads
- local streets where available at this zoom
- road names
- city/place names
- basic land and water

No satellite imagery is included.
No camera-area bbox is used.
No live tile service is required at runtime.

Build:
  MAX_ZOOM=10 $0

This is intentionally a worldwide overview/road map. Later, camera GPS can be
added as a separate layer without changing the offline map.
EOF

rm -rf "$WORK_DIR"

echo
echo "SUCCESS: worldwide road-focused offline map pack generated."
du -sh "$MAP_DIR"/* "$MAP_DIR"/fonts 2>/dev/null || true
