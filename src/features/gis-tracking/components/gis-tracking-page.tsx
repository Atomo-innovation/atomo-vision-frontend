import { useMemo, useEffect } from 'react';
import { MapPin, Video, VideoOff } from 'lucide-react';
import L from 'leaflet';
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet';

import 'leaflet/dist/leaflet.css';

import { useAdoptedCameras } from '@/features/cameras/adopted/api/get-adopted-cameras';
import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import { StreamPlayer } from '@/features/cameras/live/components/stream-player';

const INDIA_CENTER: [number, number] = [20.5937, 78.9629];

const cameraIcon = L.divIcon({
  className: '',
  html: '<div style="display:flex;width:34px;height:34px;align-items:center;justify-content:center;border:2px solid white;border-radius:50%;background:#0f766e;color:white;box-shadow:0 3px 10px rgba(0,0,0,.35)"><span style="font-size:17px">●</span></div>',
  iconSize: [34, 34],
  iconAnchor: [17, 17],
  popupAnchor: [0, -18],
});

const isValidCoordinate = (camera: AdoptedCamera) =>
  typeof camera.latitude === 'number' &&
  Number.isFinite(camera.latitude) &&
  typeof camera.longitude === 'number' &&
  Number.isFinite(camera.longitude) &&
  camera.latitude >= -90 &&
  camera.latitude <= 90 &&
  camera.longitude >= -180 &&
  camera.longitude <= 180;

const MapViewport = ({ cameras }: { cameras: AdoptedCamera[] }) => {
  const map = useMap();

  useEffect(() => {
    if (cameras.length === 0) {
      map.setView(INDIA_CENTER, 5);
      return;
    }

    if (cameras.length === 1) {
      map.setView(
        [cameras[0].latitude as number, cameras[0].longitude as number],
        15,
        { animate: true },
      );
      return;
    }

    const bounds = L.latLngBounds(
      cameras.map((camera) => [
        camera.latitude as number,
        camera.longitude as number,
      ]),
    );
    map.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 });
  }, [cameras, map]);

  return null;
};

const CameraPopup = ({ camera }: { camera: AdoptedCamera }) => (
  <div className="w-[320px] max-w-[75vw] overflow-hidden rounded-lg">
    <div className="mb-3 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-slate-900">
          {camera.name}
        </p>
        <p className="mt-0.5 truncate text-xs text-slate-500">
          {camera.location || camera.room || 'Location not specified'}
        </p>
      </div>
      <span
        className={
          camera.status === 'Online'
            ? 'shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700'
            : 'shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600'
        }
      >
        {camera.status}
      </span>
    </div>

    <div className="overflow-hidden rounded-lg bg-slate-950">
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

    <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-slate-500">
      <span>Latitude: {camera.latitude?.toFixed(6)}</span>
      <span>Longitude: {camera.longitude?.toFixed(6)}</span>
    </div>
  </div>
);

export const GisTrackingPage = () => {
  const camerasQuery = useAdoptedCameras({
    queryConfig: { enabled: true },
  });

  const cameras = useMemo(
    () => camerasQuery.data ?? [],
    [camerasQuery.data],
  );

  const mappedCameras = useMemo(
    () => cameras.filter(isValidCoordinate),
    [cameras],
  );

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
            Live geographic view of cameras with GPS coordinates.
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
        </div>
      </header>

      <section className="relative min-h-[620px] flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {camerasQuery.isLoading ? (
          <div className="flex h-[620px] items-center justify-center text-sm text-slate-500">
            Loading cameras…
          </div>
        ) : camerasQuery.isError ? (
          <div className="flex h-[620px] flex-col items-center justify-center gap-2 text-center">
            <MapPin className="size-8 text-slate-300" />
            <p className="text-sm font-semibold text-slate-700">
              Could not load cameras
            </p>
            <p className="text-xs text-slate-500">
              Refresh the page and try again.
            </p>
          </div>
        ) : (
          <MapContainer
            center={INDIA_CENTER}
            zoom={5}
            scrollWheelZoom
            className="h-[620px] w-full"
          >
            <TileLayer
              attribution="&copy; OpenStreetMap contributors"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <MapViewport cameras={mappedCameras} />
            {mappedCameras.map((camera) => (
              <Marker
                key={camera.id}
                position={[
                  camera.latitude as number,
                  camera.longitude as number,
                ]}
                icon={cameraIcon}
              >
                <Popup maxWidth={360} minWidth={320}>
                  <CameraPopup camera={camera} />
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        )}

        {!camerasQuery.isLoading &&
        !camerasQuery.isError &&
        mappedCameras.length === 0 ? (
          <div className="pointer-events-none absolute inset-x-0 top-5 z-[500] flex justify-center px-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-center text-xs text-amber-800 shadow-sm">
              No cameras have GPS coordinates yet. Add latitude and longitude
              from Camera Management → Edit.
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
};
