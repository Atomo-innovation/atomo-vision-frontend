import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api-client';

export type AssignDeviceRoleInput = {
  dns: string;
  role: string;
  device_name?: string;
  ip?: string;
  master_ip?: string;
  devices?: Array<{ ip: string }>;
};

export const assignDeviceRole = (
  input: AssignDeviceRoleInput,
): Promise<any> => {
  return api.post(`/v1/device-role/role`, input);
};

export const useAssignDeviceRole = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: assignDeviceRole,
    onSuccess: (_, variables) => {
      // Invalidate relevant queries when a role is successfully assigned
      queryClient.invalidateQueries({ queryKey: ['device', variables.dns] });
      queryClient.invalidateQueries({ queryKey: ['device-registry'] });
      queryClient.invalidateQueries({ queryKey: ['device-role-status'] });
    },
  });
};
