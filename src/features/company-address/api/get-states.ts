/**
 * States list API — GET /countries/{countryId}/states
 *
 * Loads states for the selected country. Waits until a country UUID is chosen.
 */

import { queryOptions, useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api-client';
import { QueryConfig } from '@/lib/react-query';
import { State } from '@/types/api';

export const getStatesByCountry = async (
  countryId: string,
): Promise<State[]> => {
  const response = await api.get<never, any>(`/countries/${countryId}/states`);
  
  if (Array.isArray(response)) return response;
  
  if (response && typeof response === 'object') {
    if (Array.isArray(response.data)) return response.data;
    
    const firstArrayValue = Object.values(response).find(val => Array.isArray(val));
    if (firstArrayValue) return firstArrayValue as State[];
  }
  
  return [];
};

export const getStatesQueryOptions = (countryId: string) =>
  queryOptions({
    queryKey: ['states', countryId],
    queryFn: () => getStatesByCountry(countryId),
    enabled: countryId.trim().length > 0,
    staleTime: 1000 * 60 * 5, // 5 minutes (avoids getting stuck with empty data during dev)
  });

type UseStatesOptions = {
  countryId: string;
  queryConfig?: QueryConfig<typeof getStatesQueryOptions>;
};

export const useStatesByCountry = ({
  countryId,
  queryConfig,
}: UseStatesOptions) => {
  return useQuery({
    ...getStatesQueryOptions(countryId),
    ...queryConfig,
  });
};
