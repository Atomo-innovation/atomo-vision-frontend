# Offline GIS Map Pack

The GIS Tracking page uses local MapLibre + PMTiles.

## 200 MiB target

Default compact profile:
- Worldwide vector basemap: zoom 0-7
- Worldwide satellite imagery: zoom 0-6
- Local Noto Sans glyphs
- No Google Maps tiles
- No live OpenStreetMap tile requests

Protomaps documents a worldwide zoom 0-6 extract at roughly 60 MB. Higher worldwide zoom levels grow rapidly, so this profile keeps the global pack small.

## Build with GitHub Actions

1. Open Actions.
2. Select Build offline GIS map pack.
3. Click Run workflow.
4. Keep the defaults.
5. Download the atomo-worldwide-offline-map-pack artifact.
6. Copy its maps/ contents into public/maps/ if you want the binary pack in your working tree.

The workflow fails if the complete map pack exceeds 200 MiB.

## Local build

Install the Protomaps pmtiles CLI, then run:

    PROTOMAPS_DATE=20261005 ./scripts/build-offline-map-pack.sh

Generated files:

    public/maps/
      world-vector.pmtiles
      world-satellite.pmtiles
      fonts/

EOxCloudless imagery requires visible attribution and has licensing conditions. The GIS page includes the attribution.

## Important limitation

A genuinely worldwide, offline, street/shop-level hybrid map cannot fit into 200 MiB. This compact profile is optimized for worldwide overview plus useful city/road context.

For Google-like building/shop detail, the correct future approach is regional high-zoom PMTiles only for areas where cameras exist.
