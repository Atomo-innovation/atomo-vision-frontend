/**
 * Login page.
 *
 * Authentication is independent of the deprecated setup-status endpoint.
 */

import { useNavigate, Navigate } from 'react-router';

import { Button } from '@/components/ui/button';
import { paths } from '@/config/paths';
import { LoginForm } from '@/features/auth/components/login-form';
import { useUser } from '@/lib/auth';

import { SetupLayout } from '@/features/setup/components/setup-layout';
import { readSetupState } from '@/features/setup/config';

const SetupLoginRoute = () => {
  const navigate = useNavigate();
  const user = useUser();
  const setupState = readSetupState();
  const isAlreadyRegistered = Boolean(setupState.user?.userId);

  if (user.data) {
    return <Navigate to={paths.app.home.getHref()} replace />;
  }

  return (
    <SetupLayout
      currentStep={7}
      title="Login"
      hideStepper={false}
    >
      <p className="mb-6 text-sm text-slate-600">
        {isAlreadyRegistered
          ? 'This device is already registered. Please log in.'
          : 'Sign in with your email and password to continue.'}
      </p>

      <LoginForm
        defaultEmail={undefined}
        hideRegistrationLinks={isAlreadyRegistered}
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

      {!isAlreadyRegistered && (
        <Button
          type="button"
          variant="outline"
          className="mt-4"
          onClick={() => navigate(paths.setup.user.getHref())}
        >
          Back
        </Button>
      )}
    </SetupLayout>
  );
};

export default SetupLoginRoute;
