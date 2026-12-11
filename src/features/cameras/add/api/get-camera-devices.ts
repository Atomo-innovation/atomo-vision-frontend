/**
 * Devices that can host cameras — GET /devices
 */

import { queryOptions, useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api-client';
import { QueryConfig } from '@/lib/react-query';
import { DeviceDto } from '@/types/api';

export type CameraDeviceOption = {
  deviceId: string;
  name: string;
  companyDeviceId: string;
  companyId?: string | null;
  branchId?: string | null;
};

const unwrapList = (response: DeviceDto[]): DeviceDto[] => response;

export const getCameraDevices = async (): Promise<CameraDeviceOption[]> => {
  const response = await api.get<never, DeviceDto[]>('/devices');

  return unwrapList(response)
    .filter((device) => device.current_assignment?.company_device_id)
    .map((device) => ({
      deviceId: String(device.device_id),
      name: device.device_name,
      companyDeviceId: String(device.current_assignment?.company_device_id),
      companyId: device.current_assignment?.company_id ?? null,
      branchId: device.current_assignment?.branch_id ?? null,
    }));
};

export const getCameraDevicesQueryOptions = () =>
  queryOptions({
    queryKey: ['devices', 'for-cameras'],
    queryFn: getCameraDevices,
  });

type UseCameraDevicesOptions = {
  queryConfig?: QueryConfig<typeof getCameraDevicesQueryOptions>;
};

export const useCameraDevices = ({
  queryConfig,
}: UseCameraDevicesOptions = {}) => {
  return useQuery({
    ...getCameraDevicesQueryOptions(),
    ...queryConfig,
  });
};
