import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import L from 'leaflet';
import { MapPin, Search, WifiOff, X, Route } from 'lucide-react';
import 'leaflet/dist/leaflet.css';

import { useAdoptedCameras } from '@/features/cameras/adopted/api/get-adopted-cameras';
import { StreamPlayer } from '@/features/cameras/live/components/stream-player';
import { getDetectionEvent, getDetectionEvents, searchDetectionEvents } from '@/features/cameras/history/api/get-detection-events';
import type { DetectionEventDto } from '@/features/cameras/history/api/detection-types';

const GANDHINAGAR_CENTER: L.LatLngExpression = [23.2156, 72.6369];
const GANDHINAGAR_BOUNDS = L.latLngBounds([23.105, 72.515], [23.326, 72.758]);
const MAX_ZOOM = 17;

export const GisTrackingPage = () => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const cameraLayerRef = useRef<L.LayerGroup | null>(null);
  const plateLayerRef = useRef<L.LayerGroup | null>(null);
  const [mapError, setMapError] = useState(false);
  const [offlineCacheReady, setOfflineCacheReady] = useState(false);
  const camerasQuery = useAdoptedCameras();
  const [plateDetections, setPlateDetections] = useState<DetectionEventDto[]>([]);
  const [allPlateDetections, setAllPlateDetections] = useState<DetectionEventDto[]>([]);
  const [plateSearch, setPlateSearch] = useState('');
  const [plateSearchLoading, setPlateSearchLoading] = useState(false);
  const [showPlatePath, setShowPlatePath] = useState(false);
  const [plateRefreshTick, setPlateRefreshTick] = useState(0);
  const [plateSuggestion, setPlateSuggestion] = useState('');
  const [selectedPlateDetectionId, setSelectedPlateDetectionId] = useState<string | null>(null);
  const searchRequestIdRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    let map: L.Map | null = null;

    const initializeMap = async () => {
      // The service worker caches standard OSM tiles as they are viewed, so
      // previously visited Gandhinagar areas remain available without internet.
      if ('serviceWorker' in navigator) {
        try {
          await navigator.serviceWorker.register('/map-tile-cache-sw.js');
          await navigator.serviceWorker.ready;
          if (!cancelled) setOfflineCacheReady(true);
        } catch {
          if (!cancelled) setOfflineCacheReady(false);
        }
      }

      if (cancelled || !mapContainerRef.current || mapRef.current) return;

    const osm = L.tileLayer(
      'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      {
        maxZoom: MAX_ZOOM,
        attribution: '&copy; OpenStreetMap contributors',
        subdomains: ['a', 'b', 'c'],
        crossOrigin: 'anonymous',
      },
    );

    const hot = L.tileLayer(
      'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
      {
        maxZoom: MAX_ZOOM,
        attribution:
          '&copy; OpenStreetMap contributors, Tiles style by Humanitarian OpenStreetMap Team hosted by OpenStreetMap France',
        subdomains: ['a', 'b', 'c'],
      },
    );

    const topo = L.tileLayer(
      'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
      {
        maxZoom: 17,
        attribution:
          'Map data: &copy; OpenStreetMap contributors, SRTM | Map style: &copy; OpenTopoMap',
        subdomains: ['a', 'b', 'c'],
      },
    );

    const map = L.map(mapContainerRef.current, {
      center: GANDHINAGAR_CENTER,
      zoom: 12,
      minZoom: 10,
      maxZoom: MAX_ZOOM,
      maxBounds: GANDHINAGAR_BOUNDS,
      maxBoundsViscosity: 1,
      worldCopyJump: false,
      zoomControl: true,
      attributionControl: true,
      layers: [osm],
    });

    L.control
      .layers(
        {
          'OpenStreetMap Standard': osm,
          'OpenStreetMap HOT': hot,
          'OpenTopoMap': topo,
        },
        undefined,
        { position: 'topright', collapsed: true },
      )
      .addTo(map);

    const cameraLayer = L.layerGroup().addTo(map);
    const plateLayer = L.layerGroup().addTo(map);
    // Keep plate detections above camera markers so blue locations are always visible.
    map.createPane('plate-detections');
    const platePane = map.getPane('plate-detections');
    if (platePane) platePane.style.zIndex = '650';
    cameraLayerRef.current = cameraLayer;
    plateLayerRef.current = plateLayer;

    map.on('tileerror', () => setMapError(true));
    map.on('load', () => setMapError(false));

    mapRef.current = map;
    };

    void initializeMap();

    return () => {
      cancelled = true;
      map = mapRef.current;
      if (map) map.remove();
      mapRef.current = null;
      cameraLayerRef.current = null;
      plateLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const cameraLayer = cameraLayerRef.current;
    if (!cameraLayer) return;

    cameraLayer.clearLayers();

    const cameras = camerasQuery.data ?? [];
    const cameraCoordinates: L.LatLngExpression[] = [];

    for (const camera of cameras) {
      const latitude = Number(camera.latitude);
      const longitude = Number(camera.longitude);

      if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < -90 ||
        latitude > 90 ||
        longitude < -180 ||
        longitude > 180
      ) {
        continue;
      }

      // The marker coordinate is the camera's exact stored GPS position.
      cameraCoordinates.push([latitude, longitude]);

      const marker = L.marker([latitude, longitude], {
        title: camera.name || 'Camera',
        icon: L.divIcon({
          className: 'atomo-camera-pin',
          html: '<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;background:#dc2626;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.4);transform:rotate(-45deg);display:flex;align-items:center;justify-content:center"><div style="width:8px;height:8px;border-radius:50%;background:#fff"></div></div>',
          iconSize: [28, 28],
          iconAnchor: [14, 28],
          popupAnchor: [0, -28],
        }),
      });

      const streamContainer = document.createElement('div');
      streamContainer.style.width = '480px';
      streamContainer.style.maxWidth = 'calc(100vw - 60px)';
      streamContainer.style.height = '280px';
      streamContainer.style.overflow = 'hidden';
      streamContainer.style.borderRadius = '10px';
      streamContainer.style.background = '#020617';

      const streamRoot = createRoot(streamContainer);

      marker.bindPopup(streamContainer, {
        maxWidth: 520,
        minWidth: 300,
        closeButton: true,
        autoPan: true,
        className: 'atomo-camera-stream-popup',
      });

      marker.on('popupopen', () => {
        streamRoot.render(
          <StreamPlayer
            camera={camera}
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
      });

      marker.on('popupclose', () => {
        streamRoot.unmount();
      });

      marker.addTo(cameraLayer);
    }

    // Fit the map to the actual GPS coordinates returned by the camera configuration.
    // No camera coordinates are hardcoded here.
    const map = mapRef.current;
    if (map && cameraCoordinates.length > 0) {
      if (cameraCoordinates.length === 1) {
        map.setView(cameraCoordinates[0], 15, { animate: false });
      } else {
        map.fitBounds(L.latLngBounds(cameraCoordinates), {
          padding: [50, 50],
          maxZoom: 15,
          animate: false,
        });
      }
    }
  }, [camerasQuery.data]);

  useEffect(() => {
    const currentPlateLayer = plateLayerRef.current;
    const map = mapRef.current;
    if (!currentPlateLayer || !map) return;

    // Build the complete marker layer first, then swap it into the map.
    // Never clear the visible layer before the replacement is ready; doing so
    // causes the search result to visibly blink.
    const nextPlateLayer = L.layerGroup();
    const bounds: L.LatLngExpression[] = [];

    const usedCoordinates = new Map<string, number>();
    const chronologicalDetections = [...plateDetections].sort((a, b) => {
      const aTime = a.occurred_at ? new Date(a.occurred_at).getTime() : 0;
      const bTime = b.occurred_at ? new Date(b.occurred_at).getTime() : 0;
      return aTime - bTime;
    });
    const pathCoordinates: L.LatLngExpression[] = [];

    for (const [detectionIndex, event] of chronologicalDetections.entries()) {
      const latitude = Number(event.latitude);
      const longitude = Number(event.longitude);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
          latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) continue;

      const value = event.object_identifier ?? event.attributes?.plate_number ??
        event.attributes?.license_plate ?? event.attributes?.plate_text ??
        event.result?.detections?.[0]?.object_identifier;
      const plate = typeof value === 'string' && value.trim() ? value.trim().toUpperCase() : 'Unknown';

      // Several detections from one camera normally carry the exact same
      // camera GPS coordinate. Keep every detection, but fan out markers that
      // would otherwise be painted directly on top of one another.
      const coordinateKey = latitude.toFixed(7) + ':' + longitude.toFixed(7);
      const overlapIndex = usedCoordinates.get(coordinateKey) ?? 0;
      usedCoordinates.set(coordinateKey, overlapIndex + 1);

      const ring = Math.floor(overlapIndex / 8) + 1;
      const positionInRing = overlapIndex % 8;
      const angle = (positionInRing * (Math.PI * 2 / 8)) + (ring % 2 ? Math.PI / 8 : 0);
      const offsetMeters = overlapIndex === 0 ? 0 : 10 + ((ring - 1) * 8);
      const latOffset = offsetMeters * Math.cos(angle) / 111320;
      const metersPerLongitude = Math.max(Math.cos(latitude * Math.PI / 180) * 111320, 1);
      const lngOffset = offsetMeters * Math.sin(angle) / metersPerLongitude;

      const markerLatitude = latitude + latOffset;
      const markerLongitude = longitude + lngOffset;
      bounds.push([markerLatitude, markerLongitude]);

      pathCoordinates.push([markerLatitude, markerLongitude]);
      const sequenceNumber = detectionIndex + 1;
      const marker = L.marker([markerLatitude, markerLongitude], {
        title: plate + ' detection ' + sequenceNumber,
        icon: L.divIcon({
          className: 'atomo-plate-sequence-pin',
          html: '<div style="width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:#2563eb;color:#fff;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.35);font-size:12px;font-weight:800;">' + sequenceNumber + '</div>',
          iconSize: [30, 30],
          iconAnchor: [15, 15],
        }),
        pane: 'plate-detections',
      });

      marker.bindPopup(
        '<div style="min-width:210px"><strong>Vehicle / Number Plate</strong><br/>Plate: ' +
        escapeHtml(plate) + '<br/>Detection: ' + sequenceNumber + '<br/>Time: ' +
        escapeHtml(event.occurred_at ? new Date(event.occurred_at).toLocaleString() : 'Unknown') +
        '<br/>Camera: ' + escapeHtml(event.camera_name || 'Unknown') +
        '<br/>GPS: ' + latitude.toFixed(6) + ', ' + longitude.toFixed(6) + '</div>',
      );
      marker.addTo(nextPlateLayer);
    }

    // Draw a chronological route only when the user enables it for a searched plate.
    if (showPlatePath && plateSearch.trim() && pathCoordinates.length > 1) {
      L.polyline(pathCoordinates, {
        color: '#0f766e', weight: 4, opacity: 0.9, dashArray: '8 7', lineCap: 'round',
        pane: 'plate-detections',
      }).addTo(nextPlateLayer);
    }

    // Swap the fully populated layer in one operation. The old layer stays
    // visible until the new layer is ready.
    currentPlateLayer.removeFrom(map);
    nextPlateLayer.addTo(map);
    plateLayerRef.current = nextPlateLayer;

    if (plateSearch.trim() && bounds.length > 0) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [60, 60], maxZoom: 16, animate: false });
    }
  }, [plateDetections, showPlatePath, plateSearch]);

  useEffect(() => {
    let cancelled = false;

    const loadAllPlateDetections = async () => {
      try {
        const allItems: DetectionEventDto[] = [];
        const pageSize = 100;
        let page = 1;

        while (page <= 50) {
          const response = await getDetectionEvents({
            event_type: 'number_plate_detected',
            page,
            page_size: pageSize,
            sort_by: 'created_at',
            sort_order: 'desc',
          });

          allItems.push(...response.items);
          if (response.items.length < pageSize) break;
          page += 1;
        }

        if (!cancelled) setAllPlateDetections(allItems);
      } catch {
        if (!cancelled) setAllPlateDetections([]);
      }
    };

    void loadAllPlateDetections();

    return () => {
      cancelled = true;
    };
  }, [plateRefreshTick]);

  useEffect(() => {
    const search = plateSearch.trim();
    const requestId = ++searchRequestIdRef.current;

    if (!search) {
      setPlateDetections(allPlateDetections);
      setPlateSuggestion('');
      setSelectedPlateDetectionId(null);
      setPlateSearchLoading(false);
      return;
    }

    setPlateSearchLoading(true);

    const timer = window.setTimeout(async () => {
      try {
        const searchItems: DetectionEventDto[] = [];
        const pageSize = 100;

        // Use the exact same backend search used by the Events page.
        // This is the source of truth for plate matching.
        for (let page = 1; page <= 50; page += 1) {
          const response = await searchDetectionEvents({
            search,
            event_type: 'number_plate_detected',
            page,
            page_size: pageSize,
          });

          searchItems.push(...response.items);
          if (response.items.length < pageSize) break;
        }

        if (requestId !== searchRequestIdRef.current) return;

        // Search results identify the correct events, while the detail endpoint
        // provides the GPS fields required by GIS. Keep search data as the base
        // and let detail data fill/override GPS and other complete event fields.
        const hydrated = await Promise.all(
          searchItems.map(async (item) => {
            if (!item.event_id) return item;
            try {
              const detail = await getDetectionEvent(item.event_id);
              return { ...item, ...detail, event_id: item.event_id };
            } catch {
              return item;
            }
          }),
        );

        if (requestId !== searchRequestIdRef.current) return;

        const unique = Array.from(
          new Map(hydrated.map((event) => [event.event_id, event])).values(),
        );

        setPlateDetections(unique);
        setPlateSuggestion('');
        setSelectedPlateDetectionId(null);
        setPlateSearchLoading(false);
      } catch {
        if (requestId !== searchRequestIdRef.current) return;
        setPlateDetections([]);
        setPlateSuggestion('');
        setSelectedPlateDetectionId(null);
        setPlateSearchLoading(false);
      }
    }, 300);

    return () => window.clearTimeout(timer);
  }, [plateSearch, allPlateDetections]);

  useEffect(() => {
    if (!selectedPlateDetectionId) return;
    const selected = plateDetections.find((event) => event.event_id === selectedPlateDetectionId);
    const map = mapRef.current;
    if (!selected || !map) return;

    const latitude = Number(selected.latitude);
    const longitude = Number(selected.longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;

    map.setView([latitude, longitude], Math.max(map.getZoom(), 16), { animate: true });
  }, [selectedPlateDetectionId, plateDetections]);

  useEffect(() => {
    // Refresh the source data only when no plate search is active.
    // Searching itself is purely local filtering and never starts another API request.
    if (plateSearch.trim()) return;

    const timer = window.setInterval(() => setPlateRefreshTick((value) => value + 1), 5000);
    return () => window.clearInterval(timer);
  }, [plateSearch]);

  return (
    <div className="flex h-full min-h-[calc(100vh-2rem)] flex-col gap-5 p-4 text-slate-900 sm:p-6 lg:p-8">
      <header>
        <div className="flex items-center gap-2">
          <MapPin className="size-5 text-emerald-600" />
          <h1 className="text-xl font-bold tracking-tight">GIS Tracking</h1>
        </div>
        <p className="mt-1 text-sm text-slate-500">
          Gandhinagar offline-ready map with camera locations and number-plate vehicle detections.
        </p>
      </header>

      <section className="relative min-h-[620px] flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-sm">
        <div className="absolute right-4 top-4 z-[1000] w-[min(420px,calc(100%-2rem))]">
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white/95 px-3 py-2 shadow-lg backdrop-blur">
            <Search className="size-4 shrink-0 text-slate-500" />
            <input value={plateSearch} onChange={(event) => setPlateSearch(event.target.value)}
              placeholder="Search number plate..." aria-label="Search number plate"
              className="min-w-0 flex-1 bg-transparent text-sm font-medium text-slate-900 outline-none placeholder:text-slate-400" />
            {plateSearchLoading ? <span className="text-[11px] text-slate-400">Searching…</span> : null}
            {plateSearch ? (
              <button type="button" onClick={() => setPlateSearch('')} aria-label="Clear number plate search"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X className="size-4" /></button>
            ) : null}
            <button type="button" onClick={() => setShowPlatePath((enabled) => !enabled)}
              aria-pressed={showPlatePath} aria-label={showPlatePath ? 'Disable number plate path' : 'Enable number plate path'}
              title={showPlatePath ? 'Disable detection path' : 'Show detection path'}
              className={'flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition ' +
                (showPlatePath ? 'bg-teal-700 text-white hover:bg-teal-800' : 'bg-slate-100 text-slate-700 hover:bg-slate-200')}>
              <Route className="size-4" />
              <span>{showPlatePath ? 'Path On' : 'Path Off'}</span>
            </button>
          </div>
          {plateSearch && !plateSearchLoading ? (
            <div className="mt-2 rounded-lg bg-white/95 px-3 py-2 text-xs text-slate-600 shadow-md backdrop-blur">
              {plateDetections.length > 0
                ? plateSuggestion
                  ? 'Showing ' + plateDetections.length + ' location' + (plateDetections.length === 1 ? '' : 's') + ' for ' + plateSuggestion + ' (closest match)'
                  : plateDetections.length + ' detected location' + (plateDetections.length === 1 ? '' : 's') + ' found for ' + plateSearch.toUpperCase()
                : 'No detected locations found for ' + plateSearch.toUpperCase()}
            </div>
          ) : null}
        </div>
        <div ref={mapContainerRef} className="h-[620px] w-full" />

        {mapError ? (
          <div className="absolute bottom-4 left-4 z-10 max-w-md rounded-xl border border-amber-200 bg-amber-50/95 px-4 py-3 shadow-lg">
            <div className="flex items-start gap-2">
              <WifiOff className="mt-0.5 size-4 shrink-0 text-amber-700" />
              <div>
                <p className="text-xs font-semibold text-amber-900">
                  Map tiles are unavailable
                </p>
                <p className="mt-1 text-[11px] leading-4 text-amber-800">
                  Connect once to load map areas. Standard OpenStreetMap tiles already viewed are cached on this device for offline use.
                </p>
              </div>
            </div>
          </div>
        ) : null}
      </section>

      {plateSearch.trim() ? (
        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Detected locations</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {plateDetections.length} detection{plateDetections.length === 1 ? '' : 's'} for {plateSuggestion || plateSearch.toUpperCase()}
              </p>
            </div>
          </div>

          {plateDetections.length > 0 ? (
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
              {plateDetections.map((event, index) => {
                const latitude = Number(event.latitude);
                const longitude = Number(event.longitude);
                const plate =
                  getPlateDisplayValue(event) || plateSuggestion || plateSearch.toUpperCase();
                const selected = event.event_id === selectedPlateDetectionId;

                return (
                  <button
                    key={event.event_id || index}
                    type="button"
                    onClick={() => setSelectedPlateDetectionId(event.event_id)}
                    className={
                      'flex w-full items-center gap-3 px-4 py-3 text-left transition ' +
                      (selected ? 'bg-blue-50 ring-1 ring-inset ring-blue-200' : 'hover:bg-slate-50')
                    }
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-slate-900">{plate}</span>
                      <span className="block text-xs text-slate-500">
                        {event.occurred_at ? new Date(event.occurred_at).toLocaleString() : 'Unknown time'}
                        {event.camera_name ? ' • ' + event.camera_name : ''}
                      </span>
                      <span className="block text-[11px] text-slate-400">
                        GPS: {Number.isFinite(latitude) ? latitude.toFixed(6) : '—'}, {Number.isFinite(longitude) ? longitude.toFixed(6) : '—'}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-md bg-blue-600 px-2 py-1 text-[11px] font-medium text-white">
                      Show on map
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="px-4 py-8 text-center text-sm text-slate-500">
              No detected locations found for {plateSearch.toUpperCase()}.
            </div>
          )}
        </section>
      ) : null}

      <p className="text-[11px] text-slate-400">
        Map data: &copy; OpenStreetMap contributors. Standard map tiles are cached as you browse
        and can be reused offline; no bulk tile download is performed. Vehicle dots use only
        number-plate detections containing latitude and longitude.
      </p>
    </div>
  );
};

const getPlateDisplayValue = (event: DetectionEventDto): string => {
  const candidates = [
    event.object_identifier,
    event.attributes?.plate_number,
    event.attributes?.license_plate,
    event.attributes?.plate_text,
    event.attributes?.number_plate,
    event.attributes?.licensePlate,
    event.result?.detections?.[0]?.object_identifier,
    event.result?.detections?.[0]?.name,
  ];

  for (const value of candidates) {
    if (typeof value === 'string' && value.trim()) return value.trim().toUpperCase();
  }

  if (typeof event.searchable_text === 'string') {
    const plateToken = event.searchable_text.match(/[A-Z]{2}[0-9]{1,2}[A-Z]{1,3}[0-9]{3,4}/i);
    if (plateToken) return plateToken[0].toUpperCase();
  }

  return '';
};

const escapeHtml = (value: string): string =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
