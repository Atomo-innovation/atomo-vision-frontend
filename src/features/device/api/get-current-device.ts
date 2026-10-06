import { queryOptions, useQuery } from '@tanstack/react-query';

import type {
  DeviceRegistrationRole,
  DeviceStatus,
} from '@/features/setup/config';
import { api } from '@/lib/api-client';
import { QueryConfig } from '@/lib/react-query';
import { ApiResponse } from '@/types/api';

export type CurrentDevice = {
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

/**
 * Temporarily disabled while the backend /devices/current response contract
 * is being aligned with the frontend. Keep the real implementation above so
 * it can be re-enabled without changing consumers.
 */
export const getCurrentDevice = async (): Promise<CurrentDevice> => {
  throw new Error('Temporarily disabled: /devices/current');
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
  return useQuery<CurrentDevice | undefined>({
    ...getCurrentDeviceQueryOptions(),
    ...queryConfig,
    // Temporary: do not call the incompatible backend endpoint.
    enabled: false,
  });
};
