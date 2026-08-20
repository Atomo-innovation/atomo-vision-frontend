import { useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api-client';

export type DeviceRegistryItem = {
  device_name: string;
  dns: string;
  ip: string;
  role: string;
  mac?: string;
  added_at?: string;
  port?: number;
};

export const getDevices = (): Promise<DeviceRegistryItem[]> => {
  return api.get('/v1/device-role/devices');
};

export const useDeviceRegistry = () => {
  return useQuery({
    queryKey: ['device-registry'],
    queryFn: getDevices,
    refetchInterval: 5000,
  });
};
