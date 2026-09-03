/**
 * Login page — setup wizard STEP 6.
 * Sign in with the account created on the user registration step.
 */

import { useNavigate } from 'react-router';

import { Button } from '@/components/ui/button';
import { paths } from '@/config/paths';
import { LoginForm } from '@/features/auth/components/login-form';
import { useDeviceRoleStatus } from '@/features/devices/roles/api/get-role-status';
import { SetupLayout } from '@/features/setup/components/setup-layout';
import { SetupStepGuard } from '@/features/setup/components/setup-step-guard';
import { readSetupState, readSetupProgress } from '@/features/setup/config';

const SetupLoginRoute = () => {
  const navigate = useNavigate();
  const createdUser = readSetupState().user;
  const { data: roleStatus } = useDeviceRoleStatus();
  const setupState = readSetupState();
  const localRole = setupState.device?.deviceRole;
  const isSlave =
    roleStatus?.role === 'slave' ||
    roleStatus?.role === 'client' ||
    localRole === 'slave' ||
    localRole === 'client';
  const progress = readSetupProgress();
  const isReturningUser = Object.keys(progress).length === 0;

  return (
    <SetupStepGuard step={7}>
      <SetupLayout
        currentStep={isSlave ? 6 : 7}
        title="Login"
        hideStepper={isReturningUser}
      >
        <p className="mb-6 text-sm text-slate-600">
          Sign in with the email and password from the account you just created.
        </p>

        <LoginForm
          defaultEmail={createdUser?.email}
          onSuccess={() => {
            navigate(paths.app.home.getHref(), { replace: true });
          }}
        />

        {!isReturningUser && (
          <Button
            type="button"
            variant="outline"
            className="mt-4"
            onClick={() =>
              navigate(
                isSlave
                  ? paths.setup.companyAddress.getHref()
                  : paths.setup.user.getHref(),
              )
            }
          >
            Back
          </Button>
        )}
      </SetupLayout>
    </SetupStepGuard>
  );
};

export default SetupLoginRoute;
