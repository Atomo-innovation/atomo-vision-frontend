import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api-client';
import { MutationConfig } from '@/lib/react-query';
import { API_URLS, resolveApiUrl } from '@/services/api.config';
import { queryKeys } from '@/services/query-keys';

import { DemoVideo, UpdateDemoVideoInput } from '../types';

import { DemoVideoApiDto, mapDemoVideoFromApi } from './get-demo-videos';

export const updateDemoVideo = async (
  input: UpdateDemoVideoInput,
): Promise<DemoVideo> => {
  const payload: Record<string, unknown> = {};
  if (input.title !== undefined) payload.title = input.title.trim();
  if (input.label !== undefined) payload.label = input.label.trim();
  if (input.category !== undefined) payload.category = input.category.trim();
  if (input.description !== undefined) {
    payload.description = input.description.trim();
  }
  if (input.sortOrder !== undefined) payload.sort_order = input.sortOrder;
  if (input.isActive !== undefined) payload.is_active = input.isActive;

  const url = resolveApiUrl(API_URLS.demoVideos.update.url, { id: input.id });
  const dto = await api.patch<typeof payload, DemoVideoApiDto>(url, payload);
  return mapDemoVideoFromApi(dto);
};

type UseUpdateDemoVideoOptions = {
  mutationConfig?: MutationConfig<typeof updateDemoVideo>;
};

export const useUpdateDemoVideo = ({
  mutationConfig,
}: UseUpdateDemoVideoOptions = {}) => {
  const queryClient = useQueryClient();
  const { onSuccess, ...restConfig } = mutationConfig || {};

  return useMutation({
    onSuccess: (...args) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.demoVideos.all,
      });
      onSuccess?.(...args);
    },
    ...restConfig,
    mutationFn: updateDemoVideo,
  });
};
