#!/usr/bin/env bash
set -euo pipefail

if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "Error: ffmpeg is required. Install it and re-run." >&2
  exit 1
fi

INPUT_DIR="${1:-}"
OUTPUT_DIR="${2:-public/demos}"

if [[ -z "$INPUT_DIR" || ! -d "$INPUT_DIR" ]]; then
  echo "Usage: $0 <input-videos-dir> [output-dir (default: public/demos)]" >&2
  exit 1
fi

mkdir -p "$OUTPUT_DIR/posters" "$OUTPUT_DIR/previews" "$OUTPUT_DIR/full"

shopt -s nullglob nocaseglob
files=("$INPUT_DIR"/*.mp4 "$INPUT_DIR"/*.mov "$INPUT_DIR"/*.mkv "$INPUT_DIR"/*.webm)
shopt -u nocaseglob

if [[ ${#files[@]} -eq 0 ]]; then
  echo "No video files (.mp4, .mov, .mkv, .webm) found in $INPUT_DIR" >&2
  exit 1
fi

for src in "${files[@]}"; do
  base="$(basename "$src")"
  name="${base%.*}"
  echo "Processing: $base -> $name"

  # 1. Static poster thumbnail (640px wide)
  ffmpeg -y -loglevel error -i "$src" \
    -ss 00:00:01 -vframes 1 \
    -vf "scale='min(640,iw)':-1" \
    -q:v 75 \
    "$OUTPUT_DIR/posters/${name}.webp"

  # 2. Lightweight grid preview loop (480p, 15fps, 8s, muted, faststart)
  ffmpeg -y -loglevel error -i "$src" \
    -t 8 -an \
    -vf "scale='min(854,iw)':-2,fps=15" \
    -c:v libx264 -profile:v main -pix_fmt yuv420p -crf 30 -movflags +faststart \
    "$OUTPUT_DIR/previews/${name}.mp4"

  # 3. Full modal preview clip (max 720p, muted, faststart)
  ffmpeg -y -loglevel error -i "$src" \
    -an \
    -vf "scale='min(1280,iw)':-2" \
    -c:v libx264 -profile:v main -pix_fmt yuv420p -crf 24 -movflags +faststart \
    "$OUTPUT_DIR/full/${name}.mp4"
done

echo "Done! Generated assets in $OUTPUT_DIR/{posters,previews,full}"
