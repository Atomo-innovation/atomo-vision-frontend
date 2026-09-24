import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api-client';
import { MutationConfig } from '@/lib/react-query';

import { DetectionModel, CreateDetectionModelDTO } from '../types';

export const createModel = (
  data: CreateDetectionModelDTO,
): Promise<DetectionModel> => {
  return api.post('/v1/models', data);
};

type UseCreateModelOptions = {
  mutationConfig?: MutationConfig<typeof createModel>;
};

export const useCreateModel = ({
  mutationConfig,
}: UseCreateModelOptions = {}) => {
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
    mutationFn: createModel,
  });
};
