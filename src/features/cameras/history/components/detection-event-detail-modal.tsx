import { X } from 'lucide-react';
import React from 'react';

import { Skeleton } from '@/components/ui/skeleton';

import type { DetectionEventDto } from '../api/detection-types';
import { useDetectionEvent } from '../api/get-detection-events';
import { DetectionEventMedia } from './detection-event-media';

type DetectionEventDetailModalProps = {
  eventId: string | null;
  event?: DetectionEventDto | null;
  onClose: () => void;
};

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

const DetailField: React.FC<{
  label: string;
  value?: React.ReactNode;
}> = ({ label, value }) => (
  <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 dark:border-white/10 dark:bg-[#182030]/60">
    <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
      {label}
    </dt>
    <dd className="mt-1 break-words text-sm font-semibold text-slate-800 dark:text-slate-100">
      {value ?? '—'}
    </dd>
  </div>
);

const getPlateConfirmation = (event: DetectionEventDto) => {
  const attributes =
    event.attributes && typeof event.attributes === 'object'
      ? event.attributes
      : {};
  const resultDetection = event.result?.detections?.[0];
  const status = String(
    event.plate_status ??
      attributes.plate_status ??
      attributes.plateStatus ??
      ''
  ).toLowerCase();
  const explicitConfirmed =
    event.plate_confirmed ??
    attributes.plate_confirmed ??
    attributes.plateConfirmed ??
    resultDetection?.plate_confirmed;

  const isPlate =
    /plate/i.test(
      `${event.class_name ?? ''} ${event.object_type ?? ''} ${event.model_name ?? ''}`
    ) ||
    explicitConfirmed !== undefined ||
    status !== '';

  if (!isPlate) return null;

  const confirmed =
    explicitConfirmed === true ||
    explicitConfirmed === 1 ||
    String(explicitConfirmed).toLowerCase() === 'true' ||
    status === 'confirmed';

  return { confirmed };
};

export const DetectionEventDetailModal: React.FC<
  DetectionEventDetailModalProps
> = ({ eventId, event: initialEvent, onClose }) => {
  if (!eventId) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
    >
      <DetailBody eventId={eventId} event={initialEvent} onClose={onClose} />
    </div>
  );
};

const DetailBody: React.FC<{
  eventId: string;
  event?: DetectionEventDto | null;
  onClose: () => void;
}> = ({ eventId, event: initialEvent, onClose }) => {
  const detailQuery = useDetectionEvent({ eventId });
  const event = initialEvent ?? detailQuery.data;
  const plateConfirmation = event ? getPlateConfirmation(event) : null;
  const objectValue = event?.object_identifier || '—';

  return (
    <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#111724]">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/95 px-5 py-3.5 backdrop-blur dark:border-white/10 dark:bg-[#111724]/95">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Detection Event Details
          </h3>
          {event?.object_identifier && (
            <p
              className={`mt-0.5 text-xs font-semibold ${
                plateConfirmation
                  ? plateConfirmation.confirmed
                    ? 'text-green-600 dark:text-green-400'
                    : 'text-red-600 dark:text-red-400'
                  : 'text-[#1b55f5]'
              }`}
            >
              {event.object_identifier}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close details"
          className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/10 dark:hover:text-slate-200"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </header>

      <div className="space-y-5 px-5 py-5">
        {event ? (
          <>
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-white/10 dark:bg-slate-950">
              <DetectionEventMedia
                eventId={eventId}
                alt={event.object_identifier || event.class_name || 'Detection event'}
                className="mx-auto max-h-[60vh] w-full object-contain"
                loading="eager"
                bbox={event.bbox}
              />
            </div>

            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <DetailField
                label="Occurred at"
                value={formatDateTime(event.occurred_at || event.created_at)}
              />
              <DetailField
                label="Branch"
                value={event.branch_name || event.site_id || '—'}
              />
              <DetailField
                label="Device"
                value={event.device_name || event.company_device_id || '—'}
              />
              <DetailField
                label="Camera"
                value={event.camera_name || event.camera_id || '—'}
              />
              <DetailField
                label="Zone"
                value={event.zone_name || event.zone_id || '—'}
              />
              <DetailField
                label="Class"
                value={event.class_name || event.object_type || '—'}
              />
              <DetailField
                label="Event type"
                value={event.event_type || '—'}
              />
              <DetailField
                label="Object"
                value={
                  <span
                    className={
                      plateConfirmation
                        ? plateConfirmation.confirmed
                          ? 'text-green-600 dark:text-green-400'
                          : 'text-red-600 dark:text-red-400'
                        : undefined
                    }
                  >
                    {objectValue}
                  </span>
                }
              />
              <DetailField
                label="Confidence"
                value={formatConfidence(event.confidence)}
              />
            </dl>
          </>
        ) : detailQuery.isPending ? (
          <div className="space-y-4 py-2">
            <Skeleton width="100%" height={300} borderRadius={12} />
            <div className="grid grid-cols-2 gap-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <Skeleton key={index} width="100%" height={58} borderRadius={12} />
              ))}
            </div>
          </div>
        ) : detailQuery.isError ? (
          <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-6 text-center text-xs font-medium text-red-600">
            Failed to load event details.
          </p>
        ) : (
          <p className="py-6 text-center text-xs font-medium text-slate-500">
            Event details unavailable.
          </p>
        )}
      </div>
    </div>
  );
};
