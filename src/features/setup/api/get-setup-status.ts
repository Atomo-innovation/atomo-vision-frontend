import { useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api-client';

import { DeviceRole } from '../config';

export type SetupStatusResponse = {
  is_role_configured: boolean;
  current_role: DeviceRole | null;
  is_device_configured: boolean;
  is_company_configured: boolean;
  is_branch_configured: boolean;
  is_address_configured: boolean;
  is_user_configured: boolean;
};

export const getSetupStatus = async (): Promise<SetupStatusResponse> => {
  const { data } = await api.get('/v1/setup/status');
  return data;
};

export const useSetupStatus = () => {
  return useQuery({
    queryKey: ['setup-status'],
    queryFn: getSetupStatus,
    retry: 1,
    staleTime: 1000 * 60, // Cache for 1 min
  });
};
