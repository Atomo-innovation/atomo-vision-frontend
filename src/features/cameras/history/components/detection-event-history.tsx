import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Filter,
  Inbox,
  Pencil,
  RefreshCw,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

import type { DetectionEventDto } from '../api/detection-types';
import { correctDetectionNumberPlate, useDetectionEvents } from '../api/get-detection-events';
import { useAdoptedCameras } from '@/features/cameras/adopted/api/get-adopted-cameras';
import { useDebounce } from '@/hooks/use-debounce';


import { DetectionEventDetailModal } from './detection-event-detail-modal';
import { DetectionEventMedia } from './detection-event-media';
import { getEventTypeColor } from './event-colors';
import { getPlateConfirmation } from './plate-confirmation';

const EVENT_TYPES: Array<{ label: string; value: string }> = [
  { label: 'All types', value: '' },
  { label: 'Person', value: 'person_detected' },
  { label: 'Fire', value: 'fire_detected' },
  { label: 'Face Recognition', value: 'face_recognized' },
  { label: 'Safety', value: 'safety_detected' },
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

const formatConfidence = (value?: number | string | null) => {
  if (value === undefined || value === null || value === '') return '—';
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return String(value);
  return `${(numeric <= 1 ? numeric * 100 : numeric).toFixed(1)}%`;
};

const formatClassName = (value?: string | null) => {
  if (!value) return '—';
  const normalized = value.toLowerCase().replace(/[_-]+/g, ' ').trim();
  const labels: Record<string, string> = {
    number_plate: 'Number Plate',
    numberplate: 'Number Plate',
    license_plate: 'Number Plate',
    licenseplate: 'Number Plate',
    face: 'Face',
    person: 'Person',
    fire: 'Fire',
    smoke: 'Smoke',
    vehicle: 'Vehicle',
    helmet: 'Helmet',
    vest: 'Safety Vest',
  };
  return labels[normalized.replace(/ /g, '')] || normalized.replace(/\b\w/g, (char) => char.toUpperCase());
};

const getObjectValue = (event: DetectionEventDto) => {
  if (event.object_identifier) return event.object_identifier;
  const attrs = event.attributes;
  if (attrs && typeof attrs === 'object') {
    for (const key of ['plate_number', 'plate_text', 'license_plate', 'ocr_text', 'text', 'name']) {
      const value = attrs[key];
      if (typeof value === 'string' && value.trim()) return value.trim();
    }
  }

  const className = String(event.class_name ?? event.object_type ?? event.event_type ?? '').toLowerCase();
  const isPlate = className.includes('plate') || className.includes('number_plate') || className.includes('license_plate');
  return isPlate ? 'No Recognition' : '—';
};

export const DetectionEventHistory: React.FC<DetectionEventHistoryProps> = ({
  defaultCameraId = '',
}) => {
  const [cameraId, setCameraId] = useState(defaultCameraId);
  const [eventType, setEventType] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  useEffect(() => {
    setCameraId(defaultCameraId);
  }, [defaultCameraId]);

  useEffect(() => {
    setPage(1);
  }, [
    cameraId,
    eventType,
    debouncedSearchQuery,
    createdFrom,
    createdTo,
    sortBy,
    sortOrder,
  ]);

  const filters = useMemo(
    () => ({
      search: debouncedSearchQuery || undefined,
      camera_id: cameraId || undefined,
      event_type: eventType || undefined,
      created_from: createdFrom || undefined,
      created_to: createdTo || undefined,
      page,
      page_size: pageSize,
      sort_by: sortBy as
        'created_at' | 'event_type' | 'camera_name' | 'model_name',
      sort_order: sortOrder,
    }),
    [
      cameraId,
      eventType,
      debouncedSearchQuery,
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
    cameras?.forEach((camera) => map.set(camera.id, camera));
    return map;
  }, [cameras]);

  const queryClient = useQueryClient();
  const [editingPlate, setEditingPlate] = useState<DetectionEventDto | null>(null);
  const [plateDraft, setPlateDraft] = useState('');
  const [plateError, setPlateError] = useState<string | null>(null);
  const plateMutation = useMutation({
    mutationFn: ({ objectId, plateNumber }: { objectId: string; plateNumber: string }) =>
      correctDetectionNumberPlate(objectId, plateNumber),
    onSuccess: async () => {
      setEditingPlate(null);
      setPlateDraft('');
      setPlateError(null);
      await queryClient.invalidateQueries({ queryKey: ['detection-events', 'search'] });
    },
    onError: (error) => {
      setPlateError(error instanceof Error ? error.message : 'Could not save the number plate.');
    },
  });

  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<DetectionEventDto | null>(
    null,
  );

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white text-slate-900 shadow-[0_1px_3px_0_rgba(0,0,0,0.04),0_1px_2px_-1px_rgba(0,0,0,0.04)] transition-colors duration-150 dark:border-white/10 dark:bg-[#111724] dark:text-slate-100 dark:shadow-[0_2px_8px_rgba(0,0,0,0.4)]">
      {/* Header + Filters */}
      <header className="space-y-3 border-b border-slate-200/90 bg-slate-50/80 px-6 py-4 dark:border-white/10 dark:bg-[#182030]/60">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="flex items-center gap-2 font-heading text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
              <Filter className="size-4 text-[#1b55f5]" aria-hidden="true" />
              Detection Events
            </h2>
            <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              Historical AI detections across all cameras.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 font-mono text-[10px] font-bold tabular-nums text-slate-700 shadow-sm dark:border-white/10 dark:bg-[#182030] dark:text-slate-300">
              {total} Events
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => eventsQuery.refetch()}
              disabled={eventsQuery.isFetching}
              className="h-8 gap-2"
            >
              <RefreshCw className={`size-3.5 ${eventsQuery.isFetching ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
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
              {cameras?.map((camera) => (
                <option key={camera.id} value={camera.id}>
                  {camera.name || camera.id}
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
              {EVENT_TYPES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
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
              placeholder="e.g. GJ32AG2888..."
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
                {SORT_FIELDS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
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

      {eventsQuery.isPending ? (
        <div className="overflow-x-auto">
          <div className="min-w-[1200px] divide-y divide-slate-100 dark:divide-white/5">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="grid grid-cols-10 gap-3 p-3">
                {Array.from({ length: 10 }).map((__, cell) => (
                  <Skeleton key={cell} width="100%" height={34} borderRadius={6} />
                ))}
              </div>
            ))}
          </div>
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
          <div className="overflow-x-auto">
            <table className="min-w-[1280px] w-full border-collapse text-left">
              <thead className="bg-slate-50/80 dark:bg-[#182030]/60">
                <tr className="border-b border-slate-200 dark:border-white/10">
                  {[
                    'Occurred at',
                    'Branch',
                    'Device',
                    'Camera',
                    'Zone',
                    'Class',
                    'Event type',
                    'Object',
                    'Confidence',
                    'Image',
                  ].map((heading) => (
                    <th
                      key={heading}
                      className="whitespace-nowrap px-3 py-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {items.map((event) => {
                  const color = getEventTypeColor(event.event_type || '');
                  const plateConfirmation = getPlateConfirmation(event);

                  return (
                    <tr
                      key={event.event_id}
                      tabIndex={0}
                      role="button"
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
                      className="cursor-pointer bg-white transition-colors hover:bg-slate-50 dark:bg-[#111724] dark:hover:bg-[#182030]/60"
                    >
                      <td className="whitespace-nowrap px-3 py-3 text-[11px] tabular-nums text-slate-700 dark:text-slate-300">
                        {formatDateTime(event.occurred_at || event.created_at)}
                      </td>
                      <td className="max-w-[150px] truncate px-3 py-3 text-[11px] font-medium text-slate-700 dark:text-slate-300">
                        {event.branch_name || '—'}
                      </td>
                      <td className="max-w-[150px] truncate px-3 py-3 text-[11px] font-medium text-slate-700 dark:text-slate-300">
                        {event.device_name || '—'}
                      </td>
                      <td className="max-w-[150px] truncate px-3 py-3 text-[11px] font-medium text-slate-700 dark:text-slate-300">
                        {event.camera_name ||
                          cameraMap.get(event.camera_id || '')?.name ||
                          '—'}
                      </td>
                      <td className="max-w-[140px] truncate px-3 py-3 text-[11px] text-slate-600 dark:text-slate-400">
                        {event.zone_name || '—'}
                      </td>
                      <td className="px-3 py-3 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                        {formatClassName(event.class_name || event.object_type)}
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-flex whitespace-nowrap rounded-full px-2 py-1 font-mono text-[10px] font-bold uppercase ring-1 ${color.badge}`}
                        >
                          {event.event_type || '—'}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-[11px] font-semibold">
                        <div className="flex items-center gap-2">
                          <span
                            className={
                              plateConfirmation
                                ? plateConfirmation.confirmed
                                  ? 'text-green-600 dark:text-green-400'
                                  : 'text-red-600 dark:text-red-400'
                                : 'text-slate-800 dark:text-slate-200'
                            }
                          >
                            {getObjectValue(event)}
                          </span>
                          {(String(event.class_name || event.object_type || '').toLowerCase().includes('plate') ||
                            String(event.event_type || '').toLowerCase().includes('number_plate')) && event.object_id && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 gap-1 px-2 text-[10px]"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingPlate(event);
                                setPlateDraft(event.object_identifier || '');
                                setPlateError(null);
                              }}
                            >
                              <Pencil className="size-3" />
                              Edit
                            </Button>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 font-mono text-[11px] font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                        {formatConfidence(event.confidence)}
                      </td>
                      <td className="px-3 py-2.5">
                        <DetectionEventMedia
                          eventId={event.event_id}
                          src={event.media_url}
                          alt={getObjectValue(event)}
                          className="h-12 w-20 rounded-md border border-slate-200 bg-slate-100 object-cover dark:border-white/10 dark:bg-slate-900"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <footer className="flex items-center justify-between border-t border-slate-200/90 bg-slate-50/80 px-6 py-3 dark:border-white/10 dark:bg-[#182030]/60">
            <p className="text-[11px] font-medium tabular-nums text-slate-500 dark:text-slate-400">
              Page {data?.page ?? page} of {totalPages} · {total} total
            </p>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                <ChevronLeft className="size-3.5" aria-hidden="true" />
                Prev
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((current) => current + 1)}
              >
                Next
                <ChevronRight className="size-3.5" aria-hidden="true" />
              </Button>
            </div>
          </footer>
        </>
      )}

      {editingPlate && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4" role="presentation">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-number-plate-title"
            className="w-full max-w-md space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-white/10 dark:bg-[#111724]"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 id="edit-number-plate-title" className="text-base font-bold text-slate-900 dark:text-white">
                Correct Number Plate
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Update the OCR result. The corrected value will be saved to the detection database.
              </p>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Vehicle number plate</span>
              <input
                autoFocus
                value={plateDraft}
                onChange={(e) => setPlateDraft(e.target.value.toUpperCase())}
                placeholder="e.g. GJ01AB1234"
                maxLength={32}
                className={`${selectClass} h-10 w-full text-sm uppercase`}
              />
            </label>
            {plateError && <p className="text-xs text-red-600">{plateError}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditingPlate(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                disabled={plateMutation.isPending || !plateDraft.trim()}
                onClick={() => {
                  if (!editingPlate?.object_id) return;
                  plateMutation.mutate({
                    objectId: editingPlate.object_id,
                    plateNumber: plateDraft.trim(),
                  });
                }}
              >
                {plateMutation.isPending ? 'Saving…' : 'Save correction'}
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
    </section>
  );
};
