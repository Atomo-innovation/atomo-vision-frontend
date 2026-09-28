import { queryOptions, useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api-client';
import { QueryConfig } from '@/lib/react-query';

import { DetectionModel } from '../types';

export const getModels = async (): Promise<DetectionModel[]> => {
  return await api.get<never, DetectionModel[]>('/v1/models');
};

export const getModelsQueryOptions = () =>
  queryOptions({
    queryKey: ['models'],
    queryFn: getModels,
  });

type UseModelsOptions = {
  queryConfig?: QueryConfig<typeof getModelsQueryOptions>;
};

export const useModels = ({ queryConfig }: UseModelsOptions = {}) => {
  return useQuery({
    ...getModelsQueryOptions(),
    ...queryConfig,
  });
};
