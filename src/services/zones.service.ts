import { queryOptions, useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api-client';
import { type QueryConfig } from '@/lib/react-query';
import { type ZoneDto } from '@/types/api';

import { API_URLS, resolveApiUrl } from './api.config';
import { queryKeys } from './query-keys';

export type NormalizedZone = {
  zone_id: string;
  name: string;
};

type GetZonesParams = {
  companyId?: string | null;
  branchId?: string | null;
};

const unwrapZones = (response: unknown): ZoneDto[] => {
  if (Array.isArray(response)) return response as ZoneDto[];
  if (response && typeof response === 'object') {
    const obj = response as { items?: unknown; data?: unknown };
    if (Array.isArray(obj.items)) return obj.items as ZoneDto[];
    if (Array.isArray(obj.data)) return obj.data as ZoneDto[];
  }
  return [];
};

export const getZones = async ({
  companyId,
  branchId,
}: GetZonesParams): Promise<NormalizedZone[]> => {
  if (!companyId || !branchId) return [];

  const url = resolveApiUrl(API_URLS.zones.listByBranch.url, {
    companyId,
    branchId,
  });

  const response = await api.get<never, unknown>(url, {
    headers: { 'X-Mute-Error-Toast': 'true' },
  });

  return unwrapZones(response)
    .map((zone) => {
      const id = String(zone.zone_id ?? zone.id ?? '').trim();
      const label = String(zone.zone_name ?? zone.name ?? id).trim();
      return { zone_id: id, name: label };
    })
    .filter((zone) => Boolean(zone.zone_id));
};

export const getZonesQueryOptions = ({ companyId, branchId }: GetZonesParams) =>
  queryOptions({
    queryKey: queryKeys.zones.byBranch(companyId ?? '', branchId ?? ''),
    queryFn: () => getZones({ companyId, branchId }),
    enabled: Boolean(companyId && branchId),
    staleTime: 60 * 1000,
  });

type UseZonesOptions = GetZonesParams & {
  queryConfig?: QueryConfig<typeof getZonesQueryOptions>;
};

export const useZones = ({
  companyId,
  branchId,
  queryConfig,
}: UseZonesOptions) => {
  return useQuery({
    ...getZonesQueryOptions({ companyId, branchId }),
    ...queryConfig,
  });
};
