import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api-client';

export const resetDeviceRole = (): Promise<any> => {
  return api.post(`/v1/device-role/role/reset`);
};

export const useResetDeviceRole = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: resetDeviceRole,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['device-role-status'] });
      queryClient.invalidateQueries({ queryKey: ['device-registry'] });
    },
  });
};
