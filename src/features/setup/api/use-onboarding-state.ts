import { useMemo } from 'react';
import { getOnboardingState } from '../config';
import type { CurrentDevice } from '@/features/device/api/get-current-device';

/**
 * Temporary: backend setup/status and devices/current APIs are disabled on the
 * frontend until their response contracts are aligned.
 *
 * Keep the onboarding shape intact so existing consumers do not flicker or
 * repeatedly redirect while those APIs are unavailable.
 */
export const useOnboardingState = () => {
  const onboardingState = useMemo(
    () => getOnboardingState(null, null),
    [],
  );

  return {
    ...onboardingState,
    statusData: undefined,
    currentDevice: null as CurrentDevice | null,
    isLoading: false,
    isError: false,
    error: null,
  };
};
