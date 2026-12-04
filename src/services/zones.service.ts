import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { api } from '@/lib/api-client';
import { MutationConfig, QueryConfig } from '@/lib/react-query';
import { API_URLS, resolveApiUrl } from '@/services/api.config';
import { queryKeys } from '@/services/query-keys';
import type {
  ZoneCreatePayload,
  ZoneDto,
  ZoneUpdatePayload,
} from '@/types/api';

export type NormalizedZone = {
  zone_id: string;
  name: string;
  parent_id?: string | null;
  branch_id?: string;
  company_id?: string;
};

type GetZonesParams = {
  companyId: string;
  branchId: string;
};

export const normalizeZone = (zone: ZoneDto): NormalizedZone | null => {
  const id = String(zone.zone_id ?? zone.id ?? '').trim();
  if (!id) return null;
  const label = String(zone.name ?? zone.zone_name ?? id).trim();
  return {
    zone_id: id,
    name: label,
    parent_id: zone.parent_id ?? null,
    branch_id: zone.branch_id,
    company_id: zone.company_id,
  };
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
  const list = await api.get<never, ZoneDto[]>(url);
  if (!Array.isArray(list)) return [];
  return list
    .map(normalizeZone)
    .filter((zone): zone is NormalizedZone => Boolean(zone));
};

export const getZonesQueryOptions = ({ companyId, branchId }: GetZonesParams) =>
  queryOptions({
    queryKey: queryKeys.zones.byBranch(companyId, branchId),
    queryFn: () => getZones({ companyId, branchId }),
    enabled: Boolean(companyId && branchId),
  });

export const useZones = ({
  companyId,
  branchId,
  queryConfig,
}: {
  companyId?: string | null;
  branchId?: string | null;
  queryConfig?: QueryConfig<typeof getZonesQueryOptions>;
}) => {
  return useQuery({
    ...getZonesQueryOptions({
      companyId: companyId ?? '',
      branchId: branchId ?? '',
    }),
    ...queryConfig,
  });
};

type CreateZoneInput = {
  companyId: string;
  branchId: string;
  name: string;
  parentId?: string | null;
};

export const createZone = async ({
  companyId,
  branchId,
  name,
  parentId = null,
}: CreateZoneInput): Promise<NormalizedZone> => {
  const url = resolveApiUrl(API_URLS.zones.createByBranch.url, {
    companyId,
    branchId,
  });
  const payload: ZoneCreatePayload = {
    name: name.trim(),
    parent_id: parentId ?? null,
    branch_id: branchId,
    company_id: companyId,
  };
  const created = await api.post<ZoneCreatePayload, ZoneDto>(url, payload);
  const normalized = normalizeZone(created);
  if (!normalized) {
    throw new Error('Zone creation did not return a valid zone ID.');
  }
  return normalized;
};

type UpdateZoneInput = {
  zoneId: string;
  name?: string;
  parentId?: string | null;
};

export const updateZone = async ({
  zoneId,
  name,
  parentId,
}: UpdateZoneInput): Promise<NormalizedZone> => {
  const url = resolveApiUrl(API_URLS.zones.update.url, { zoneId });
  const payload: ZoneUpdatePayload = {
    ...(name !== undefined ? { name: name.trim() } : {}),
    ...(parentId !== undefined ? { parent_id: parentId } : {}),
  };
  const updated = await api.patch<ZoneUpdatePayload, ZoneDto>(url, payload);
  const normalized = normalizeZone(updated);
  if (!normalized) {
    throw new Error('Zone update did not return a valid zone ID.');
  }
  return normalized;
};

export const deleteZone = async (zoneId: string): Promise<ZoneDto> => {
  const url = resolveApiUrl(API_URLS.zones.delete.url, { zoneId });
  return api.delete<never, ZoneDto>(url);
};

export const useCreateZone = (
  options: {
    mutationConfig?: MutationConfig<typeof createZone>;
  } = {},
) => {
  const queryClient = useQueryClient();

  return useMutation({
    ...options.mutationConfig,
    mutationFn: createZone,
    onSuccess: (...args) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.zones.all });
      void queryClient.invalidateQueries({ queryKey: ['cameras'] });
      void queryClient.invalidateQueries({
        queryKey: ['devices', 'desired-jobs'],
      });
      options.mutationConfig?.onSuccess?.(...args);
    },
  });
};

export const useUpdateZone = (
  options: {
    mutationConfig?: MutationConfig<typeof updateZone>;
  } = {},
) => {
  const queryClient = useQueryClient();

  return useMutation({
    ...options.mutationConfig,
    mutationFn: updateZone,
    onSuccess: (...args) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.zones.all });
      void queryClient.invalidateQueries({ queryKey: ['cameras'] });
      void queryClient.invalidateQueries({
        queryKey: ['devices', 'desired-jobs'],
      });
      options.mutationConfig?.onSuccess?.(...args);
    },
  });
};

export const useDeleteZone = (
  options: {
    mutationConfig?: MutationConfig<typeof deleteZone>;
  } = {},
) => {
  const queryClient = useQueryClient();

  return useMutation({
    ...options.mutationConfig,
    mutationFn: deleteZone,
    onSuccess: (...args) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.zones.all });
      void queryClient.invalidateQueries({ queryKey: ['cameras'] });
      void queryClient.invalidateQueries({
        queryKey: ['devices', 'desired-jobs'],
      });
      options.mutationConfig?.onSuccess?.(...args);
    },
  });
};
