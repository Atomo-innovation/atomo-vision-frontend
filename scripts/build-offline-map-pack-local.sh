#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MAP_DIR="$ROOT/public/maps"
WORK_DIR="$ROOT/.offline-map-build"
PMTILES_IMAGE="${PMTILES_IMAGE:-ghcr.io/protomaps/go-pmtiles:v1.31.2}"
MAX_ZOOM="${MAX_ZOOM:-8}"

# India bounding box: west, south, east, north.
INDIA_BBOX="${INDIA_BBOX:-68,6,98,38}"
PROTOMAPS_DATE="${PROTOMAPS_DATE:-20261005}"

mkdir -p "$MAP_DIR" "$WORK_DIR"
rm -f "$MAP_DIR/india.pmtiles" "$MAP_DIR/world-vector.pmtiles" "$MAP_DIR/world-satellite.pmtiles"
rm -f "$MAP_DIR/offline-map-manifest.json"
rm -rf "$MAP_DIR/fonts"

command -v docker >/dev/null 2>&1 || { echo "Docker is required"; exit 1; }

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

echo "==> Building LOW-STORAGE offline India map"
echo "    Protomaps build: $PROTOMAPS_DATE"
echo "    India bbox: $INDIA_BBOX"
echo "    Maximum zoom: $MAX_ZOOM"
echo
echo "    This extracts only the India-area tile pyramid."
echo "    Leaflet will display roads, names, places, buildings and other"
echo "    vector layers available at this zoom."
echo

pmtiles extract \
  "https://build.protomaps.com/${PROTOMAPS_DATE}.pmtiles" \
  "$MAP_DIR/india.pmtiles" \
  --bbox="$INDIA_BBOX" \
  --maxzoom="$MAX_ZOOM" \
  --overfetch=0

echo
echo "==> Verifying India PMTiles"
pmtiles verify "$MAP_DIR/india.pmtiles"

cat > "$MAP_DIR/offline-map-manifest.json" <<EOF
{
  "version": 1,
  "region": "India",
  "bbox": "$INDIA_BBOX",
  "url": "/maps/india.pmtiles",
  "maxDataZoom": $MAX_ZOOM,
  "maxZoom": $MAX_ZOOM,
  "offline": true
}
EOF

cat > "$MAP_DIR/README.txt" <<EOF
Atomo offline India map.

Source:
  Protomaps OpenStreetMap-derived daily basemap: $PROTOMAPS_DATE

Region:
  India-area bounding box: $INDIA_BBOX

Zoom:
  z0-z$MAX_ZOOM

The Leaflet map renders the vector layers contained in the PMTiles archive,
including roads, road names, places, buildings and other available map detail.

This is intentionally a LOW-STORAGE country overview. Increasing MAX_ZOOM
adds substantially more street/building detail and increases storage.

Build:
  MAX_ZOOM=8 $0

For a more detailed but larger build:
  MAX_ZOOM=9 $0
  MAX_ZOOM=10 $0

No satellite imagery and no live tile server are required at runtime.
EOF

rm -rf "$WORK_DIR"

echo
echo "SUCCESS: offline India map generated."
echo
du -h "$MAP_DIR/india.pmtiles"
du -sh "$MAP_DIR"
