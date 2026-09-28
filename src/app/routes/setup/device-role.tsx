import { QueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';

import { paths } from '@/config/paths';
import { discoverMasters } from '@/features/devices/roles/api/discover-masters';
import { getDeviceRoleStatus } from '@/features/devices/roles/api/get-role-status';
import { DeviceRoleSelect } from '@/features/devices/roles/components/device-role-select';
import { SetupLayout } from '@/features/setup/components/setup-layout';
import { SetupStepGuard } from '@/features/setup/components/setup-step-guard';

export const clientLoader = (queryClient: QueryClient) => async () => {
  // Fire and forget prefetch. We use .then() to chain the dependent prefetch
  // without blocking the route transition.
  queryClient
    .prefetchQuery({
      queryKey: ['device-role-status'],
      queryFn: getDeviceRoleStatus,
    })
    .then(() => {
      const status = queryClient.getQueryData<{ has_role: boolean }>([
        'device-role-status',
      ]);
      if (status && !status.has_role) {
        queryClient.prefetchQuery({
          queryKey: ['discover-masters'],
          queryFn: discoverMasters,
        });
      }
    })
    .catch(() => {});
  return null;
};

const SetupDeviceRoleRoute = () => {
  return (
    <SetupStepGuard step={1}>
      <SetupLayout currentStep={1} title="Device Role">
        <div className="mb-6">
          <p className="mb-4 text-sm text-slate-600">
            Please configure the primary role of this device.
          </p>
          <div className="rounded-lg border bg-white p-6 shadow-sm">
            <DeviceRoleSelect />
          </div>
          <div className="mt-4 text-center">
            <Link
              to={paths.setup.login.getHref()}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
            >
              Already configured this system? Sign in with your account &rarr;
            </Link>
          </div>
        </div>
      </SetupLayout>
    </SetupStepGuard>
  );
};

export default SetupDeviceRoleRoute;
