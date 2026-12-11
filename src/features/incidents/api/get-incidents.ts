import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { Incident } from '../types';

export const getIncidents = async (params: { page: number; pageSize: number }): Promise<{ items: Incident[]; total: number; page: number; page_size: number }> => {
  return api.get('/incidents', {
    params: {
      page: params.page,
      page_size: params.pageSize,
    },
  });
};

export const useIncidents = (params: { page: number; pageSize: number }) => {
  return useQuery({
    queryKey: ['incidents', params],
    queryFn: () => getIncidents(params),
  });
};
