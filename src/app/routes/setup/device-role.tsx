import { useNavigate } from 'react-router';

import { Button } from '@/components/ui/button';
import { paths } from '@/config/paths';
import { DeviceRoleSelect } from '@/features/devices/roles/components/device-role-select';
import { SetupLayout } from '@/features/setup/components/setup-layout';
import { SetupStepGuard } from '@/features/setup/components/setup-step-guard';
import { completeSetupStep } from '@/features/setup/config';

const SetupDeviceRoleRoute = () => {
  const navigate = useNavigate();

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
        </div>
      </SetupLayout>
    </SetupStepGuard>
  );
};

export default SetupDeviceRoleRoute;
