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
  // The api-client response interceptor unwraps AxiosResponse → response.data,
  // so the awaited value IS the payload. Destructuring { data } would yield undefined
  // and React Query rejects undefined query data.
  const status = await api.get<never, SetupStatusResponse | undefined>(
    '/v1/setup/status',
  );
  if (status === undefined) {
    // Backend replied with an empty body (e.g. HTTP 204) — surface a real error
    // instead of letting React Query reject undefined data.
    throw new Error(
      'Empty response from /v1/setup/status. Verify the FastAPI backend is running on port 8000.',
    );
  }
  return status;
};

export const useSetupStatus = () => {
  return useQuery({
    queryKey: ['setup-status'],
    queryFn: getSetupStatus,
    retry: 1,
    staleTime: 1000 * 60, // Cache for 1 min
  });
};
