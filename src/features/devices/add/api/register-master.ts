import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api-client';
import { MutationConfig } from '@/lib/react-query';

export type RegisterMasterInput = {
  name: string;
  ip: string;
  macId: string;
  serialNo: string;
  dnsName?: string;
};

export type RegisterMasterResult = {
  device_id: string;
  approval_status: string;
};

export const registerMaster = async (
  data: RegisterMasterInput,
): Promise<RegisterMasterResult> => {
  return api.post('/v1/devices/register-master', {
    role: 'master',
    name: data.name.trim(),
    ip: data.ip.trim(),
    mac_id: data.macId.trim(),
    serial_no: data.serialNo.trim(),
    dns_name: data.dnsName?.trim() || null,
  });
};

type UseRegisterMasterOptions = {
  mutationConfig?: MutationConfig<typeof registerMaster>;
};

export const useRegisterMaster = ({
  mutationConfig,
}: UseRegisterMasterOptions = {}) => {
  const queryClient = useQueryClient();
  return useMutation({
    ...mutationConfig,
    mutationFn: registerMaster,
    onSuccess: (...args) => {
      void queryClient.invalidateQueries({ queryKey: ['devices'] });
      mutationConfig?.onSuccess?.(...args);
    },
  });
};
