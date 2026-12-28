/**
 * Historical detection events API — GET /detection-events
 * Uses the shared axios `api` client (Bearer token attached by interceptor).
 */

import { queryOptions, useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api-client';
import { QueryConfig } from '@/lib/react-query';

import type {
  DetectionEventDto,
  DetectionEventFilters,
  DetectionEventListDto,
  DetectionEventMediaDto,
  DetectionEventObjectDto,
  NumberPlateCorrectionDto,
} from './detection-types';

const HISTORY_ENDPOINT = '/detection-events';
const SEARCH_ENDPOINT = '/detection-events/search';

/** Build a clean query string, dropping empty/undefined filter values */
export const buildDetectionEventParams = (
  filters: DetectionEventFilters,
): Record<string, string> => {
  const params: Record<string, string> = {};
  const entries: Array<[string, unknown]> = [
    ['camera_id', filters.camera_id],
    ['model_id', filters.model_id],
    ['company_device_id', filters.company_device_id],
    ['event_type', filters.event_type],
    ['created_from', filters.created_from],
    ['created_to', filters.created_to],
    ['page', filters.page ?? 1],
    ['page_size', filters.page_size ?? 20],
    ['sort_by', filters.sort_by ?? 'created_at'],
    ['sort_order', filters.sort_order ?? 'desc'],
  ];

  for (const [key, value] of entries) {
    if (value !== undefined && value !== null && String(value).length > 0) {
      params[key] = String(value);
    }
  }
  return params;
};

export const buildDetectionEventSearchParams = (
  filters: DetectionEventFilters,
): Record<string, string> => {
  const params: Record<string, string> = {
    search: filters.search ?? '',
    page_size: String(filters.page_size ?? 10),
    page_number: String(filters.page ?? 1),
  };

  const entries: Array<[string, unknown]> = [
    ['camera_id', filters.camera_id],
    ['zone_id', filters.zone_id],
    ['class_name', filters.class_name],
    ['event_type', filters.event_type],
    ['min_confidence', filters.min_confidence],
    ['from_time', filters.created_from],
    ['to_time', filters.created_to],
  ];

  for (const [key, value] of entries) {
    if (value !== undefined && value !== null && String(value).length > 0) {
      params[key] = String(value);
    }
  }
  return params;
};

export const getDetectionEvents = async (
  filters: DetectionEventFilters = {},
): Promise<DetectionEventListDto> => {
  const response = await api.get<unknown, DetectionEventListDto>(
    HISTORY_ENDPOINT,
    { params: buildDetectionEventParams(filters) },
  );

  // Tolerate backends that wrap the payload in { data: ... }
  const payload =
    response && typeof response === 'object' && 'items' in response
      ? response
      : ((response as { data?: DetectionEventListDto })?.data ??
        ({
          items: [],
          page: 1,
          page_size: 20,
          total: 0,
        } as DetectionEventListDto));

  return {
    items: Array.isArray(payload.items) ? payload.items : [],
    page: typeof payload.page === 'number' ? payload.page : (filters.page ?? 1),
    page_size:
      typeof payload.page_size === 'number'
        ? payload.page_size
        : (filters.page_size ?? 20),
    total:
      typeof payload.total === 'number'
        ? payload.total
        : (payload.items?.length ?? 0),
  };
};

export const searchDetectionEvents = async (
  filters: DetectionEventFilters,
): Promise<DetectionEventListDto> => {
  const response = await api.get<unknown, unknown>(SEARCH_ENDPOINT, {
    params: buildDetectionEventSearchParams(filters),
  });

  // New API shape is { items, page_number, page_size, total }. Continue to
  // accept the legacy array response while the backend is being updated.
  const responseObject =
    response && typeof response === 'object' && !Array.isArray(response)
      ? (response as Record<string, unknown>)
      : undefined;
  const nestedData =
    responseObject?.data &&
    typeof responseObject.data === 'object' &&
    !Array.isArray(responseObject.data)
      ? (responseObject.data as Record<string, unknown>)
      : undefined;
  const pagePayload = responseObject?.items
    ? responseObject
    : nestedData?.items
      ? nestedData
      : undefined;

  const rawItems = Array.isArray(pagePayload?.items)
    ? pagePayload.items
    : Array.isArray(response)
      ? response
      : Array.isArray(responseObject?.data)
        ? responseObject.data
        : [];

  const items: DetectionEventDto[] = rawItems.map((row) => {
    const item = row as Record<string, unknown>;
    return {
      ...item,
      event_id: String(item.event_id ?? ''),
      frame_id: typeof item.frame_id === 'number' ? item.frame_id : undefined,
      camera_id:
        typeof item.camera_id === 'string' ? item.camera_id : undefined,
      camera_name:
        typeof item.camera_name === 'string' ? item.camera_name : undefined,
      event_type:
        typeof item.event_type === 'string' ? item.event_type : undefined,
      occurred_at:
        typeof item.occurred_at === 'string' ? item.occurred_at : undefined,
      created_at:
        typeof item.occurred_at === 'string' ? item.occurred_at : undefined,
    };
  });

  const page =
    typeof pagePayload?.page_number === 'number'
      ? pagePayload.page_number
      : typeof pagePayload?.page === 'number'
        ? pagePayload.page
        : (filters.page ?? 1);
  const pageSize =
    typeof pagePayload?.page_size === 'number'
      ? pagePayload.page_size
      : (filters.page_size ?? 10);

  // Exact totals come from the paginated backend response. With the legacy
  // array response, infer whether another page may exist so Next still works;
  // the backend must return total for an exact total count.
  const total =
    typeof pagePayload?.total === 'number'
      ? pagePayload.total
      : (page - 1) * pageSize +
        items.length +
        (items.length === pageSize ? 1 : 0);

  return {
    items,
    page,
    page_size: pageSize,
    total,
  };
};

export const getDetectionEventsQueryOptions = (
  filters: DetectionEventFilters,
) =>
  queryOptions({
    queryKey: [
      'detection-events',
      'search',
      buildDetectionEventSearchParams(filters),
    ],
    queryFn: () => searchDetectionEvents(filters),
    enabled: true,
    // History is a manual-refresh view: do not refetch on tab remount,
    // window focus, or network reconnect. Filter changes still fetch their own query.
    staleTime: Infinity,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

type UseDetectionEventsOptions = {
  filters: DetectionEventFilters;
  queryConfig?: QueryConfig<typeof getDetectionEventsQueryOptions>;
};

export const useDetectionEvents = ({
  filters,
  queryConfig,
}: UseDetectionEventsOptions) => {
  return useQuery({
    ...getDetectionEventsQueryOptions(filters),
    ...queryConfig,
  });
};

/** Single event detail — GET /detection-events/{event_id} */
export const getDetectionEvent = async (
  eventId: string | number,
): Promise<DetectionEventDto> => {
  const response = await api.get<unknown, DetectionEventDto>(
    `${HISTORY_ENDPOINT}/${encodeURIComponent(String(eventId))}`,
  );
  if (!response || typeof response !== 'object') {
    throw new Error('Detection event not found');
  }
  const payload = (
    'event_id' in response
      ? response
      : (response as { data?: DetectionEventDto }).data
  ) as DetectionEventDto | undefined;
  if (!payload) throw new Error('Detection event not found');

  // Detail responses store OCR values under telemetry[].objects[]. Normalize them to the same shape as search results.
  const objects = (payload.telemetry ?? []).flatMap(
    (telemetry) => telemetry.objects ?? [],
  );
  const plateObject = objects.find((object) =>
    String(object.object_type ?? '')
      .toLowerCase()
      .includes('plate'),
  );
  const primaryObject: DetectionEventObjectDto | undefined =
    plateObject ?? objects[0];
  const objectAttributes = primaryObject?.attributes ?? {};
  const attributePlateValue = [
    'plate_text',
    'license_plate',
    'license_plate_text',
    'plate_number',
    'number_plate',
    'number_plate_text',
    'ocr_text',
    'text',
    'name',
  ]
    .map((key) => objectAttributes[key])
    .find(
      (value) =>
        (typeof value === 'string' || typeof value === 'number') &&
        String(value).trim().length > 0,
    );
  const normalizedObjectIdentifier =
    primaryObject?.object_identifier ??
    (attributePlateValue !== undefined
      ? String(attributePlateValue).trim()
      : null);
  const fallbackDetection =
    payload.result?.detections?.find((detection) =>
      String(detection.class_name ?? '')
        .toLowerCase()
        .includes('plate'),
    ) ?? payload.result?.detections?.[0];

  return {
    ...payload,
    ...(primaryObject
      ? {
          object_id: primaryObject.object_id,
          object_type: primaryObject.object_type,
          object_identifier: normalizedObjectIdentifier,
          searchable_text: primaryObject.searchable_text,
          attributes: primaryObject.attributes,
        }
      : {}),
    ...(fallbackDetection && !primaryObject
      ? {
          object_type: fallbackDetection.class_name,
          object_identifier: fallbackDetection.object_identifier ?? null,
          attributes: { ...fallbackDetection },
        }
      : {}),
    class_name:
      payload.telemetry?.[0]?.class_name ?? fallbackDetection?.class_name,
    event_type: payload.telemetry?.[0]?.event_type ?? payload.event_type,
  };
};

/** Persist a manually corrected OCR number plate on a normalized detection object. */
export const correctDetectionNumberPlate = async (
  objectId: string,
  plateNumber: string,
): Promise<NumberPlateCorrectionDto> => {
  const response = await api.patch<unknown, NumberPlateCorrectionDto>(
    `${HISTORY_ENDPOINT}/objects/${encodeURIComponent(objectId)}/number-plate`,
    { plate_number: plateNumber },
  );
  const payload =
    response && typeof response === 'object' && 'object_identifier' in response
      ? response
      : (response as { data?: NumberPlateCorrectionDto })?.data;
  if (!payload?.object_identifier) {
    throw new Error('The backend did not confirm the number plate correction.');
  }
  return payload;
};

export const getDetectionEventQueryOptions = (eventId: string | number) =>
  queryOptions({
    queryKey: ['detection-events', 'detail', String(eventId)],
    queryFn: () => getDetectionEvent(eventId),
    enabled: Boolean(eventId),
  });

type UseDetectionEventOptions = {
  eventId: string | number;
  queryConfig?: QueryConfig<typeof getDetectionEventQueryOptions>;
};

export const useDetectionEvent = ({
  eventId,
  queryConfig,
}: UseDetectionEventOptions) => {
  return useQuery({
    ...getDetectionEventQueryOptions(eventId),
    ...queryConfig,
  });
};

export const getDetectionEventMedia = async (
  eventId: string,
): Promise<DetectionEventMediaDto[]> => {
  const response = await api.get<DetectionEventMediaDto[]>(
    `/detection-events/${encodeURIComponent(eventId)}/media`,
  );
  return Array.isArray(response) ? response : [];
};

/** The event's main frame and its crops, with presigned MinIO URLs. */
export const useDetectionEventMedia = (eventId: string) =>
  useQuery({
    queryKey: ['detection-events', 'media', String(eventId)],
    queryFn: () => getDetectionEventMedia(eventId),
    enabled: Boolean(eventId),
  });
