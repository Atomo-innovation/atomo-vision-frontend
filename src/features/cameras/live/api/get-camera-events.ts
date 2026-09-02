import { queryOptions, useQuery } from '@tanstack/react-query';

import { QueryConfig } from '@/lib/react-query';

export type CameraLiveEventKind =
  | 'Motion'
  | 'Person'
  | 'Vehicle'
  | 'Doorbell'
  | 'Face';

export type CameraLiveEvent = {
  id: string;
  cameraId: string;
  cameraName: string;
  time: string;
  timestampOffsetSec: number; // Offset from past 60 minutes (0 to 3600)
  label: string;
  kind: CameraLiveEventKind;
  confidence: number;
  zone: string;
  durationSec: number;
  thumbnailSvg?: string;
  videoClipUrl?: string;
};

// Generates realistic mock incident detection events for a camera
function generateMockEventsForCamera(cameraId: string): CameraLiveEvent[] {
  const hash = cameraId
    .split('')
    .reduce((acc, char) => acc + char.charCodeAt(0), 0);

  const sampleEvents: Array<{
    kind: CameraLiveEventKind;
    label: string;
    zone: string;
    confidence: number;
    offsetMinutes: number;
    duration: number;
  }> = [
    {
      kind: 'Person',
      label: 'Person Detected',
      zone: 'Main Entrance Corridor',
      confidence: 96.4 + (hash % 3),
      offsetMinutes: 2,
      duration: 18,
    },
    {
      kind: 'Vehicle',
      label: 'Vehicle Entered',
      zone: 'Front Parking Bay 04',
      confidence: 98.1 - (hash % 2),
      offsetMinutes: 8,
      duration: 24,
    },
    {
      kind: 'Motion',
      label: 'Motion Alert in Perimeter',
      zone: 'North Fence Line',
      confidence: 91.5,
      offsetMinutes: 19,
      duration: 12,
    },
    {
      kind: 'Person',
      label: 'Delivery Person at Door',
      zone: 'Front Porch / Gate',
      confidence: 94.8,
      offsetMinutes: 34,
      duration: 45,
    },
    {
      kind: 'Doorbell',
      label: 'Chime Button Pressed',
      zone: 'Smart Video Intercom',
      confidence: 99.0,
      offsetMinutes: 47,
      duration: 30,
    },
    {
      kind: 'Vehicle',
      label: 'Delivery Van Parked',
      zone: 'Loading Dock Zone B',
      confidence: 97.2,
      offsetMinutes: 56,
      duration: 60,
    },
  ];

  return sampleEvents.map((item, idx) => {
    const eventTime = new Date(Date.now() - item.offsetMinutes * 60 * 1000);
    const timeStr = eventTime.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    return {
      id: `evt-${cameraId}-${idx}-${item.offsetMinutes}`,
      cameraId,
      cameraName: `Camera ${cameraId.slice(-4)}`,
      time:
        item.offsetMinutes <= 3
          ? 'Just now'
          : `${item.offsetMinutes}m ago (${timeStr})`,
      timestampOffsetSec: item.offsetMinutes * 60,
      label: item.label,
      kind: item.kind,
      confidence: Number(item.confidence.toFixed(1)),
      zone: item.zone,
      durationSec: item.duration,
    };
  });
}

/** Get recent camera detection events */
export const getCameraEvents = async (
  cameraId: string,
): Promise<CameraLiveEvent[]> => {
  if (!cameraId) return [];
  // Return deterministic realistic incident events for live timeline scrubbing
  return generateMockEventsForCamera(cameraId);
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
