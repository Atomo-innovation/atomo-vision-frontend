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

  const isMasterAlreadyRegistered = 
    setupStatus?.current_role === 'master' && 
    currentDevice?.deviceRole === 'master' &&
    setupStatus?.is_role_configured &&
    setupStatus?.is_device_configured &&
    setupStatus?.is_company_configured &&
    setupStatus?.is_branch_configured &&
    setupStatus?.is_address_configured &&
    setupStatus?.is_user_configured;

  if (isMasterAlreadyRegistered) {
    if (step !== 7) {
      return <Navigate to="/setup/login" replace />;
    }
    if (step === 7) {
      return <>{children}</>;
    }
  }

  const redirectTo = getSetupStepRedirect(step);

  if (redirectTo) {
    return <Navigate to={redirectTo} replace />;
  }

  return <>{children}</>;
};
