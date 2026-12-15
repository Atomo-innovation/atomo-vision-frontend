import { ExternalLink, MapPin, Users, Video } from 'lucide-react';
import React from 'react';
import { Link } from 'react-router';

import { paths } from '@/config/paths';
import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import { StreamPlayer } from '@/features/cameras/live/components/stream-player';

import type {
  CameraHeatmapResponse,
  CameraLiveOccupancyDTO,
  PersonCameraFilterItem,
} from '../types/person-analytics';

import { PersonCameraHeatmap } from './person-camera-heatmap';

interface PersonLiveSurveillanceProps {
  cameras: AdoptedCamera[];
  filterCameras: PersonCameraFilterItem[];
  selectedCameraId: string;
  onCameraChange: (cameraId: string) => void;
  liveCameras?: CameraLiveOccupancyDTO[];
  cameraMediaDimensions?: Record<string, { width: number; height: number }>;
  heatmap?: CameraHeatmapResponse;
  isHeatmapLoading?: boolean;
}

export const PersonLiveSurveillance: React.FC<PersonLiveSurveillanceProps> = ({
  cameras,
  filterCameras,
  selectedCameraId,
  onCameraChange,
  liveCameras = [],
  cameraMediaDimensions = {},
  heatmap,
  isHeatmapLoading = false,
}) => {
  const activeCamera =
    cameras.find((cam) => cam.id === selectedCameraId) ?? cameras[0] ?? null;

  const liveByCameraId = new Map(
    liveCameras.map((item) => [item.camera_id, item]),
  );
  const liveInfo = activeCamera
    ? liveByCameraId.get(activeCamera.id)
    : undefined;

  const tileGridClass =
    cameras.length <= 2
      ? 'grid grid-cols-1 gap-2.5 sm:grid-cols-2'
      : 'grid grid-cols-1 gap-2.5 sm:grid-cols-3';

  return (
    <div className="flex h-full flex-col justify-between gap-3 rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
      {/* Unified Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Video className="size-4 text-[#1b55f5]" />
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Live Crowd Monitoring &amp; Density
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live person bounding boxes paired with spatial crowd heatmap
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:border-emerald-800/40 dark:bg-emerald-950/40 dark:text-emerald-300">
            <span className="size-1.5 rounded-full bg-emerald-500" />
            LIVE
          </span>

          {liveInfo ? (
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-bold tabular-nums text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200">
              {liveInfo.current_count}{' '}
              {liveInfo.current_count === 1 ? 'person' : 'people'}
            </span>
          ) : null}

          {cameras.length > 0 ? (
            <select
              aria-label="Surveillance camera"
              value={activeCamera?.id ?? ''}
              onChange={(e) => onCameraChange(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-[#1b55f5]/20 dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-300"
            >
              {cameras.map((cam) => (
                <option key={cam.id} value={cam.id}>
                  {cam.name}
                </option>
              ))}
            </select>
          ) : null}
        </div>
      </div>

      {/* Side-by-side Live Camera (BBoxes) + Live Heatmap inside One Tile */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {/* Left Half: Live Camera Feed with Person BBoxes */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-emerald-500" />
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                {activeCamera ? activeCamera.name : 'Live Camera'}
              </span>
              {activeCamera?.zone ? (
                <span className="text-[11px] font-medium text-slate-400">
                  · {activeCamera.zone}
                </span>
              ) : null}
            </div>

            {activeCamera ? (
              <Link
                to={paths.app.cameraLive.getHref(activeCamera.id)}
                aria-label={`Open full live view for ${activeCamera.name}`}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1b55f5] hover:underline"
              >
                <span>Expand</span>
                <ExternalLink className="size-3" />
              </Link>
            ) : null}
          </div>

          {activeCamera ? (
            <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-950 dark:border-white/10">
              <StreamPlayer
                key={activeCamera.id}
                camera={activeCamera}
                isSubStream={false}
                aspectRatio="video"
                showControls={false}
                showTopHud={false}
                showTelemetryHUD={false}
                showAiOverlay={true}
                allowedClasses={['person']}
                fallbackFrameDimensions={
                  cameraMediaDimensions[activeCamera.id] ?? null
                }
                enablePTZ={false}
                autoPlay={true}
                muted={true}
                className="size-full"
              />
            </div>
          ) : (
            <div className="flex aspect-video w-full items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 text-xs text-slate-400 dark:border-white/10 dark:bg-white/[0.02]">
              No Person-enabled cameras available.
            </div>
          )}

          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>Person bounding boxes overlay</span>
            <span className="font-mono text-emerald-600 dark:text-emerald-400">
              WebRTC · Live
            </span>
          </div>
        </div>

        {/* Right Half: Embedded Live Crowd Density Heatmap */}
        <PersonCameraHeatmap
          embedded={true}
          cameras={filterCameras}
          selectedCameraId={activeCamera?.id ?? selectedCameraId}
          onCameraChange={onCameraChange}
          selectedAdoptedCamera={activeCamera}
          heatmap={heatmap}
          isLoading={isHeatmapLoading}
        />
      </div>

      {/* Multi-Camera Live Thumbnail Tiles Strip */}
      {cameras.length > 1 ? (
        <div className={tileGridClass}>
          {cameras.slice(0, 6).map((cam) => {
            const camLive = liveByCameraId.get(cam.id);
            const isSelected = activeCamera?.id === cam.id;
            const count = camLive?.current_count ?? 0;

            return (
              <button
                key={cam.id}
                type="button"
                onClick={() => onCameraChange(cam.id)}
                aria-label={`Select camera ${cam.name}`}
                className={`group flex flex-col overflow-hidden rounded-xl border text-left transition ${
                  isSelected
                    ? 'border-[#1b55f5] bg-blue-50/40 ring-1 ring-[#1b55f5] dark:bg-blue-500/10'
                    : 'border-slate-200/90 bg-slate-50/70 hover:border-slate-300 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-white/20'
                }`}
              >
                <div className="relative aspect-video w-full overflow-hidden bg-slate-950">
                  <StreamPlayer
                    camera={cam}
                    isSubStream={true}
                    aspectRatio="video"
                    showControls={false}
                    showTopHud={false}
                    showTelemetryHUD={false}
                    showAiOverlay={true}
                    allowedClasses={['person']}
                    fallbackFrameDimensions={
                      cameraMediaDimensions[cam.id] ?? null
                    }
                    enablePTZ={false}
                    autoPlay={true}
                    muted={true}
                    className="size-full"
                  />
                  <span
                    className={`absolute left-2 top-2 z-20 inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold backdrop-blur-sm ${
                      camLive?.is_stale
                        ? 'bg-amber-950/80 text-amber-300'
                        : 'bg-emerald-950/80 text-emerald-300'
                    }`}
                  >
                    <span
                      className={`size-1.5 rounded-full ${
                        camLive?.is_stale ? 'bg-amber-400' : 'bg-emerald-400'
                      }`}
                    />
                    {camLive?.is_stale ? 'STALE' : 'LIVE'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <MapPin className="size-3.5 shrink-0 text-[#1b55f5]" />
                    <span className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">
                      {cam.name}
                    </span>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                    <Users className="size-3.5" />
                    {count}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
};
