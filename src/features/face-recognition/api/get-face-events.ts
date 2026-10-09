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

const EVENTS_ENDPOINT = '/face-recognition/events';
const FACE_EVENT_COOLDOWN_MS = 5 * 60 * 1000;

type FaceDetectionEventRow = {
  event_id: string;
  occurred_at: string;
  object_id: string;
  confidence?: number | string | null;
  camera_name?: string | null;
  camera_location?: string | null;
  branch_name?: string | null;
  company_name?: string | null;
  zone_name?: string | null;
  object_identifier?: string | null;
  attributes?: Record<string, unknown> | null;
};

const attributeString = (
  attributes: Record<string, unknown>,
  ...keys: string[]
): string | null => {
  for (const key of keys) {
    const value = attributes[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return null;
};

const attributeBoolean = (
  attributes: Record<string, unknown>,
  ...keys: string[]
): boolean => {
  for (const key of keys) {
    const value = attributes[key];
    if (typeof value === 'boolean') return value;
    if (value === 'true' || value === 1) return true;
    if (value === 'false' || value === 0) return false;
  }
  return false;
};

export const getFaceEvents = async (): Promise<FaceEvent[]> => {
  const response = await api.get<FaceDetectionEventRow[]>(EVENTS_ENDPOINT, {
    params: { page_size: 100, page_number: 1 },
  });

  if (!Array.isArray(response)) return [];

  const events: FaceEvent[] = [];
  const lastShownAt = new Map<string, number>();

  for (const row of response) {
    const attributes = row.attributes ?? {};
    const clusterId =
      attributeString(
        attributes,
        'face_cluster_id',
        'person_cluster_id',
        'cluster_id',
      ) ?? row.object_identifier ?? row.object_id;

    const personName =
      attributeString(attributes, 'person_name', 'name', 'person') ??
      row.object_identifier ??
      'Unknown';

    const identityKey = clusterId || personName.toLowerCase();
    const occurredAt = Date.parse(row.occurred_at);

    if (!Number.isFinite(occurredAt)) continue;

    const previous = lastShownAt.get(identityKey);
    if (
      previous !== undefined &&
      Math.abs(previous - occurredAt) < FACE_EVENT_COOLDOWN_MS
    ) {
      continue;
    }

    lastShownAt.set(identityKey, occurredAt);

    events.push({
      event_id: row.event_id,
      occurred_at: row.occurred_at,
      object_id: row.object_id,
      confidence: row.confidence,
      person_cluster_id: clusterId,
      person_name: personName,
      known: attributeBoolean(attributes, 'known', 'authorized'),
      camera_name: row.camera_name,
      camera_location: row.camera_location,
      branch_name: row.branch_name,
      company_name: row.company_name,
      zone_name: row.zone_name,
    });
  }

  return events;
};

export const getFaceEventsQueryOptions = () =>
  queryOptions({
    queryKey: ['face-recognition', 'events'],
    queryFn: getFaceEvents,
    // Keep live presence fresh without requiring a full-page reload.
    refetchInterval: 1500,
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
