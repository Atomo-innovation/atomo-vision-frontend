import { useMemo } from 'react';
<<<<<<< HEAD
=======
import { useCurrentDevice } from '@/features/device/api/get-current-device';
>>>>>>> 30fc5b2e92dee625f7f6bca7849125d47a94bad8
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
<<<<<<< HEAD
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
=======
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
>>>>>>> 30fc5b2e92dee625f7f6bca7849125d47a94bad8
  };
};
