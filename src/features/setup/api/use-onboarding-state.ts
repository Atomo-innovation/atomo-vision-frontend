import { useMemo } from 'react';
import { useCurrentDevice } from '@/features/device/api/get-current-device';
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
  const { 
    data: currentDevice, 
    isLoading: isDeviceLoading,
    isError: isDeviceError,
    error: deviceError
  } = useCurrentDevice();

  const onboardingState = useMemo(() => {
    if (currentDevice === undefined) {
      return getOnboardingState(null); // Return initial state
    }
    return getOnboardingState(currentDevice);
  }, [currentDevice]);

  return {
    ...onboardingState,
    currentDevice,
    isLoading: isDeviceLoading,
    isError: isDeviceError,
    error: deviceError
  };
};
