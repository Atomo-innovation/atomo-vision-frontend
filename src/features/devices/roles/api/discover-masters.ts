import { useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api-client';

type DiscoveredMaster = {
  name: string;
  ip: string;
  device_name: string;
};

export const discoverMasters = (): Promise<DiscoveredMaster[]> => {
  return api.get('/v1/device-role/role/discover');
};

export const useDiscoverMasters = (enabled: boolean = false) => {
  return useQuery({
    queryKey: ['discover-masters'],
    queryFn: discoverMasters,
    enabled,
    staleTime: Infinity, // Do not automatically refetch
  });
};
