import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api-client';

export type RegisterDeviceInput = {
  name: string;
  ip: string;
  macId: string;
  serialNo: string;
  deviceRole: string;
};

export const registerDevice = (data: RegisterDeviceInput): Promise<any> => {
  return api.post('/v1/devices/registry', data);
};

export const useRegisterDevice = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: registerDevice,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['device-registry'] });
    },
  });
};
