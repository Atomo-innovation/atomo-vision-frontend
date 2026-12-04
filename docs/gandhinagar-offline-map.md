# Gandhinagar offline-ready GIS map

The GIS Tracking page opens centered on Gandhinagar, Gujarat and constrains map navigation to the local area. Camera GPS markers, WebRTC stream popups, number-plate search, detection markers, and optional detection paths remain connected to the existing APIs.

## Offline behavior

- The standard OpenStreetMap layer is cached at runtime by `public/map-tile-cache-sw.js`.
- Tiles are cached only when a user views them while online; there is no bulk prefetch.
- Previously viewed tiles can be displayed when the device is offline.
- Connect to the internet and browse the required streets/zoom levels before going offline.
- HOT and OpenTopoMap are optional online layers and are not included in the offline cache.
- Browser storage limits and browser cache eviction apply, so this is a device cache rather than a prepackaged guaranteed-coverage map.

Map data © OpenStreetMap contributors.
