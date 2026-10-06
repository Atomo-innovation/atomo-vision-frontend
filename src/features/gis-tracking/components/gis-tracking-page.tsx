import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import {
  MapPin,
  Video,
  VideoOff,
  X,
  Satellite,
  Map as MapIcon,
  WifiOff,
} from 'lucide-react';
import L from 'leaflet';
import { PMTiles, leafletRasterLayer } from 'pmtiles';
import * as protomapsL from 'protomaps-leaflet';

import 'leaflet/dist/leaflet.css';

import { useAdoptedCameras } from '@/features/cameras/adopted/api/get-adopted-cameras';
import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import { StreamPlayer } from '@/features/cameras/live/components/stream-player';

const VECTOR_PM_TILES = '/maps/world-vector.pmtiles';
const SATELLITE_PM_TILES = '/maps/world-satellite.pmtiles';
const DEFAULT_CENTER: [number, number] = [0, 20];
const DEFAULT_ZOOM = 1.35;

type MapMode = 'hybrid' | 'osm';

const isValidCoordinate = (camera: AdoptedCamera) =>
  typeof camera.latitude === 'number' &&
  Number.isFinite(camera.latitude) &&
  typeof camera.longitude === 'number' &&
  Number.isFinite(camera.longitude) &&
  camera.latitude >= -90 &&
  camera.latitude <= 90 &&
  camera.longitude >= -180 &&
  camera.longitude <= 180;

const createPin = (camera: AdoptedCamera) => {
  const element = document.createElement('button');
  element.type = 'button';
  element.title = camera.name;
  element.setAttribute('aria-label', `Open ${camera.name}`);
  element.style.width = '18px';
  element.style.height = '18px';
  element.style.borderRadius = '50% 50% 50% 0';
  element.style.transform = 'rotate(-45deg)';
  element.style.background = camera.status === 'Online' ? '#16a34a' : '#64748b';
  element.style.border = '2px solid #ffffff';
  element.style.boxShadow = '0 2px 7px rgba(15, 23, 42, 0.42)';
  element.style.cursor = 'pointer';
  element.style.padding = '0';

  const center = document.createElement('span');
  center.style.position = 'absolute';
  center.style.width = '5px';
  center.style.height = '5px';
  center.style.left = '50%';
  center.style.top = '50%';
  center.style.transform = 'translate(-50%, -50%) rotate(45deg)';
  center.style.borderRadius = '50%';
  center.style.background = '#ffffff';
  element.appendChild(center);

  return element;
};

const buildMapStyle = (mode: MapMode): maplibregl.StyleSpecification => ({
  version: 8,
  name: mode === 'hybrid' ? 'Atomo Offline Satellite Hybrid' : 'Atomo Offline OpenStreetMap',
  glyphs: '/maps/fonts/{fontstack}/{range}.pbf',
  sources: {
    satellite: {
      type: 'raster',
      url: `pmtiles://${SATELLITE_PM_TILES}`,
      tileSize: 256,
      maxzoom: 13,
      attribution: 'Satellite: EOxCloudless / Copernicus Sentinel-2',
    },
    protomaps: {
      type: 'vector',
      url: `pmtiles://${VECTOR_PM_TILES}`,
      maxzoom: 15,
      attribution: '© OpenStreetMap contributors',
    },
  },
  layers: [
    {
      id: 'background',
      type: 'background',
      paint: { 'background-color': mode === 'hybrid' ? '#dce7d5' : '#edf2f7' },
    },
    ...(mode === 'hybrid'
      ? [{
          id: 'satellite',
          type: 'raster' as const,
          source: 'satellite',
          paint: { 'raster-opacity': 1, 'raster-resampling': 'linear' as const },
        }]
      : []),
    {
      id: 'earth',
      type: 'fill',
      source: 'protomaps',
      'source-layer': 'earth',
      paint: {
        'fill-color': mode === 'hybrid' ? '#000000' : '#e9edf0',
        'fill-opacity': mode === 'hybrid' ? 0.08 : 1,
      },
    },
    {
      id: 'water',
      type: 'fill',
      source: 'protomaps',
      'source-layer': 'water',
      paint: {
        'fill-color': mode === 'hybrid' ? '#78b7d8' : '#b9d9e9',
        'fill-opacity': mode === 'hybrid' ? 0.78 : 1,
      },
    },
    {
      id: 'landuse',
      type: 'fill',
      source: 'protomaps',
      'source-layer': 'landuse',
      paint: {
        'fill-color': mode === 'hybrid' ? '#5b7f3b' : '#dfe8d8',
        'fill-opacity': mode === 'hybrid' ? 0.18 : 0.75,
      },
    },
    {
      id: 'roads-major',
      type: 'line',
      source: 'protomaps',
      'source-layer': 'roads',
      paint: {
        'line-color': mode === 'hybrid' ? '#f6c35b' : '#e0a33a',
        'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.5, 10, 1.5, 15, 5],
        'line-opacity': mode === 'hybrid' ? 0.95 : 0.9,
      },
    },
    {
      id: 'roads-local',
      type: 'line',
      source: 'protomaps',
      'source-layer': 'roads',
      paint: {
        'line-color': mode === 'hybrid' ? '#f7f7f5' : '#ffffff',
        'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.35, 13, 1.1, 16, 4],
        'line-opacity': mode === 'hybrid' ? 0.9 : 1,
      },
    },
    {
      id: 'road-labels',
      type: 'symbol',
      source: 'protomaps',
      'source-layer': 'roads',
      minzoom: 10,
      layout: {
        'text-field': ['coalesce', ['get', 'name'], ['get', 'name:en'], ''],
        'text-size': ['interpolate', ['linear'], ['zoom'], 10, 9, 14, 12, 17, 14],
        'symbol-placement': 'line',
        'text-font': ['Noto Sans Regular'],
        'text-max-angle': 45,
        'text-padding': 2,
      },
      paint: {
        'text-color': mode === 'hybrid' ? '#ffffff' : '#334155',
        'text-halo-color': mode === 'hybrid' ? 'rgba(0,0,0,0.65)' : '#ffffff',
        'text-halo-width': 1.5,
      },
    },
    {
      id: 'place-labels',
      type: 'symbol',
      source: 'protomaps',
      'source-layer': 'places',
      layout: {
        'text-field': ['coalesce', ['get', 'name'], ['get', 'name:en'], ''],
        'text-size': ['interpolate', ['linear'], ['zoom'], 3, 10, 8, 13, 13, 16],
        'text-font': ['Noto Sans Regular'],
      },
      paint: {
        'text-color': mode === 'hybrid' ? '#ffffff' : '#1e293b',
        'text-halo-color': mode === 'hybrid' ? 'rgba(0,0,0,0.7)' : '#ffffff',
        'text-halo-width': 1.8,
      },
    },
    {
      id: 'poi-labels',
      type: 'symbol',
      source: 'protomaps',
      'source-layer': 'pois',
      minzoom: 13,
      layout: {
        'text-field': ['coalesce', ['get', 'name'], ['get', 'name:en'], ''],
        'text-size': ['interpolate', ['linear'], ['zoom'], 13, 9, 16, 12],
        'text-font': ['Noto Sans Regular'],
        'text-offset': [0, 0.8],
        'text-anchor': 'top',
      },
      paint: {
        'text-color': mode === 'hybrid' ? '#ffffff' : '#334155',
        'text-halo-color': mode === 'hybrid' ? 'rgba(0,0,0,0.75)' : '#ffffff',
        'text-halo-width': 1.5,
      },
    },
  ],
});

const CameraPopup = ({
  camera,
  onClose,
}: {
  camera: AdoptedCamera;
  onClose: () => void;
}) => (
  <div className="w-[360px] max-w-[calc(100vw-48px)] overflow-hidden rounded-xl bg-white">
    <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-slate-900">{camera.name}</p>
        <p className="mt-0.5 truncate text-xs text-slate-500">
          {camera.location || camera.room || 'Location not specified'}
        </p>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        aria-label="Close camera preview"
      >
        <X className="size-4" />
      </button>
    </div>
    <div className="bg-slate-950">
      <StreamPlayer
        camera={camera}
        showControls={false}
        showTelemetry={false}
        showTelemetryHUD={false}
        showTopHud={false}
        showAiOverlay={false}
        enablePTZ={false}
        autoPlay
        muted
        aspectRatio="video"
        className="aspect-video w-full"
      />
    </div>
    <div className="grid grid-cols-2 gap-2 p-3 text-[11px] text-slate-500">
      <span>Latitude: {camera.latitude?.toFixed(6)}</span>
      <span>Longitude: {camera.longitude?.toFixed(6)}</span>
    </div>
  </div>
);

export const GisTrackingPage = () => {
  const camerasQuery = useAdoptedCameras({ queryConfig: { enabled: true } });
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const popupRootRef = useRef<Root | null>(null);
  const [mapMode, setMapMode] = useState<MapMode>('hybrid');
  const [mapDataError, setMapDataError] = useState(false);

  const cameras = useMemo(() => camerasQuery.data ?? [], [camerasQuery.data]);
  const mappedCameras = useMemo(() => cameras.filter(isValidCoordinate), [cameras]);

  const focusCenter = useMemo<[number, number]>(() => {
    if (mappedCameras.length === 1) {
      return [mappedCameras[0].longitude as number, mappedCameras[0].latitude as number];
    }
    if (mappedCameras.length > 1) {
      return [
        mappedCameras.reduce((sum, camera) => sum + (camera.longitude as number), 0) /
          mappedCameras.length,
        mappedCameras.reduce((sum, camera) => sum + (camera.latitude as number), 0) /
          mappedCameras.length,
      ];
    }
    return DEFAULT_CENTER;
  }, [mappedCameras]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const protocol = new Protocol();
    maplibregl.addProtocol('pmtiles', protocol.tile);

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: buildMapStyle(mapMode),
      center: focusCenter,
      zoom: mappedCameras.length === 1 ? 15 : DEFAULT_ZOOM,
      maxZoom: 19,
      minZoom: 1,
      attributionControl: { compact: true },
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-left');
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');

    map.on('error', (event) => {
      const message = event.error?.message ?? '';
      if (
        message.includes('world-vector.pmtiles') ||
        message.includes('world-satellite.pmtiles') ||
        message.includes('glyphs')
      ) {
        setMapDataError(true);
      }
    });

    mapRef.current = map;

    return () => {
      popupRootRef.current?.unmount();
      popupRootRef.current = null;
      popupRef.current?.remove();
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      map.remove();
      maplibregl.removeProtocol('pmtiles');
      mapRef.current = null;
    };
    // Map instance intentionally created once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    map.setStyle(buildMapStyle(mapMode));
    map.once('styledata', () => {
      if (mappedCameras.length === 1) {
        map.flyTo({ center: focusCenter, zoom: 16, duration: 900 });
      } else if (mappedCameras.length > 1) {
        const bounds = new maplibregl.LngLatBounds();
        mappedCameras.forEach((camera) => {
          bounds.extend([camera.longitude as number, camera.latitude as number]);
        });
        map.fitBounds(bounds, { padding: 90, maxZoom: 15, duration: 900 });
      } else {
        map.flyTo({ center: DEFAULT_CENTER, zoom: DEFAULT_ZOOM, duration: 700 });
      }
    });
  }, [focusCenter, mapMode, mappedCameras]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = [];
    popupRootRef.current?.unmount();
    popupRootRef.current = null;
    popupRef.current?.remove();
    popupRef.current = null;

    mappedCameras.forEach((camera) => {
      const element = createPin(camera);

      element.addEventListener('click', () => {
        popupRootRef.current?.unmount();
        popupRootRef.current = null;
        popupRef.current?.remove();

        const rootElement = document.createElement('div');
        rootElement.className = 'atomo-gis-popup-root';

        const popup = new maplibregl.Popup({
          offset: 14,
          maxWidth: 'none',
          closeButton: false,
          closeOnClick: false,
          className: 'atomo-gis-camera-popup',
        })
          .setLngLat([camera.longitude as number, camera.latitude as number])
          .setDOMContent(rootElement)
          .addTo(map);

        const reactRoot = createRoot(rootElement);
        popupRootRef.current = reactRoot;
        popupRef.current = popup;

        reactRoot.render(
          <CameraPopup
            camera={camera}
            onClose={() => {
              reactRoot.unmount();
              if (popupRef.current === popup) {
                popupRef.current = null;
                popupRootRef.current = null;
              }
              popup.remove();
            }}
          />,
        );
      });

      const marker = new maplibregl.Marker({ element, anchor: 'bottom' })
        .setLngLat([camera.longitude as number, camera.latitude as number])
        .addTo(map);

      markersRef.current.push(marker);
    });
  }, [mappedCameras]);

  const unmappedCount = cameras.length - mappedCameras.length;

  return (
    <div className="flex h-full min-h-[calc(100vh-2rem)] flex-col gap-5 p-4 text-slate-900 sm:p-6 lg:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <MapPin className="size-5 text-emerald-600" aria-hidden="true" />
            <h1 className="text-xl font-bold tracking-tight">GIS Tracking</h1>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Worldwide offline camera tracking with satellite imagery, roads and place labels.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 shadow-sm">
            <Video className="size-3.5 text-emerald-600" />
            {mappedCameras.length} mapped
          </span>
          {unmappedCount > 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-slate-500 shadow-sm">
              <VideoOff className="size-3.5" />
              {unmappedCount} without GPS
            </span>
          ) : null}
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-emerald-700">
            100% local map data
          </span>
        </div>
      </header>

      <section className="relative min-h-[620px] flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-sm">
        {camerasQuery.isLoading ? (
          <div className="flex h-[620px] items-center justify-center text-sm text-slate-500">
            Loading cameras…
          </div>
        ) : camerasQuery.isError ? (
          <div className="flex h-[620px] flex-col items-center justify-center gap-2 text-center">
            <MapPin className="size-8 text-slate-300" />
            <p className="text-sm font-semibold text-slate-700">Could not load cameras</p>
            <p className="text-xs text-slate-500">Refresh the page and try again.</p>
          </div>
        ) : (
          <div ref={mapContainerRef} className="h-[620px] w-full" />
        )}

        <div className="absolute right-4 top-4 z-10 flex overflow-hidden rounded-lg border border-slate-200 bg-white/95 shadow-lg backdrop-blur">
          <button
            type="button"
            onClick={() => setMapMode('hybrid')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold transition ${
              mapMode === 'hybrid'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Satellite className="size-3.5" />
            Satellite Hybrid
          </button>
          <button
            type="button"
            onClick={() => setMapMode('osm')}
            className={`inline-flex items-center gap-1.5 border-l border-slate-200 px-3 py-2 text-xs font-semibold transition ${
              mapMode === 'osm'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <MapIcon className="size-3.5" />
            OpenStreetMap
          </button>
        </div>

        {mapDataError ? (
          <div className="absolute bottom-4 left-4 z-10 max-w-md rounded-xl border border-amber-200 bg-amber-50/95 px-4 py-3 shadow-lg backdrop-blur">
            <div className="flex items-start gap-2">
              <WifiOff className="mt-0.5 size-4 shrink-0 text-amber-700" />
              <div>
                <p className="text-xs font-semibold text-amber-900">
                  Offline map pack is not installed
                </p>
                <p className="mt-1 text-[11px] leading-4 text-amber-800">
                  Add <code>public/maps/world-vector.pmtiles</code>,{' '}
                  <code>public/maps/world-satellite.pmtiles</code>, and local
                  glyph files. No internet tile service is used by this page.
                </p>
              </div>
            </div>
          </div>
        ) : null}

        {!camerasQuery.isLoading && !camerasQuery.isError && mappedCameras.length === 0 ? (
          <div className="pointer-events-none absolute inset-x-0 top-5 z-10 flex justify-center px-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-center text-xs text-amber-800 shadow-sm">
              No cameras have GPS coordinates yet. Add latitude and longitude from
              Camera Management → Edit.
            </div>
          </div>
        ) : null}
      </section>

      <p className="text-[11px] text-slate-400">
        Map data: © OpenStreetMap contributors. Satellite imagery: EOxCloudless /
        Copernicus Sentinel-2. Keep the required attribution with the deployed map pack.
      </p>
    </div>
  );
};
