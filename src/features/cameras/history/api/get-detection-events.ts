/**
 * Historical detection events API — GET /api/v1/detection-events
 * Uses the shared axios `api` client (Bearer token attached by interceptor).
 */

import { queryOptions, useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api-client';
import { QueryConfig } from '@/lib/react-query';

import type {
  DetectionEventDto,
  DetectionEventFilters,
  DetectionEventListDto,
} from './detection-types';

const HISTORY_ENDPOINT = '/v1/detection-events';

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
    ['acknowledged', filters.acknowledged],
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
      : (response as { data?: DetectionEventListDto })?.data ??
        ({
          items: [],
          page: 1,
          page_size: 20,
          total: 0,
        } as DetectionEventListDto);

  return {
    items: Array.isArray(payload.items) ? payload.items : [],
    page: typeof payload.page === 'number' ? payload.page : filters.page ?? 1,
    page_size:
      typeof payload.page_size === 'number'
        ? payload.page_size
        : filters.page_size ?? 20,
    total:
      typeof payload.total === 'number'
        ? payload.total
        : payload.items?.length ?? 0,
  };
};

export const getDetectionEventsQueryOptions = (
  filters: DetectionEventFilters,
) =>
  queryOptions({
    queryKey: ['detection-events', 'list', buildDetectionEventParams(filters)],
    queryFn: () => getDetectionEvents(filters),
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

/** Single event detail — GET /api/v1/detection-events/{event_id} */
export const getDetectionEvent = async (
  eventId: string | number,
): Promise<DetectionEventDto> => {
  const response = await api.get<unknown, DetectionEventDto>(
    `${HISTORY_ENDPOINT}/${encodeURIComponent(String(eventId))}`,
  );
  if (!response || typeof response !== 'object') {
    throw new Error('Detection event not found');
  }
  return 'id' in response
    ? response
    : ((response as { data?: DetectionEventDto }).data as DetectionEventDto);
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
