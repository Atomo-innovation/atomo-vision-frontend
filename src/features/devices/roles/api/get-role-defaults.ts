import { useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api-client';

export type DeviceRoleDefaults = {
  device_name: string;
  dns: string;
  ip: string;
  mac: string;
};

export const getDeviceRoleDefaults = (
  role: string,
): Promise<DeviceRoleDefaults> => {
  return api.get(`/v1/device-role/role/defaults/${role}`);
};

export const useDeviceRoleDefaults = (role: string) => {
  return useQuery({
    queryKey: ['device-role-defaults', role],
    queryFn: () => getDeviceRoleDefaults(role),
    enabled: !!role,
  });
};
