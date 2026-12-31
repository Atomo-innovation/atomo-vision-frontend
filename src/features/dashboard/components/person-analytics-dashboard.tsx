import { useQueries, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  Footprints,
  MapPin,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
  TrendingUp,
  Users,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { Link } from 'react-router';

import { Button, buttonVariants } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { paths } from '@/config/paths';
import { useAdoptedCameras } from '@/features/cameras/adopted/api/get-adopted-cameras';
import { useDetectionEvents } from '@/features/cameras/history/api/get-detection-events';
import { useCameraVisibility } from '@/hooks/use-camera-visibility';
import {
  getCameraAssignmentsQueryOptions,
  getDeviceDesiredJobsQueryOptions,
} from '@/services/camera-assignments.service';

import {
  usePersonAnalyticsFilters,
  usePersonCameraHeatmap,
  usePersonFootfall,
  usePersonLiveOccupancy,
  usePersonZoneDensity,
  useZoneOccupancyConfigs,
} from '../api/person-analytics';
import type {
  FootfallInterval,
  OccupancyStatus,
  PersonTimeRange,
  ZoneType,
} from '../types/person-analytics';

import { PersonFootfallChart } from './person-footfall-chart';
import { PersonLiveSurveillance } from './person-live-surveillance';
import { PersonRecentEvents } from './person-recent-events';
import {
  ZoneOccupancyConfigDialog,
  type ZoneConfigTarget,
} from './zone-occupancy-config-dialog';

interface PersonAnalyticsDashboardProps {
  onViewHistory?: () => void;
}

const STATUS_BADGE: Record<
  OccupancyStatus,
  { label: string; badge: string; bar: string }
> = {
  free: {
    label: 'Free',
    badge:
      'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/50 dark:bg-emerald-950/40 dark:text-emerald-300',
    bar: 'bg-emerald-500',
  },
  filling: {
    label: 'Filling',
    badge:
      'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/50 dark:bg-amber-950/40 dark:text-amber-300',
    bar: 'bg-amber-500',
  },
  full: {
    label: 'Full',
    badge:
      'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/50 dark:bg-rose-950/40 dark:text-rose-300',
    bar: 'bg-rose-500',
  },
  unknown: {
    label: 'No Limit',
    badge:
      'border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300',
    bar: 'bg-[#1b55f5]',
  },
};

const selectClass =
  'h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 shadow-sm outline-none focus:ring-2 focus:ring-[#1b55f5]/20 dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-200';

const toIsoOrUndefined = (value: string): string | undefined => {
  if (!value) return undefined;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
};

const formatRelativeTimestamp = (value?: string | null): string => {
  if (!value) return 'No frames yet';
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) return value;
  const diffSec = Math.max(0, Math.round((Date.now() - parsed) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  return new Date(parsed).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
};

const normalizeZoneType = (value?: string): ZoneType => {
  if (
    value === 'building' ||
    value === 'floor' ||
    value === 'area' ||
    value === 'room'
  ) {
    return value;
  }
  return 'area';
};

const MiniSparkline: React.FC<{
  values: number[];
  stroke: string;
  gradientId: string;
}> = ({ values, stroke, gradientId }) => {
  const series = values.length >= 2 ? values : [0, values[0] ?? 0, 0];
  const max = Math.max(...series, 1);
  const w = 96;
  const h = 34;
  const coords = series.map((val, idx) => {
    const x = (idx / Math.max(1, series.length - 1)) * w;
    const y = h - 4 - (Math.max(0, val) / max) * (h - 8);
    return { x, y };
  });
  const line = coords
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
    .join(' ');
  const area = `${line} L ${coords[coords.length - 1].x} ${h} L ${coords[0].x} ${h} Z`;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="h-9 w-24 shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.24" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradientId})`} />
      <path
        d={line}
        fill="none"
        stroke={stroke}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export const PersonAnalyticsDashboard: React.FC<
  PersonAnalyticsDashboardProps
> = ({ onViewHistory }) => {
  const [timeRange, setTimeRange] = useState<PersonTimeRange>('24h');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [zoneId, setZoneId] = useState('');
  const [cameraId, setCameraId] = useState('');
  const [interval, setInterval] = useState<FootfallInterval | ''>('');
  const [activeCameraSelection, setActiveCameraSelection] = useState('');
  const [configTarget, setConfigTarget] = useState<ZoneConfigTarget | null>(
    null,
  );

  const { hiddenCameraIds, isCameraVisible } = useCameraVisibility();
  const filtersQuery = usePersonAnalyticsFilters();
  const filters = filtersQuery.data;
  const backendCameras = useMemo(
    () => filters?.cameras ?? [],
    [filters?.cameras],
  );
  const allCameras = useMemo(
    () => backendCameras.filter((cam) => isCameraVisible(cam.camera_id)),
    [backendCameras, isCameraVisible],
  );
  const hasHiddenCameras = allCameras.length < backendCameras.length;
  const backendZones = useMemo(() => filters?.zones ?? [], [filters?.zones]);
  const allZones = useMemo(() => {
    if (!hasHiddenCameras) return backendZones;
    const visibleZoneIds = new Set(
      allCameras
        .map((cam) => cam.zone_id)
        .filter((id): id is string => Boolean(id)),
    );
    return backendZones.filter((zone) => visibleZoneIds.has(zone.zone_id));
  }, [allCameras, backendZones, hasHiddenCameras]);

  const effectiveZoneId =
    zoneId && allZones.some((zone) => zone.zone_id === zoneId) ? zoneId : '';

  const filteredCameras = useMemo(() => {
    if (!effectiveZoneId) return allCameras;
    return allCameras.filter((cam) => cam.zone_id === effectiveZoneId);
  }, [allCameras, effectiveZoneId]);

  const effectiveCameraId =
    cameraId && allCameras.some((cam) => cam.camera_id === cameraId)
      ? cameraId
      : '';
  const apiCameraId =
    effectiveCameraId ||
    (hasHiddenCameras && filteredCameras.length === 1
      ? filteredCameras[0].camera_id
      : '');

  const isModelConfigured = Boolean(
    filters?.is_person_model_configured && backendCameras.length > 0,
  );
  const allHiddenByUser = isModelConfigured && allCameras.length === 0;
  const isConfigured = isModelConfigured && allCameras.length > 0;

  const adoptedCamerasQuery = useAdoptedCameras({
    queryConfig: { enabled: isConfigured },
  });
  const matchedAdoptedCameras = useMemo(() => {
    const allowedIds = new Set(filteredCameras.map((cam) => cam.camera_id));
    return (adoptedCamerasQuery.data ?? []).filter((cam) =>
      allowedIds.has(cam.id),
    );
  }, [adoptedCamerasQuery.data, filteredCameras]);

  const uniqueDeviceIds = useMemo(
    () =>
      Array.from(
        new Set(
          matchedAdoptedCameras
            .map((cam) => cam.companyDeviceId)
            .filter(Boolean),
        ),
      ),
    [matchedAdoptedCameras],
  );

  const assignmentQueries = useQueries({
    queries: uniqueDeviceIds.map((deviceId) => ({
      ...getCameraAssignmentsQueryOptions(deviceId),
      retry: false,
    })),
  });

  const desiredJobQueries = useQueries({
    queries: uniqueDeviceIds.map((deviceId) => ({
      ...getDeviceDesiredJobsQueryOptions(deviceId),
      retry: false,
    })),
  });

  const runningJobCameraIds = useMemo(() => {
    const runningIds = new Set<string>();
    for (const query of assignmentQueries) {
      for (const item of query.data ?? []) {
        if (item.is_deleted) continue;
        const status = String(item.status || '').toLowerCase();
        const runtime = String(item.runtime_status || '').toLowerCase();
        if (status === 'running' || runtime === 'running') {
          runningIds.add(String(item.camera_id));
        }
      }
    }
    for (const query of desiredJobQueries) {
      const jobs = query.data?.jobs ?? {};
      for (const job of Object.values(jobs)) {
        if (!job?.camera_id) continue;
        const models = job.models ?? [];
        const hasPersonModel =
          models.length === 0 ||
          models.some((m) =>
            String(m.model_name ?? m.model_type ?? '')
              .toLowerCase()
              .includes('person'),
          );
        if (hasPersonModel) {
          runningIds.add(String(job.camera_id));
        }
      }
    }
    return runningIds;
  }, [assignmentQueries, desiredJobQueries]);

  const fromIso = useMemo(() => toIsoOrUndefined(customFrom), [customFrom]);
  const toIso = useMemo(() => toIsoOrUndefined(customTo), [customTo]);
  const customReady = timeRange !== 'custom' || Boolean(fromIso && toIso);

  const liveQuery = usePersonLiveOccupancy(
    {
      zoneId: effectiveZoneId || undefined,
      cameraId: apiCameraId || undefined,
    },
    { enabled: isConfigured },
  );

  const visibleLiveCameras = useMemo(
    () =>
      (liveQuery.data?.cameras ?? []).filter((item) =>
        isCameraVisible(item.camera_id),
      ),
    [liveQuery.data?.cameras, isCameraVisible],
  );

  const rankedCameras = useMemo(() => {
    const liveById = new Map(
      visibleLiveCameras.map((item) => [item.camera_id, item]),
    );
    const scoreOf = (cam: (typeof filteredCameras)[number]) => {
      const liveCam = liveById.get(cam.camera_id);
      let score = 0;
      if (runningJobCameraIds.has(cam.camera_id)) score += 100;
      if (liveCam && !liveCam.is_stale) score += 20;
      if ((liveCam?.current_count ?? 0) > 0) score += 10;
      if ((cam.camera_status || '').toLowerCase() === 'online') score += 5;
      return score;
    };
    return filteredCameras
      .map((cam, index) => ({ cam, index, score: scoreOf(cam) }))
      .sort((a, b) => b.score - a.score || a.index - b.index)
      .map((entry) => entry.cam);
  }, [filteredCameras, visibleLiveCameras, runningJobCameraIds]);

  const personAdoptedCameras = useMemo(() => {
    const rankIndex = new Map(
      rankedCameras.map((cam, idx) => [cam.camera_id, idx]),
    );
    return [...matchedAdoptedCameras].sort(
      (a, b) =>
        (rankIndex.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
        (rankIndex.get(b.id) ?? Number.MAX_SAFE_INTEGER),
    );
  }, [matchedAdoptedCameras, rankedCameras]);

  const selectedFocusCameraId = useMemo(() => {
    if (effectiveCameraId) return effectiveCameraId;
    if (
      activeCameraSelection &&
      rankedCameras.some((cam) => cam.camera_id === activeCameraSelection)
    ) {
      return activeCameraSelection;
    }
    return rankedCameras[0]?.camera_id ?? '';
  }, [effectiveCameraId, activeCameraSelection, rankedCameras]);

  const footfallQuery = usePersonFootfall(
    {
      timeRange,
      fromTime: fromIso,
      toTime: toIso,
      zoneId: effectiveZoneId || undefined,
      cameraId: apiCameraId || undefined,
      interval,
    },
    { enabled: isConfigured && customReady },
  );

  const zoneDensityQuery = usePersonZoneDensity(
    {
      timeRange,
      fromTime: fromIso,
      toTime: toIso,
      zoneId: effectiveZoneId || undefined,
      cameraId: apiCameraId || undefined,
    },
    { enabled: isConfigured && customReady },
  );

  const cameraHeatmapQuery = usePersonCameraHeatmap(
    {
      cameraId: selectedFocusCameraId,
      timeRange,
      fromTime: fromIso,
      toTime: toIso,
    },
    { enabled: isConfigured && customReady && Boolean(selectedFocusCameraId) },
  );

  const configsQuery = useZoneOccupancyConfigs({ enabled: isConfigured });
  const recentMediaQuery = useDetectionEvents({
    filters: {
      class_name: 'person',
      camera_id: apiCameraId || undefined,
      page: 1,
      page_size: 20,
      sort_by: 'created_at',
      sort_order: 'desc',
    },
    queryConfig: { enabled: isConfigured },
  });

  const recentMediaItems = recentMediaQuery.data?.items;
  const cameraMediaDimensions = useMemo(() => {
    const map: Record<string, { width: number; height: number }> = {};
    for (const item of recentMediaItems ?? []) {
      const camId = item.camera_id;
      const w = Number(item.media_width);
      const h = Number(item.media_height);
      if (
        camId &&
        !map[camId] &&
        Number.isFinite(w) &&
        Number.isFinite(h) &&
        w > 0 &&
        h > 0
      ) {
        map[camId] = { width: w, height: h };
      }
    }
    return map;
  }, [recentMediaItems]);
  const configsData = configsQuery.data;
  const configByZoneId = useMemo(() => {
    const map = new Map<string, NonNullable<typeof configsData>[number]>();
    for (const cfg of configsData ?? []) {
      map.set(cfg.zone_id, cfg);
    }
    return map;
  }, [configsData]);

  const zoneDensityZones = zoneDensityQuery.data?.zones;
  const zoneDensityById = useMemo(() => {
    const map = new Map<string, NonNullable<typeof zoneDensityZones>[number]>();
    for (const item of zoneDensityZones ?? []) {
      map.set(item.zone_id, item);
    }
    return map;
  }, [zoneDensityZones]);

  const handleZoneChange = (nextZoneId: string) => {
    setZoneId(nextZoneId);
    setActiveCameraSelection('');
    if (
      cameraId &&
      nextZoneId &&
      !allCameras.some(
        (cam) => cam.camera_id === cameraId && cam.zone_id === nextZoneId,
      )
    ) {
      setCameraId('');
    }
  };

  const queryClient = useQueryClient();

  const handleRefreshAll = () => {
    void filtersQuery.refetch();
    void liveQuery.refetch();
    void footfallQuery.refetch();
    void zoneDensityQuery.refetch();
    void recentMediaQuery.refetch();
    void queryClient.invalidateQueries({
      queryKey: ['detection-events', 'search'],
    });
    if (selectedFocusCameraId) {
      void cameraHeatmapQuery.refetch();
    }
  };

  if (filtersQuery.isPending) {
    return (
      <div className="space-y-4 py-2">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-28 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }

  if (filtersQuery.isError) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-rose-50/60 p-8 text-center dark:border-rose-900/40 dark:bg-rose-950/20">
        <AlertTriangle className="mb-3 size-8 text-rose-500" />
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Unable to Load Person Analytics
        </h2>
        <p className="mt-1 max-w-md text-xs text-slate-600 dark:text-slate-300">
          Failed to reach the person analytics service. Make sure the backend is
          running and try again.
        </p>
        <Button
          type="button"
          size="sm"
          className="mt-4"
          onClick={() => void filtersQuery.refetch()}
        >
          Retry
        </Button>
      </div>
    );
  }

  if (!isModelConfigured) {
    return (
      <div className="mx-auto my-6 flex max-w-xl flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-sm dark:border-white/15 dark:bg-brand-dark-card">
        <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-[#1b55f5]/10 text-[#1b55f5]">
          <Users className="size-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          Person Detection Model Not Active
        </h2>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          {filters?.setup_prompt ||
            'Assign the Person detection model to at least one camera to view live occupancy, footfall trends, and crowd density heatmaps.'}
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <Link
            to={paths.app.cameras.getHref()}
            className={buttonVariants({ size: 'sm' })}
          >
            Assign in Cameras
          </Link>
          <Link
            to={paths.app.models.getHref()}
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
          >
            Configure Models
          </Link>
        </div>
      </div>
    );
  }

  if (allHiddenByUser) {
    return (
      <div className="mx-auto my-6 flex max-w-xl flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-sm dark:border-white/15 dark:bg-brand-dark-card">
        <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300">
          <Users className="size-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          All Cameras Hidden from Person Analytics
        </h2>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Every camera is currently toggled off. Turn on the Visibility toggle
          for one or more cameras on the Cameras page to display them here.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <Link
            to={paths.app.cameras.getHref()}
            className={buttonVariants({ size: 'sm' })}
          >
            Manage in Cameras
          </Link>
        </div>
      </div>
    );
  }

  const liveData = liveQuery.data;
  const footfallData = footfallQuery.data;
  const points = footfallData?.points ?? [];
  const overallStatus: OccupancyStatus = liveData?.overall_status ?? 'unknown';
  const overallBadge = STATUS_BADGE[overallStatus] ?? STATUS_BADGE.unknown;
  const displayedTotalOccupancy =
    hasHiddenCameras && !apiCameraId
      ? visibleLiveCameras.reduce(
          (sum, cam) => sum + (cam.current_count ?? 0),
          0,
        )
      : (liveData?.total_occupancy ?? 0);

  const isRefreshing =
    liveQuery.isFetching ||
    footfallQuery.isFetching ||
    zoneDensityQuery.isFetching ||
    cameraHeatmapQuery.isFetching;

  const visibleZoneIdSet = new Set(allZones.map((zone) => zone.zone_id));
  const visibleLiveZones = hasHiddenCameras
    ? (liveData?.zones ?? []).filter((zone) =>
        visibleZoneIdSet.has(zone.zone_id),
      )
    : (liveData?.zones ?? []);

  const maxZoneOccupancy = Math.max(
    1,
    ...visibleLiveZones.map((z) =>
      Math.max(z.current_occupancy, z.max_capacity ?? 0),
    ),
  );

  return (
    <div className="space-y-3 pb-4">
      {/* Compact Global Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/90 bg-white px-3 py-2.5 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-800/40 dark:bg-emerald-950/40 dark:text-emerald-300">
            <span className="size-2 rounded-full bg-emerald-500" />
            Live · {allCameras.length}{' '}
            {allCameras.length === 1 ? 'camera' : 'cameras'}
          </span>

          <select
            aria-label="Time range"
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value as PersonTimeRange)}
            className={selectClass}
          >
            <option value="today">Today</option>
            <option value="24h">Last 24 Hours</option>
            <option value="7d">Last 7 Days</option>
            <option value="weekly">Weekly</option>
            <option value="custom">Custom Range</option>
          </select>

          {timeRange === 'custom' ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="datetime-local"
                aria-label="From time"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className={selectClass}
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="datetime-local"
                aria-label="To time"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className={selectClass}
              />
            </div>
          ) : null}

          <select
            aria-label="Filter by zone"
            value={effectiveZoneId}
            onChange={(e) => handleZoneChange(e.target.value)}
            className={selectClass}
          >
            <option value="">All Zones ({allZones.length})</option>
            {allZones.map((zone) => (
              <option key={zone.zone_id} value={zone.zone_id}>
                {zone.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by camera"
            value={effectiveCameraId}
            onChange={(e) => setCameraId(e.target.value)}
            className={selectClass}
          >
            <option value="">All Cameras ({filteredCameras.length})</option>
            {filteredCameras.map((camera) => (
              <option key={camera.camera_id} value={camera.camera_id}>
                {camera.camera_name}
              </option>
            ))}
          </select>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleRefreshAll}
          disabled={isRefreshing}
        >
          <RefreshCw
            className={`mr-1.5 size-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
          />
          Refresh
        </Button>
      </div>

      {/* Main Split Grid: Left (Live Crowd Monitoring) | Right (2x2 KPI Boxes + Side-by-Side Zone & Events + Trend Graph) */}
      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-12">
        {/* Left Column: Live Crowd Monitoring */}
        <div className="flex flex-col gap-3 lg:col-span-6">
          <PersonLiveSurveillance
            cameras={personAdoptedCameras}
            filterCameras={filteredCameras}
            selectedCameraId={selectedFocusCameraId}
            onCameraChange={setActiveCameraSelection}
            liveCameras={visibleLiveCameras}
            cameraMediaDimensions={cameraMediaDimensions}
            heatmap={cameraHeatmapQuery.data}
            isHeatmapLoading={cameraHeatmapQuery.isPending}
          />
        </div>

        {/* Right Column: 2x2 Square KPI Grid + Side-by-Side Zone Occupancy & Recent Events + Trend Graph */}
        <div className="flex flex-col gap-3 lg:col-span-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex min-h-[144px] flex-col justify-between gap-2 rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <Users className="size-4 shrink-0 text-[#1b55f5]" />
                  <p className="truncate text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Live Occupancy
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${overallBadge.badge}`}
                >
                  {overallBadge.label}
                </span>
              </div>
              <div className="flex items-end justify-between gap-2">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-3xl font-extrabold tabular-nums leading-none text-slate-900 dark:text-white">
                    {displayedTotalOccupancy}
                  </span>
                  {liveData?.total_capacity ? (
                    <span className="text-xs font-semibold text-slate-400">
                      / {liveData.total_capacity} (
                      {liveData.overall_utilization_pct?.toFixed(0) ?? 0}%)
                    </span>
                  ) : null}
                </div>
                <MiniSparkline
                  values={points.map((p) => p.avg_occupancy)}
                  stroke="#1b55f5"
                  gradientId="sparkLive"
                />
              </div>
              <p className="text-[11px] text-slate-400">
                Updated {formatRelativeTimestamp(liveData?.evaluated_at)}
              </p>
            </div>

            <div className="flex min-h-[144px] flex-col justify-between gap-2 rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
              <div className="flex items-center gap-2">
                <TrendingUp className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <p className="truncate text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Peak Occupancy
                </p>
              </div>
              <div className="flex items-end justify-between gap-2">
                <div className="text-3xl font-extrabold tabular-nums leading-none text-slate-900 dark:text-white">
                  {footfallData?.peak_occupancy ?? 0}
                </div>
                <MiniSparkline
                  values={points.map((p) => p.peak_count)}
                  stroke="#10b981"
                  gradientId="sparkPeak"
                />
              </div>
              <p className="text-[11px] text-slate-400">
                Max concurrent in range
              </p>
            </div>

            <div className="flex min-h-[144px] flex-col justify-between gap-2 rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
              <div className="flex items-center gap-2">
                <Activity className="size-4 shrink-0 text-violet-600 dark:text-violet-400" />
                <p className="truncate text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Average Occupancy
                </p>
              </div>
              <div className="flex items-end justify-between gap-2">
                <div className="text-3xl font-extrabold tabular-nums leading-none text-slate-900 dark:text-white">
                  {(footfallData?.avg_occupancy ?? 0).toFixed(1)}
                </div>
                <MiniSparkline
                  values={points.map((p) => p.avg_occupancy)}
                  stroke="#8b5cf6"
                  gradientId="sparkAvg"
                />
              </div>
              <p className="text-[11px] text-slate-400">
                Mean crowd per sample
              </p>
            </div>

            <div className="flex min-h-[144px] flex-col justify-between gap-2 rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
              <div className="flex items-center gap-2">
                <Footprints className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <p className="truncate text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Unique Footfall
                </p>
              </div>
              <div className="flex items-end justify-between gap-2">
                <div className="text-3xl font-extrabold tabular-nums leading-none text-slate-900 dark:text-white">
                  {footfallData?.total_unique_tracks ?? 0}
                </div>
                <MiniSparkline
                  values={points.map((p) => p.unique_track_count)}
                  stroke="#f59e0b"
                  gradientId="sparkFootfall"
                />
              </div>
              <p className="text-[11px] text-slate-400">
                Distinct tracks observed
              </p>
            </div>
          </div>

          {/* Zone-wise Occupancy & Recent Person Events side by side */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <section className="flex h-full flex-col rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MapPin className="size-4 text-[#1b55f5]" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Zone-wise Occupancy
                  </h3>
                </div>
                <span className="text-[11px] text-slate-400">
                  Click zone to filter
                </span>
              </div>

              {visibleLiveZones.length === 0 ? (
                <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400 dark:border-white/10">
                  No zone occupancy records available.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {visibleLiveZones.map((zone) => {
                    const status = zone.status ?? 'unknown';
                    const statusStyle =
                      STATUS_BADGE[status] ?? STATUS_BADGE.unknown;
                    const savedConfig = configByZoneId.get(zone.zone_id);
                    const density = zoneDensityById.get(zone.zone_id);
                    const barPct = zone.max_capacity
                      ? Math.min(100, Math.max(0, zone.utilization_pct ?? 0))
                      : Math.min(
                          100,
                          Math.round(
                            (zone.current_occupancy / maxZoneOccupancy) * 100,
                          ),
                        );
                    const isSelected = effectiveZoneId === zone.zone_id;

                    return (
                      <div
                        key={zone.zone_id}
                        className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 transition ${
                          isSelected
                            ? 'border-[#1b55f5] bg-blue-50/40 dark:bg-blue-500/10'
                            : 'border-slate-200/80 bg-slate-50/50 dark:border-white/10 dark:bg-white/[0.02]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            handleZoneChange(isSelected ? '' : zone.zone_id)
                          }
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-1.5">
                              <span className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">
                                {zone.zone_name}
                              </span>
                              {savedConfig?.is_restricted ? (
                                <span
                                  title="Restricted zone"
                                  className="inline-flex items-center gap-0.5 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                                >
                                  <ShieldAlert className="size-2.5" />
                                  Restricted
                                </span>
                              ) : null}
                            </div>
                            <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-slate-700 dark:text-slate-200">
                              {zone.current_occupancy}
                              {zone.max_capacity
                                ? ` / ${zone.max_capacity}`
                                : ''}
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-center gap-2">
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${statusStyle.bar}`}
                                style={{ width: `${barPct}%` }}
                              />
                            </div>
                            {density ? (
                              <span className="shrink-0 font-mono text-[10px] text-slate-400">
                                Avg {density.avg_occupancy.toFixed(1)} · Pk{' '}
                                {density.peak_occupancy}
                              </span>
                            ) : null}
                          </div>
                        </button>

                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusStyle.badge}`}
                        >
                          {statusStyle.label}
                        </span>

                        <button
                          type="button"
                          onClick={() =>
                            setConfigTarget({
                              zoneId: zone.zone_id,
                              zoneName: zone.zone_name,
                              zoneType: normalizeZoneType(
                                savedConfig?.zone_type ?? zone.zone_type,
                              ),
                              maxCapacity:
                                savedConfig?.max_capacity ??
                                zone.max_capacity ??
                                null,
                              fillingThresholdPct:
                                savedConfig?.filling_threshold_pct ??
                                zone.filling_threshold_pct ??
                                60,
                              fullThresholdPct:
                                savedConfig?.full_threshold_pct ??
                                zone.full_threshold_pct ??
                                90,
                              isRestricted: savedConfig?.is_restricted ?? false,
                            })
                          }
                          aria-label={`Configure ${zone.zone_name}`}
                          title="Configure zone capacity"
                          className="shrink-0 rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 transition hover:text-slate-900 dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-400 dark:hover:text-white"
                        >
                          <SlidersHorizontal className="size-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <PersonRecentEvents
              cameraId={effectiveCameraId || undefined}
              zoneId={effectiveZoneId || undefined}
              hiddenCameraIds={hasHiddenCameras ? hiddenCameraIds : []}
              onViewAll={onViewHistory}
            />
          </div>

          {/* Footfall & Occupancy Graph */}
          <PersonFootfallChart
            points={points}
            interval={footfallData?.interval ?? 'hour'}
            selectedInterval={interval}
            onIntervalChange={setInterval}
            isLoading={footfallQuery.isPending}
          />
        </div>
      </div>

      <ZoneOccupancyConfigDialog
        target={configTarget}
        onClose={() => setConfigTarget(null)}
      />
    </div>
  );
};
