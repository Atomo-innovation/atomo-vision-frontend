import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { api } from '@/lib/api-client';
import type { QueryConfig } from '@/lib/react-query';

import type {
  CameraHeatmapResponse,
  FootfallTimeseriesResponse,
  LiveOccupancyResponse,
  PersonAnalyticsFiltersResponse,
  PersonAnalyticsScopeParams,
  ZoneDensityResponse,
  ZoneOccupancyConfigDTO,
  ZoneOccupancyConfigUpsert,
} from '../types/person-analytics';

const cleanParams = (
  entries: Array<[string, string | undefined | null]>,
): Record<string, string> => {
  const params: Record<string, string> = {};
  for (const [key, value] of entries) {
    if (value !== undefined && value !== null && value !== '') {
      params[key] = value;
    }
  }
  return params;
};

export const getPersonAnalyticsFilters =
  async (): Promise<PersonAnalyticsFiltersResponse> => {
    return api.get('/person-analytics/filters');
  };

export const getPersonAnalyticsFiltersQueryOptions = () =>
  queryOptions({
    queryKey: ['person-analytics', 'filters'],
    queryFn: getPersonAnalyticsFilters,
  });

export const usePersonAnalyticsFilters = (
  queryConfig?: QueryConfig<typeof getPersonAnalyticsFiltersQueryOptions>,
) =>
  useQuery({
    ...getPersonAnalyticsFiltersQueryOptions(),
    ...queryConfig,
  });

export const getPersonLiveOccupancy = async (params: {
  zoneId?: string;
  cameraId?: string;
}): Promise<LiveOccupancyResponse> => {
  return api.get('/person-analytics/live-occupancy', {
    params: cleanParams([
      ['zone_id', params.zoneId],
      ['camera_id', params.cameraId],
    ]),
  });
};

export const getPersonLiveOccupancyQueryOptions = (params: {
  zoneId?: string;
  cameraId?: string;
}) =>
  queryOptions({
    queryKey: ['person-analytics', 'live-occupancy', params],
    queryFn: () => getPersonLiveOccupancy(params),
    refetchInterval: 5000,
    refetchIntervalInBackground: false,
  });

export const usePersonLiveOccupancy = (
  params: { zoneId?: string; cameraId?: string },
  queryConfig?: QueryConfig<typeof getPersonLiveOccupancyQueryOptions>,
) =>
  useQuery({
    ...getPersonLiveOccupancyQueryOptions(params),
    ...queryConfig,
  });

export const getPersonFootfall = async (
  params: PersonAnalyticsScopeParams,
): Promise<FootfallTimeseriesResponse> => {
  return api.get('/person-analytics/footfall', {
    params: cleanParams([
      ['time_range', params.timeRange],
      [
        'from_time',
        params.timeRange === 'custom' ? params.fromTime : undefined,
      ],
      ['to_time', params.timeRange === 'custom' ? params.toTime : undefined],
      ['zone_id', params.zoneId],
      ['camera_id', params.cameraId],
      ['interval', params.interval || undefined],
    ]),
  });
};

export const getPersonFootfallQueryOptions = (
  params: PersonAnalyticsScopeParams,
) =>
  queryOptions({
    queryKey: ['person-analytics', 'footfall', params],
    queryFn: () => getPersonFootfall(params),
  });

export const usePersonFootfall = (
  params: PersonAnalyticsScopeParams,
  queryConfig?: QueryConfig<typeof getPersonFootfallQueryOptions>,
) =>
  useQuery({
    ...getPersonFootfallQueryOptions(params),
    ...queryConfig,
  });

export const getPersonZoneDensity = async (
  params: Omit<PersonAnalyticsScopeParams, 'interval'>,
): Promise<ZoneDensityResponse> => {
  return api.get('/person-analytics/heatmap/zones', {
    params: cleanParams([
      ['time_range', params.timeRange],
      [
        'from_time',
        params.timeRange === 'custom' ? params.fromTime : undefined,
      ],
      ['to_time', params.timeRange === 'custom' ? params.toTime : undefined],
      ['zone_id', params.zoneId],
      ['camera_id', params.cameraId],
    ]),
  });
};

export const getPersonZoneDensityQueryOptions = (
  params: Omit<PersonAnalyticsScopeParams, 'interval'>,
) =>
  queryOptions({
    queryKey: ['person-analytics', 'zone-density', params],
    queryFn: () => getPersonZoneDensity(params),
  });

export const usePersonZoneDensity = (
  params: Omit<PersonAnalyticsScopeParams, 'interval'>,
  queryConfig?: QueryConfig<typeof getPersonZoneDensityQueryOptions>,
) =>
  useQuery({
    ...getPersonZoneDensityQueryOptions(params),
    ...queryConfig,
  });

export const getPersonCameraHeatmap = async (params: {
  cameraId: string;
  timeRange: PersonAnalyticsScopeParams['timeRange'];
  fromTime?: string;
  toTime?: string;
}): Promise<CameraHeatmapResponse> => {
  return api.get('/person-analytics/heatmap/camera', {
    params: cleanParams([
      ['camera_id', params.cameraId],
      ['time_range', params.timeRange],
      [
        'from_time',
        params.timeRange === 'custom' ? params.fromTime : undefined,
      ],
      ['to_time', params.timeRange === 'custom' ? params.toTime : undefined],
    ]),
  });
};

export const getPersonCameraHeatmapQueryOptions = (params: {
  cameraId: string;
  timeRange: PersonAnalyticsScopeParams['timeRange'];
  fromTime?: string;
  toTime?: string;
}) =>
  queryOptions({
    queryKey: ['person-analytics', 'camera-heatmap', params],
    queryFn: () => getPersonCameraHeatmap(params),
    enabled: Boolean(params.cameraId),
    refetchInterval: 5000,
    refetchIntervalInBackground: false,
  });

export const usePersonCameraHeatmap = (
  params: {
    cameraId: string;
    timeRange: PersonAnalyticsScopeParams['timeRange'];
    fromTime?: string;
    toTime?: string;
  },
  queryConfig?: QueryConfig<typeof getPersonCameraHeatmapQueryOptions>,
) =>
  useQuery({
    ...getPersonCameraHeatmapQueryOptions(params),
    ...queryConfig,
  });

export const getZoneOccupancyConfigs = async (): Promise<
  ZoneOccupancyConfigDTO[]
> => {
  const response = await api.get<never, ZoneOccupancyConfigDTO[]>(
    '/person-analytics/zones/configs',
  );
  return Array.isArray(response) ? response : [];
};

export const getZoneOccupancyConfigsQueryOptions = () =>
  queryOptions({
    queryKey: ['person-analytics', 'zone-configs'],
    queryFn: getZoneOccupancyConfigs,
  });

export const useZoneOccupancyConfigs = (
  queryConfig?: QueryConfig<typeof getZoneOccupancyConfigsQueryOptions>,
) =>
  useQuery({
    ...getZoneOccupancyConfigsQueryOptions(),
    ...queryConfig,
  });

export const upsertZoneOccupancyConfig = async ({
  zoneId,
  data,
}: {
  zoneId: string;
  data: ZoneOccupancyConfigUpsert;
}): Promise<ZoneOccupancyConfigDTO> => {
  return api.put(
    `/person-analytics/zones/${encodeURIComponent(zoneId)}/config`,
    data,
  );
};

export const useUpsertZoneOccupancyConfig = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: upsertZoneOccupancyConfig,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['person-analytics'] });
    },
  });
};
