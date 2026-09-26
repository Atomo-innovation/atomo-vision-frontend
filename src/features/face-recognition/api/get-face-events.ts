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

const CLUSTERS_ENDPOINT = '/v1/person-clusters/directory';
const REBUILD_ENDPOINT = '/v1/person-clusters/rebuild';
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
    `/v1/person-clusters/${encodeURIComponent(clusterId)}`,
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
  camera_name?: string | null;
  device_name?: string | null;
  branch_name?: string | null;
  zone_name?: string | null;
  confidence?: number | string | null;
  event_type?: string | null;
  class_name?: string | null;
  object_id?: string;
  attributes?: Record<string, unknown> | null;
};

const EVENTS_ENDPOINT = '/v1/face-recognition/events';

export const getFaceEvents = async (): Promise<FaceEvent[]> => {
  const response = await api.get<FaceEvent[]>(EVENTS_ENDPOINT, {
    params: { page_size: 50, page_number: 1 },
  });
  return Array.isArray(response) ? response : [];
};

export const getFaceEventsQueryOptions = () =>
  queryOptions({
    queryKey: ['face-recognition', 'events'],
    queryFn: getFaceEvents,
    refetchInterval: 3000,
    refetchIntervalInBackground: false,
  });

export const useFaceEvents = () => useQuery(getFaceEventsQueryOptions());

export const getFaceEventMedia = async (
  eventId: string,
): Promise<string | null> => {
  const response = await api.get<Array<{ presigned_url?: string | null }>>(
    `/v1/detection-events/${encodeURIComponent(eventId)}/media`,
  );
  return Array.isArray(response) ? response[0]?.presigned_url ?? null : null;
};

export const clearFaceEvents = async (unknownOnly = false): Promise<number> => {
  const response = await api.delete<{ deleted: number }>('/v1/face-recognition/events', {
    params: { unknown_only: unknownOnly },
  });
  return (response as unknown as { deleted: number })?.deleted ?? 0;
};

export const clearUnknownClusters = async (): Promise<number> => {
  const response = await api.delete<{ deleted: number }>(
    '/v1/person-clusters/unknown',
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
    `/v1/person-clusters/${encodeURIComponent(clusterId)}`,
  );
};

export const useDeleteFaceCluster = () =>
  useMutation({
    mutationFn: deleteFaceCluster,
  });

export const deleteFacePhoto = async (photoId: string): Promise<void> => {
  await api.delete(`/v1/person-photos/${encodeURIComponent(photoId)}`);
};

export const useDeleteFacePhoto = () =>
  useMutation({
    mutationFn: deleteFacePhoto,
  });
