# Gandhinagar fully offline basemap

The GIS page reads a **local vector PMTiles archive** from `/maps/gandhinagar.pmtiles`. No external tile endpoint and no browser tile cache are used.

## Coverage

- Center: Gandhinagar, Gujarat (23.2156, 72.6369)
- Bounds: 23.105–23.326 N, 72.515–72.758 E (Gandhinagar and nearby surroundings)
- Tile zoom: 0–16
- Format: Protomaps vector PMTiles
- Source: OpenStreetMap Western Zone extract, clipped to the committed GeoJSON polygon.

## Generate the archive

The GitHub Actions workflow `.github/workflows/gandhinagar-offline-map.yml` builds the map on pushes to this feature branch and can be run manually. It downloads the Geofabrik Western Zone PBF, builds the official Protomaps Planetiler profile, clips it to `public/maps/gandhinagar.geojson`, generates `gandhinagar.pmtiles`, updates the npm lockfile, runs the frontend production build, validates the PMTiles header, and commits the generated archive to this branch.

Local prerequisites: Java 21+, Maven, Git, curl, and at least 8 GB RAM recommended.

```bash
bash scripts/build-gandhinagar-offline-map.sh
npm install
npm run build
```

The generated file must be present at `public/maps/gandhinagar.pmtiles` in the deployed frontend. The frontend must itself be served from a device/local network that remains available offline; a cloud-hosted page cannot load when the internet connection is down. Camera feeds and detection APIs still require their respective backend/network.

## Attribution

Map data © OpenStreetMap contributors, licensed under the Open Database License (ODbL). Retain visible attribution in the GIS page.
