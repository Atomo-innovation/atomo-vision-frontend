# Fully offline Gandhinagar basemap

The GIS page reads a local vector PMTiles archive at `public/maps/gandhinagar.pmtiles`. It does not use remote tile servers and does not depend on browser caching.

## Required binary asset

A verified Gandhinagar PMTiles archive still needs to be generated and placed at that path before the map is fully operational offline. The archive must cover the displayed Gandhinagar bounds and the required zoom levels (10–17). The deployment host must support HTTP byte-range requests for PMTiles.

## Attribution

Map data © OpenStreetMap contributors, ODbL 1.0.
