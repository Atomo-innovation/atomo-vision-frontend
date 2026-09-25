import { queryOptions, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';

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

const ENDPOINT = '/v1/face-recognition/events';
const REFRESH_MS = 3000;

export const getFaceEvents = async (): Promise<FaceEvent[]> => {
  const response = await api.get<FaceEvent[]>(ENDPOINT, {
    params: { page_size: 50, page_number: 1 },
  });
  return Array.isArray(response) ? response : [];
};

export const getFaceEventsQueryOptions = () =>
  queryOptions({
    queryKey: ['face-recognition', 'events'],
    queryFn: getFaceEvents,
    refetchInterval: REFRESH_MS,
    refetchIntervalInBackground: false,
  });

export const useFaceEvents = () => useQuery(getFaceEventsQueryOptions());

export const getFaceEventMedia = async (eventId: string): Promise<string | null> => {
  const response = await api.get<Array<{ presigned_url?: string | null }>>(
    `/v1/detection-events/${encodeURIComponent(eventId)}/media`,
  );
  return Array.isArray(response) ? response[0]?.presigned_url ?? null : null;
};
