import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';

import { Button } from '@/components/ui/button';
import { useNotifications } from '@/components/ui/notifications';
import { SetupWizardSkeleton, Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { paths } from '@/config/paths';
import { useJoinMaster } from '@/features/devices/registry/api/join-master';
import { completeSetupStep } from '@/features/setup/config';

import { useSetupStatus } from '@/features/setup/api/get-setup-status';
import { useCurrentDevice } from '@/features/device/api/get-current-device';
import { useRegisterMaster } from '@/features/devices/add/api/register-master';

export const DeviceRoleSelect = () => {
  const navigate = useNavigate();
  const { addNotification } = useNotifications();
  const [isInitializing, setIsInitializing] = useState(false);
  const [joiningMasterIp, setJoiningMasterIp] = useState<string | null>(null);

  const { data: setupStatus, isLoading: isStatusLoading } = useSetupStatus();
  const { data: currentDevice, isLoading: isDeviceLoading } = useCurrentDevice();

  const registerMasterMutation = useRegisterMaster();

  const handleInitMaster = async () => {
    if (!currentDevice) {
      addNotification({
        type: 'error',
        title: 'Error',
        message: 'Current device information is missing.',
      });
      return;
    }

    try {
      setIsInitializing(true);
      await registerMasterMutation.mutateAsync({
        name: currentDevice.name,
        ip: currentDevice.ip,
        macId: currentDevice.macId,
        serialNo: currentDevice.serialNo,
        dnsName: currentDevice.dns,
      });

      completeSetupStep('device-role', {
        deviceRole: { roleSelected: true },
        device: { deviceRole: 'master', deviceId: currentDevice.id || 'dummy' },
      });
      navigate(paths.setup.device.getHref(), { replace: true });
    } catch (error) {
      addNotification({
        type: 'error',
        title: 'Failed to initialize',
        message: 'There was an error initializing this device as master.',
      });
    } finally {
      setIsInitializing(false);
    }
  };

  if (isStatusLoading || isDeviceLoading) {
    return <SetupWizardSkeleton />;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-center gap-4 rounded-md border bg-slate-50 p-6">
        <div className="text-center">
          <h3 className="text-lg font-semibold text-slate-800">
            Configure Device Role
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Initialize this device as the Master to begin the setup process.
          </p>
        </div>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <Button
            onClick={handleInitMaster}
            disabled={isInitializing}
            className="w-full sm:w-auto"
          >
            {isInitializing ? 'Initializing...' : 'Initialize as Master'}
          </Button>
        </div>
      </div>
    </div>
  );
};
