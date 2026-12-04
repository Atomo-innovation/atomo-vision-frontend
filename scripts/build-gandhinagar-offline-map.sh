#!/usr/bin/env bash
set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WORK_DIR="${RUNNER_TEMP:-/tmp}/gandhinagar-pmtiles-build"
BASEMAPS_DIR="$WORK_DIR/basemaps"
PBF="$WORK_DIR/western-zone-latest.osm.pbf"
OUTPUT="$WORK_DIR/gandhinagar.pmtiles"
BOUNDS="$ROOT/public/maps/gandhinagar.geojson"

mkdir -p "$WORK_DIR" "$ROOT/public/maps"

echo "[1/5] Downloading current Geofabrik Western Zone OSM extract..."
curl --fail --location --retry 5 --retry-all-errors \
  "https://download.geofabrik.de/asia/india/western-zone-latest.osm.pbf" \
  --output "$PBF"

echo "[2/5] Cloning Protomaps basemap builder..."
git clone --depth 1 https://github.com/protomaps/basemaps.git "$BASEMAPS_DIR"

echo "[3/5] Compiling Planetiler basemap profile..."
cd "$BASEMAPS_DIR/tiles"
mvn --batch-mode --no-transfer-progress -DskipTests package

echo "[4/5] Generating Gandhinagar vector tiles (zoom 0-16)..."
mkdir -p data/sources
cp "$PBF" data/sources/gandhinagar.osm.pbf
cp "$BOUNDS" gandhinagar.geojson
JAR="$(find target -maxdepth 1 -type f -name '*-with-deps.jar' -print -quit)"
if [[ -z "$JAR" ]]; then
  echo "Planetiler basemap JAR was not produced." >&2
  exit 1
fi
java -Xmx8g -jar "$JAR" \
  --clip=gandhinagar.geojson \
  --area=gandhinagar \
  --minzoom=0 \
  --maxzoom=16 \
  --download \
  --force

if [[ ! -s gandhinagar.pmtiles ]]; then
  echo "Planetiler did not produce gandhinagar.pmtiles." >&2
  exit 1
fi

echo "[5/5] Installing archive into frontend public assets..."
cp gandhinagar.pmtiles "$OUTPUT"
cp "$OUTPUT" "$ROOT/public/maps/gandhinagar.pmtiles"
printf 'Generated archive: %s\n' "$(du -h "$ROOT/public/maps/gandhinagar.pmtiles" | cut -f1)"
