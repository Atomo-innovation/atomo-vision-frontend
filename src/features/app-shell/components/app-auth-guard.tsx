/**
 * Blocks /app/* routes until the user is authenticated.
 */

import { Navigate } from 'react-router';

import { Spinner } from '@/components/ui/spinner';
import { paths } from '@/config/paths';
import { useUser } from '@/lib/auth';
import { useSetupStatus } from '@/features/setup/api/get-setup-status';
import { syncSetupStateFromApi } from '@/features/setup/config';

type AppAuthGuardProps = {
  children: React.ReactNode;
};

export const AppAuthGuard = ({ children }: AppAuthGuardProps) => {
  const user = useUser();
  const { data: setupStatus, isLoading: isSetupLoading } = useSetupStatus();

  if (user.isLoading || isSetupLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <Spinner size="lg" />
      </div>
    );
  }

  if (user.isSuccess && !user.data) {
    if (setupStatus) {
      syncSetupStateFromApi(setupStatus);
      
      // If we are a slave device, we don't need company/branch/user
      const isSlave = setupStatus.current_role === 'slave' || setupStatus.current_role === 'client';
      const isConfigured = isSlave 
         ? setupStatus.is_device_configured 
         : setupStatus.is_user_configured;

      if (!isConfigured) {
        if (!setupStatus.is_role_configured) {
          return <Navigate to={paths.setup.deviceRole.getHref()} replace />;
        }
        // If they have a role but haven't finished, let them continue where they left off
        // Note: SetupStepGuard will naturally direct them to the correct step based on local storage we just synced
        return <Navigate to={paths.setup.login.getHref()} replace />;
      }
    }
    return <Navigate to={paths.setup.login.getHref()} replace />;
  }

  if (!user.data) {
    return null;
  }

  return children;
};
