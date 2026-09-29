import { useNavigate } from 'react-router';

import { Button } from '@/components/ui/button';
import { useNotifications } from '@/components/ui/notifications';
import { SetupWizardSkeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { paths } from '@/config/paths';
import { useCurrentDevice } from '@/features/device/api/get-current-device';
import { useRegisterMaster } from '@/features/devices/add/api/register-master';
import { useRegisterSlave } from '@/features/devices/add/api/register-slave';
import { useResetDeviceRole } from '@/features/devices/roles/api/reset-device-role';
import { completeSetupStep, readSetupState } from '@/features/setup/config';

type CurrentDeviceProps = {
  onContinue: () => void;
  onBack?: () => void;
};

export const CurrentDevice = ({ onContinue, onBack }: CurrentDeviceProps) => {
  const query = useCurrentDevice();
  const device = query.data;
  const setup = readSetupState();
  const activeRole = setup.device?.deviceRole || 'master';

  const navigate = useNavigate();
  const { addNotification } = useNotifications();
  const resetRoleMutation = useResetDeviceRole();
  const registerMasterMutation = useRegisterMaster();
  const registerSlaveMutation = useRegisterSlave();

  const handleReset = () => {
    if (
      !window.confirm(
        'Are you sure you want to reset the device role and start over?',
      )
    )
      return;

    resetRoleMutation.mutate(undefined, {
      onSuccess: () => {
        addNotification({
          type: 'success',
          title: 'Role Reset',
          message: 'The device role has been cleared.',
        });
        navigate(paths.setup.deviceRole.getHref());
      },
    });
  };

  const handleContinue = () => {
    if (!device) return;

    const deviceName = device.name;
    const ip = device.ip;
    const dnsName = device.dns;
    const serialNo =
      device.serialNo ||
      `SN-${device.macId.replace(/:/g, '').slice(-8) || '00000001'}`;

    const saveAndContinue = (resolvedDeviceId: string) => {
      completeSetupStep('device', {
        device: {
          deviceId: resolvedDeviceId,
          deviceRole: activeRole as any,
        },
      });
      onContinue();
    };

    const registerData = {
      name: deviceName,
      ip,
      macId: device.macId,
      serialNo,
      dnsName,
    };

    if (activeRole === 'master') {
      registerMasterMutation.mutate(registerData, {
        onSuccess: (res) => saveAndContinue(res.device_id),
        onError: () => saveAndContinue(device.id),
      });
    } else {
      // registerSlaveMutation.mutate(registerData, {
      //   onSuccess: (res) => saveAndContinue(res.device_id),
      //   onError: () => saveAndContinue(device.id),
      // });
      saveAndContinue(device.id);
    }
  };

  if (query.isLoading) {
    return <SetupWizardSkeleton />;
  }

  if (!device) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          Could not load this device. Check the connection and try again.
        </p>
        <Button type="button" variant="outline" onClick={() => query.refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-4 rounded-md border border-slate-200 bg-white p-6 font-medium text-slate-900 shadow-sm">
        <div>Device name: {device.name}</div>
        <div>DNS: {device.dns}</div>
        <div>IP: {device.ip}</div>
      </div>

      <div className="flex items-center gap-4">
        <Button
          type="button"
          variant="destructive"
          className="bg-[#f44336] uppercase shadow-sm hover:bg-[#d32f2f]"
          onClick={handleReset}
          disabled={resetRoleMutation.isPending}
        >
          {resetRoleMutation.isPending ? 'Resetting...' : 'Reset role.yaml'}
        </Button>
      </div>

      <div className="mt-6 flex justify-between border-t pt-4">
        <div className="flex gap-2">
          {onBack && (
            <Button type="button" variant="outline" onClick={onBack}>
              Back
            </Button>
          )}
        </div>
        <Button
          type="button"
          onClick={handleContinue}
          isLoading={
            registerMasterMutation.isPending || registerSlaveMutation.isPending
          }
        >
          Continue
        </Button>
      </div>
    </div>
  );
};
