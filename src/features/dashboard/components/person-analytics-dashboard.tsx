import {
  Activity,
  AlertTriangle,
  Camera,
  ExternalLink,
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

import {
  usePersonAnalyticsFilters,
  usePersonCameraHeatmap,
  usePersonFootfall,
  usePersonLiveOccupancy,
  usePersonZoneDensity,
  useZoneOccupancyConfigs,
} from '../api/person-analytics';
import type {
  DensityLevel,
  FootfallInterval,
  OccupancyStatus,
  PersonTimeRange,
  ZoneType,
} from '../types/person-analytics';

import { PersonCameraHeatmap } from './person-camera-heatmap';
import { PersonFootfallChart } from './person-footfall-chart';
import { PersonLiveSurveillance } from './person-live-surveillance';
import {
  ZoneOccupancyConfigDialog,
  type ZoneConfigTarget,
} from './zone-occupancy-config-dialog';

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

const DENSITY_BADGE: Record<
  DensityLevel,
  { label: string; badge: string; bar: string }
> = {
  low: {
    label: 'Low',
    badge:
      'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/50 dark:bg-emerald-950/40 dark:text-emerald-300',
    bar: 'bg-emerald-500',
  },
  medium: {
    label: 'Medium',
    badge:
      'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/50 dark:bg-amber-950/40 dark:text-amber-300',
    bar: 'bg-amber-500',
  },
  high: {
    label: 'High',
    badge:
      'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/50 dark:bg-rose-950/40 dark:text-rose-300',
    bar: 'bg-rose-500',
  },
  unknown: {
    label: 'Unknown',
    badge:
      'border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300',
    bar: 'bg-slate-400',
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

export const PersonAnalyticsDashboard: React.FC = () => {
  const [timeRange, setTimeRange] = useState<PersonTimeRange>('24h');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [zoneId, setZoneId] = useState('');
  const [cameraId, setCameraId] = useState('');
  const [interval, setInterval] = useState<FootfallInterval | ''>('');
  const [heatmapCameraIdState, setHeatmapCameraIdState] = useState('');
  const [surveillanceCameraIdState, setSurveillanceCameraIdState] =
    useState('');
  const [configTarget, setConfigTarget] = useState<ZoneConfigTarget | null>(
    null,
  );

  const filtersQuery = usePersonAnalyticsFilters();
  const filters = filtersQuery.data;
  const allCameras = useMemo(() => filters?.cameras ?? [], [filters?.cameras]);
  const allZones = useMemo(() => filters?.zones ?? [], [filters?.zones]);

  const filteredCameras = useMemo(() => {
    if (!zoneId) return allCameras;
    return allCameras.filter((cam) => cam.zone_id === zoneId);
  }, [allCameras, zoneId]);

  const isConfigured = Boolean(
    filters?.is_person_model_configured && allCameras.length > 0,
  );

  const adoptedCamerasQuery = useAdoptedCameras({
    queryConfig: { enabled: isConfigured },
  });
  const personAdoptedCameras = useMemo(() => {
    const allowedIds = new Set(filteredCameras.map((cam) => cam.camera_id));
    return (adoptedCamerasQuery.data ?? []).filter((cam) =>
      allowedIds.has(cam.id),
    );
  }, [adoptedCamerasQuery.data, filteredCameras]);

  const fromIso = useMemo(() => toIsoOrUndefined(customFrom), [customFrom]);
  const toIso = useMemo(() => toIsoOrUndefined(customTo), [customTo]);
  const customReady = timeRange !== 'custom' || Boolean(fromIso && toIso);

  const heatmapCameraId = useMemo(() => {
    if (cameraId) return cameraId;
    if (
      heatmapCameraIdState &&
      filteredCameras.some((cam) => cam.camera_id === heatmapCameraIdState)
    ) {
      return heatmapCameraIdState;
    }
    return filteredCameras[0]?.camera_id ?? '';
  }, [cameraId, heatmapCameraIdState, filteredCameras]);

  const surveillanceCameraId = useMemo(() => {
    if (cameraId) return cameraId;
    if (
      surveillanceCameraIdState &&
      personAdoptedCameras.some((cam) => cam.id === surveillanceCameraIdState)
    ) {
      return surveillanceCameraIdState;
    }
    return personAdoptedCameras[0]?.id ?? '';
  }, [cameraId, surveillanceCameraIdState, personAdoptedCameras]);

  const heatmapAdoptedCamera = useMemo(
    () =>
      personAdoptedCameras.find((cam) => cam.id === heatmapCameraId) ?? null,
    [personAdoptedCameras, heatmapCameraId],
  );

  const liveQuery = usePersonLiveOccupancy(
    {
      zoneId: zoneId || undefined,
      cameraId: cameraId || undefined,
    },
    { enabled: isConfigured },
  );

  const footfallQuery = usePersonFootfall(
    {
      timeRange,
      fromTime: fromIso,
      toTime: toIso,
      zoneId: zoneId || undefined,
      cameraId: cameraId || undefined,
      interval,
    },
    { enabled: isConfigured && customReady },
  );

  const zoneDensityQuery = usePersonZoneDensity(
    {
      timeRange,
      fromTime: fromIso,
      toTime: toIso,
      zoneId: zoneId || undefined,
      cameraId: cameraId || undefined,
    },
    { enabled: isConfigured && customReady },
  );

  const cameraHeatmapQuery = usePersonCameraHeatmap(
    {
      cameraId: heatmapCameraId,
      timeRange,
      fromTime: fromIso,
      toTime: toIso,
    },
    { enabled: isConfigured && customReady && Boolean(heatmapCameraId) },
  );

  const configsQuery = useZoneOccupancyConfigs({ enabled: isConfigured });
  const configsData = configsQuery.data;
  const configByZoneId = useMemo(() => {
    const map = new Map<string, NonNullable<typeof configsData>[number]>();
    for (const cfg of configsData ?? []) {
      map.set(cfg.zone_id, cfg);
    }
    return map;
  }, [configsData]);

  const handleZoneChange = (nextZoneId: string) => {
    setZoneId(nextZoneId);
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

  const handleRefreshAll = () => {
    void filtersQuery.refetch();
    void liveQuery.refetch();
    void footfallQuery.refetch();
    void zoneDensityQuery.refetch();
    if (heatmapCameraId) {
      void cameraHeatmapQuery.refetch();
    }
  };

  if (filtersQuery.isPending) {
    return (
      <div className="space-y-4 py-2">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-36 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-72 rounded-xl" />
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

  if (!isConfigured) {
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

  const liveData = liveQuery.data;
  const footfallData = footfallQuery.data;
  const zoneDensityData = zoneDensityQuery.data;
  const overallStatus: OccupancyStatus = liveData?.overall_status ?? 'unknown';
  const overallBadge = STATUS_BADGE[overallStatus] ?? STATUS_BADGE.unknown;

  const isRefreshing =
    liveQuery.isFetching ||
    footfallQuery.isFetching ||
    zoneDensityQuery.isFetching ||
    cameraHeatmapQuery.isFetching;

  return (
    <div className="space-y-4 pb-4">
      {/* Toolbar & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-white p-3 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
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
            value={zoneId}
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
            value={cameraId}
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

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {/* Live Occupancy & Capacity */}
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="size-5 text-emerald-600 dark:text-emerald-400" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Live Occupancy
              </p>
            </div>
            <span
              className={`rounded-full border px-2 py-0.5 text-xs font-bold ${overallBadge.badge}`}
            >
              {overallBadge.label}
            </span>
          </div>

          <div className="flex items-center justify-between rounded-2xl bg-emerald-50/70 px-4 py-3 dark:bg-emerald-500/10">
            <div className="flex items-baseline gap-1.5">
              <span className="text-4xl font-extrabold tabular-nums leading-none text-emerald-700 dark:text-emerald-300">
                {liveData?.total_occupancy ?? 0}
              </span>
              {liveData?.total_capacity ? (
                <span className="text-sm font-semibold text-emerald-800/70 dark:text-emerald-200/70">
                  / {liveData.total_capacity}
                </span>
              ) : null}
            </div>
            {liveData?.overall_utilization_pct != null ? (
              <span className="text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                {liveData.overall_utilization_pct.toFixed(0)}%
              </span>
            ) : (
              <span className="text-xs font-medium text-emerald-800/70 dark:text-emerald-200/70">
                people now
              </span>
            )}
          </div>

          <p className="text-xs text-slate-400 dark:text-slate-500">
            Updated {formatRelativeTimestamp(liveData?.evaluated_at)}
          </p>
        </div>

        {/* Peak Occupancy */}
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
          <div className="flex items-center gap-2">
            <TrendingUp className="size-5 text-[#1b55f5]" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Peak Occupancy
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-2xl bg-blue-50/80 px-4 py-3 dark:bg-blue-500/10">
            <span className="text-4xl font-extrabold tabular-nums leading-none text-blue-700 dark:text-blue-300">
              {footfallData?.peak_occupancy ?? 0}
            </span>
            <span className="text-xs font-medium text-blue-800/80 dark:text-blue-200/80">
              max concurrent people
            </span>
          </div>
          <p className="text-xs text-slate-400 dark:text-slate-500">
            Highest single-frame count in range
          </p>
        </div>

        {/* Average Occupancy */}
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
          <div className="flex items-center gap-2">
            <Activity className="size-5 text-indigo-600 dark:text-indigo-400" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Average Occupancy
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-2xl bg-indigo-50/70 px-4 py-3 dark:bg-indigo-500/10">
            <span className="text-4xl font-extrabold tabular-nums leading-none text-indigo-700 dark:text-indigo-300">
              {(footfallData?.avg_occupancy ?? 0).toFixed(1)}
            </span>
            <span className="text-xs font-medium text-indigo-900/75 dark:text-indigo-200/80">
              avg per sample
            </span>
          </div>
          <p className="text-xs text-slate-400 dark:text-slate-500">
            Mean crowd level across buckets
          </p>
        </div>

        {/* Unique Footfall */}
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
          <div className="flex items-center gap-2">
            <Footprints className="size-5 text-amber-600 dark:text-amber-400" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Unique Footfall
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-2xl bg-amber-50/80 px-4 py-3 dark:bg-amber-500/10">
            <span className="text-4xl font-extrabold tabular-nums leading-none text-amber-700 dark:text-amber-300">
              {footfallData?.total_unique_tracks ?? 0}
            </span>
            <span className="text-xs font-medium text-amber-900/75 dark:text-amber-200/80">
              unique tracked people
            </span>
          </div>
          <p className="text-xs text-slate-400 dark:text-slate-500">
            Distinct person tracks observed
          </p>
        </div>
      </div>

      {/* Live Zone Capacity & Live Cameras */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Zone Capacity Cards */}
        <section className="flex flex-col rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card lg:col-span-7">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MapPin className="size-4 text-[#1b55f5]" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Zone Occupancy &amp; Capacity
              </h3>
            </div>
            <span className="text-xs text-slate-400">
              Configure capacity limits per zone
            </span>
          </div>

          {(liveData?.zones?.length ?? 0) === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-200 p-6 text-xs text-slate-400 dark:border-white/10">
              No zone occupancy records available for the current filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {liveData?.zones?.map((zone) => {
                const status = zone.status ?? 'unknown';
                const statusStyle =
                  STATUS_BADGE[status] ?? STATUS_BADGE.unknown;
                const savedConfig = configByZoneId.get(zone.zone_id);
                const pct =
                  zone.utilization_pct != null
                    ? Math.min(100, Math.max(0, zone.utilization_pct))
                    : 0;

                return (
                  <div
                    key={zone.zone_id}
                    className="flex flex-col justify-between gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-white/10 dark:bg-white/[0.03]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                            {zone.zone_name}
                          </span>
                          {savedConfig?.is_restricted ? (
                            <span
                              title="Restricted zone"
                              className="inline-flex items-center gap-0.5 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                            >
                              <ShieldAlert className="size-3" />
                              Restricted
                            </span>
                          ) : null}
                        </div>
                        <p className="text-xs capitalize text-slate-500 dark:text-slate-400">
                          {zone.zone_type || 'area'} · {zone.camera_count ?? 0}{' '}
                          {zone.camera_count === 1 ? 'camera' : 'cameras'}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-xs font-bold ${statusStyle.badge}`}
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
                          className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 transition hover:text-slate-900 dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-400 dark:hover:text-white"
                        >
                          <SlidersHorizontal className="size-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="font-bold tabular-nums text-slate-800 dark:text-slate-100">
                          {zone.current_occupancy}
                          {zone.max_capacity
                            ? ` / ${zone.max_capacity} capacity`
                            : ' people'}
                        </span>
                        <span className="font-mono text-slate-500 dark:text-slate-400">
                          {zone.utilization_pct != null
                            ? `${zone.utilization_pct.toFixed(0)}%`
                            : 'No limit'}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                        <div
                          className={`h-full transition-all duration-300 ${statusStyle.bar}`}
                          style={{
                            width: `${zone.max_capacity ? pct : Math.min(100, zone.current_occupancy * 10)}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Live Camera Counts */}
        <section className="flex flex-col rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card lg:col-span-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Camera className="size-4 text-emerald-600 dark:text-emerald-400" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Live Camera Counts
              </h3>
            </div>
            <span className="text-xs text-slate-400">Per-camera feed</span>
          </div>

          {(liveData?.cameras?.length ?? 0) === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-200 p-6 text-xs text-slate-400 dark:border-white/10">
              No camera live occupancy data yet.
            </div>
          ) : (
            <div className="space-y-2">
              {liveData?.cameras?.map((cam) => (
                <div
                  key={cam.camera_id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5 dark:border-white/10 dark:bg-white/[0.03]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`size-2 shrink-0 rounded-full ${cam.is_stale ? 'bg-amber-400' : 'bg-emerald-500'}`}
                      />
                      <span className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">
                        {cam.camera_name}
                      </span>
                    </div>
                    <p className="mt-0.5 pl-4 text-xs text-slate-500 dark:text-slate-400">
                      {cam.is_stale ? 'Stale' : 'Live'} ·{' '}
                      {formatRelativeTimestamp(cam.last_frame_at)}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5">
                    <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-extrabold tabular-nums text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                      {cam.current_count}{' '}
                      {cam.current_count === 1 ? 'person' : 'people'}
                    </span>
                    <Link
                      to={paths.app.cameraLive.getHref(cam.camera_id)}
                      aria-label={`Open live view for ${cam.camera_name}`}
                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 transition hover:text-[#1b55f5] dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-400"
                    >
                      <ExternalLink className="size-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Live Person Surveillance (BBoxes) + Live Crowd Density Heatmap */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <PersonLiveSurveillance
            cameras={personAdoptedCameras}
            selectedCameraId={surveillanceCameraId}
            onCameraChange={setSurveillanceCameraIdState}
            liveCameras={liveData?.cameras}
          />
        </div>
        <div className="lg:col-span-6">
          {heatmapCameraId ? (
            <PersonCameraHeatmap
              cameras={filteredCameras}
              selectedCameraId={heatmapCameraId}
              onCameraChange={setHeatmapCameraIdState}
              selectedAdoptedCamera={heatmapAdoptedCamera}
              heatmap={cameraHeatmapQuery.data}
              isLoading={cameraHeatmapQuery.isPending}
            />
          ) : null}
        </div>
      </div>

      {/* Footfall Timeseries + Zone Density Breakdown */}
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <PersonFootfallChart
            points={footfallData?.points ?? []}
            interval={footfallData?.interval ?? 'hour'}
            selectedInterval={interval}
            onIntervalChange={setInterval}
            isLoading={footfallQuery.isPending}
          />
        </div>

        {/* Zone Density Heatmap Summary */}
        <div className="flex flex-col rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card xl:col-span-4">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Zone Density Breakdown
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click a zone to filter the dashboard
            </p>
          </div>

          {zoneDensityQuery.isPending ? (
            <div className="flex flex-1 items-center justify-center text-xs text-slate-400">
              Loading zone density…
            </div>
          ) : (zoneDensityData?.zones?.length ?? 0) === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-200 p-6 text-xs text-slate-400 dark:border-white/10">
              No zone density metrics for this period.
            </div>
          ) : (
            <div className="space-y-2.5">
              {zoneDensityData?.zones?.map((zone) => {
                const density = zone.density_level ?? 'unknown';
                const densityStyle =
                  DENSITY_BADGE[density] ?? DENSITY_BADGE.unknown;
                const isSelected = zoneId === zone.zone_id;
                const utilPct =
                  zone.utilization_pct != null
                    ? Math.min(100, Math.max(0, zone.utilization_pct))
                    : 0;

                return (
                  <button
                    key={zone.zone_id}
                    type="button"
                    onClick={() =>
                      handleZoneChange(isSelected ? '' : zone.zone_id)
                    }
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      isSelected
                        ? 'border-[#1b55f5] bg-blue-50/50 dark:bg-blue-500/10'
                        : 'border-slate-200/80 bg-slate-50/70 hover:border-slate-300 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">
                        {zone.zone_name}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${densityStyle.badge}`}
                      >
                        {densityStyle.label}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span>
                        Avg {zone.avg_occupancy.toFixed(1)} · Peak{' '}
                        {zone.peak_occupancy}
                      </span>
                      <span className="font-mono">
                        {zone.utilization_pct != null
                          ? `${zone.utilization_pct.toFixed(0)}%`
                          : '—'}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                      <div
                        className={`h-full ${densityStyle.bar}`}
                        style={{
                          width: `${zone.utilization_pct != null ? utilPct : Math.min(100, zone.peak_occupancy * 10)}%`,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <ZoneOccupancyConfigDialog
        target={configTarget}
        onClose={() => setConfigTarget(null)}
      />
    </div>
  );
};
