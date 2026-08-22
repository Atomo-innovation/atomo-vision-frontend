import { useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api-client';

export type DeviceRole = {
  id: string;
  name: string;
  description: string;
};

export const getDeviceRoles = (): Promise<DeviceRole[]> => {
  return api.get('/v1/devices/roles');
};

export const useDeviceRoles = () => {
  return useQuery({
    queryKey: ['device-roles'],
    queryFn: getDeviceRoles,
  });
};
