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
            {/* Note: In a real flow, you might need to fetch the deviceId first, 
                or pass a default. For now, it passes an empty string as a placeholder. */}
            <DeviceRoleSelect deviceId="" />
          </div>
        </div>

        <div className="flex justify-end pt-4 border-t">
          <Button
            onClick={() => {
              completeSetupStep('device-role', {
                deviceRole: { roleSelected: true },
              });
              navigate(paths.setup.device.getHref());
            }}
          >
            Continue
          </Button>
        </div>
      </SetupLayout>
    </SetupStepGuard>
  );
};

export default SetupDeviceRoleRoute;
