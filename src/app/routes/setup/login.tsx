/**
 * Login page — setup wizard STEP 6.
 * Sign in with the account created on the user registration step.
 */

import { useNavigate, Navigate } from 'react-router';

import { Button } from '@/components/ui/button';
import { paths } from '@/config/paths';
import { LoginForm } from '@/features/auth/components/login-form';
import { useUser } from '@/lib/auth';

import { SetupLayout } from '@/features/setup/components/setup-layout';
import { SetupStepGuard } from '@/features/setup/components/setup-step-guard';
import { readSetupState, readSetupProgress } from '@/features/setup/config';
import { useSetupStatus } from '@/features/setup/api/get-setup-status';
import { useCurrentDevice } from '@/features/device/api/get-current-device';

const SetupLoginRoute = () => {
  const navigate = useNavigate();
  const user = useUser();
  const createdUser = readSetupState().user;
  const setupState = readSetupState();
  const localRole = setupState.device?.deviceRole;
  const isSlave = localRole === 'slave';
  const progress = readSetupProgress();
  const isFullyConfigured = isSlave
    ? setupState.device?.deviceId === 'synced-from-api'
    : setupState.user?.userId === 'synced-from-api';

  const { data: statusData } = useSetupStatus();
  const { data: currentDevice } = useCurrentDevice();
  const isMasterAlreadyRegistered = 
    statusData?.current_role === 'master' && 
    currentDevice?.deviceRole === 'master' &&
    statusData?.is_role_configured &&
    statusData?.is_device_configured &&
    statusData?.is_company_configured &&
    statusData?.is_branch_configured &&
    statusData?.is_address_configured &&
    statusData?.is_user_configured;

  if (user.data) {
    return <Navigate to={paths.app.home.getHref()} replace />;
  }

  const content = (
    <SetupLayout
      currentStep={isSlave ? 6 : 7}
      title="Login"
      hideStepper={false}
    >
      <p className="mb-6 text-sm text-slate-600">
        {isMasterAlreadyRegistered 
          ? "This device is already fully registered as a master. Please log in." 
          : "Sign in with your email and password to continue."}
      </p>

      <LoginForm
        defaultEmail={undefined}
        hideRegistrationLinks={isMasterAlreadyRegistered}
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

      {!isMasterAlreadyRegistered && (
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

  return <SetupStepGuard step={7}>{content}</SetupStepGuard>;
};

export default SetupLoginRoute;
