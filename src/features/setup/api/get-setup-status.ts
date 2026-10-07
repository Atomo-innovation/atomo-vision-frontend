import { useQuery } from '@tanstack/react-query';

type SetupStatusResponse = {
  is_role_configured: boolean;
  current_role: 'master' | 'slave' | 'client' | null;
  is_device_configured: boolean;
  is_company_configured: boolean;
  is_branch_configured: boolean;
  is_address_configured: boolean;
  is_user_configured: boolean;
};

export const getSetupStatus = async (): Promise<SetupStatusResponse> => {
  throw new Error('Deprecated: setup status API is no longer used.');
};

export const useSetupStatus = () => {
  return useQuery({
    queryKey: ['setup-status'],
    queryFn: getSetupStatus,
    enabled: false,
  });
};
