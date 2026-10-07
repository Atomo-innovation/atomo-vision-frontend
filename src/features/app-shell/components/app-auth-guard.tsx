/**
 * Blocks /app/* routes until the user is authenticated.
 */

import { AlertCircle, RefreshCw } from 'lucide-react';
import React from 'react';
import { Navigate } from 'react-router';

import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { paths } from '@/config/paths';
import { useUser } from '@/lib/auth';

type AppAuthGuardProps = {
  children: React.ReactNode;
};

export const AppAuthGuard = ({ children }: AppAuthGuardProps) => {
  const user = useUser();
<<<<<<< HEAD
=======
  const { currentDevice, isLoading: isSetupLoading, isFullyConfigured, nextStep } = useOnboardingState();
>>>>>>> 30fc5b2e92dee625f7f6bca7849125d47a94bad8

  if (user.isLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <Spinner size="lg" />
      </div>
    );
  }

  if (user.isSuccess && !user.data) {
<<<<<<< HEAD
    return <Navigate to={paths.setup.login.getHref()} replace />;
=======
    if (currentDevice) {
      syncSetupStateFromApi(currentDevice);

      // Map firstPendingStep to the correct path key
      const stepToPathKey: Record<string, keyof typeof paths.setup> = {
        'device-role': 'deviceRole',
        'device': 'device',
        'company': 'company',
        'branch': 'companyBranch',
        'address': 'companyAddress',
        'user': 'user',
        'login': 'login',
        'complete': 'login'
      };

      const pathKey = stepToPathKey[nextStep] || 'deviceRole';

      // If we are a slave device, we don't need company/branch/user
      if (!isFullyConfigured) {
        // @ts-ignore - indexing paths.setup dynamically
        return <Navigate to={paths.setup[pathKey].getHref()} replace />;
      }
      return <Navigate to={paths.setup.login.getHref()} replace />;
    }
    // Force start of setup wizard for testing API integrations
    return <Navigate to={paths.setup.deviceRole.getHref()} replace />;
>>>>>>> 30fc5b2e92dee625f7f6bca7849125d47a94bad8
  }

  if (!user.data) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-slate-50 p-6 text-center dark:bg-slate-950">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-xl dark:border-white/10 dark:bg-slate-900">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-red-100 text-red-600 dark:bg-red-950/50 dark:text-red-400">
            <AlertCircle className="size-6" />
          </div>
          <h2 className="mb-2 text-lg font-bold text-slate-900 dark:text-white">
            Connection Interrupted
          </h2>
          <p className="mb-6 text-sm text-slate-600 dark:text-slate-400">
            Unable to verify authentication with the surveillance server. Please
            check your network connection or verify that the backend engine is
            running.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={() => {
                window.location.href = paths.setup.login.getHref();
              }}
            >
              Return to Login
            </Button>
            <Button
              type="button"
              className="flex flex-1 items-center justify-center gap-2"
              onClick={() => {
                user.refetch();
              }}
            >
              <RefreshCw className="size-4" />
              Retry Connection
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
