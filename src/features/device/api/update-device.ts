import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api-client';
import { DeviceDto, DeviceUpdatePayload } from '@/types/api';

export const updateDevice = ({
  deviceId,
  data,
}: {
  deviceId: string;
  data: DeviceUpdatePayload;
}): Promise<DeviceDto> => {
  return api.patch(`/v1/devices/${deviceId}`, data);
};

export const useUpdateDevice = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateDevice,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['device', data.device_id] });
      queryClient.invalidateQueries({ queryKey: ['device-registry'] });
    },
  });
};
