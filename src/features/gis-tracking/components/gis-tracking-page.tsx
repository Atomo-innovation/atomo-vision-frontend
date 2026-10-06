import { useMemo, useState } from 'react';
import { MapPin, Video, VideoOff, X } from 'lucide-react';
import { WorldMap } from '@keremmert/react-world-map';
import type { MarkerConfig } from '@keremmert/react-world-map';

import { useAdoptedCameras } from '@/features/cameras/adopted/api/get-adopted-cameras';
import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import { StreamPlayer } from '@/features/cameras/live/components/stream-player';

const DEFAULT_CENTER: [number, number] = [0, 20];

const isValidCoordinate = (camera: AdoptedCamera) =>
  typeof camera.latitude === 'number' &&
  Number.isFinite(camera.latitude) &&
  typeof camera.longitude === 'number' &&
  Number.isFinite(camera.longitude) &&
  camera.latitude >= -90 &&
  camera.latitude <= 90 &&
  camera.longitude >= -180 &&
  camera.longitude <= 180;

const CameraPopup = ({
  camera,
  onClose,
}: {
  camera: AdoptedCamera;
  onClose: () => void;
}) => (
  <div className="absolute right-5 top-5 z-20 w-[360px] max-w-[calc(100%-40px)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
    <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-slate-900">
          {camera.name}
        </p>
        <p className="mt-0.5 truncate text-xs text-slate-500">
          {camera.location || camera.room || 'Location not specified'}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <span
          className={
            camera.status === 'Online'
              ? 'rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700'
              : 'rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600'
          }
        >
          {camera.status}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close camera preview"
        >
          <X className="size-4" />
        </button>
      </div>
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
  const camerasQuery = useAdoptedCameras({
    queryConfig: { enabled: true },
  });
  const [selectedCameraId, setSelectedCameraId] = useState<string | null>(null);

  const cameras = useMemo(
    () => camerasQuery.data ?? [],
    [camerasQuery.data],
  );

  const mappedCameras = useMemo(
    () => cameras.filter(isValidCoordinate),
    [cameras],
  );

  const selectedCamera = useMemo(
    () => mappedCameras.find((camera) => camera.id === selectedCameraId) ?? null,
    [mappedCameras, selectedCameraId],
  );

  const focusCenter = useMemo<[number, number]>(() => {
    if (mappedCameras.length === 1) {
      return [
        mappedCameras[0].longitude as number,
        mappedCameras[0].latitude as number,
      ];
    }

    if (mappedCameras.length > 1) {
      const longitude =
        mappedCameras.reduce(
          (total, camera) => total + (camera.longitude as number),
          0,
        ) / mappedCameras.length;
      const latitude =
        mappedCameras.reduce(
          (total, camera) => total + (camera.latitude as number),
          0,
        ) / mappedCameras.length;

      return [longitude, latitude];
    }

    return DEFAULT_CENTER;
  }, [mappedCameras]);

  const markers = useMemo<MarkerConfig[]>(
    () =>
      mappedCameras.map((camera) => ({
        id: camera.id,
        lng: camera.longitude as number,
        lat: camera.latitude as number,
        label: camera.name,
        color: camera.status === 'Online' ? '#0f766e' : '#64748b',
        size: 8,
        onClick: () => setSelectedCameraId(camera.id),
      })),
    [mappedCameras],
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
            Offline geographic view of cameras with GPS coordinates.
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
            Offline map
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
            <p className="text-sm font-semibold text-slate-700">
              Could not load cameras
            </p>
            <p className="text-xs text-slate-500">
              Refresh the page and try again.
            </p>
          </div>
        ) : (
          <div className="h-[620px] w-full overflow-hidden">
            <WorldMap
              key={mappedCameras.map((camera) => camera.id).join(',')}
              width="100%"
              height="100%"
              projection="equirectangular"
              initialCenter={focusCenter}
              initialZoom={mappedCameras.length === 1 ? 5 : 1.2}
              minZoom={0.8}
              maxZoom={12}
              zoomable
              showZoomControls
              showGraticule
              graticuleColor="rgba(71, 85, 105, 0.14)"
              backgroundColor="#e8eef3"
              defaultCountryColor="#d7dee5"
              defaultBorderColor="#ffffff"
              defaultBorderWidth={0.7}
              markers={markers}
              showTooltip
            />
          </div>
        )}

        {!camerasQuery.isLoading &&
        !camerasQuery.isError &&
        mappedCameras.length === 0 ? (
          <div className="pointer-events-none absolute inset-x-0 top-5 z-10 flex justify-center px-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-center text-xs text-amber-800 shadow-sm">
              No cameras have GPS coordinates yet. Add latitude and longitude
              from Camera Management → Edit.
            </div>
          </div>
        ) : null}

        {selectedCamera ? (
          <CameraPopup
            camera={selectedCamera}
            onClose={() => setSelectedCameraId(null)}
          />
        ) : null}
      </section>
    </div>
  );
};
