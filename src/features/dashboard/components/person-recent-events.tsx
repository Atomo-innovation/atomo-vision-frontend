import { ArrowRight, Bell, Clock3, UserCheck } from 'lucide-react';
import React, { useState } from 'react';

import type { DetectionEventDto } from '@/features/cameras/history/api/detection-types';
import { useDetectionEvents } from '@/features/cameras/history/api/get-detection-events';
import { DetectionEventDetailModal } from '@/features/cameras/history/components/detection-event-detail-modal';

interface PersonRecentEventsProps {
  cameraId?: string;
  onViewAll?: () => void;
}

const formatTime = (value?: string): string => {
  if (!value) return '—';
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) return value;
  return new Date(parsed).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatConfidenceLabel = (event: DetectionEventDto): string => {
  const raw = Number(
    event.confidence ?? event.result?.detections?.[0]?.confidence ?? NaN,
  );
  if (Number.isFinite(raw)) {
    const pct = raw <= 1 ? raw * 100 : raw;
    return `${pct.toFixed(0)}%`;
  }
  if (typeof event.count === 'number') {
    return `${event.count} ${event.count === 1 ? 'person' : 'people'}`;
  }
  return 'Detected';
};

export const PersonRecentEvents: React.FC<PersonRecentEventsProps> = ({
  cameraId,
  onViewAll,
}) => {
  const [selectedEvent, setSelectedEvent] = useState<DetectionEventDto | null>(
    null,
  );

  const eventsQuery = useDetectionEvents({
    filters: {
      event_type: 'person_detected',
      camera_id: cameraId || undefined,
      page: 1,
      page_size: 4,
      sort_by: 'created_at',
      sort_order: 'desc',
    },
  });

  const items = eventsQuery.data?.items ?? [];

  return (
    <div className="flex h-full flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bell className="size-4 text-[#1b55f5]" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Recent Person Events
          </h3>
        </div>

        {onViewAll ? (
          <button
            type="button"
            onClick={onViewAll}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1b55f5] transition hover:underline"
          >
            <span>View All</span>
            <ArrowRight className="size-3.5" />
          </button>
        ) : null}
      </div>

      {eventsQuery.isPending ? (
        <div className="flex flex-1 items-center justify-center py-8 text-xs text-slate-400">
          Loading recent person events…
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400 dark:border-white/10">
          No recent person detection events found.
        </div>
      ) : (
        <div className="flex-1 divide-y divide-slate-100 dark:divide-white/10">
          {items.map((event) => {
            const titleParts = [
              'Person detected',
              event.camera_name || event.camera_id,
              event.zone_name,
            ].filter(Boolean);

            return (
              <button
                key={event.event_id}
                type="button"
                onClick={() => setSelectedEvent(event)}
                className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition hover:bg-slate-50/80 dark:hover:bg-white/[0.03]"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
                    <UserCheck className="size-3.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                      {titleParts.join(' · ')}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {event.model_name || 'Person'}
                      {event.tracking_id ? ` · Track ${event.tracking_id}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2.5">
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    <Clock3 className="size-3" />
                    {formatTime(event.occurred_at || event.created_at)}
                  </span>
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold tabular-nums text-emerald-700 dark:border-emerald-800/40 dark:bg-emerald-950/40 dark:text-emerald-300">
                    {formatConfidenceLabel(event)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <DetectionEventDetailModal
        eventId={selectedEvent?.event_id ?? null}
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
      />
    </div>
  );
};
