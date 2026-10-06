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
  const progress = readSetupProgress();

  const redirectTo = getSetupStepRedirect(step, null, null, progress);

  if (redirectTo) {
    return <Navigate to={redirectTo} replace />;
  }

  return <>{children}</>;
};
