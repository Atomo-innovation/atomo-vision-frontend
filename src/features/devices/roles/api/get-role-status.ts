import { useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api-client';

export type DeviceRoleStatus = {
  has_role: boolean;
  role: string | null;
  device_name?: string;
  dns?: string;
  ip?: string;
};

export const getDeviceRoleStatus = (): Promise<DeviceRoleStatus> => {
  return api.get('/v1/device-role/role/status');
};

export const useDeviceRoleStatus = () => {
  return useQuery({
    queryKey: ['device-role-status'],
    queryFn: getDeviceRoleStatus,
    refetchInterval: 5000,
  });
};
