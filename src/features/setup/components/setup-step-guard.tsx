/**
 * Blocks direct URL access to later setup steps until prerequisites are done.
 */

import { Navigate } from 'react-router';

import {
  getSetupStepRedirect,
  syncSetupStateFromApi,
  type SetupStepNumber,
} from '@/features/setup/config';
import { useOnboardingState } from '@/features/setup/api/use-onboarding-state';

type SetupStepGuardProps = {
  step: SetupStepNumber;
  children: React.ReactNode;
};

export const SetupStepGuard = ({ step, children }: SetupStepGuardProps) => {
  const { statusData: setupStatus, currentDevice, isLoading } = useOnboardingState();

  if (isLoading) {
    return null;
  }

  if (setupStatus) {
    syncSetupStateFromApi(setupStatus);
  }

  const redirectTo = getSetupStepRedirect(step, setupStatus, currentDevice);

  if (redirectTo) {
    return <Navigate to={redirectTo} replace />;
  }

  return <>{children}</>;
};
