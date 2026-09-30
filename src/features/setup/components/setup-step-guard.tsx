/**
 * Blocks direct URL access to later setup steps until prerequisites are done.
 */

import { Navigate } from 'react-router';

import {
  getSetupStepRedirect,
  type SetupStepNumber,
} from '@/features/setup/config';
import { useSetupStatus } from '@/features/setup/api/get-setup-status';
import { useCurrentDevice } from '@/features/device/api/get-current-device';

type SetupStepGuardProps = {
  step: SetupStepNumber;
  children: React.ReactNode;
};

export const SetupStepGuard = ({ step, children }: SetupStepGuardProps) => {
  const { data: setupStatus, isLoading: isStatusLoading } = useSetupStatus();
  const { data: currentDevice, isLoading: isDeviceLoading } = useCurrentDevice();

  if (isStatusLoading || isDeviceLoading) {
    return null;
  }

  const redirectTo = getSetupStepRedirect(step, setupStatus, currentDevice);

  if (redirectTo) {
    return <Navigate to={redirectTo} replace />;
  }

  return <>{children}</>;
};
