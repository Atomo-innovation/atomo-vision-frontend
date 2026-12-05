import { useEffect, useRef, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import L from 'leaflet';
import * as protomapsL from 'protomaps-leaflet';
import { Camera, MapPin } from 'lucide-react';
import 'leaflet/dist/leaflet.css';

import { useAdoptedCameras } from '@/features/cameras/adopted/api/get-adopted-cameras';
import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import { StreamPlayer } from '@/features/cameras/live/components/stream-player';

const GANDHINAGAR_CENTER: L.LatLngExpression = [23.2156, 72.6369];
const GANDHINAGAR_BOUNDS = L.latLngBounds([23.105, 72.515], [23.326, 72.758]);
const MIN_ZOOM = 10;
const MAX_ZOOM = 16;

export const DashboardCameraMap = () => {
  const mapElementRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const popupRootsRef = useRef<Map<string, Root>>(new Map());
  const [mapError, setMapError] = useState(false);
  const camerasQuery = useAdoptedCameras({
    queryConfig: {
      refetchInterval: false,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    },
  });
  const cameras = camerasQuery.data ?? [];

  useEffect(() => {
    if (!mapElementRef.current || mapRef.current) return;

    // Use the same bundled Gandhinagar PMTiles basemap as the GIS Tracking page.
    // This keeps the dashboard map fully offline with no external tile requests.
    const offlineBase = protomapsL.leafletLayer({
      url: '/maps/gandhinagar.pmtiles',
      flavor: 'light',
      lang: 'en',
    }) as unknown as L.Layer;

    const map = L.map(mapElementRef.current, {
      center: GANDHINAGAR_CENTER,
      zoom: 12,
      minZoom: MIN_ZOOM,
      maxZoom: MAX_ZOOM,
      maxBounds: GANDHINAGAR_BOUNDS,
      maxBoundsViscosity: 1,
      worldCopyJump: false,
      zoomControl: false,
      attributionControl: true,
      layers: [offlineBase],
    });
    const markers = L.layerGroup().addTo(map);
    markerLayerRef.current = markers;
    mapRef.current = map;
    map.on('tileerror', () => setMapError(true));
    map.on('load', () => setMapError(false));

    return () => {
      popupRootsRef.current.forEach((root) => root.unmount());
      popupRootsRef.current.clear();
      map.remove();
      mapRef.current = null;
      markerLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = markerLayerRef.current;
    if (!map || !layer) return;

    popupRootsRef.current.forEach((root) => root.unmount());
    popupRootsRef.current.clear();
    layer.clearLayers();

    const bounds: L.LatLngExpression[] = [];
    for (const camera of cameras) {
      const latitude = Number(camera.latitude);
      const longitude = Number(camera.longitude);
      if (
        camera.latitude == null ||
        camera.longitude == null ||
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < -90 ||
        latitude > 90 ||
        longitude < -180 ||
        longitude > 180
      ) {
        continue;
      }

      bounds.push([latitude, longitude]);
      const marker = L.marker([latitude, longitude], {
        title: camera.name || 'Camera',
        icon: L.divIcon({
          className: 'atomo-dashboard-camera-pin',
          html: '<div style="width:30px;height:30px;border-radius:50% 50% 50% 0;background:#2563eb;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.35);transform:rotate(-45deg);display:flex;align-items:center;justify-content:center"><div style="width:8px;height:8px;border-radius:50%;background:#fff"></div></div>',
          iconSize: [30, 30],
          iconAnchor: [15, 30],
          popupAnchor: [0, -28],
        }),
      });

      const popup = document.createElement('div');
      popup.style.width = '320px';
      popup.style.maxWidth = 'calc(100vw - 80px)';
      popup.style.color = '#0f172a';
      const title = document.createElement('div');
      title.textContent = camera.name || 'Camera';
      title.style.cssText = 'font-weight:700;font-size:13px;padding:0 0 8px';
      popup.appendChild(title);
      const streamContainer = document.createElement('div');
      streamContainer.style.width = '100%';
      streamContainer.style.height = '190px';
      streamContainer.style.overflow = 'hidden';
      streamContainer.style.borderRadius = '8px';
      streamContainer.style.background = '#020617';
      popup.appendChild(streamContainer);

      const streamRoot = createRoot(streamContainer);
      popupRootsRef.current.set(camera.id, streamRoot);
      marker.bindPopup(popup, {
        maxWidth: 360,
        minWidth: 250,
        closeButton: true,
        autoPan: true,
        className: 'atomo-camera-stream-popup',
      });
      marker.on('popupopen', () => {
        streamRoot.render(
          <StreamPlayer
            camera={camera as AdoptedCamera}
            protocol="WebRTC"
            quality="High"
            showControls
            showTelemetry={false}
            showTopHud
            showAiOverlay
            enablePTZ
            aspectRatio="video"
            autoPlay
            muted
            className="h-full w-full"
          />,
        );
        window.setTimeout(() => map.invalidateSize(), 100);
      });
      marker.on('popupclose', () => {
        streamRoot.unmount();
      });
      marker.addTo(layer);
    }

    if (bounds.length === 1) {
      map.setView(bounds[0], 15, { animate: false });
    } else if (bounds.length > 1) {
      map.fitBounds(L.latLngBounds(bounds), {
        padding: [24, 24],
        maxZoom: 15,
        animate: false,
      });
    } else {
      map.setView(GANDHINAGAR_CENTER, 12, { animate: false });
    }
    // Keep Leaflet's canvas in sync with the dashboard's responsive flex layout.
    // The map can mount before its final height is applied by the parent.
    const resizeObserver = new ResizeObserver(() => {
      requestAnimationFrame(() => map.invalidateSize({ pan: false }));
    });
    if (mapElementRef.current) resizeObserver.observe(mapElementRef.current);
    window.setTimeout(() => map.invalidateSize({ pan: false }), 150);
    return () => resizeObserver.disconnect();
  }, [cameras]);

  const locatedCameraCount = cameras.filter(
    (camera: AdoptedCamera) =>
      camera.latitude != null &&
      camera.longitude != null &&
      Number.isFinite(Number(camera.latitude)) &&
      Number.isFinite(Number(camera.longitude)) &&
      Number(camera.latitude) >= -90 &&
      Number(camera.latitude) <= 90 &&
      Number(camera.longitude) >= -180 &&
      Number(camera.longitude) <= 180,
  ).length;

  return (
    <section className="atomo-dashboard-map flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm [&_.leaflet-control-zoom]:!hidden dark:border-white/10 dark:bg-[#111724]">
      <header className="flex shrink-0 items-center gap-3 border-b border-slate-100 px-4 py-2.5 dark:border-white/10">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
            <MapPin className="size-4" />
          </span>
          <div className="flex min-w-0 flex-col">
            <div className="flex flex-nowrap items-center gap-2">
              <h2 className="whitespace-nowrap text-sm font-bold text-slate-900 dark:text-white">Camera Locations</h2>
              <span className="shrink-0 whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                {locatedCameraCount} cameras
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Select a camera marker to view its live stream</p>
          </div>
        </div>
      </header>
      <div className="relative min-h-0 flex-1">
        <div ref={mapElementRef} className="absolute inset-0 z-0" />
        {mapError ? (
          <div className="absolute left-3 right-3 top-3 z-[500] rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 shadow">
            Offline Gandhinagar map data could not be loaded. Check that /maps/gandhinagar.pmtiles is included in the frontend build.
          </div>
        ) : null}
        {!camerasQuery.isLoading && locatedCameraCount === 0 ? (
          <div className="absolute inset-0 z-[400] flex items-center justify-center bg-white/80 p-6 text-center text-sm text-slate-600 dark:bg-slate-950/80 dark:text-slate-300">
            <div>
              <Camera className="mx-auto mb-2 size-6 opacity-60" />
              No camera GPS locations available. Add latitude and longitude to the camera configuration.
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
};
