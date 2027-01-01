import {
  ExternalLink,
  Flame,
  Grid3X3,
  MapPin,
  Users,
  Video,
} from 'lucide-react';
import React, { useState } from 'react';
import { Link } from 'react-router';

import { paths } from '@/config/paths';
import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import { StreamPlayer } from '@/features/cameras/live/components/stream-player';

import type {
  CameraHeatmapResponse,
  CameraLiveOccupancyDTO,
  PersonCameraFilterItem,
} from '../types/person-analytics';

import { PersonHeatmapCanvas } from './person-camera-heatmap';

interface PersonLiveSurveillanceProps {
  cameras: AdoptedCamera[];
  filterCameras: PersonCameraFilterItem[];
  selectedCameraId: string;
  onCameraChange: (cameraId: string) => void;
  liveCameras?: CameraLiveOccupancyDTO[];
  cameraMediaDimensions?: Record<string, { width: number; height: number }>;
  heatmap?: CameraHeatmapResponse;
  isHeatmapLoading?: boolean;
  hiddenCount?: number;
}

const TILE_COUNT_COLOR_CLASSES = [
  'text-emerald-600 dark:text-emerald-400',
  'text-[#1b55f5] dark:text-blue-400',
  'text-amber-600 dark:text-amber-400',
];

export const PersonLiveSurveillance: React.FC<PersonLiveSurveillanceProps> = ({
  cameras,
  filterCameras,
  selectedCameraId,
  onCameraChange,
  liveCameras = [],
  cameraMediaDimensions = {},
  heatmap,
  isHeatmapLoading = false,
  hiddenCount = 0,
}) => {
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [showCellHits, setShowCellHits] = useState(false);

  const activeCamera =
    cameras.find((cam) => cam.id === selectedCameraId) ?? cameras[0] ?? null;

  const liveByCameraId = new Map(
    liveCameras.map((item) => [item.camera_id, item]),
  );
  const filterByCameraId = new Map(
    filterCameras.map((item) => [item.camera_id, item]),
  );
  const liveInfo = activeCamera
    ? liveByCameraId.get(activeCamera.id)
    : undefined;

  // Keep only unselected cameras in the compact thumbnail strip below the main stream.
  const otherCameras = activeCamera
    ? cameras.filter((cam) => cam.id !== activeCamera.id)
    : [];

  const activeHeroLabel = activeCamera
    ? [
        activeCamera.name,
        activeCamera.zone || filterByCameraId.get(activeCamera.id)?.zone_id
          ? activeCamera.zone
          : null,
      ]
        .filter(Boolean)
        .join(' | ')
    : 'Live Camera';

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
      {/* Header matching reference card */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Video className="size-4 text-[#1b55f5]" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Live Crowd Monitoring
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-200 dark:hover:bg-white/10">
            <input
              type="checkbox"
              aria-label="Heatmap overlay"
              checked={showHeatmap}
              onChange={(e) => setShowHeatmap(e.target.checked)}
              className="accent-[#1b55f5]"
            />
            <Flame className="size-3.5 text-orange-500" />
            <span>Heatmap</span>
          </label>

          {showHeatmap ? (
            <>
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 dark:border-white/10 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={showGrid}
                  onChange={(e) => setShowGrid(e.target.checked)}
                  className="accent-[#1b55f5]"
                />
                <Grid3X3 className="size-3" />
                Grid
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 dark:border-white/10 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={showCellHits}
                  onChange={(e) => setShowCellHits(e.target.checked)}
                  className="accent-[#1b55f5]"
                />
                Hits
              </label>
            </>
          ) : null}

          {cameras.length > 0 ? (
            <select
              aria-label="Surveillance camera"
              value={activeCamera?.id ?? ''}
              onChange={(e) => onCameraChange(e.target.value)}
              className="h-7 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-[#1b55f5]/20 dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-300"
            >
              {cameras.map((cam) => (
                <option key={cam.id} value={cam.id}>
                  {cam.name}
                </option>
              ))}
            </select>
          ) : null}

          {liveInfo ? (
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-bold tabular-nums text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200">
              {liveInfo.current_count}{' '}
              {liveInfo.current_count === 1 ? 'person' : 'people'}
            </span>
          ) : null}

          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
            <span className="size-2 rounded-full bg-emerald-500" />
            LIVE
          </span>
        </div>
      </div>

      {/* Main Hero Live Feed (with optional Heatmap canvas overlay) */}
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

          {showHeatmap ? (
            <PersonHeatmapCanvas
              heatmap={heatmap}
              showGrid={showGrid}
              showCellHits={showCellHits}
              className="pointer-events-none absolute inset-0 z-10 size-full"
            />
          ) : null}

          <div className="pointer-events-none absolute left-3 top-3 z-20 rounded-md bg-slate-950/75 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
            {activeHeroLabel}
          </div>

          <Link
            to={paths.app.cameraLive.getHref(activeCamera.id)}
            aria-label={`Open full live view for ${activeCamera.name}`}
            className="absolute right-3 top-3 z-20 inline-flex items-center gap-1 rounded-md bg-slate-950/70 px-2 py-1 text-[11px] font-semibold text-white/90 backdrop-blur-sm transition hover:bg-slate-950"
          >
            <span>Expand</span>
            <ExternalLink className="size-3" />
          </Link>

          {showHeatmap &&
          !isHeatmapLoading &&
          (heatmap?.cells?.length ?? 0) === 0 ? (
            <div className="pointer-events-none absolute inset-x-0 bottom-2 z-20 flex justify-center">
              <span className="rounded-full border border-white/15 bg-slate-900/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-200 backdrop-blur-sm">
                No heatmap hits in range
              </span>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 text-center text-xs text-slate-500 dark:border-white/10 dark:bg-white/[0.02] dark:text-slate-400">
          {hiddenCount > 0 ? (
            <>
              <p className="font-semibold text-slate-700 dark:text-slate-200">
                Camera feeds hidden for privacy
              </p>
              <p className="max-w-sm">
                Occupancy, footfall, and zone counts still include all running
                cameras. Turn on Visibility in Cameras to show feeds here.
              </p>
              <Link
                to={paths.app.cameras.getHref()}
                className="mt-1 inline-flex items-center rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 transition hover:border-[#1b55f5] hover:text-[#1b55f5] dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-200"
              >
                Manage in Cameras
              </Link>
            </>
          ) : (
            <span>No Person-enabled cameras available.</span>
          )}
        </div>
      )}

      {/* Heatmap Density Legend when Heatmap overlay is active */}
      {showHeatmap ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-1.5 text-[11px] text-slate-600 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <span className="size-2 rounded-full bg-sky-400" />
              Low
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="size-2 rounded-full bg-amber-500" />
              Medium
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="size-2 rounded-full bg-red-500" />
              High
            </span>
          </div>
          <div className="flex items-center gap-3 font-mono">
            <span>Total hits: {heatmap?.total_hits ?? 0}</span>
            <span>Peak cell: {heatmap?.max_cell_hits ?? 0}</span>
          </div>
        </div>
      ) : null}

      {/* Small Thumbnail Strip for Unselected Cameras */}
      {otherCameras.length > 0 ? (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {otherCameras.slice(0, 6).map((cam, index) => {
            const camLive = liveByCameraId.get(cam.id);
            const count = camLive?.current_count ?? 0;
            const countColor =
              TILE_COUNT_COLOR_CLASSES[index % TILE_COUNT_COLOR_CLASSES.length];

            return (
              <button
                key={cam.id}
                type="button"
                onClick={() => onCameraChange(cam.id)}
                aria-label={`Select camera ${cam.name}`}
                className="group flex flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-slate-50/70 text-left transition hover:border-[#1b55f5]/60 hover:bg-white dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-white/25"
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
                </div>

                <div className="flex items-center justify-between gap-2 bg-white px-2.5 py-2 dark:bg-brand-dark-card">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <MapPin className="size-3.5 shrink-0 text-[#1b55f5]" />
                    <span className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">
                      {cam.name}
                    </span>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 text-xs font-extrabold tabular-nums ${countColor}`}
                  >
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
