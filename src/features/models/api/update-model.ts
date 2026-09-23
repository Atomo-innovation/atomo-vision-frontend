import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api-client';
import { MutationConfig } from '@/lib/react-query';

import { DetectionModel, UpdateDetectionModelDTO } from '../types';

export const updateModel = ({
  modelId,
  data,
}: {
  modelId: string;
  data: UpdateDetectionModelDTO;
}): Promise<DetectionModel> => {
  return api.patch(`/v1/models/${modelId}`, data);
};

type UseUpdateModelOptions = {
  mutationConfig?: MutationConfig<typeof updateModel>;
};

export const useUpdateModel = ({
  mutationConfig,
}: UseUpdateModelOptions = {}) => {
  const queryClient = useQueryClient();

  const { onSuccess, ...restConfig } = mutationConfig || {};

  return useMutation({
    onSuccess: (data, ...args) => {
      queryClient.invalidateQueries({
        queryKey: ['models'],
      });
      onSuccess?.(data, ...args);
    },
    ...restConfig,
    mutationFn: updateModel,
  });
};
