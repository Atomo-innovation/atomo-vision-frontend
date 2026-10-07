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
  type SetupStepNumber,
} from '@/features/setup/config';

type SetupStepGuardProps = {
  step: SetupStepNumber;
  children: React.ReactNode;
};

export const SetupStepGuard = ({ step, children }: SetupStepGuardProps) => {
<<<<<<< HEAD
  const progress = readSetupProgress();

  const redirectTo = getSetupStepRedirect(step, null, null, progress);
=======
  const { currentDevice, isLoading } = useOnboardingState();

  if (isLoading) {
    return null;
  }

  if (currentDevice) {
    syncSetupStateFromApi(currentDevice);
  }

  const redirectTo = getSetupStepRedirect(step, currentDevice);
>>>>>>> 30fc5b2e92dee625f7f6bca7849125d47a94bad8

  if (redirectTo) {
    return <Navigate to={redirectTo} replace />;
  }

  return <>{children}</>;
};
