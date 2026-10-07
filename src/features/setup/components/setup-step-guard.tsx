/**
 * Blocks direct URL access to later setup steps until prerequisites are done.
 *
 * Setup routing is intentionally local-only. The deprecated /status API is not
 * used here; completed steps are tracked in sessionStorage by setup/config.
 */

import { Navigate } from 'react-router';

import {
  getSetupStepRedirect,
  readSetupProgress,
  syncSetupStateFromApi,
  type SetupStepNumber,
} from '@/features/setup/config';
import { useOnboardingState } from '../api/use-onboarding-state';

type SetupStepGuardProps = {
  step: SetupStepNumber;
  children: React.ReactNode;
};

export const SetupStepGuard = ({ step, children }: SetupStepGuardProps) => {
  const { currentDevice, isLoading } = useOnboardingState();

  if (isLoading) {
    return null;
  }

  if (currentDevice) {
    syncSetupStateFromApi(currentDevice);
  }

  const redirectTo = getSetupStepRedirect(step, currentDevice);

  if (redirectTo) {
    return <Navigate to={redirectTo} replace />;
  }

  return <>{children}</>;
};
