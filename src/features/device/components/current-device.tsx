import { useNavigate } from 'react-router';

import { Button } from '@/components/ui/button';
import { useNotifications } from '@/components/ui/notifications';
import { Spinner } from '@/components/ui/spinner';
import { useCurrentDevice } from '@/features/device/api/get-current-device';

import { useResetDeviceRole } from '@/features/devices/roles/api/reset-device-role';
import { useUpdateDevice } from '@/features/device/api/update-device';
import { useDeviceRoleStatus } from '@/features/devices/roles/api/get-role-status';
import { useDiscoverMasters } from '@/features/devices/roles/api/discover-masters';
import { completeSetupStep } from '@/features/setup/config';
import { useNavigate } from 'react-router';
import { paths } from '@/config/paths';
import { useCurrentDevice } from '@/features/device/api/get-current-device';

import { useResetDeviceRole } from '@/features/devices/roles/api/reset-device-role';
import { useUpdateDevice } from '@/features/device/api/update-device';
import { useDeviceRoleStatus } from '@/features/devices/roles/api/get-role-status';
import { useDiscoverMasters } from '@/features/devices/roles/api/discover-masters';
import { completeSetupStep } from '@/features/setup/config';

type CurrentDeviceProps = {
  onContinue: () => void;
  onBack?: () => void;
};

export const CurrentDevice = ({ onContinue, onBack }: CurrentDeviceProps) => {
  const query = useCurrentDevice();
  const device = query.data;
  const { data: roleStatus } = useDeviceRoleStatus();

  const isSlave = roleStatus?.role === 'slave' || roleStatus?.role === 'client';
  const { data: masters, isLoading: isLoadingMasters } = useDiscoverMasters(isSlave);
  const master = masters?.[0];

  const navigate = useNavigate();
  const { addNotification } = useNotifications();
  const resetRoleMutation = useResetDeviceRole();
  const updateDeviceMutation = useUpdateDevice();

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
    const activeRole = (roleStatus?.role === 'slave' || roleStatus?.role === 'client') 
      ? 'slave' 
      : device.deviceRole;

    completeSetupStep('device', {
      device: {
        deviceId: device.id,
        companyId: '',
        branchId: '',
        deviceName: device.name,
        ip: device.ip,
        deviceRole: activeRole as any,
        status: device.status,
        serialNo: device.serialNo,
        macId: device.macId,
        manufacturingDate: '',
      },
    });
    onContinue();
  };

  if (query.isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size="lg" />
      </div>
    );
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
      <div className="p-6 border border-slate-200 rounded-md shadow-sm bg-white text-slate-900 space-y-4 font-medium">
        <div>Device name: {roleStatus?.device_name || device.name}</div>
        <div>DNS: {roleStatus?.dns || device.dns}</div>
        <div>IP: {roleStatus?.ip || device.ip}</div>
      </div>

      {isSlave && (
        <div className="p-6 border border-slate-200 rounded-md shadow-sm bg-white text-slate-900 space-y-4 font-medium">
          <h3 className="text-lg font-semibold text-slate-700 border-b pb-2 mb-4">Your Master Device Is:</h3>
          {isLoadingMasters ? (
            <div className="flex items-center gap-2 text-slate-500">
              <Spinner size="sm" />
              <span>Finding master...</span>
            </div>
          ) : master ? (
            <div className="space-y-4">
              <div>Master Device name: {master.device_name}</div>
              <div>Master DNS: {master.device_name}-master.local</div>
              <div>Master IP: {master.ip}</div>
            </div>
          ) : (
            <div className="text-slate-500">No master device found on the network.</div>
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

      <div className="flex justify-between mt-6 pt-4 border-t">
        <div className="flex gap-2">
          {onBack && (
            <Button type="button" variant="outline" onClick={onBack}>
              Back
            </Button>
          )}
        </div>
        <Button type="button" onClick={handleContinue}>
          Continue
        </Button>
      </div>
    </div>
  );
};
