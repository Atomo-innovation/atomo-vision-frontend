import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api-client';
import { queryKeys } from '@/services/query-keys';
import type {
  AlertRule,
  AlertRuleFilters,
  AlertRuleListResponse,
  CreateAlertRuleRequest,
  UpdateAlertRuleRequest,
} from '../types';

export const getAlertRules = async (
  filters: AlertRuleFilters = {},
): Promise<AlertRuleListResponse> => {
  const { page = 1, page_size = 20, enabled, event_type } = filters;
  const params = new URLSearchParams();
  params.append('page', String(page));
  params.append('page_size', String(page_size));
  if (enabled !== undefined) params.append('enabled', String(enabled));
  if (event_type) params.append('event_type', event_type);

  return api.get(`/alert-rules?${params.toString()}`);
};

export const getAlertRule = async (id: string): Promise<AlertRule> => {
  return api.get(`/alert-rules/${id}`);
};

export const createAlertRule = async (
  data: CreateAlertRuleRequest,
): Promise<AlertRule> => {
  return api.post('/alert-rules', data, {
    headers: { 'X-Mute-Error-Toast': 'true' },
  });
};

export const useAlertRules = (filters: AlertRuleFilters = {}) => {
  return useQuery(
    queryOptions({
      queryKey: queryKeys.alertRules.list(filters as Record<string, unknown>),
      queryFn: () => getAlertRules(filters),
    }),
  );
};

export const useAlertRule = (id: string) => {
  return useQuery(
    queryOptions({
      queryKey: queryKeys.alertRules.detail(id),
      queryFn: () => getAlertRule(id),
      enabled: Boolean(id),
    }),
  );
};

export const useCreateAlertRule = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createAlertRule,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.alertRules.all,
      });
    },
  });
};

export const updateAlertRule = async ({
  id,
  data,
}: {
  id: string;
  data: UpdateAlertRuleRequest;
}): Promise<AlertRule> => {
  return api.patch(`/alert-rules/${id}`, data, {
    headers: { 'X-Mute-Error-Toast': 'true' },
  });
};

export const useUpdateAlertRule = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateAlertRule,
    onSuccess: (data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.alertRules.detail(variables.id),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.alertRules.lists(),
      });
    },
  });
};

export const deleteAlertRule = async (id: string): Promise<void> => {
  return api.delete(`/alert-rules/${id}`);
};

export const useDeleteAlertRule = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteAlertRule,
    onSuccess: (_, id) => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.alertRules.lists(),
      });
      void queryClient.removeQueries({
        queryKey: queryKeys.alertRules.detail(id),
      });
    },
  });
};

export const enableAlertRule = async (id: string): Promise<AlertRule> => {
  return api.post(`/alert-rules/${id}/enable`);
};

export const useEnableAlertRule = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: enableAlertRule,
    onSuccess: (data, id) => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.alertRules.detail(id),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.alertRules.lists(),
      });
    },
  });
};

export const disableAlertRule = async (id: string): Promise<AlertRule> => {
  return api.post(`/alert-rules/${id}/disable`);
};

export const useDisableAlertRule = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: disableAlertRule,
    onSuccess: (data, id) => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.alertRules.detail(id),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.alertRules.lists(),
      });
    },
  });
};
