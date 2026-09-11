import { X } from 'lucide-react';
import React from 'react';

import { Skeleton } from '@/components/ui/skeleton';

import type { DetectionEventDto } from '../api/detection-types';
import { useDetectionEvent } from '../api/get-detection-events';

type DetectionEventDetailModalProps = {
  eventId: string | number | null;
  onClose: () => void;
};

const formatBoundingBox = (bbox: unknown): string => {
  if (!bbox) return '(—, —) → (—, —)';
  if (Array.isArray(bbox) && bbox.length >= 4) {
    return `(${bbox[0]}, ${bbox[1]}) → (${bbox[2]}, ${bbox[3]})`;
  }
  if (typeof bbox === 'object') {
    const b = bbox as Record<string, unknown>;
    const x1 = b.x1 ?? b.x_min ?? b.xmin ?? b.x ?? '—';
    const y1 = b.y1 ?? b.y_min ?? b.ymin ?? b.y ?? '—';
    const x2 =
      b.x2 ??
      b.x_max ??
      b.xmax ??
      (typeof b.x === 'number' && typeof b.w === 'number' ? b.x + b.w : '—');
    const y2 =
      b.y2 ??
      b.y_max ??
      b.ymax ??
      (typeof b.y === 'number' && typeof b.h === 'number' ? b.y + b.h : '—');
    return `(${x1}, ${y1}) → (${x2}, ${y2})`;
  }
  return '(—, —) → (—, —)';
};

/** Renders the raw event payload (result JSON) as a readable key/value list */
const ResultPayload: React.FC<{ event: DetectionEventDto }> = ({ event }) => {
  const result = event.result;
  const detections = Array.isArray(result?.detections) ? result.detections : [];

  return (
    <div className="space-y-4">
      {result?.frame && (
        <div>
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Frame Metadata
          </h4>
          <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-xs text-slate-700">
            <div>frame id</div>
            <div className="tabular-nums">{String(result.frame.id ?? '—')}</div>
            <div>timestamp</div>
            <div className="tabular-nums">
              {typeof result.frame.timestamp === 'number'
                ? new Date(result.frame.timestamp * 1000).toLocaleString()
                : '—'}
            </div>
            <div>width × height</div>
            <div className="tabular-nums">
              {result.frame.width ?? '—'} × {result.frame.height ?? '—'}
            </div>
          </dl>
        </div>
      )}

      {detections.length > 0 && (
        <div>
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Detections ({detections.length})
          </h4>
          <ul className="mt-2 space-y-1.5">
            {detections.map((det, idx) => (
              <li
                key={`${det.class_name}-${idx}`}
                className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
              >
                <span className="font-semibold text-slate-800">
                  {det.class_name || 'unknown'}
                  <span className="ml-1.5 font-mono text-[10px] font-normal text-slate-400">
                    id:{det.class_id ?? '—'}
                  </span>
                </span>
                <span className="flex items-center gap-3">
                  <span className="font-mono text-[10px] tabular-nums text-slate-500">
                    {formatBoundingBox(det.bbox)}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums text-slate-700">
                    {typeof det.confidence === 'number'
                      ? `${(det.confidence <= 1 ? det.confidence * 100 : det.confidence).toFixed(1)}%`
                      : '—'}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Raw JSON for full fidelity */}
      <details className="rounded-lg border border-slate-200 bg-slate-50 p-3">
        <summary className="cursor-pointer text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Raw result JSON
        </summary>
        <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap break-all font-mono text-[10px] leading-relaxed text-slate-600">
          {JSON.stringify(result ?? event, null, 2)}
        </pre>
      </details>
    </div>
  );
};

export const DetectionEventDetailModal: React.FC<
  DetectionEventDetailModalProps
> = ({ eventId, onClose }) => {
  const isOpen = eventId !== null;

  if (!isOpen) return null;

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
      <DetailBody eventId={eventId} onClose={onClose} />
    </div>
  );
};

const DetailBody: React.FC<{
  eventId: string | number;
  onClose: () => void;
}> = ({ eventId, onClose }) => {
  const detailQuery = useDetectionEvent({ eventId });

  // Fallback to the list row while the detail request resolves
  const fallbackText = 'Event details unavailable.';

  return (
    <div className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
      <header className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white/95 px-5 py-4 backdrop-blur">
        <h3 className="text-sm font-bold text-slate-900">Detection Event</h3>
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
        {detailQuery.isPending ? (
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5"
                >
                  <Skeleton width={50} height={11} />
                  <Skeleton width={80} height={16} className="mt-1" />
                </div>
              ))}
            </div>
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5">
              <Skeleton width={120} height={14} />
              <Skeleton width="100%" height={60} borderRadius={6} />
            </div>
          </div>
        ) : detailQuery.isError ? (
          <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-6 text-center text-xs font-medium text-red-600">
            Failed to load event details.
          </p>
        ) : detailQuery.data ? (
          <>
            <MetaGrid event={detailQuery.data} />
            <ResultPayload event={detailQuery.data} />
          </>
        ) : (
          <p className="py-6 text-center text-xs font-medium text-slate-500">
            {fallbackText}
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
        {String(event.id)}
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
        Camera ID
      </dt>
      <dd className="mt-0.5 truncate font-mono text-slate-700">
        {event.camera_id || '—'}
      </dd>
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
