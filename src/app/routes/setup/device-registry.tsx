import { useNavigate } from 'react-router';

import { Button } from '@/components/ui/button';
import { paths } from '@/config/paths';
import { DeviceRegistryTable } from '@/features/devices/registry/components/device-registry-table';
import { SetupLayout } from '@/features/setup/components/setup-layout';
import { SetupStepGuard } from '@/features/setup/components/setup-step-guard';
import { completeSetupStep } from '@/features/setup/config';

const SetupDeviceRegistryRoute = () => {
  const navigate = useNavigate();

  return (
    <SetupStepGuard step={2}>
      <SetupLayout currentStep={2} title="Device Registry">
        <div className="mb-6">
          <p className="mb-4 text-sm text-slate-600">
            Below is the list of all currently registered devices.
          </p>
          <DeviceRegistryTable />
        </div>

        <div className="flex justify-between pt-4 border-t">
          <Button
            variant="outline"
            onClick={() => navigate(paths.setup.deviceRole.getHref())}
          >
            Back
          </Button>
          <Button
            onClick={() => {
              completeSetupStep('device-registry' as any, {
                deviceRegistry: { viewed: true },
              } as any);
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

export default SetupDeviceRegistryRoute;
