import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock3,
  GitMerge,
  History,
  Layers3,
  ScanFace,
  Trash2,
  UserRound,
  Users,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';

import { FaceEnrollmentModal } from './face-enrollment-modal';

import {
  getFaceEventMedia,
  clearAllFaceProfiles,
  useClearFaceEvents,
  useClearUnknownClusters,
  useDeleteFaceCluster,
  useFaceClusters,
  useFaceEvents,
  useRebuildFaceClusters,
  useDeleteFacePhoto,
  useRenameFaceCluster,
} from '../api/get-face-events';

type FaceTab = 'overview' | 'people' | 'unknown' | 'detections';

const formatConfidence = (value: number | string | null | undefined) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  return `${(number <= 1 ? number * 100 : number).toFixed(1)}%`;
};

const hasClearFacePreview = (_url: string): Promise<boolean> =>
  // The model service is the source of truth for face quality. Do not apply
  // a second skin/detail heuristic in the browser: it can hide valid frontal
  // faces because of lighting, skin tone, camera compression or CORS.
  Promise.resolve(true);

const FaceImage = ({ eventId }: { eventId: string }) => {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    getFaceEventMedia(eventId)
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
      <div className="flex h-24 w-32 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-400 dark:bg-[#0c121e]">
        No image
      </div>
    );
  }

  return (
    <img
      src={src}
      alt="Detected face"
      className="h-24 w-32 shrink-0 rounded-lg border border-slate-200 object-cover dark:border-white/10"
    />
  );
};

const ClusterPhotos = ({
  urls,
  name,
  photos,
  onDeletePhoto,
  deletingPhotoId,
}: {
  urls: string[];
  name: string;
  photos?: Array<{ id: string; url: string }>;
  onDeletePhoto?: (photoId: string) => void;
  deletingPhotoId?: string | null;
}) => (
  <div className="max-h-96 overflow-y-auto">
    <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 dark:bg-[#0c121e]">
      {(photos?.length
        ? photos
        : urls.map((url) => ({ id: '', url })))
        .map((photo, index) => (
          <div
            key={photo.id || `${photo.url}-${index}`}
            className="group relative"
          >
            <img
              src={photo.url}
              alt={name}
              className="aspect-square w-full object-cover"
            />
            {onDeletePhoto && photo.id ? (
              <button
                type="button"
                onClick={() => onDeletePhoto(photo.id)}
                disabled={deletingPhotoId === photo.id}
                title="Remove this photo from the cluster"
                className="absolute right-1 top-1 rounded-md bg-red-600/90 p-1.5 text-white opacity-0 shadow transition group-hover:opacity-100 disabled:opacity-50"
              >
                <Trash2 className="size-3.5" />
              </button>
            ) : null}
          </div>
        ))}
      {(!photos?.length && urls.length === 0) ? (
        <div className="col-span-3 flex aspect-[3/1] items-center justify-center text-xs text-slate-400">
          No preview available
        </div>
      ) : null}
    </div>
  </div>
);

export const FaceRecognitionPage = () => {
  const queryClient = useQueryClient();
  const clustersQuery = useFaceClusters();
  const eventsQuery = useFaceEvents();
  const renameMutation = useRenameFaceCluster();
  const rebuildMutation = useRebuildFaceClusters();
  const clearEventsMutation = useClearFaceEvents();
  const clearUnknownEventsMutation = useClearFaceEvents();
  const clearUnknownClustersMutation = useClearUnknownClusters();
  const deleteClusterMutation = useDeleteFaceCluster();
  const deletePhotoMutation = useDeleteFacePhoto();

  const [activeTab, setActiveTab] = useState<FaceTab>('overview');
  const [presenceClock, setPresenceClock] = useState(() => Date.now());

  // Re-evaluate present/away status even when no new event arrives.
  useEffect(() => {
    const timer = window.setInterval(() => setPresenceClock(Date.now()), 1500);
    return () => window.clearInterval(timer);
  }, []);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [selectedPersonId, setSelectedPersonId] = useState('');
  const NEW_PERSON_VALUE = '__new_person__';
  const [resettingFaceData, setResettingFaceData] = useState(false);
  const [enrollmentOpen, setEnrollmentOpen] = useState(false);
  const [clearUnknownClusterIds, setClearUnknownClusterIds] = useState<Set<string>>(
    new Set(),
  );

  const clusters = clustersQuery.data ?? [];
  const rawEvents = eventsQuery.data ?? [];

  // Rebuild once on page entry and shortly after new photos arrive.
  // Keep a single scheduler: the previous duplicated scheduler accidentally
  // marked the initial rebuild as started while scheduling it 10 seconds later,
  // suppressing the faster scheduler and delaying consolidation.
  const previousPhotoCountRef = useRef<number | null>(null);
  const initialRebuildStartedRef = useRef(false);

  useEffect(() => {
    if (
      clustersQuery.isPending ||
      clustersQuery.isError ||
      !clustersQuery.data ||
      rebuildMutation.isPending
    ) {
      return;
    }

    const photoCount = clusters.reduce(
      (total, cluster) => total + Number(cluster.photo_count || 0),
      0,
    );

    const previousPhotoCount = previousPhotoCountRef.current;
    previousPhotoCountRef.current = photoCount;

    // Rebuild once automatically when the Face Recognition page is opened.
    // This is important when existing photos were captured before the page
    // was opened: there is no photo-count increase to trigger the old logic,
    // but the backend may still have stale/fragmented unknown clusters.
    if (!initialRebuildStartedRef.current) {
      initialRebuildStartedRef.current = true;

      const timer = window.setTimeout(async () => {
        try {
          await rebuildMutation.mutateAsync();
          await queryClient.invalidateQueries({
            queryKey: ['face-recognition', 'clusters'],
          });
        } catch {
          // A later photo-count change can retry automatically.
        }
      }, 300);

      return () => window.clearTimeout(timer);
    }

    // After the initial rebuild, only new photos trigger another rebuild.
    // Do not use cluster-count changes here because the rebuild itself can
    // merge several clusters and change that count, causing an auto-rebuild
    // loop.
    const newPhotosArrived =
      previousPhotoCount !== null && photoCount > previousPhotoCount;

    if (!newPhotosArrived) {
      return;
    }

    const timer = window.setTimeout(async () => {
      try {
        await rebuildMutation.mutateAsync();
        await queryClient.invalidateQueries({
          queryKey: ['face-recognition', 'clusters'],
        });
      } catch {
        // Keep the existing UI state. The next polling cycle can retry when
        // another photo arrives or the user can still use "Refresh clusters".
      }
    }, 300);

    return () => window.clearTimeout(timer);
  }, [
    clusters,
    clustersQuery.data,
    clustersQuery.isError,
    clustersQuery.isPending,
    queryClient,
    rebuildMutation,
  ]);

  useEffect(() => {
    let cancelled = false;

    const unknown = clusters.filter(
      (cluster) =>
        cluster.type !== 'person' ||
        cluster.name.trim().toLowerCase() === 'unknown',
    );

    if (unknown.length === 0) {
      setClearUnknownClusterIds(new Set());
      return () => {
        cancelled = true;
      };
    }

    void Promise.all(
      unknown.map(async (cluster) => {
        const previews =
          cluster.photo_previews?.map((photo) => photo.url).filter(Boolean) ??
          cluster.preview_urls?.filter(Boolean) ??
          [];

        for (const url of previews) {
          if (await hasClearFacePreview(url)) {
            return [cluster.id, true] as const;
          }
        }

        return [cluster.id, false] as const;
      }),
    ).then((results) => {
      if (cancelled) return;

      setClearUnknownClusterIds(
        new Set(
          results
            .filter(([, isClear]) => isClear)
            .map(([clusterId]) => clusterId),
        ),
      );
    });

    return () => {
      cancelled = true;
    };
  }, [clusters]);

  // The API is intended to return one presence row per profile. Keep the
  // frontend defensive as well: older backend responses can still contain
  // multiple face events for the same cluster. Always display the newest row.
  const events = useMemo(() => {
    const latestByProfile = new Map<string, (typeof rawEvents)[number]>();

    for (const event of rawEvents) {
      const profileId = String(event.person_cluster_id || '').trim();
      if (!profileId) continue;

      const current = latestByProfile.get(profileId);
      if (
        !current ||
        new Date(event.occurred_at).getTime() >
          new Date(current.occurred_at).getTime()
      ) {
        latestByProfile.set(profileId, event);
      }
    }

    return Array.from(latestByProfile.values()).sort(
      (a, b) =>
        new Date(b.occurred_at).getTime() -
        new Date(a.occurred_at).getTime(),
    );
  }, [rawEvents]);

  const addedPeople = useMemo(
    () =>
      clusters.filter(
        (cluster) =>
          cluster.type === 'person' &&
          cluster.name.trim().toLowerCase() !== 'unknown',
      ),
    [clusters],
  );

  // Count only recognized identities that have an actual assigned name.
  // Unknown/profile-only clusters and unnamed detection rows must not inflate
  // the known-person total.
  const knownRecognizedPeopleCount = useMemo(() => {
    const knownNames = new Set<string>();
    for (const event of events) {
      const name = String(event.person_name ?? '').trim();
      if (
        event.known &&
        name &&
        name.toLowerCase() !== 'unknown' &&
        !/^profile\s+\d+$/i.test(name)
      ) {
        knownNames.add(name.toLocaleLowerCase());
      }
    }
    return knownNames.size;
  }, [events]);

  const unknownClusters = useMemo(
    () =>
      clusters.filter(
        (cluster) =>
          (cluster.type !== 'person' ||
            cluster.name.trim().toLowerCase() === 'unknown') &&
          clearUnknownClusterIds.has(cluster.id),
      ),
    [clusters, clearUnknownClusterIds],
  );

  const refreshFaceData = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ['face-recognition', 'clusters'],
      }),
      queryClient.invalidateQueries({
        queryKey: ['face-recognition', 'events'],
      }),
    ]);
  };

  const saveName = async (clusterId: string) => {
    const selectedPerson =
      selectedPersonId && selectedPersonId !== NEW_PERSON_VALUE
        ? addedPeople.find((person) => person.id === selectedPersonId)
        : undefined;

    const name = selectedPerson?.name.trim() || draftName.trim();
    if (!name) return;

    // Sending an existing person's exact name intentionally uses the backend
    // merge path: every photo in this unknown cluster is moved into that
    // person's existing identity.
    const renamedCluster = await renameMutation.mutateAsync({ clusterId, name });

    // Update the visible Detection cards immediately. The server refresh below
    // reconciles canonical cluster IDs and latest timestamps.
    queryClient.setQueryData<import('../api/get-face-events').FaceEvent[]>(
      ['face-recognition', 'events'],
      (current) => {
        if (!current) return current;
        const merged = current.map((event) =>
          event.person_cluster_id === clusterId ||
          event.person_cluster_id === renamedCluster.id
            ? {
                ...event,
                person_cluster_id: renamedCluster.id,
                person_name: renamedCluster.name,
                known: renamedCluster.type === 'person',
              }
            : event,
        );
        const latestByProfile = new Map<string, typeof merged[number]>();
        for (const event of merged) {
          const previous = latestByProfile.get(event.person_cluster_id);
          if (!previous || Date.parse(event.occurred_at) > Date.parse(previous.occurred_at)) {
            latestByProfile.set(event.person_cluster_id, event);
          }
        }
        return Array.from(latestByProfile.values()).sort(
          (left, right) => Date.parse(right.occurred_at) - Date.parse(left.occurred_at),
        );
      },
    );

    setEditingId(null);
    setDraftName('');
    setSelectedPersonId('');
    await refreshFaceData();
  };

  const rebuild = async () => {
    await rebuildMutation.mutateAsync();
    await refreshFaceData();
  };

  const clearAllDetections = async () => {
    const confirmed = window.confirm(
      'Remove all face detections from the Recognition history? Named clusters and stored face embeddings will NOT be deleted.',
    );
    if (!confirmed) return;

    await clearEventsMutation.mutateAsync({ unknownOnly: false });
    await refreshFaceData();
  };

  const clearUnknownDetections = async () => {
    const confirmed = window.confirm(
      'Remove all unknown face detections from Recognition history? Named people will not be affected.',
    );
    if (!confirmed) return;

    await clearUnknownEventsMutation.mutateAsync({ unknownOnly: true });
    await refreshFaceData();
  };

  const deletePhoto = async (clusterName: string, photoId: string) => {
    const confirmed = window.confirm(
      `Remove this photo from "${clusterName}"? Its embedding will also be deleted and it will no longer be used for recognition.`,
    );
    if (!confirmed) return;

    await deletePhotoMutation.mutateAsync(photoId);
    await refreshFaceData();
  };

  const deleteCluster = async (cluster: (typeof clusters)[number]) => {
    const confirmed = window.confirm(
      `Delete "${cluster.name}" completely? All photos and embeddings in this cluster will be removed. This cannot be undone.`,
    );
    if (!confirmed) return;

    await deleteClusterMutation.mutateAsync(cluster.id);
    await refreshFaceData();
  };

  const resetFaceData = async () => {
    const confirmed = window.confirm(
      'Delete EVERY face profile, photo, embedding, and face detection history? This cannot be undone.',
    );
    if (!confirmed) return;

    setResettingFaceData(true);
    try {
      await clearAllFaceProfiles();
      await clearEventsMutation.mutateAsync({ unknownOnly: false });
      await refreshFaceData();
    } finally {
      setResettingFaceData(false);
    }
  };

  const clearUnknownClusters = async () => {
    const confirmed = window.confirm(
      'Delete all unknown clusters and their stored face photos/embeddings? This cannot be undone.',
    );
    if (!confirmed) return;

    await clearUnknownClustersMutation.mutateAsync();
    await refreshFaceData();
  };

  const tabs: Array<{
    id: FaceTab;
    label: string;
    count: number;
    icon: typeof Users;
  }> = [
    { id: 'overview', label: 'Overview', count: addedPeople.length, icon: Layers3 },
    { id: 'people', label: 'Added People', count: addedPeople.length, icon: Users },
    { id: 'unknown', label: 'Unknown Clusters', count: unknownClusters.length, icon: ScanFace },
    { id: 'detections', label: 'Detections', count: events.length, icon: History },
  ];

  const renderCluster = (cluster: (typeof clusters)[number]) => {
    const isNamed =
      cluster.type === 'person' &&
      cluster.name.trim().toLowerCase() !== 'unknown';

    return (
      <article
        key={cluster.id}
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md dark:border-white/10 dark:bg-[#111724]"
      >
        <ClusterPhotos
          urls={cluster.preview_urls}
          photos={cluster.photo_previews}
          name={cluster.name}
          onDeletePhoto={(photoId) => void deletePhoto(cluster.name, photoId)}
          deletingPhotoId={deletePhotoMutation.isPending ? deletePhotoMutation.variables : null}
        />

        <div className="p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <span
              className={
                isNamed
                  ? 'rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700'
                  : 'rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-bold text-violet-700'
              }
            >
              {isNamed ? 'ADDED PERSON' : 'UNKNOWN'}
            </span>
            <span className="text-xs font-medium text-slate-500">
              {cluster.photo_count} photos
            </span>
          </div>

          {editingId === cluster.id && !isNamed ? (
            <div className="space-y-2">
              <select
                autoFocus
                value={selectedPersonId || NEW_PERSON_VALUE}
                onChange={(event) => {
                  const value = event.target.value;
                  setSelectedPersonId(value);
                  if (value !== NEW_PERSON_VALUE) {
                    setDraftName('');
                  }
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#1b55f5] dark:border-white/10 dark:bg-[#0c121e]"
              >
                <option value={NEW_PERSON_VALUE}>+ Add new person</option>
                {addedPeople
                  .filter((person) => person.id !== cluster.id)
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((person) => (
                    <option key={person.id} value={person.id}>
                      Merge into {person.name}
                    </option>
                  ))}
              </select>

              {selectedPersonId === NEW_PERSON_VALUE ? (
                <input
                  value={draftName}
                  onChange={(event) => setDraftName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') void saveName(cluster.id);
                    if (event.key === 'Escape') setEditingId(null);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#1b55f5] dark:border-white/10 dark:bg-[#0c121e]"
                  placeholder="Enter new person's name"
                />
              ) : (
                <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs leading-5 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                  This cluster's {cluster.photo_count} photos will be merged
                  into the selected person.
                </p>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void saveName(cluster.id)}
                  disabled={
                    renameMutation.isPending ||
                    (selectedPersonId === NEW_PERSON_VALUE && !draftName.trim()) ||
                    !selectedPersonId
                  }
                  className="rounded-lg bg-[#1b55f5] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {selectedPersonId === NEW_PERSON_VALUE ? 'Add person' : 'Merge'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setDraftName('');
                    setSelectedPersonId('');
                  }}
                  disabled={renameMutation.isPending}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 dark:border-white/10 dark:text-slate-300"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : editingId === cluster.id && isNamed ? (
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
                placeholder="Enter person's name"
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
                  isNamed && cluster.name.toLowerCase() !== 'unknown'
                    ? cluster.name
                    : '',
                );
                setSelectedPersonId(
                  isNamed ? cluster.id : NEW_PERSON_VALUE,
                );
              }}
              className="flex w-full items-center gap-2 text-left"
            >
              <UserRound className="size-4 text-violet-500" />
              <span className="truncate font-semibold text-slate-900 dark:text-white">
                {cluster.name}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void deleteCluster(cluster)}
            disabled={deleteClusterMutation.isPending}
            className="mt-3 inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 disabled:opacity-50"
          >
            <Trash2 className="size-3.5" />
            Delete cluster
          </button>

          {!isNamed ? (
            <p className="mt-2 text-xs leading-5 text-slate-500">
              Select an existing person to merge this cluster into, or choose
              “Add new person” to create a new identity.
            </p>
          ) : (
            <p className="mt-2 text-xs leading-5 text-slate-500">
              New matching faces will be added to this person automatically.
            </p>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-full bg-slate-50/50 p-6 dark:bg-[#0c121e]">
      <div className="mx-auto max-w-[1600px] space-y-6">
        <header className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#111724]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="mb-2 flex items-center gap-2">
                <div className="flex size-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/10">
                  <ScanFace className="size-5" />
                </div>
                <h1 className="text-xl font-bold tracking-tight">Face Recognition</h1>
              </div>
              <p className="max-w-2xl text-sm leading-6 text-slate-500">
                Organize similar faces into clusters, add people by name, and
                automatically match future detections with a stricter similarity check.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setEnrollmentOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-violet-700"
              >
                <ScanFace className="size-4" />
                Train a person
              </button>
              <button
                type="button"
                onClick={() => void resetFaceData()}
                disabled={resettingFaceData}
                className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 shadow-sm disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Trash2 className="size-4" />
                {resettingFaceData ? 'Resetting…' : 'Reset face data'}
              </button>
              <button
                type="button"
                onClick={() => void rebuild()}
              disabled={rebuildMutation.isPending}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1b55f5] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1648d4] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <GitMerge className="size-4" />
              {rebuildMutation.isPending ? 'Grouping faces…' : 'Refresh clusters'}
              </button>
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-[#0c121e]">
              <p className="text-xs text-slate-500">Added people</p>
              <p className="mt-1 text-2xl font-bold">{addedPeople.length}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-[#0c121e]">
              <p className="text-xs text-slate-500">Unknown clusters</p>
              <p className="mt-1 text-2xl font-bold">{unknownClusters.length}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-[#0c121e]">
              <p className="text-xs text-slate-500">Known recognized people</p>
              <p className="mt-1 text-2xl font-bold">{knownRecognizedPeopleCount}</p>
            </div>
          </div>
        </header>

        <nav className="flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm dark:border-white/10 dark:bg-[#111724]">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-[#1b55f5] text-white shadow-sm'
                    : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-white/10 dark:hover:text-white'
                }`}
              >
                <Icon className="size-4" />
                {tab.label}
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 text-slate-500 dark:bg-white/10'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </nav>

        {rebuildMutation.isSuccess ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-700">
            Clusters refreshed using cosine similarity threshold{' '}
            {rebuildMutation.data.similarity_threshold.toFixed(2)}.
          </div>
        ) : null}

        {clustersQuery.isPending ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500 dark:border-white/10 dark:bg-[#111724]">
            Loading face data…
          </div>
        ) : clustersQuery.isError ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-sm text-red-600">
            Failed to load face recognition data.
          </div>
        ) : activeTab === 'detections' ? (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">Face presence</h2>
                <p className="text-sm text-slate-500">
                  One live card per known person or unknown profile. Recognition continues in the background.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void clearUnknownDetections()}
                  disabled={clearUnknownEventsMutation.isPending}
                  className="inline-flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 disabled:opacity-50"
                >
                  <Trash2 className="size-3.5" />
                  Clear unknown history
                </button>
                <button
                  type="button"
                  onClick={() => void clearAllDetections()}
                  disabled={clearEventsMutation.isPending}
                  className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 disabled:opacity-50"
                >
                  <Trash2 className="size-3.5" />
                  Clear all face history
                </button>
              </div>
            </div>

            {eventsQuery.isError ? (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-10 text-center text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/5">
                Failed to load face detections from the backend. Please check the Face Recognition API and refresh.
              </div>
            ) : events.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-white/10 dark:bg-[#111724]">
                No recognized face profiles have been seen yet.
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {events.map((event) => (
                  <article
                    key={event.person_cluster_id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#111724]"
                  >
                    <div className="flex gap-4">
                      <FaceImage eventId={event.event_id} />
                      <div className="min-w-0 flex-1">
                        <div className="mb-2 flex items-center gap-2">
                          <ScanFace className="size-4 text-violet-500" />
                          <span className="truncate font-semibold">{event.person_name}</span>
                          <span
                            className={
                              event.known
                                ? "rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-bold text-emerald-700"
                                : "rounded-full bg-violet-50 px-2 py-0.5 text-[9px] font-bold text-violet-700"
                            }
                          >
                            {event.known ? "KNOWN" : "UNKNOWN"}
                          </span>
                          <span
                            className={
                              presenceClock - new Date(event.occurred_at).getTime() <= 5 * 60 * 1000
                                ? "rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-bold text-emerald-700"
                                : "rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-bold text-slate-500"
                            }
                            title="Present when detected within the last 5 minutes"
                          >
                            {presenceClock - new Date(event.occurred_at).getTime() <= 5 * 60 * 1000
                              ? "PRESENT"
                              : "AWAY"}
                          </span>
                        </div>
                        <div className="space-y-1.5 text-xs text-slate-500">
                          <div className="flex items-center gap-2">
                            <CheckCircle2 className="size-3.5" />
                            Confidence: {formatConfidence(event.confidence)}
                          </div>
                          <div className="flex items-center gap-2">
                            <Camera className="size-3.5" />
                            {event.camera_name ?? "—"}
                            {event.zone_name ? ` · ${event.zone_name}` : ""}
                          </div>
                          <div className="flex items-center gap-2">
                            <Clock3 className="size-3.5" />
                            Last seen: {new Date(event.occurred_at).toLocaleString()}
                          </div>
                          <div className="pl-5">Location: {event.camera_location ?? "—"}</div>
                          <div className="pl-5">Company: {event.company_name ?? "—"}</div>
                          <div className="pl-5">Branch: {event.branch_name ?? "—"}</div>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : activeTab === 'unknown' ? (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">Unknown clusters</h2>
                <p className="text-sm text-slate-500">
                  Review groups before assigning them to a person.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void clearUnknownClusters()}
                disabled={clearUnknownClustersMutation.isPending || unknownClusters.length === 0}
                className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 disabled:opacity-50"
              >
                <Trash2 className="size-3.5" />
                Delete unknown clusters
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {unknownClusters.map(renderCluster)}
            </div>
          </section>
        ) : activeTab === 'people' ? (
          <section className="space-y-4">
            <div>
              <h2 className="text-lg font-bold">Added People</h2>
              <p className="text-sm text-slate-500">
                Named clusters used for future recognition.
              </p>
            </div>

            {addedPeople.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-white/10 dark:bg-[#111724]">
                No people have been added yet. Name an unknown cluster to create the first person.
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {addedPeople.map(renderCluster)}
              </div>
            )}
          </section>
        ) : (
          <section className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#111724]">
              <div className="flex items-start gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-500/10">
                  <Users className="size-5" />
                </div>
                <div>
                  <h2 className="font-bold">How recognition works</h2>
                  <p className="mt-1 text-sm leading-6 text-slate-500">
                    Unknown faces stay grouped until you identify them. Once you name a
                    cluster, future faces must pass a stricter similarity and ambiguity
                    check before receiving that person's name.
                  </p>
                </div>
              </div>
            </div>

            <div>
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold">Added People</h2>
                  <p className="text-sm text-slate-500">Your recognized people.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('people')}
                  className="text-xs font-semibold text-[#1b55f5] hover:underline"
                >
                  View all
                </button>
              </div>

              {addedPeople.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 dark:border-white/10 dark:bg-[#111724]">
                  Add a person by naming an unknown cluster.
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {addedPeople.slice(0, 6).map(renderCluster)}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-500/20 dark:bg-amber-500/5">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                <div className="text-xs leading-5 text-amber-800 dark:text-amber-300">
                  <strong>Wrong recognition?</strong> Rename the incorrect cluster,
                  merge duplicate clusters by using the same person name, or delete
                  unknown clusters and rebuild them before adding people again.
                </div>
              </div>
            </div>
          </section>
        )}
      </div>
      {enrollmentOpen ? (
        <FaceEnrollmentModal
          onClose={() => setEnrollmentOpen(false)}
          onComplete={async () => {
            setEnrollmentOpen(false);
            await refreshFaceData();
          }}
        />
      ) : null}
    </div>
  );
};
