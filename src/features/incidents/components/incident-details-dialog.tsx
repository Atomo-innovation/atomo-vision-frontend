import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { api } from '@/lib/api-client';
import { DetectionEventMedia } from '@/features/cameras/history/components/detection-event-media';
import { Incident } from '../types';


type IncidentEvent = {
  incident_event_id: string;
  incident_id?: string;
  event_id: string;
  relation_type: string;
  camera_name?: string | null;
  branch_name?: string | null;
  zone_name?: string | null;
  event_type: string;
  occurred_at: string;
  confidence?: string | number | null;
  media_url?: string | null;
  result?: {
    value?: {
      detections?: Array<{
        plate_number?: string;
        confidence?: number;
        plate_confidence?: number;
      }>;
    };
  };
  telemetry?: Array<{
    objects?: Array<{
      object_identifier?: string | null;
    }>;
  }>;
};

type EventsPage = {
  items: IncidentEvent[];
  page?: number;
  page_size?: number;
  total?: number;
};

type Props = { incident: Incident | null; onClose: () => void };

export const IncidentDetailsDialog: React.FC<Props> = ({ incident, onClose }) => {
  const [items, setItems] = useState<IncidentEvent[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const pageSize = 20;

useEffect(() => {
  if (!incident) return;

  let cancelled = false;
  setLoading(true);
  setError('');

  api
    .get(`/incidents/${incident.incident_id}/events`, {
      params: { page, page_size: pageSize },
    })

.then((response: any) => {
  if (cancelled) return;

  // Support Axios response and direct JSON response
  const payload = response?.data ?? response;

  console.log('Incident events payload:', payload);
  console.log('Events array:', payload?.items);

  setItems(Array.isArray(payload?.items) ? payload.items : []);
  setTotal(Number(payload?.total ?? payload?.items?.length ?? 0));
})
    .catch(() => {
      if (!cancelled) {
        setError(
          'Unable to load events. Check your connection and permissions, then try again.'
        );
      }
    })
    .finally(() => {
      if (!cancelled) setLoading(false);
    });

  return () => {
    cancelled = true;
  };
}, [incident?.incident_id, page]);

  useEffect(() => {
    setPage(1);
    setItems([]);
    setTotal(0);
  }, [incident?.incident_id]);

  if (!incident) return null;
  const pages = Math.max(1, Math.ceil(total / pageSize));

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <button type="button" aria-label="Close dialog" className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={onClose} />
      <section className="relative z-10 flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-white/10 dark:bg-[#182030]">
        <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-white/10">
          <div><h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Incident Events</h2><p className="mt-1 text-sm text-slate-500">{incident.title} · {incident.event_count} events</p></div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-2 hover:bg-slate-100 dark:hover:bg-white/10"><X className="size-4" /></button>
        </header>
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {loading && <p className="py-10 text-center text-sm text-slate-500">Loading events…</p>}
          {!loading && error && <div className="py-10 text-center"><p className="text-sm text-red-600">{error}</p><button type="button" className="mt-3 rounded-md border px-3 py-1.5 text-sm" onClick={() => setPage((p) => p)}>Retry</button></div>}
          {!loading && !error && items.length === 0 && <p className="py-10 text-center text-sm text-slate-500">No events found for this incident.</p>}
          {!loading && !error && items.map((event) => {

const ids =
  event.telemetry?.flatMap((t) =>
    (t.objects ?? [])
      .map((o) => o.object_identifier)
      .filter((id): id is string => Boolean(id))
  ) ?? [];

const detections = event.result?.value?.detections ?? [];

const plates = detections
  .map((d) => d.plate_number)
  .filter((plate): plate is string => Boolean(plate));

const labels = [...new Set([...ids, ...plates])];

            return <article key={event.incident_event_id} className="grid gap-4 rounded-lg border border-slate-200 p-4 dark:border-white/10 md:grid-cols-[180px_minmax(0,1fr)]">
              <div className="flex h-32 items-center justify-center overflow-hidden rounded-md bg-slate-100 dark:bg-white/5">
                <DetectionEventMedia
                  eventId={event.event_id}
                  alt={event.event_type.replace(/_/g, ' ')}
                  loading="lazy"
                  className="h-32 w-full object-cover"
                  bbox={null}
                />
              </div>
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold capitalize text-slate-900 dark:text-slate-100">{event.event_type.replace(/_/g, ' ')}</h3><span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-white/10 dark:text-slate-300">{event.relation_type}</span></div>
                <div className="grid gap-x-4 gap-y-1 text-sm text-slate-600 dark:text-slate-300 sm:grid-cols-2">
                  <p><span className="text-slate-400">Time: </span>{event.occurred_at ? new Date(event.occurred_at).toLocaleString() : '—'}</p>
                  <p><span className="text-slate-400">Camera: </span>{event.camera_name || '—'}</p>
                  <p><span className="text-slate-400">Branch / Zone: </span>{[event.branch_name, event.zone_name].filter(Boolean).join(' / ') || '—'}</p>
                  <p><span className="text-slate-400">Confidence: </span>{event.confidence != null ? `${(Number(event.confidence) * 100).toFixed(1)}%` : '—'}</p>
                </div>
                {labels.length > 0 && <p className="text-sm"><span className="font-medium text-slate-500">Detected: </span><span className="font-semibold text-slate-900 dark:text-slate-100">{labels.join(', ')}</span></p>}
                <p className="break-all text-xs text-slate-400">Event ID: {event.event_id}</p>
              </div>
            </article>;
          })}
        </div>
        <footer className="flex items-center justify-between border-t border-slate-200 px-5 py-3 dark:border-white/10">
          <p className="text-xs text-slate-500">Showing {total ? (page - 1) * pageSize + 1 : 0}–{Math.min(page * pageSize, total)} of {total} events</p>
          <div className="flex items-center gap-2">
            <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((p) => Math.max(1, p - 1))} className="inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-sm disabled:opacity-40"><ChevronLeft className="size-4" /> Previous</button>
            <span className="text-xs text-slate-500">Page {page} / {pages}</span>
            <button type="button" disabled={page >= pages || loading} onClick={() => setPage((p) => p + 1)} className="inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-sm disabled:opacity-40">Next <ChevronRight className="size-4" /></button>
          </div>
        </footer>
      </section>
    </div>, document.body
  );
};
