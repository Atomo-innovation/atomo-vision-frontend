import { queryOptions, useQuery } from '@tanstack/react-query';

import type { DetectionEventDto } from '@/features/cameras/history/api/detection-types';
import { getDetectionEvents } from '@/features/cameras/history/api/get-detection-events';
import { QueryConfig } from '@/lib/react-query';

export type CameraLiveEventKind =
  'Motion' | 'Person' | 'Vehicle' | 'Doorbell' | 'Face';

export type CameraLiveEvent = {
  id: string;
  cameraId: string;
  cameraName: string;
  time: string;
  timestampOffsetSec: number;
  label: string;
  kind: CameraLiveEventKind;
  confidence: number;
  zoneId?: string | null;
  zone: string;
  durationSec: number;
  thumbnailSvg?: string;
  videoClipUrl?: string;
};

const toEventKind = (dto: DetectionEventDto): CameraLiveEventKind => {
  const raw =
    `${dto.event_type ?? ''} ${dto.class_name ?? ''} ${dto.object_type ?? ''}`.toLowerCase();
  if (raw.includes('face')) return 'Face';
  if (raw.includes('person')) return 'Person';
  if (raw.includes('vehicle') || raw.includes('car') || raw.includes('plate')) {
    return 'Vehicle';
  }
  if (raw.includes('doorbell')) return 'Doorbell';
  return 'Motion';
};

const toReadableLabel = (dto: DetectionEventDto): string => {
  const rawLabel =
    dto.class_name || dto.object_type || dto.event_type || 'Detection Event';
  return rawLabel
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
};

const toCameraLiveEvent = (
  dto: DetectionEventDto,
  fallbackCameraId: string,
): CameraLiveEvent => {
  const timestamp = dto.occurred_at || dto.created_at;
  const parsedMs = timestamp ? Date.parse(timestamp) : NaN;
  const diffSec = Number.isFinite(parsedMs)
    ? Math.max(0, Math.min(3600, Math.floor((Date.now() - parsedMs) / 1000)))
    : 0;

  const rawConfidence = Number(
    dto.confidence ?? dto.result?.detections?.[0]?.confidence ?? 0,
  );
  const normalizedConfidence = Number.isFinite(rawConfidence)
    ? Number(
        (rawConfidence <= 1 ? rawConfidence * 100 : rawConfidence).toFixed(1),
      )
    : 0;

  const time = Number.isFinite(parsedMs)
    ? new Date(parsedMs).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';

  return {
    id: String(dto.event_id),
    cameraId: String(dto.camera_id || fallbackCameraId),
    cameraName: dto.camera_name || fallbackCameraId,
    time,
    timestampOffsetSec: diffSec,
    label: toReadableLabel(dto),
    kind: toEventKind(dto),
    confidence: normalizedConfidence,
    zoneId: dto.zone_id ?? null,
    zone: dto.zone_name || dto.zone_id || 'General',
    durationSec: 15,
    videoClipUrl: dto.media_url ?? undefined,
  };
};

/** Get recent camera detection events from backend /detection-events */
export const getCameraEvents = async (
  cameraId: string,
): Promise<CameraLiveEvent[]> => {
  if (!cameraId) return [];

  try {
    const result = await getDetectionEvents({
      camera_id: cameraId,
      page: 1,
      page_size: 20,
      sort_by: 'created_at',
      sort_order: 'desc',
    });

    return (result.items ?? []).map((dto) => toCameraLiveEvent(dto, cameraId));
  } catch {
    return [];
  }
};

export const getCameraEventsQueryOptions = (cameraId: string) =>
  queryOptions({
    queryKey: ['cameras', 'events', cameraId],
    queryFn: () => getCameraEvents(cameraId),
    enabled: Boolean(cameraId),
  });

type UseCameraEventsOptions = {
  cameraId: string;
  queryConfig?: QueryConfig<typeof getCameraEventsQueryOptions>;
};

export const useCameraEvents = ({
  cameraId,
  queryConfig,
}: UseCameraEventsOptions) => {
  return useQuery({
    ...getCameraEventsQueryOptions(cameraId),
    ...queryConfig,
  });
};
