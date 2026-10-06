import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MapPin, Video, VideoOff, X, WifiOff } from 'lucide-react';
import L from 'leaflet';
import * as protomapsL from 'protomaps-leaflet';
import 'leaflet/dist/leaflet.css';

import { useAdoptedCameras } from '@/features/cameras/adopted/api/get-adopted-cameras';
import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import { StreamPlayer } from '@/features/cameras/live/components/stream-player';

const VECTOR_PM_TILES = '/maps/world-vector.pmtiles';
const DEFAULT_CENTER: L.LatLngExpression = [0, 0];
const DEFAULT_ZOOM = 2;
const MAP_MAX_ZOOM = 18;
const VECTOR_DATA_MAX_ZOOM = 6;

const isValidCoordinate = (camera: AdoptedCamera) =>
  typeof camera.latitude === 'number' && Number.isFinite(camera.latitude) &&
  typeof camera.longitude === 'number' && Number.isFinite(camera.longitude) &&
  camera.latitude >= -90 && camera.latitude <= 90 &&
  camera.longitude >= -180 && camera.longitude <= 180;

const cameraIcon = (camera: AdoptedCamera) => L.divIcon({
  className: 'atomo-camera-marker',
  html: '<span style="display:block;width:18px;height:18px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:' +
    (camera.status === 'Online' ? '#16a34a' : '#64748b') +
    ';border:2px solid #fff;box-shadow:0 2px 7px rgba(15,23,42,.42);position:relative"><span style="position:absolute;width:5px;height:5px;left:50%;top:50%;transform:translate(-50%,-50%) rotate(45deg);border-radius:50%;background:#fff"></span></span>',
  iconSize: [18, 18], iconAnchor: [9, 18], popupAnchor: [0, -18],
});

const CameraPopup = ({ camera, onClose }: { camera: AdoptedCamera; onClose: () => void }) => (
  <div className="w-[360px] max-w-[calc(100vw-48px)] overflow-hidden rounded-xl bg-white">
    <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-slate-900">{camera.name}</p>
        <p className="mt-0.5 truncate text-xs text-slate-500">{camera.location || camera.room || 'Location not specified'}</p>
      </div>
      <button type="button" onClick={onClose} className="rounded-md p-1 text-slate-400 hover:bg-slate-100" aria-label="Close camera preview"><X className="size-4" /></button>
    </div>
    <div className="bg-slate-950">
      <StreamPlayer camera={camera} showControls={false} showTelemetry={false} showTelemetryHUD={false} showTopHud={false} showAiOverlay={false} enablePTZ={false} autoPlay muted aspectRatio="video" className="aspect-video w-full" />
    </div>
    <div className="grid grid-cols-2 gap-2 p-3 text-[11px] text-slate-500">
      <span>Latitude: {camera.latitude?.toFixed(6)}</span><span>Longitude: {camera.longitude?.toFixed(6)}</span>
    </div>
  </div>
);

export const GisTrackingPage = () => {
  const camerasQuery = useAdoptedCameras({ queryConfig: { enabled: true } });
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const vectorRef = useRef<L.Layer | null>(null);
  const detailRefs = useRef<L.Layer[]>([]);
  const markersRef = useRef<L.LayerGroup | null>(null);
  const rootsRef = useRef<Root[]>([]);
  const [mapDataError, setMapDataError] = useState(false);
  const cameras = useMemo(() => camerasQuery.data ?? [], [camerasQuery.data]);
  const mapped = useMemo(() => cameras.filter(isValidCoordinate), [cameras]);

  const focus = useMemo<L.LatLngExpression>(() => {
    if (mapped.length === 1) return [mapped[0].latitude as number, mapped[0].longitude as number];
    if (mapped.length > 1) return [
      mapped.reduce((s, c) => s + (c.latitude as number), 0) / mapped.length,
      mapped.reduce((s, c) => s + (c.longitude as number), 0) / mapped.length,
    ];
    return DEFAULT_CENTER;
  }, [mapped]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      minZoom: 1,
      maxZoom: MAP_MAX_ZOOM,
      worldCopyJump: true,
      zoomControl: true,
      attributionControl: true,
      scrollWheelZoom: true,
      doubleClickZoom: true,
      dragging: true,
      zoomAnimation: true,
      fadeAnimation: true,
      markerZoomAnimation: true,
    });

    L.control.scale({ imperial: false, position: 'bottomleft', maxWidth: 100 }).addTo(map);

    const vector = protomapsL.leafletLayer({
      url: VECTOR_PM_TILES,
      flavor: 'light',
      lang: 'en',
      maxDataZoom: VECTOR_DATA_MAX_ZOOM,
      maxZoom: MAP_MAX_ZOOM,
    });

    vectorRef.current = vector as unknown as L.Layer;
    markersRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    (vector as unknown as L.Layer).addTo(map);

    let cancelled = false;
    const loadDetailLayers = async () => {
      try {
        const response = await fetch('/maps/offline-map-manifest.json', { cache: 'no-store' });
        if (!response.ok) return;
        const manifest = await response.json() as {
          details?: Array<{ url: string; minZoom: number; maxDataZoom: number; maxZoom: number }>;
        };
        if (cancelled || !manifest.details?.length) return;

        manifest.details.forEach((detail) => {
          const layer = protomapsL.leafletLayer({
            url: detail.url,
            flavor: 'light',
            lang: 'en',
            minZoom: detail.minZoom,
            maxDataZoom: detail.maxDataZoom,
            maxZoom: detail.maxZoom,
          }) as unknown as L.Layer;
          detailRefs.current.push(layer);
          layer.addTo(map);
        });
      } catch {
        // The worldwide base map remains usable when no regional detail pack exists.
      }
    };

    void loadDetailLayers();

    map.on('layererror', () => setMapDataError(true));

    return () => {
      rootsRef.current.forEach((root) => root.unmount());
      rootsRef.current = [];
      detailRefs.current.forEach((layer) => map.removeLayer(layer));
      detailRefs.current = [];
      map.remove();
      mapRef.current = null;
      vectorRef.current = null;
      markersRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (mapped.length === 1) {
      map.flyTo(focus, MAP_MAX_ZOOM, { duration: 1.1 });
    } else if (mapped.length > 1) {
      map.flyToBounds(
        L.latLngBounds(mapped.map((c) => [c.latitude as number, c.longitude as number])),
        { padding: [70, 70], maxZoom: 15, duration: 1.1 },
      );
    } else {
      map.setView(DEFAULT_CENTER, DEFAULT_ZOOM);
    }
  }, [focus, mapped]);

  useEffect(() => {
    const map = mapRef.current;
    const group = markersRef.current;
    if (!map || !group) return;

    rootsRef.current.forEach((root) => root.unmount());
    rootsRef.current = [];
    group.clearLayers();

    mapped.forEach((camera) => {
      const marker = L.marker(
        [camera.latitude as number, camera.longitude as number],
        { icon: cameraIcon(camera), title: camera.name, riseOnHover: true },
      );

      marker.on('click', () => {
        const container = document.createElement('div');
        const root = createRoot(container);
        rootsRef.current.push(root);

        const popup = L.popup({
          maxWidth: 380,
          minWidth: 300,
          closeButton: false,
          autoPan: true,
          className: 'atomo-leaflet-camera-popup',
        })
          .setLatLng([camera.latitude as number, camera.longitude as number])
          .setContent(container)
          .openOn(map);

        root.render(
          <CameraPopup
            camera={camera}
            onClose={() => {
              root.unmount();
              map.closePopup(popup);
            }}
          />,
        );
      });

      marker.addTo(group);
    });
  }, [mapped]);

  const unmappedCount = cameras.length - mapped.length;

  return (
    <div className="flex h-full min-h-[calc(100vh-2rem)] flex-col gap-5 p-4 text-slate-900 sm:p-6 lg:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <MapPin className="size-5 text-emerald-600" />
            <h1 className="text-xl font-bold tracking-tight">GIS Tracking</h1>
          </div>
          <p className="mt-1 text-sm text-slate-500">Worldwide offline camera tracking with roads, place labels and precise GPS pins.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 shadow-sm">
            <Video className="size-3.5 text-emerald-600" />{mapped.length} mapped
          </span>
          {unmappedCount > 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-slate-500 shadow-sm">
              <VideoOff className="size-3.5" />{unmappedCount} without GPS
            </span>
          ) : null}
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-emerald-700">Offline map pack</span>
        </div>
      </header>

      <section className="relative min-h-[620px] flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-sm">
        {camerasQuery.isLoading ? (
          <div className="flex h-[620px] items-center justify-center text-sm text-slate-500">Loading cameras…</div>
        ) : camerasQuery.isError ? (
          <div className="flex h-[620px] flex-col items-center justify-center gap-2 text-center">
            <MapPin className="size-8 text-slate-300" />
            <p className="text-sm font-semibold text-slate-700">Could not load cameras</p>
            <p className="text-xs text-slate-500">Refresh the page and try again.</p>
          </div>
        ) : (
          <div ref={mapContainerRef} className="h-[620px] w-full" />
        )}

        {mapDataError ? (
          <div className="absolute bottom-4 left-4 z-[1000] max-w-md rounded-xl border border-amber-200 bg-amber-50/95 px-4 py-3 shadow-lg">
            <div className="flex items-start gap-2">
              <WifiOff className="mt-0.5 size-4 shrink-0 text-amber-700" />
              <div>
                <p className="text-xs font-semibold text-amber-900">Offline map pack is missing</p>
                <p className="mt-1 text-[11px] leading-4 text-amber-800">Add <code>public/maps/world-vector.pmtiles</code>. No live tile service is used.</p>
              </div>
            </div>
          </div>
        ) : null}

        {!camerasQuery.isLoading && !camerasQuery.isError && mapped.length === 0 ? (
          <div className="pointer-events-none absolute inset-x-0 top-5 z-[1000] flex justify-center px-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-center text-xs text-amber-800">
              No cameras have GPS coordinates yet. Add latitude and longitude from Camera Management → Edit.
            </div>
          </div>
        ) : null}
      </section>

      <p className="text-[11px] text-slate-400">Map data: © OpenStreetMap contributors.</p>
    </div>
  );
};
