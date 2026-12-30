# Local Offline Demo Videos

Place your prepared detection demo media files in these folders:

- `posters/<name>.webp` — static thumbnail (`640px` wide, `< 50 KB`)
- `previews/<name>.mp4` — lightweight muted loop for the grid (`480p`, `15fps`, `8s`, `+faststart`)
- `full/<name>.mp4` — full-resolution clip for the click-to-open modal (`720p` or `1080p`, `+faststart`)

You can generate all three variants automatically from a folder of raw `.mp4` / `.mov` / `.mkv` files:

```bash
./scripts/prepare-demo-videos.sh /path/to/raw-demo-videos
```

Then update `src/features/demo/data/demo-videos.ts` if you add, rename, or remove videos.

For large video sets (>100–200 MB), prefer mounting a read-only Docker volume to `/usr/share/nginx/html/demos` instead of baking videos into the frontend image.
