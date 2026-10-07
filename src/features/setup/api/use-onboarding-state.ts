import { useMemo } from 'react';
import { useCurrentDevice } from '@/features/device/api/get-current-device';
import { getOnboardingState } from '../config';
import type { getCurrentDevice } from '@/features/device/api/get-current-device';

/**
 * Temporary: backend setup/status and devices/current APIs are disabled on the
 * frontend until their response contracts are aligned.
 *
 * Keep the onboarding shape intact so existing consumers do not flicker or
 * repeatedly redirect while those APIs are unavailable.
 */
export const useOnboardingState = () => {
  const { 
    data: getCurrentDevice, 
    isLoading: isDeviceLoading,
    isError: isDeviceError,
    error: deviceError
  } = useCurrentDevice();

  const onboardingState = useMemo(() => {
    if (getCurrentDevice === undefined) {
      return getOnboardingState(null); // Return initial state
    }
    return getOnboardingState(getCurrentDevice);
  }, [getCurrentDevice]);

  return {
    ...onboardingState,
    currentDevice: getCurrentDevice,
    isLoading: isDeviceLoading,
    isError: isDeviceError,
    error: deviceError
  };
};
