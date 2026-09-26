import { useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock3,
  GitMerge,
  ScanFace,
  UserRound,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';

import {
  useFaceClusters,
  useFaceEvents,
  useRebuildFaceClusters,
  useRenameFaceCluster,
} from '../api/get-face-events';

const formatConfidence = (value: number | string | null | undefined) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  return `${(number <= 1 ? number * 100 : number).toFixed(1)}%`;
};

const FaceImage = ({ eventId }: { eventId: string }) => {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    import('../api/get-face-events')
      .then(({ getFaceEventMedia }) => getFaceEventMedia(eventId))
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
  const queryClient = useQueryClient();
  const clustersQuery = useFaceClusters();
  const eventsQuery = useFaceEvents();
  const renameMutation = useRenameFaceCluster();
  const rebuildMutation = useRebuildFaceClusters();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');

  const clusters = clustersQuery.data ?? [];
  const events = eventsQuery.data ?? [];

  const saveName = async (clusterId: string) => {
    const name = draftName.trim();
    if (!name) return;

    await renameMutation.mutateAsync({ clusterId, name });
    setEditingId(null);
    setDraftName('');
    await queryClient.invalidateQueries({
      queryKey: ['face-recognition', 'clusters'],
    });
    await queryClient.invalidateQueries({
      queryKey: ['face-recognition', 'events'],
    });
  };

  const rebuild = async () => {
    await rebuildMutation.mutateAsync();
    await queryClient.invalidateQueries({
      queryKey: ['face-recognition', 'clusters'],
    });
  };

  return (
    <div className="space-y-8 p-6">
      <section>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">Face Recognition</h1>
            <p className="text-sm text-slate-500">
              Group similar face embeddings, name people, and recognize future detections.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void rebuild()}
            disabled={rebuildMutation.isPending}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1b55f5] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1648d4] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <GitMerge className="size-4" />
            {rebuildMutation.isPending ? 'Grouping faces…' : 'Build / Refresh clusters'}
          </button>
        </div>

        {rebuildMutation.isSuccess ? (
          <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-700">
            Clusters rebuilt using cosine similarity threshold{' '}
            {rebuildMutation.data.similarity_threshold.toFixed(2)}.
          </div>
        ) : null}

        {clustersQuery.isPending ? (
          <p className="text-sm text-slate-500">Loading face clusters…</p>
        ) : clustersQuery.isError ? (
          <p className="text-sm text-red-600">Failed to load face clusters.</p>
        ) : clusters.length === 0 ? (
          <p className="text-sm text-slate-500">
            No face clusters yet. Build clusters after face embeddings have been collected.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {clusters.map((cluster) => {
              const isNamed =
                cluster.type === 'person' &&
                cluster.name.trim().toLowerCase() !== 'unknown';

              return (
                <article
                  key={cluster.id}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#111724]"
                >
                  <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 dark:bg-[#0c121e]">
                    {cluster.preview_urls.slice(0, 6).map((url) => (
                      <img
                        key={url}
                        src={url}
                        alt={cluster.name}
                        className="aspect-square w-full object-cover"
                      />
                    ))}
                    {cluster.preview_urls.length === 0 ? (
                      <div className="col-span-3 flex aspect-[3/1] items-center justify-center text-xs text-slate-400">
                        Photos collected without a preview path
                      </div>
                    ) : null}
                  </div>

                  <div className="p-4">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span
                        className={
                          isNamed
                            ? 'rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700'
                            : 'rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-semibold text-violet-700'
                        }
                      >
                        {isNamed ? 'PERSON' : 'CLUSTER'}
                      </span>
                      <span className="text-xs text-slate-500">
                        {cluster.photo_count} photos
                      </span>
                    </div>

                    {editingId === cluster.id ? (
                      <div className="flex gap-2">
                        <input
                          autoFocus
                          value={draftName}
                          onChange={(event) => setDraftName(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') void saveName(cluster.id);
                            if (event.key === 'Escape') setEditingId(null);
                          }}
                          className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#1b55f5] dark:border-white/10 dark:bg-[#0c121e]"
                          placeholder="Person name"
                        />
                        <button
                          type="button"
                          onClick={() => void saveName(cluster.id)}
                          disabled={renameMutation.isPending || !draftName.trim()}
                          className="rounded-lg bg-[#1b55f5] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(cluster.id);
                          setDraftName(
                            cluster.name.toLowerCase() === 'unknown'
                              ? ''
                              : cluster.name,
                          );
                        }}
                        className="flex w-full items-center gap-2 text-left"
                      >
                        <UserRound className="size-4 text-violet-500" />
                        <span className="truncate font-semibold">
                          {cluster.name}
                        </span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section>
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold">Recent detections</h2>
            <p className="text-sm text-slate-500">
              New faces are matched against stored cluster embeddings automatically.
            </p>
          </div>
          <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700">
            {events.length} faces
          </span>
        </div>

        {eventsQuery.isPending ? (
          <p className="text-sm text-slate-500">Loading face detections…</p>
        ) : eventsQuery.isError ? (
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
                        <ScanFace className="size-4 text-violet-500" />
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
      </section>
    </div>
  );
};
