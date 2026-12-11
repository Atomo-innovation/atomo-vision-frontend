import { queryOptions, useMutation, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';

export type FaceCluster = {
  id: string;
  name: string;
  gender: string;
  type: 'person' | 'cluster';
  created_at: string;
  photo_count: number;
  preview_urls: string[];
  photo_previews: Array<{ id: string; url: string }>;
};

export type FaceClusterRebuildResult = {
  cluster_count: number;
  photo_count: number;
  similarity_threshold: number;
};

const CLUSTERS_ENDPOINT = '/person-clusters/directory';
const REBUILD_ENDPOINT = '/person-clusters/rebuild';
const REFRESH_MS = 5000;

export const getFaceClusters = async (): Promise<FaceCluster[]> => {
  const response = await api.get<FaceCluster[]>(CLUSTERS_ENDPOINT, {
    params: { skip: 0, limit: 500 },
  });
  return Array.isArray(response) ? response : [];
};

export const getFaceClustersQueryOptions = () =>
  queryOptions({
    queryKey: ['face-recognition', 'clusters'],
    queryFn: getFaceClusters,
    refetchInterval: REFRESH_MS,
    refetchIntervalInBackground: false,
  });

export const useFaceClusters = () => useQuery(getFaceClustersQueryOptions());

export const renameFaceCluster = async (
  clusterId: string,
  name: string,
): Promise<FaceCluster> => {
  return api.patch<FaceCluster>(
    `/person-clusters/${encodeURIComponent(clusterId)}`,
    { name },
  ) as unknown as FaceCluster;
};

export const rebuildFaceClusters =
  async (): Promise<FaceClusterRebuildResult> => {
    return api.post<FaceClusterRebuildResult>(REBUILD_ENDPOINT) as unknown as FaceClusterRebuildResult;
  };

export const useRenameFaceCluster = () =>
  useMutation({
    mutationFn: ({ clusterId, name }: { clusterId: string; name: string }) =>
      renameFaceCluster(clusterId, name),
  });

export const useRebuildFaceClusters = () =>
  useMutation({
    mutationFn: rebuildFaceClusters,
  });

export type FaceEvent = {
  event_id: string;
  occurred_at: string;
  object_id: string;
  confidence?: number | string | null;
  person_cluster_id: string;
  person_name: string;
  known: boolean;
  camera_name?: string | null;
  camera_location?: string | null;
  branch_name?: string | null;
  company_name?: string | null;
  zone_name?: string | null;
};

const EVENTS_ENDPOINT = '/face-recognition/presence';
const PRESENCE_REFRESH_MS = 1500;
export const FACE_PRESENCE_TIMEOUT_MS = 5 * 60 * 1000;

type RawFaceEvent = {
  event_id: string;
  occurred_at: string;
  object_id: string;
  confidence?: number | string | null;
  object_identifier?: string | null;
  camera_name?: string | null;
  zone_name?: string | null;
  attributes?: Record<string, unknown> | null;
};

const stringAttribute = (
  attributes: Record<string, unknown>,
  ...keys: string[]
): string | undefined => {
  for (const key of keys) {
    const value = attributes[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return undefined;
};

export const getFaceEvents = async (): Promise<FaceEvent[]> => {
  // Prefer the canonical one-row-per-profile presence endpoint.
  const presence = await api.get<FaceEvent[]>(EVENTS_ENDPOINT);
  if (Array.isArray(presence) && presence.length > 0) {
    // The cluster directory is the source of truth for the current display
    // name. Reconcile it on every presence refresh instead of trusting names
    // copied into older detection rows.
    const clusters = await getFaceClusters().catch(() => []);
    // Normalize UUID/hex/legacy bytes-string forms to one comparable key.
    const normalizeId = (value: string) =>
      value.trim().replace(/^b['"]/, '').replace(/['"]$/, '').replace(/-/g, '').toLowerCase();
    const clusterById = new Map(
      clusters.map((cluster) => [normalizeId(cluster.id), cluster]),
    );

    // A presence row whose cluster was deleted during a merge is stale
    // history, not a separate live identity. Do not render it as Profile N.
    const latestByProfile = new Map<string, FaceEvent>();
    for (const event of presence) {
      if (!event.person_cluster_id || !Number.isFinite(Date.parse(event.occurred_at))) {
        continue;
      }
      const cluster = clusterById.get(normalizeId(event.person_cluster_id));
      if (!cluster) continue;

      const canonical: FaceEvent = {
        ...event,
        person_cluster_id: cluster.id,
        person_name: cluster.name,
        known: cluster.type === 'person',
      };
      const key = normalizeId(cluster.id);
      const previous = latestByProfile.get(key);
      if (!previous || Date.parse(canonical.occurred_at) > Date.parse(previous.occurred_at)) {
        latestByProfile.set(key, canonical);
      }
    }

    return Array.from(latestByProfile.values()).sort(
      (a, b) => Date.parse(b.occurred_at) - Date.parse(a.occurred_at),
    );
  }

  // Compatibility fallback: older deployments may expose the presence route
  // but return no rows because their event schema/assignment query differs.
  // Use the existing normalized face-events endpoint so known detections still
  // appear while the backend presence query is corrected.
  const rows = await api.get<RawFaceEvent[]>('/face-recognition/events', {
    params: { page_size: 100, page_number: 1 },
  });
  if (!Array.isArray(rows)) return [];

  const clusters = await getFaceClusters().catch(() => []);
  const clusterById = new Map(clusters.map((cluster) => [cluster.id, cluster]));
  const latestByProfile = new Map<string, FaceEvent>();

  for (const row of rows) {
    const attributes = row.attributes ?? {};
    const clusterId =
      stringAttribute(attributes, 'face_cluster_id', 'person_cluster_id', 'cluster_id') ??
      row.object_identifier ??
      row.object_id;
    if (!clusterId) continue;

    const cluster = clusterById.get(clusterId);
    const name = cluster?.name ??
      stringAttribute(attributes, 'person_name', 'name', 'person') ??
      row.object_identifier ??
      'Unknown';
    const event: FaceEvent = {
      event_id: row.event_id,
      occurred_at: row.occurred_at,
      object_id: row.object_id,
      confidence: row.confidence,
      person_cluster_id: clusterId,
      person_name: name,
      known: cluster?.type === 'person' ||
        attributes.known === true ||
        attributes.known === 'true',
      camera_name: row.camera_name,
      zone_name: row.zone_name,
    };

    if (!Number.isFinite(Date.parse(event.occurred_at))) continue;
    const current = latestByProfile.get(clusterId);
    if (!current || Date.parse(event.occurred_at) > Date.parse(current.occurred_at)) {
      latestByProfile.set(clusterId, event);
    }
  }

  return Array.from(latestByProfile.values()).sort(
    (a, b) => Date.parse(b.occurred_at) - Date.parse(a.occurred_at),
  );
};

export const getFaceEventsQueryOptions = () =>
  queryOptions({
    queryKey: ['face-recognition', 'events'],
    queryFn: getFaceEvents,
    // Keep live presence fresh without requiring a full-page reload.
    refetchInterval: PRESENCE_REFRESH_MS,
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: true,
  });

export const useFaceEvents = () => useQuery(getFaceEventsQueryOptions());

export const getFaceEventMedia = async (
  eventId: string,
): Promise<string | null> => {
  const response = await api.get<Array<{ presigned_url?: string | null }>>(
    `/detection-events/${encodeURIComponent(eventId)}/media`,
  );
  return Array.isArray(response) ? response[0]?.presigned_url ?? null : null;
};

export const clearFaceEvents = async (unknownOnly = false): Promise<number> => {
  const response = await api.delete<{ deleted: number }>('/face-recognition/events', {
    params: { unknown_only: unknownOnly },
  });
  return (response as unknown as { deleted: number })?.deleted ?? 0;
};

export const clearAllFaceProfiles = async (): Promise<number> => {
  const response = await api.delete<{ deleted: number }>(
    '/person-clusters/reset',
  );
  return (response as unknown as { deleted: number })?.deleted ?? 0;
};

export const clearUnknownClusters = async (): Promise<number> => {
  const response = await api.delete<{ deleted: number }>(
    '/person-clusters/unknown',
  );
  return (response as unknown as { deleted: number })?.deleted ?? 0;
};

export const useClearFaceEvents = () =>
  useMutation({
    mutationFn: ({ unknownOnly }: { unknownOnly: boolean }) =>
      clearFaceEvents(unknownOnly),
  });

export const useClearUnknownClusters = () =>
  useMutation({
    mutationFn: clearUnknownClusters,
  });

export const deleteFaceCluster = async (clusterId: string): Promise<void> => {
  await api.delete(
    `/person-clusters/${encodeURIComponent(clusterId)}`,
  );
};

export const useDeleteFaceCluster = () =>
  useMutation({
    mutationFn: deleteFaceCluster,
  });

export const deleteFacePhoto = async (photoId: string): Promise<void> => {
  await api.delete(`/person-photos/${encodeURIComponent(photoId)}`);
};

export const useDeleteFacePhoto = () =>
  useMutation({
    mutationFn: deleteFacePhoto,
  });

export type FaceEnrollmentResult = {
  person_cluster_id: string;
  person_name: string;
  accepted_frames: number;
  stored_templates: number;
  rejected_frames: number;
};

export const enrollFace = async (
  name: string,
  frames: string[],
): Promise<FaceEnrollmentResult> => {
  try {
    return await api.post<FaceEnrollmentResult>('/face-recognition/enroll', {
      name,
      frames,
    }) as unknown as FaceEnrollmentResult;
  } catch (error: any) {
    const detail = error?.response?.data?.detail;
    throw new Error(
      typeof detail === 'string' ? detail : 'Face training failed. Please try again.',
    );
  }
};
