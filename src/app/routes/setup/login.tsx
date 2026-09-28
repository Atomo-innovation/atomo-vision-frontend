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
  const isSlave = roleStatus?.role === 'slave' || localRole === 'slave';
  const progress = readSetupProgress();
  const isFullyConfigured = isSlave
    ? setupState.device?.deviceId === 'synced-from-api'
    : setupState.user?.userId === 'synced-from-api';
  const isMasterBypass = setupState.deviceRole?.roleSelected && setupState.device?.deviceRole === 'master';
  const isReturningUser =
    Object.keys(progress).length === 0 || isFullyConfigured || isMasterBypass;

  const content = (
    <SetupLayout
      currentStep={isSlave ? 6 : 7}
      title="Login"
      hideStepper={isReturningUser}
    >
      <p className="mb-6 text-sm text-slate-600">
        {isReturningUser
          ? 'Sign in to access your surveillance dashboard.'
          : 'Sign in with your email and password to continue.'}
      </p>

      <LoginForm
        defaultEmail={undefined}
        hideRegistrationLinks={isReturningUser}
        onSuccess={() => {
          const searchParams = new URLSearchParams(window.location.search);
          const rawRedirect = searchParams.get('redirectTo');
          const isValidRedirect =
            rawRedirect &&
            rawRedirect.startsWith('/') &&
            !rawRedirect.startsWith('//') &&
            !rawRedirect.startsWith('/\\') &&
            !rawRedirect.includes('/setup/login');
          const target = isValidRedirect
            ? rawRedirect
            : paths.app.home.getHref();
          navigate(target, { replace: true });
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
  );

  if (isReturningUser) {
    return content;
  }

  return <SetupStepGuard step={7}>{content}</SetupStepGuard>;
};

export default SetupLoginRoute;
