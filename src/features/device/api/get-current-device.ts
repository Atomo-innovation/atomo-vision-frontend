import { queryOptions, useQuery } from '@tanstack/react-query';

import type {
  DeviceRegistrationRole,
  DeviceStatus,
} from '@/features/setup/config';
import { api } from '@/lib/api-client';
import { QueryConfig } from '@/lib/react-query';
import { ApiResponse } from '@/types/api';

<<<<<<< HEAD
export type CurrentDevice = {
  id: string;
=======
type CurrentDevice = {
  id: string | null;
>>>>>>> 30fc5b2e92dee625f7f6bca7849125d47a94bad8
  name: string;
  ip: string;
  dns: string;
  deviceRole: DeviceRegistrationRole;
  status: DeviceStatus;
  serialNo: string;
  macId: string;
  masterIp?: string | null;
  configurationState: string;
  companyId: string | null;
  branchId: string | null;
  addressId: string | null;
  userId: string | null;
  isOnboarded: boolean;
};

type CurrentDeviceDto = {
  local_info?: {
    hostname?: string;
    ip?: string;
    dns_name?: string;
    mac_id?: string;
    serial_no?: string;
  };
  configuration_state?: string;
  device_role?: DeviceRegistrationRole | null;
  master_ip?: string | null;
  device_id?: string | null;
  company_id?: string | null;
  branch_id?: string | null;
  address_id?: string | null;
  user_id?: string | null;
  is_onboarded?: boolean;
};

const toCurrentDevice = (dto: CurrentDeviceDto): CurrentDevice => ({
  id: dto.device_id || null,
  name: dto.local_info?.hostname ?? '',
  ip: dto.local_info?.ip ?? '',
  dns: dto.local_info?.dns_name ?? '',
  deviceRole: dto.device_role ?? 'standalone',
  status: 'Active',
  serialNo: dto.local_info?.serial_no ?? '',
  macId: dto.local_info?.mac_id ?? '',
  masterIp: dto.master_ip ?? null,
  configurationState: dto.configuration_state ?? 'unconfigured',
  companyId: dto.company_id ?? null,
  branchId: dto.branch_id ?? null,
  addressId: dto.address_id ?? null,
  userId: dto.user_id ?? null,
  isOnboarded: !!dto.is_onboarded,
});

/**
 * Temporarily disabled while the backend /devices/current response contract
 * is being aligned with the frontend. Keep the real implementation above so
 * it can be re-enabled without changing consumers.
 */
export const getCurrentDevice = async (): Promise<CurrentDevice> => {
<<<<<<< HEAD
  throw new Error('Temporarily disabled: /devices/current');
=======
  const response = await api.get<never, CurrentDeviceDto>(
    '/devices/current',
  );

  return toCurrentDevice(response);
>>>>>>> 30fc5b2e92dee625f7f6bca7849125d47a94bad8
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
    // Temporary: do not call the incompatible backend endpoint.
    enabled: false,
  });
};
