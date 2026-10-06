import { useMemo } from 'react';
import { useCurrentDevice } from '@/features/device/api/get-current-device';
import { getOnboardingState } from '../config';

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
