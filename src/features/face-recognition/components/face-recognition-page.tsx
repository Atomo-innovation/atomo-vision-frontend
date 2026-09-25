import { useEffect, useState } from 'react';
import { Camera, CheckCircle2, Clock3, UserRound } from 'lucide-react';

import { getFaceEventMedia, useFaceEvents } from '../api/get-face-events';

const formatConfidence = (value: number | string | null | undefined) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  return `${(number <= 1 ? number * 100 : number).toFixed(1)}%`;
};

const FaceImage = ({ eventId }: { eventId: string }) => {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getFaceEventMedia(eventId)
      .then((url) => {
        if (!cancelled) setSrc(url);
      })
      .catch(() => {
        if (!cancelled) setSrc(null);
      });

    return () => {
      cancelled = true;
    };
  }, [eventId]);

  if (!src) {
    return (
      <div className="flex h-24 w-32 items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-400 dark:bg-[#0c121e]">
        No image
      </div>
    );
  }

  return (
    <img
      src={src}
      alt="Detected face"
      className="h-24 w-32 rounded-lg border border-slate-200 object-cover dark:border-white/10"
    />
  );
};

export const FaceRecognitionPage = () => {
  const query = useFaceEvents();
  const events = query.data ?? [];

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Face Recognition</h1>
          <p className="text-sm text-slate-500">
            Detected faces from all connected cameras.
          </p>
        </div>
        <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700">
          {events.length} faces
        </span>
      </div>

      {query.isPending ? (
        <p className="text-sm text-slate-500">Loading face detections…</p>
      ) : query.isError ? (
        <p className="text-sm text-red-600">Failed to load face detections.</p>
      ) : events.length === 0 ? (
        <p className="text-sm text-slate-500">No face detections yet.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {events.map((event) => {
            const attributes = event.attributes ?? {};
            const known = attributes.known === true;
            const rawName = attributes.name;
            const name =
              typeof rawName === 'string' && rawName.trim()
                ? rawName
                : known
                  ? 'Recognized'
                  : 'Unknown';

            return (
              <article
                key={`${event.event_id}-${event.object_id ?? 'face'}`}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#111724]"
              >
                <div className="flex gap-4">
                  <FaceImage eventId={event.event_id} />

                  <div className="min-w-0 flex-1">
                    <div className="mb-2 flex items-center gap-2">
                      <UserRound className="size-4 text-violet-500" />
                      <span className="truncate font-semibold">{name}</span>
                    </div>

                    <div className="space-y-1 text-xs text-slate-500">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="size-3.5" />
                        Confidence: {formatConfidence(event.confidence)}
                      </div>
                      <div className="flex items-center gap-2">
                        <Camera className="size-3.5" />
                        {event.camera_name ?? '—'} · {event.zone_name ?? '—'}
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock3 className="size-3.5" />
                        {new Date(event.occurred_at).toLocaleString()}
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
