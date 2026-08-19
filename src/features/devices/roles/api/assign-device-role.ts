import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api-client';

export type AssignDeviceRoleInput = {
  dns: string;
  role: string;
};

export const assignDeviceRole = ({ dns, role }: AssignDeviceRoleInput): Promise<any> => {
  return api.post(`/v1/device-role/role`, { dto: { dns, role } });
};

export const useAssignDeviceRole = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: assignDeviceRole,
    onSuccess: (_, variables) => {
      // Invalidate relevant queries when a role is successfully assigned
      queryClient.invalidateQueries({ queryKey: ['device', variables.dns] });
      queryClient.invalidateQueries({ queryKey: ['device-registry'] });
    },
  });
};
