import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock,
  Filter,
  MapPin,
  RefreshCw,
  Search,
  User,
  Users,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { DetectionEventDto } from '@/features/cameras/history/api/detection-types';
import { useDetectionEvents } from '@/features/cameras/history/api/get-detection-events';
import { DetectionEventDetailModal } from '@/features/cameras/history/components/detection-event-detail-modal';
import { DetectionEventMedia } from '@/features/cameras/history/components/detection-event-media';
import { useCameraVisibility } from '@/hooks/use-camera-visibility';

import { usePersonAnalyticsFilters } from '../api/person-analytics';

const PAGE_SIZE = 10;

const formatTimestamp = (value?: string): { date: string; time: string } => {
  if (!value) return { date: '—', time: '' };
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) return { date: value, time: '' };
  const dt = new Date(parsed);
  return {
    date: dt.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
    time: dt.toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
  };
};

const formatEventLabel = (eventType?: string): string => {
  if (!eventType) return 'Person Detected';
  return eventType
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
};

const getPersonClassLabel = (event: DetectionEventDto): string => {
  if (event.class_name && event.class_name.trim()) {
    return (
      event.class_name.charAt(0).toUpperCase() +
      event.class_name.slice(1).toLowerCase()
    );
  }
  return 'Person';
};

const getPeopleCount = (event: DetectionEventDto): number | null => {
  if (typeof event.count === 'number' && Number.isFinite(event.count)) {
    return event.count;
  }
  const attrCount = event.attributes?.count;
  if (
    attrCount !== undefined &&
    attrCount !== null &&
    Number.isFinite(Number(attrCount))
  ) {
    return Number(attrCount);
  }
  const detectionsCount = event.result?.detections?.filter(
    (d) => d.class_name?.toLowerCase() === 'person',
  ).length;
  if (typeof detectionsCount === 'number' && detectionsCount > 0) {
    return detectionsCount;
  }
  return null;
};

export const PersonDetectionHistory: React.FC = () => {
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [cameraId, setCameraId] = useState('');
  const [zoneId, setZoneId] = useState('');
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');
  const [page, setPage] = useState(1);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<DetectionEventDto | null>(
    null,
  );

  const { isCameraVisible } = useCameraVisibility();
  const filtersQuery = usePersonAnalyticsFilters();
  const backendPersonCameras = useMemo(
    () => filtersQuery.data?.cameras ?? [],
    [filtersQuery.data?.cameras],
  );
  const personCameras = useMemo(
    () => backendPersonCameras.filter((cam) => isCameraVisible(cam.camera_id)),
    [backendPersonCameras, isCameraVisible],
  );
  const backendPersonZones = useMemo(
    () => filtersQuery.data?.zones ?? [],
    [filtersQuery.data?.zones],
  );
  const personZones = useMemo(() => {
    if (personCameras.length === backendPersonCameras.length) {
      return backendPersonZones;
    }
    const visibleZoneIds = new Set(
      personCameras
        .map((cam) => cam.zone_id)
        .filter((id): id is string => Boolean(id)),
    );
    return backendPersonZones.filter((zone) =>
      visibleZoneIds.has(zone.zone_id),
    );
  }, [backendPersonCameras.length, backendPersonZones, personCameras]);

  const zoneNameById = useMemo(
    () => new Map(personZones.map((zone) => [zone.zone_id, zone.name])),
    [personZones],
  );

  // Guard against a selected camera being hidden from Person Analytics.
  const selectedVisibleCameraId =
    cameraId && personCameras.some((cam) => cam.camera_id === cameraId)
      ? cameraId
      : '';

  // When only one Person-running camera is active and "All" is chosen,
  // pass its camera_id directly so the backend query stays strictly scoped.
  const effectiveCameraId = useMemo(() => {
    if (selectedVisibleCameraId) return selectedVisibleCameraId;
    if (personCameras.length === 1) return personCameras[0].camera_id;
    return undefined;
  }, [selectedVisibleCameraId, personCameras]);

  const eventsQuery = useDetectionEvents({
    filters: {
      class_name: 'person',
      camera_id: effectiveCameraId,
      zone_id: zoneId || undefined,
      created_from: createdFrom || undefined,
      created_to: createdTo || undefined,
      search: appliedSearch || undefined,
      page,
      page_size: PAGE_SIZE,
      sort_by: 'created_at',
      sort_order: 'desc',
    },
    queryConfig: {
      enabled: filtersQuery.isSuccess && personCameras.length > 0,
    },
  });

  const personCameraIds = useMemo(
    () => new Set(personCameras.map((cam) => cam.camera_id)),
    [personCameras],
  );

  const events = useMemo(() => {
    const rawItems = eventsQuery.data?.items ?? [];
    const scopedItems =
      personCameraIds.size === 0 || effectiveCameraId
        ? rawItems
        : rawItems.filter(
            (item) => !item.camera_id || personCameraIds.has(item.camera_id),
          );

    return scopedItems.map((item) => ({
      ...item,
      zone_name:
        item.zone_name ||
        (item.zone_id ? (zoneNameById.get(item.zone_id) ?? null) : null),
    }));
  }, [
    eventsQuery.data?.items,
    personCameraIds,
    effectiveCameraId,
    zoneNameById,
  ]);

  const totalItems = eventsQuery.data?.total ?? events.length;
  const pageSize = eventsQuery.data?.page_size ?? PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  const hasActiveFilters = Boolean(
    appliedSearch || cameraId || zoneId || createdFrom || createdTo,
  );

  const handleApplySearch = (event: React.FormEvent) => {
    event.preventDefault();
    setAppliedSearch(searchInput.trim());
    setPage(1);
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setAppliedSearch('');
    setCameraId('');
    setZoneId('');
    setCreatedFrom('');
    setCreatedTo('');
    setPage(1);
  };

  const isLoadingCameras = filtersQuery.isPending;
  const allCamerasHiddenByUser =
    filtersQuery.isSuccess &&
    backendPersonCameras.length > 0 &&
    personCameras.length === 0;
  const noPersonCamerasConfigured =
    filtersQuery.isSuccess && backendPersonCameras.length === 0;

  return (
    <div className="space-y-4 pb-4">
      <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-white/10">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
              <Users className="size-4 text-[#1b55f5]" />
              Person Analytical Events
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Detection history for Person-running cameras showing snapshots,
              headcounts, and camera zones.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:bg-white/10 dark:text-slate-200">
              <Camera className="size-3.5 text-[#1b55f5]" />
              {backendPersonCameras.length}{' '}
              {backendPersonCameras.length === 1
                ? 'Person camera'
                : 'Person cameras'}
              {personCameras.length < backendPersonCameras.length
                ? ` (${backendPersonCameras.length - personCameras.length} hidden)`
                : ''}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 text-xs"
              onClick={() => {
                void filtersQuery.refetch();
                void eventsQuery.refetch();
              }}
              disabled={eventsQuery.isFetching}
            >
              <RefreshCw
                className={`size-3.5 ${eventsQuery.isFetching ? 'animate-spin' : ''}`}
              />
              Refresh
            </Button>
          </div>
        </div>

        <form
          onSubmit={handleApplySearch}
          className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5"
        >
          <div className="relative lg:col-span-2">
            <label htmlFor="person-history-search" className="sr-only">
              Search camera, zone, branch, or event
            </label>
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
            <input
              id="person-history-search"
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search camera, zone, branch, or event..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/70 pl-8 pr-3 text-xs text-slate-800 outline-none transition focus:border-[#1b55f5] focus:bg-white dark:border-white/10 dark:bg-slate-900/60 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="person-history-camera" className="sr-only">
              Person camera
            </label>
            <select
              id="person-history-camera"
              aria-label="Person camera"
              value={selectedVisibleCameraId}
              onChange={(e) => {
                setCameraId(e.target.value);
                setPage(1);
              }}
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 text-xs font-medium text-slate-700 outline-none focus:border-[#1b55f5] focus:bg-white dark:border-white/10 dark:bg-slate-900/60 dark:text-slate-200"
            >
              <option value="">
                All Person Cameras ({personCameras.length})
              </option>
              {personCameras.map((cam) => (
                <option key={cam.camera_id} value={cam.camera_id}>
                  {cam.camera_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="person-history-zone" className="sr-only">
              Zone
            </label>
            <select
              id="person-history-zone"
              aria-label="Zone"
              value={zoneId}
              onChange={(e) => {
                setZoneId(e.target.value);
                setPage(1);
              }}
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 text-xs font-medium text-slate-700 outline-none focus:border-[#1b55f5] focus:bg-white dark:border-white/10 dark:bg-slate-900/60 dark:text-slate-200"
            >
              <option value="">All Zones ({personZones.length})</option>
              {personZones.map((zone) => (
                <option key={zone.zone_id} value={zone.zone_id}>
                  {zone.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="submit"
              size="sm"
              className="h-9 flex-1 gap-1.5 text-xs"
            >
              <Filter className="size-3.5" />
              Apply
            </Button>
            {hasActiveFilters && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleResetFilters}
                className="h-9 px-2.5 text-xs"
                aria-label="Reset filters"
                title="Clear all filters"
              >
                <X className="size-3.5" />
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-3">
            <label
              htmlFor="person-history-from"
              className="shrink-0 text-[11px] font-medium text-slate-500 dark:text-slate-400"
            >
              From
            </label>
            <input
              id="person-history-from"
              type="datetime-local"
              value={createdFrom}
              onChange={(e) => {
                setCreatedFrom(e.target.value);
                setPage(1);
              }}
              className="h-8 min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 text-xs text-slate-700 outline-none focus:border-[#1b55f5] focus:bg-white dark:border-white/10 dark:bg-slate-900/60 dark:text-slate-200"
            />
            <label
              htmlFor="person-history-to"
              className="shrink-0 text-[11px] font-medium text-slate-500 dark:text-slate-400"
            >
              To
            </label>
            <input
              id="person-history-to"
              type="datetime-local"
              value={createdTo}
              onChange={(e) => {
                setCreatedTo(e.target.value);
                setPage(1);
              }}
              className="h-8 min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 text-xs text-slate-700 outline-none focus:border-[#1b55f5] focus:bg-white dark:border-white/10 dark:bg-slate-900/60 dark:text-slate-200"
            />
          </div>
        </form>
      </div>

      {isLoadingCameras ? (
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-14 w-full rounded-lg" />
            ))}
          </div>
        </div>
      ) : allCamerasHiddenByUser ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center shadow-sm dark:border-white/15 dark:bg-brand-dark-card">
          <Camera className="mb-3 size-9 text-slate-400" />
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            All Person cameras are hidden
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            Turn on the Visibility toggle for one or more cameras on the Cameras
            page to view detection history here.
          </p>
        </div>
      ) : noPersonCamerasConfigured ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center shadow-sm dark:border-white/15 dark:bg-brand-dark-card">
          <Camera className="mb-3 size-9 text-slate-400" />
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            No Person-running cameras available
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            {filtersQuery.data?.setup_prompt ||
              'Assign the Person model to one or more cameras to start recording person analytical history.'}
          </p>
        </div>
      ) : eventsQuery.isPending ? (
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
          <div className="space-y-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-14 w-full rounded-lg" />
            ))}
          </div>
        </div>
      ) : eventsQuery.isError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-8 text-center text-xs font-medium text-red-600 dark:border-red-500/30 dark:bg-red-950/30 dark:text-red-300">
          Failed to load person detection history. Please try refreshing.
        </div>
      ) : events.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200/90 bg-white px-6 py-12 text-center shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
          <User className="mb-2.5 size-8 text-slate-400" />
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            No person detection events found
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Try clearing your active filters or widening the date range.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400">
                  <th className="px-4 py-3">Occurred at</th>
                  <th className="p-3">Snapshot</th>
                  <th className="p-3">Event</th>
                  <th className="p-3">Count</th>
                  <th className="p-3">Camera</th>
                  <th className="p-3">Zone</th>
                  <th className="px-4 py-3">Branch / Device</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs dark:divide-white/10">
                {events.map((event) => {
                  const ts = formatTimestamp(
                    event.occurred_at || event.created_at,
                  );
                  const peopleCount = getPeopleCount(event);
                  const classLabel = getPersonClassLabel(event);
                  const eventTitle = formatEventLabel(event.event_type);

                  return (
                    <tr
                      key={event.event_id}
                      tabIndex={0}
                      onClick={() => {
                        setSelectedEventId(event.event_id);
                        setSelectedEvent(event);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedEventId(event.event_id);
                          setSelectedEvent(event);
                        }
                      }}
                      className="cursor-pointer transition-colors hover:bg-slate-50/90 focus:bg-slate-50/90 focus:outline-none dark:hover:bg-white/[0.04] dark:focus:bg-white/[0.04]"
                    >
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="flex items-start gap-2">
                          <Clock className="mt-0.5 size-3.5 shrink-0 text-slate-400" />
                          <div>
                            <div className="font-medium text-slate-800 dark:text-slate-100">
                              {ts.time || ts.date}
                            </div>
                            {ts.time && (
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {ts.date}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-2.5">
                        <DetectionEventMedia
                          eventId={event.event_id}
                          src={event.media_url}
                          alt={`${classLabel} detection on ${event.camera_name || 'camera'}`}
                          bbox={event.bbox}
                          className="h-12 w-20 rounded-lg border border-slate-200 bg-slate-100 object-cover dark:border-white/10 dark:bg-slate-900"
                        />
                      </td>

                      <td className="p-3">
                        <div className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                          <User className="size-3.5 text-[#1b55f5]" />
                          {classLabel}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {eventTitle}
                        </div>
                      </td>

                      <td className="whitespace-nowrap p-3">
                        {peopleCount !== null ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold tabular-nums text-[#1b55f5] dark:bg-blue-500/15 dark:text-blue-300">
                            <Users className="size-3.5" />
                            {peopleCount}{' '}
                            {peopleCount === 1 ? 'person' : 'people'}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      <td className="p-3 font-medium text-slate-800 dark:text-slate-100">
                        {event.camera_name || '—'}
                      </td>

                      <td className="p-3">
                        <div className="flex items-center gap-1 text-slate-700 dark:text-slate-200">
                          <MapPin className="size-3.5 shrink-0 text-slate-400" />
                          <span>{event.zone_name || 'Unassigned zone'}</span>
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-700 dark:text-slate-200">
                          {event.branch_name || '—'}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {event.device_name || '—'}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-3 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
            <span>
              Page {page} of {totalPages}
              {totalItems > 0 ? ` · ${totalItems} person events` : ''}
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 gap-1 px-2.5 text-xs"
                disabled={page <= 1 || eventsQuery.isFetching}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="size-3.5" />
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 gap-1 px-2.5 text-xs"
                disabled={page >= totalPages || eventsQuery.isFetching}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
                <ChevronRight className="size-3.5" />
              </Button>
            </div>
          </div>
        </div>
      )}

      <DetectionEventDetailModal
        eventId={selectedEventId}
        event={selectedEvent}
        onClose={() => {
          setSelectedEventId(null);
          setSelectedEvent(null);
        }}
      />
    </div>
  );
};
