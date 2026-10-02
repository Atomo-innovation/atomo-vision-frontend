import { useMemo } from 'react';
import { useSetupStatus } from './get-setup-status';
import { useCurrentDevice } from '@/features/device/api/get-current-device';
import { getOnboardingState } from '../config';

export const useOnboardingState = () => {
  const { 
    data: setupStatus, 
    isLoading: isStatusLoading,
    isError: isStatusError,
    error: statusError
  } = useSetupStatus();
  
  const { 
    data: currentDevice, 
    isLoading: isDeviceLoading,
    isError: isDeviceError,
    error: deviceError
  } = useCurrentDevice();

  const onboardingState = useMemo(() => {
    // Only calculate state if we have both data sources
    if (setupStatus === undefined || currentDevice === undefined) {
      return getOnboardingState(null, null); // Return initial state
    }
    return getOnboardingState(setupStatus, currentDevice);
  }, [setupStatus, currentDevice]);

  return {
    ...onboardingState,
    statusData: setupStatus,
    currentDevice,
    isLoading: isStatusLoading || isDeviceLoading,
    isError: isStatusError || isDeviceError,
    error: statusError || deviceError
  };
};
