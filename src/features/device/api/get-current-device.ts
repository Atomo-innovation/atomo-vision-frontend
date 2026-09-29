import { queryOptions, useQuery } from '@tanstack/react-query';

import type {
  DeviceRegistrationRole,
  DeviceStatus,
} from '@/features/setup/config';
import { api } from '@/lib/api-client';
import { QueryConfig } from '@/lib/react-query';
import { ApiResponse } from '@/types/api';

type CurrentDevice = {
  id: string;
  name: string;
  ip: string;
  dns: string;
  deviceRole: DeviceRegistrationRole;
  status: DeviceStatus;
  serialNo: string;
  macId: string;
  masterIp?: string | null;
};

type CurrentDeviceDto = {
  device_id: string;
  device_name: string;
  ip: string;
  dns_name?: string | null;
  device_role?: DeviceRegistrationRole | null;
  master_ip?: string | null;
  status?: DeviceStatus | null;
  serial_no?: string | null;
  mac_id?: string | null;
};

const toCurrentDevice = (dto: CurrentDeviceDto): CurrentDevice => ({
  id: dto.device_id,
  name: dto.device_name,
  ip: dto.ip,
  dns: dto.dns_name ?? '',
  deviceRole: dto.device_role ?? 'standalone',
  status: dto.status ?? 'Active',
  serialNo: dto.serial_no ?? '',
  macId: dto.mac_id ?? '',
  masterIp: dto.master_ip ?? null,
});

export const getCurrentDevice = async (): Promise<CurrentDevice> => {
  const response = await api.get<never, ApiResponse<CurrentDeviceDto>>(
    '/devices/current',
  );

  if (!response.data?.device_id) {
    throw new Error(response.message || 'Failed to load this device');
  }

  return toCurrentDevice(response.data);
};

export const getCurrentDeviceQueryOptions = () =>
  queryOptions({
    queryKey: ['devices', 'current'],
    queryFn: getCurrentDevice,
  });

type UseCurrentDeviceOptions = {
  queryConfig?: QueryConfig<typeof getCurrentDeviceQueryOptions>;
};

export const useCurrentDevice = ({
  queryConfig,
}: UseCurrentDeviceOptions = {}) => {
  return useQuery({
    ...getCurrentDeviceQueryOptions(),
    ...queryConfig,
  });
};
