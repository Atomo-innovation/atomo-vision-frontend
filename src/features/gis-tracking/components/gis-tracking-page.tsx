import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import L from 'leaflet';
import { MapPin, Search, WifiOff, X } from 'lucide-react';
import 'leaflet/dist/leaflet.css';

import { useAdoptedCameras } from '@/features/cameras/adopted/api/get-adopted-cameras';
import { StreamPlayer } from '@/features/cameras/live/components/stream-player';
import { getDetectionEvents } from '@/features/cameras/history/api/get-detection-events';
import type { DetectionEventDto } from '@/features/cameras/history/api/detection-types';

const GUJARAT_CENTER: L.LatLngExpression = [22.3, 72.6];
const MAX_ZOOM = 19;

export const GisTrackingPage = () => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const cameraLayerRef = useRef<L.LayerGroup | null>(null);
  const plateLayerRef = useRef<L.LayerGroup | null>(null);
  const [mapError, setMapError] = useState(false);
  const camerasQuery = useAdoptedCameras();
  const [plateDetections, setPlateDetections] = useState<DetectionEventDto[]>([]);
  const [plateSearch, setPlateSearch] = useState('');
  const [plateSearchLoading, setPlateSearchLoading] = useState(false);
  const [plateRefreshTick, setPlateRefreshTick] = useState(0);
  const [plateSuggestion, setPlateSuggestion] = useState('');
  const [selectedPlateDetectionId, setSelectedPlateDetectionId] = useState<string | null>(null);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const osm = L.tileLayer(
      'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      {
        maxZoom: MAX_ZOOM,
        attribution: '&copy; OpenStreetMap contributors',
        subdomains: ['a', 'b', 'c'],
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
      center: GUJARAT_CENTER,
      zoom: 7,
      minZoom: 1,
      maxZoom: MAX_ZOOM,
      worldCopyJump: true,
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

    return () => {
      map.remove();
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

    for (const event of plateDetections) {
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

      const marker = L.circleMarker([markerLatitude, markerLongitude], {
        radius: 9,
        color: '#1e3a8a',
        fillColor: '#2563eb',
        weight: 3,
        fillOpacity: 0.95,
        pane: 'plate-detections',
      });

      marker.bindPopup(
        '<div style="min-width:210px"><strong>Vehicle / Number Plate</strong><br/>Plate: ' +
        escapeHtml(plate) + '<br/>Time: ' +
        escapeHtml(event.occurred_at ? new Date(event.occurred_at).toLocaleString() : 'Unknown') +
        '<br/>Camera: ' + escapeHtml(event.camera_name || 'Unknown') +
        '<br/>GPS: ' + latitude.toFixed(6) + ', ' + longitude.toFixed(6) + '</div>',
      );
      marker.addTo(nextPlateLayer);
    }

    // Swap the fully populated layer in one operation. The old layer stays
    // visible until the new layer is ready.
    currentPlateLayer.removeFrom(map);
    nextPlateLayer.addTo(map);
    plateLayerRef.current = nextPlateLayer;

    if (plateSearch.trim() && bounds.length > 0) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [60, 60], maxZoom: 16, animate: false });
    }
  }, [plateDetections, plateSearch]);

  useEffect(() => {
    let cancelled = false;

    const normalizePlate = (value: unknown): string => {
      if (typeof value !== 'string') return '';
      return value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    };

    const getPlateValue = (event: DetectionEventDto): string => {
      const candidates: unknown[] = [
        event.object_identifier,
        event.attributes?.plate_number,
        event.attributes?.license_plate,
        event.attributes?.plate_text,
        event.attributes?.number_plate,
        event.attributes?.licensePlate,
        event.result?.detections?.[0]?.object_identifier,
        event.result?.detections?.[0]?.name,
        event.searchable_text,
      ];

      for (const candidate of candidates) {
        if (typeof candidate === 'string') {
          const normalized = normalizePlate(candidate);
          // Prefer a complete Indian-style plate token when searchable_text
          // contains additional words around the plate.
          const plateToken = candidate.match(/[A-Z]{2}[0-9]{1,2}[A-Z]{1,3}[0-9]{3,4}/i);
          if (plateToken) return normalizePlate(plateToken[0]);
          if (normalized) return normalized;
        }
      }

      return '';
    };

    const eventMatchesPlate = (event: DetectionEventDto, search: string): boolean => {
      if (!search) return true;

      const searchableValues = [
        event.object_identifier,
        event.attributes?.plate_number,
        event.attributes?.license_plate,
        event.attributes?.plate_text,
        event.attributes?.number_plate,
        event.attributes?.licensePlate,
        event.searchable_text,
        event.result?.detections?.[0]?.object_identifier,
        event.result?.detections?.[0]?.name,
      ];

      return searchableValues.some(
        (value) => typeof value === 'string' && normalizePlate(value).includes(search),
      ) || getPlateValue(event) === search;
    };

    const plateDistance = (a: string, b: string): number => {
      const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
      for (let i = 1; i <= a.length; i += 1) {
        const current = [i];
        for (let j = 1; j <= b.length; j += 1) {
          current[j] = Math.min(
            current[j - 1] + 1,
            prev[j] + 1,
            prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
          );
        }
        for (let j = 0; j <= b.length; j += 1) prev[j] = current[j];
      }
      return prev[b.length];
    };

    const loadPlateDetections = async () => {
      const search = normalizePlate(plateSearch);
      setPlateSearchLoading(Boolean(search));

      try {
        const allItems: DetectionEventDto[] = [];
        const pageSize = 100;
        let page = 1;

        // Use the normal detection-events endpoint because it carries the
        // latitude/longitude fields needed to draw GIS markers. Filter the
        // recognized plate locally after retrieving the GPS-bearing records.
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

        const exactMatches = search
          ? allItems.filter((event) => eventMatchesPlate(event, search))
          : allItems;

        // If OCR/event data contains a common character-order typo, do not
        // silently return an empty map. Find the closest stored plate and let
        // the user choose it from the suggestion.
        let matchingItems = exactMatches;
        let suggestion = '';

        if (search && exactMatches.length === 0) {
          const knownPlates = Array.from(
            new Set(allItems.map(getPlateValue).filter(Boolean)),
          );
          const closest = knownPlates
            .map((plate) => ({ plate, distance: plateDistance(search, plate) }))
            .sort((a, b) => a.distance - b.distance)[0];

          if (closest && closest.distance <= 2) {
            suggestion = closest.plate;
            matchingItems = allItems.filter((event) => getPlateValue(event) === closest.plate || eventMatchesPlate(event, closest.plate));
          }
        }

        if (!cancelled) {
          setPlateDetections(matchingItems);
          setPlateSuggestion(suggestion);
          setSelectedPlateDetectionId(null);
        }
      } catch {
        if (!cancelled) setPlateDetections([]);
      } finally {
        if (!cancelled) setPlateSearchLoading(false);
      }
    };

    const debounce = window.setTimeout(() => { void loadPlateDetections(); }, 250);
    return () => { cancelled = true; window.clearTimeout(debounce); };
  }, [plateSearch, plateRefreshTick]);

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
    // Keep the unfiltered GIS view live. Once a plate is being searched,
    // freeze that result set so the markers/list do not blink or get replaced
    // by the periodic background refresh.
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
          Worldwide online map with camera locations and number-plate vehicle detections.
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
                  Online map tiles could not be loaded
                </p>
                <p className="mt-1 text-[11px] leading-4 text-amber-800">
                  Check the device internet connection and the selected map provider.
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
        Online map: &copy; OpenStreetMap contributors. Vehicle dots are created only
        from number-plate detections that contain latitude and longitude.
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
