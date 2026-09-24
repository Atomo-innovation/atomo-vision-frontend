import { queryOptions, useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api-client';
import { QueryConfig } from '@/lib/react-query';

import { DetectionModel } from '../types';

export const getModels = async (): Promise<DetectionModel[]> => {
  const response = await api.get<
    unknown,
    DetectionModel[] | { data?: DetectionModel[] }
  >('/v1/models');

  if (Array.isArray(response)) return response;
  return response?.data ?? [];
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
