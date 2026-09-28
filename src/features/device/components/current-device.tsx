import { useNavigate } from 'react-router';

import { Button } from '@/components/ui/button';
import { useNotifications } from '@/components/ui/notifications';
import { SetupWizardSkeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { paths } from '@/config/paths';
import { useCurrentDevice } from '@/features/device/api/get-current-device';
import { useRegisterMaster } from '@/features/devices/add/api/register-master';
import { useRegisterSlave } from '@/features/devices/add/api/register-slave';
import { useDiscoverMasters } from '@/features/devices/roles/api/discover-masters';
import { useDeviceRoleStatus } from '@/features/devices/roles/api/get-role-status';
import { useResetDeviceRole } from '@/features/devices/roles/api/reset-device-role';
import { completeSetupStep } from '@/features/setup/config';

type CurrentDeviceProps = {
  onContinue: () => void;
  onBack?: () => void;
};

export const CurrentDevice = ({ onContinue, onBack }: CurrentDeviceProps) => {
  // const query = useCurrentDevice();
  // const device = query.data;
  const query = { isLoading: false, refetch: () => {} };
  const device = {
    id: 'dummy-id',
    name: 'Dummy Device',
    ip: '192.168.1.1',
    dns: 'dummy.local',
    macId: '00:00:00:00:00:00',
    serialNo: 'SN-00000001',
    deviceRole: 'slave'
  };
  const { data: roleStatus } = useDeviceRoleStatus();

  const isSlave = roleStatus?.role === 'slave' || roleStatus?.role === 'client';
  const { data: masters, isLoading: isLoadingMasters } =
    useDiscoverMasters(isSlave);
  const master = masters?.[0];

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

    // Use roleStatus as the source of truth if available, falling back to device.deviceRole
    const activeRole =
      roleStatus?.role === 'slave' || roleStatus?.role === 'client'
        ? 'slave'
        : device.deviceRole;

    const deviceName = roleStatus?.device_name || device.name;
    const ip = roleStatus?.ip || device.ip;
    const dnsName = roleStatus?.dns || device.dns;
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
      registerSlaveMutation.mutate(registerData, {
        onSuccess: (res) => saveAndContinue(res.device_id),
        onError: () => saveAndContinue(device.id),
      });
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
        <div>Device name: {roleStatus?.device_name || device.name}</div>
        <div>DNS: {roleStatus?.dns || device.dns}</div>
        <div>IP: {roleStatus?.ip || device.ip}</div>
      </div>

      {isSlave && (
        <div className="space-y-4 rounded-md border border-slate-200 bg-white p-6 font-medium text-slate-900 shadow-sm">
          <h3 className="mb-4 border-b pb-2 text-lg font-semibold text-slate-700">
            Your Master Device Is:
          </h3>
          {isLoadingMasters ? (
            <div className="flex items-center gap-2 text-slate-500">
              <Spinner size="sm" />
              <span>Finding master...</span>
            </div>
          ) : master ? (
            <div className="space-y-4">
              <div>Master Device name: {master.device_name}</div>
              <div>Master DNS: atomo-master.local</div>
              <div>Master IP: {master.ip}</div>
            </div>
          ) : (
            <div className="text-slate-500">
              No master device found on the network.
            </div>
          )}
        </div>
      )}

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
