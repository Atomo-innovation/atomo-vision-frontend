import { Button } from '@/components/ui/button';
import { useNotifications } from '@/components/ui/notifications';
import { Spinner } from '@/components/ui/spinner';
import { useCurrentDevice } from '@/features/device/api/get-current-device';
import { DeviceRegistryTable } from '@/features/devices/registry/components/device-registry-table';
import { useResetDeviceRole } from '@/features/devices/roles/api/reset-device-role';
import { useDeviceRoleStatus } from '@/features/devices/roles/api/get-role-status';
import { completeSetupStep } from '@/features/setup/config';
import { useNavigate } from 'react-router';
import { paths } from '@/config/paths';

const InfoRow = ({ label, value }: { label: string; value: string }) => {
  if (!value) return null;

  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <span className="text-sm text-slate-500">{label}</span>
      <strong className="break-all text-right text-sm font-medium text-slate-900">
        {value}
      </strong>
    </div>
  );
};

type CurrentDeviceProps = {
  onContinue: () => void;
  onBack?: () => void;
};

export const CurrentDevice = ({ onContinue, onBack }: CurrentDeviceProps) => {
  const query = useCurrentDevice();
  const device = query.data;
  const { data: roleStatus } = useDeviceRoleStatus();
  const navigate = useNavigate();
  const { addNotification } = useNotifications();
  const resetRoleMutation = useResetDeviceRole();

  const handleReset = () => {
    if (!window.confirm('Are you sure you want to reset the device role and start over?')) return;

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

    completeSetupStep('device', {
      device: {
        deviceId: device.id,
        companyId: '',
        branchId: '',
        deviceName: device.name,
        ip: device.ip,
        deviceRole: device.deviceRole,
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
        <div>Device name: {device.name}</div>
        <div>DNS: {device.dns}</div>
        <div>IP: {device.ip}</div>
      </div>

      <div className="flex items-center gap-4">
        <Button
          type="button"
          variant="destructive"
          className="uppercase shadow-sm bg-[#f44336] hover:bg-[#d32f2f]"
          onClick={handleReset}
          disabled={resetRoleMutation.isPending}
        >
          {resetRoleMutation.isPending ? 'Resetting...' : 'Reset role.yaml'}
        </Button>
      </div>

      <div>
        <DeviceRegistryTable />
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
