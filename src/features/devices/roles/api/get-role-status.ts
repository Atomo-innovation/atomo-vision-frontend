import { useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api-client';

type DeviceRoleStatus = {
  has_role: boolean;
  role: string | null;
  device_name?: string;
  dns?: string;
  ip?: string;
  master_ip?: string | null;
};

export const getDeviceRoleStatus = async (): Promise<DeviceRoleStatus> => {
  try {
    return await api.get('/v1/device-role/role/status');
  } catch (error: any) {
    const status = error?.response?.status;
    if ((status && status >= 500) || error.code === 'ERR_NETWORK') {
      return {
        has_role: false,
        role: 'standalone',
      };
    }
    throw error;
  }
};

export const useDeviceRoleStatus = () => {
  return useQuery({
    queryKey: ['device-role-status'],
    queryFn: getDeviceRoleStatus,
    refetchInterval: 5000,
  });
};
