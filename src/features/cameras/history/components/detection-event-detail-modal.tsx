import { X } from 'lucide-react';
import React from 'react';

import { Skeleton } from '@/components/ui/skeleton';

import type {
  DetectionEventDto,
  EventDetection,
} from '../api/detection-types';
import { useDetectionEvent } from '../api/get-detection-events';

type DetectionEventDetailModalProps = {
  eventId: string | null;
  event?: DetectionEventDto | null;
  onClose: () => void;
};

const formatBoundingBox = (bbox: number[] | undefined): string => {
  if (!bbox || bbox.length < 4) return '(—, —) → (—, —)';
  return `(${bbox[0].toFixed(1)}, ${bbox[1].toFixed(1)}) → (${bbox[2].toFixed(1)}, ${bbox[3].toFixed(1)})`;
};

const formatConfidence = (value?: number) =>
  typeof value === 'number'
    ? `${(value <= 1 ? value * 100 : value).toFixed(1)}%`
    : '—';

const DetectionCard: React.FC<{ detection: EventDetection }> = ({
  detection,
}) => (
  <li className="overflow-hidden rounded-xl border border-slate-200 bg-white">
    {detection.image_url && (
      <div className="aspect-video w-full overflow-hidden bg-slate-100">
        <img
          src={detection.image_url}
          alt={detection.name ? `Face: ${detection.name}` : detection.class_name}
          className="h-full w-full object-contain"
          loading="lazy"
          onError={(event) => {
            event.currentTarget.style.display = 'none';
          }}
        />
      </div>
    )}

    <div className="space-y-2 p-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-slate-800">
            {detection.class_name || 'unknown'}
          </p>
          {detection.name && (
            <p className="mt-0.5 text-xs font-semibold text-slate-600">
              {detection.name}
              {detection.known === true ? ' · Known' : ''}
            </p>
          )}
        </div>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700">
          {formatConfidence(detection.confidence)}
        </span>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
        <div>
          <dt className="text-slate-400">Event</dt>
          <dd className="font-medium text-slate-700">
            {detection.event_type || detection.event || '—'}
          </dd>
        </div>
        <div>
          <dt className="text-slate-400">Bounding box</dt>
          <dd className="font-mono text-slate-700">
            {formatBoundingBox(detection.bbox)}
          </dd>
        </div>
        {detection.similarity != null && (
          <div>
            <dt className="text-slate-400">Similarity</dt>
            <dd className="font-mono text-slate-700">
              {formatConfidence(detection.similarity)}
            </dd>
          </div>
        )}
        {detection.authorized != null && (
          <div>
            <dt className="text-slate-400">Authorized</dt>
            <dd className="font-medium text-slate-700">
              {detection.authorized ? 'Yes' : 'No'}
            </dd>
          </div>
        )}
      </dl>
    </div>
  </li>
);

const ResultPayload: React.FC<{ event: DetectionEventDto }> = ({ event }) => {
  const fallbackConfidence = event.confidence == null ? 0 : Number(event.confidence);
  const normalizedDetection: EventDetection | null =
    event.object_identifier || event.object_type || event.class_name
      ? {
          class_id: event.class_id ?? undefined,
          class_name: event.class_name || event.object_type || 'unknown',
          event_type: event.event_type,
          confidence: Number.isFinite(fallbackConfidence) ? fallbackConfidence : 0,
          bbox: Array.isArray(event.bbox) ? event.bbox : [],
          name: event.object_type === 'number_plate' ? event.object_identifier : undefined,
        }
      : null;
  const detections = event.result?.detections?.length
    ? event.result.detections
    : normalizedDetection
      ? [normalizedDetection]
      : [];

  return (
    <div>
      <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
        Detections ({detections.length})
      </h4>

      {detections.length > 0 ? (
        <ul className="mt-2 space-y-3">
          {detections.map((detection, index) => (
            <DetectionCard
              key={`${detection.class_name}-${index}`}
              detection={detection}
            />
          ))}
        </ul>
      ) : (
        <p className="mt-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-5 text-center text-xs text-slate-500">
          No detection details available.
        </p>
      )}
    </div>
  );
};

export const DetectionEventDetailModal: React.FC<
  DetectionEventDetailModalProps
> = ({ eventId, event: initialEvent, onClose }) => {
  if (!eventId) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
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

  return (
    <div className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white/95 px-5 py-4 backdrop-blur">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Detection Event</h3>
          {detailQuery.data?.camera_name && (
            <p className="mt-0.5 text-[11px] text-slate-500">
              {detailQuery.data.camera_name}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close details"
          className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </header>

      <div className="space-y-5 px-5 py-4">
        {event ? (
          <>
            <MetaGrid event={event} />
            <ResultPayload event={event} />
          </>
        ) : detailQuery.isPending ? (
          <div className="space-y-4 py-2">
            <Skeleton width="100%" height={180} borderRadius={12} />
            <Skeleton width="100%" height={80} borderRadius={12} />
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

const MetaGrid: React.FC<{ event: DetectionEventDto }> = ({ event }) => (
  <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
    <div>
      <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
        Event ID
      </dt>
      <dd className="mt-0.5 truncate font-mono font-semibold text-slate-800">
        {event.event_id}
      </dd>
    </div>
    <div>
      <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
        Type
      </dt>
      <dd className="mt-0.5 font-semibold text-slate-800">
        {event.event_type || '—'}
      </dd>
    </div>
    <div>
      <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
        Camera
      </dt>
      <dd className="mt-0.5 truncate text-slate-700">
        {event.camera_name || event.camera_id || '—'}
      </dd>
    </div>
    <div>
      <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
        Zone
      </dt>
      <dd className="mt-0.5 text-slate-700">{event.zone_name || event.zone_id || '—'}</dd>
    </div>
    <div>
      <dt className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
        Created
      </dt>
      <dd className="mt-0.5 tabular-nums text-slate-700">
        {event.created_at && !Number.isNaN(new Date(event.created_at).getTime())
          ? new Date(event.created_at).toLocaleString()
          : '—'}
      </dd>
    </div>
  </dl>
);
