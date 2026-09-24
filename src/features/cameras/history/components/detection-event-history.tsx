import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Filter,
  Inbox,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

import type { DetectionEventDto, DetectionEventType } from '../api/detection-types';
import { useDetectionEvents } from '../api/get-detection-events';
import { useAdoptedCameras } from '@/features/cameras/adopted/api/get-adopted-cameras';

import { DetectionEventDetailModal } from './detection-event-detail-modal';
import { getEventTypeColor } from './event-colors';

const EVENT_TYPES: Array<{ label: string; value: string }> = [
  { label: 'All types', value: '' },
  { label: 'Person', value: 'Person' },
  { label: 'Fire', value: 'Fire' },
  {
    label: 'Face Detection + recognition',
    value: 'Face Detection + recognition',
  },
  { label: 'Safety', value: 'Safety' },
  { label: 'Number Plate', value: 'number_plate_detected' },
];

const ACK_OPTIONS: Array<{ label: string; value: string }> = [
  { label: 'All', value: '' },
  { label: 'Acknowledged', value: 'true' },
  { label: 'Unacknowledged', value: 'false' },
];

const SORT_FIELDS: Array<{ label: string; value: string }> = [
  { label: 'Created at', value: 'created_at' },
  { label: 'Event type', value: 'event_type' },
  { label: 'Camera name', value: 'camera_name' },
  { label: 'Model name', value: 'model_name' },
];

export interface DetectionEventHistoryProps {
  /** Optional camera filter fixed by the parent page */
  defaultCameraId?: string;
}

const selectClass =
  'h-8 rounded-md border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0c121e] px-2 text-xs font-medium text-slate-700 dark:text-slate-300 shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#1b55f5]';

const formatDateTime = (value?: string) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
};

export const DetectionEventHistory: React.FC<DetectionEventHistoryProps> = ({
  defaultCameraId = '',
}) => {
  const [cameraId, setCameraId] = useState(defaultCameraId);
  const [eventType, setEventType] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const pageSize = 20;

  // Keep the internal filter in sync when the parent changes the camera
  useEffect(() => {
    setCameraId(defaultCameraId);
  }, [defaultCameraId]);

  // Any filter change resets pagination back to the first page
  useEffect(() => {
    setPage(1);
  }, [
    cameraId,
    eventType,
    searchQuery,
    createdFrom,
    createdTo,
    sortBy,
    sortOrder,
  ]);

  const filters = useMemo(
    () => ({
      search: searchQuery || undefined,
      camera_id: cameraId || undefined,
      event_type: eventType || undefined,
      created_from: createdFrom || undefined,
      created_to: createdTo || undefined,
      page,
      page_size: pageSize,
      sort_by: sortBy as 'created_at' | 'event_type' | 'camera_name' | 'model_name',
      sort_order: sortOrder,
    }),
    [
      cameraId,
      eventType,
      searchQuery,
      createdFrom,
      createdTo,
      sortBy,
      sortOrder,
      page,
    ],
  );

  const eventsQuery = useDetectionEvents({ filters });
  const data = eventsQuery.data;
  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const { data: cameras } = useAdoptedCameras();
  const cameraMap = useMemo(() => {
    const map = new Map();
    cameras?.forEach((c) => map.set(c.id, c));
    return map;
  }, [cameras]);

  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<DetectionEventDto | null>(null);

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#111724] text-slate-900 dark:text-slate-100 shadow-[0_1px_3px_0_rgba(0,0,0,0.04),0_1px_2px_-1px_rgba(0,0,0,0.04)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.4)] transition-colors duration-150">
      {/* Header + Filters */}
      <header className="space-y-3 border-b border-slate-200/90 dark:border-white/10 bg-slate-50/80 dark:bg-[#182030]/60 px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 font-heading">
              <Filter className="size-4 text-[#1b55f5]" aria-hidden="true" />
              Detection Event History
            </h2>
            <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              Historical AI detections across all cameras.
            </p>
          </div>
          <span className="rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#182030] px-2.5 py-1 font-mono text-[10px] font-bold tabular-nums text-slate-700 dark:text-slate-300 shadow-sm">
            {total} Events
          </span>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Camera
            </span>
            <select
              value={cameraId}
              onChange={(e) => setCameraId(e.target.value)}
              className={`${selectClass} w-36`}
            >
              <option value="">Any camera</option>
              {cameras?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name || c.id}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              From
            </span>
            <input
              type="date"
              value={createdFrom}
              onChange={(e) => setCreatedFrom(e.target.value)}
              className={`${selectClass} w-36`}
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              To
            </span>
            <input
              type="date"
              value={createdTo}
              onChange={(e) => setCreatedTo(e.target.value)}
              className={`${selectClass} w-36`}
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Type
            </span>
            <select
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
              className={`${selectClass} w-44`}
            >
              {EVENT_TYPES.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Search
            </span>
            <input
              type="text"
              placeholder="e.g. cars, plates..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`${selectClass} w-44`}
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Sort by
            </span>
            <span className="flex items-center gap-1">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className={selectClass}
              >
                {SORT_FIELDS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="px-2"
                onClick={() =>
                  setSortOrder((order) => (order === 'desc' ? 'asc' : 'desc'))
                }
                aria-label={`Sort ${sortOrder === 'desc' ? 'descending' : 'ascending'}`}
              >
                {sortOrder === 'desc' ? '↓' : '↑'}
              </Button>
            </span>
          </label>
        </div>
      </header>

      {/* Body states */}
      {eventsQuery.isPending ? (
        <div className="divide-y divide-slate-100">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between p-4">
              <div className="flex items-center gap-3">
                <Skeleton width={48} height={36} borderRadius={6} />
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <Skeleton width={110} height={15} />
                    <Skeleton width={50} height={16} borderRadius={9999} />
                  </div>
                  <Skeleton width={160} height={12} />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Skeleton width={80} height={14} />
                <Skeleton width={65} height={26} borderRadius={6} />
              </div>
            </div>
          ))}
        </div>
      ) : eventsQuery.isError ? (
        <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
          <AlertTriangle className="size-8 text-red-400" aria-hidden="true" />
          <p className="text-xs font-semibold text-red-600">
            Failed to load detection events.
          </p>
          <p className="max-w-sm text-[11px] text-slate-500">
            {eventsQuery.error instanceof Error
              ? eventsQuery.error.message
              : 'Unexpected error while contacting the backend.'}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => eventsQuery.refetch()}
          >
            Retry
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
          <Inbox className="size-8 text-slate-300" aria-hidden="true" />
          <p className="text-xs font-medium text-slate-500">
            No detection events match the current filters.
          </p>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-slate-100 dark:divide-white/5">
            {items.map((event) => {
              const color = getEventTypeColor(event.event_type || '');
              return (
                <li key={event.event_id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedEventId(event.event_id);
                      setSelectedEvent(event);
                    }}
                    className="flex w-full cursor-pointer items-center gap-3.5 px-6 py-3.5 text-left transition-[background-color] duration-150 ease-out hover:bg-slate-50/90 dark:hover:bg-[#182030]/60"
                  >
                    <span
                      className={`flex size-9 shrink-0 items-center justify-center rounded-xl ring-1 ${color.chip}`}
                    >
                      <Filter className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                        {event.event_type || 'Unknown event'}
                      </p>
                      <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {cameraMap.get(event.camera_id || '')?.name || event.camera_id || '—'}
                        </span>
                        {' · '}
                        <span className="tabular-nums">
                          {formatDateTime(event.created_at)}
                        </span>
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tabular-nums ring-1 ${color.badge}`}
                    >
                      {event.event_type || 'unknown'}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Pagination */}
          <footer className="flex items-center justify-between border-t border-slate-200/90 dark:border-white/10 bg-slate-50/80 dark:bg-[#182030]/60 px-6 py-3">
            <p className="text-[11px] font-medium tabular-nums text-slate-500 dark:text-slate-400">
              Page {data?.page ?? page} of {totalPages} · {total} total
            </p>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
              >
                <ChevronLeft className="size-3.5" aria-hidden="true" />
                Prev
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                aria-label="Next page"
              >
                Next
                <ChevronRight className="size-3.5" aria-hidden="true" />
              </Button>
            </div>
          </footer>
        </>
      )}

      <DetectionEventDetailModal
        eventId={selectedEventId}
        event={selectedEvent}
        onClose={() => {
          setSelectedEventId(null);
          setSelectedEvent(null);
        }}
      />
    </section>
  );
};
