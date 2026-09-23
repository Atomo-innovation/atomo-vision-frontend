import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api-client';
import { MutationConfig } from '@/lib/react-query';

export const deleteModel = (modelId: string): Promise<void> => {
  return api.delete(`/v1/models/${modelId}`);
};

type UseDeleteModelOptions = {
  mutationConfig?: MutationConfig<typeof deleteModel>;
};

export const useDeleteModel = ({
  mutationConfig,
}: UseDeleteModelOptions = {}) => {
  const queryClient = useQueryClient();

  const { onSuccess, ...restConfig } = mutationConfig || {};

  return useMutation({
    onSuccess: (...args) => {
      queryClient.invalidateQueries({
        queryKey: ['models'],
      });
      onSuccess?.(...args);
    },
    ...restConfig,
    mutationFn: deleteModel,
  });
};
