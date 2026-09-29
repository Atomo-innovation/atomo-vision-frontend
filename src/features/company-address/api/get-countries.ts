/**
 * Countries list API — GET /countries
 *
 * Loads countries for the Country dropdown on the address form.
 */

import { queryOptions, useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api-client';
import { QueryConfig } from '@/lib/react-query';
import { Country } from '@/types/api';

export const getCountries = async (): Promise<Country[]> => {
  const response = await api.get<never, any>('/countries');

  if (Array.isArray(response)) return response;

  if (response && typeof response === 'object') {
    if (Array.isArray(response.data)) return response.data;

    const firstArrayValue = Object.values(response).find(val => Array.isArray(val));
    if (firstArrayValue) return firstArrayValue as Country[];
  }

  return [];
};

export const getCountriesQueryOptions = () =>
  queryOptions({
    queryKey: ['countries'],
    queryFn: getCountries,
    staleTime: 1000 * 60 * 5, // 5 minutes (avoids getting stuck with empty data during dev)
  });

type UseCountriesOptions = {
  queryConfig?: QueryConfig<typeof getCountriesQueryOptions>;
};

export const useCountries = ({ queryConfig }: UseCountriesOptions = {}) => {
  return useQuery({
    ...getCountriesQueryOptions(),
    ...queryConfig,
  });
};
