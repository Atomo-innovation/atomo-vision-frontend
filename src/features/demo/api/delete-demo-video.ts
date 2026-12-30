import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api-client';
import { MutationConfig } from '@/lib/react-query';
import { API_URLS, resolveApiUrl } from '@/services/api.config';
import { queryKeys } from '@/services/query-keys';

export const deleteDemoVideo = (id: string): Promise<void> => {
  const url = resolveApiUrl(API_URLS.demoVideos.delete.url, { id });
  return api.delete(url);
};

type UseDeleteDemoVideoOptions = {
  mutationConfig?: MutationConfig<typeof deleteDemoVideo>;
};

export const useDeleteDemoVideo = ({
  mutationConfig,
}: UseDeleteDemoVideoOptions = {}) => {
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
    mutationFn: deleteDemoVideo,
  });
};
