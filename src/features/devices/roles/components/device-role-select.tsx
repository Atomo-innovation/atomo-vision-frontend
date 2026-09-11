import { useNavigate } from 'react-router';

import { Button } from '@/components/ui/button';
import { useNotifications } from '@/components/ui/notifications';
import { SetupWizardSkeleton, Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { paths } from '@/config/paths';
import { useJoinMaster } from '@/features/devices/registry/api/join-master';
import { completeSetupStep } from '@/features/setup/config';

import { useAssignDeviceRole } from '../api/assign-device-role';
import { useDiscoverMasters } from '../api/discover-masters';
import { getDeviceRoleDefaults } from '../api/get-role-defaults';
import { useDeviceRoleStatus } from '../api/get-role-status';
import { useResetDeviceRole } from '../api/reset-device-role';

export const DeviceRoleSelect = () => {
  const navigate = useNavigate();
  const { addNotification } = useNotifications();

  const { data: roleStatus, isLoading: isLoadingStatus } =
    useDeviceRoleStatus();

  // Only discover if we don't already have a role
  const shouldDiscover = roleStatus && !roleStatus.has_role;
  const { data: masters, isLoading: isLoadingMasters } =
    useDiscoverMasters(shouldDiscover);

  const assignRoleMutation = useAssignDeviceRole();
  const resetRoleMutation = useResetDeviceRole();
  const joinMasterMutation = useJoinMaster();

  // If a role is already assigned
  if (isLoadingStatus) return <SetupWizardSkeleton />;

  if (roleStatus?.has_role) {
    return (
      <div className="flex flex-col gap-6">
        <div className="rounded-md border border-green-200 bg-green-50 p-4 text-green-800">
          <p className="mb-1 font-semibold">Role Initialized</p>
          <p className="text-sm">
            This device is currently operating as:{' '}
            <strong>{roleStatus.role}</strong>
          </p>
        </div>
        <div className="flex justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              if (
                window.confirm(
                  'Are you sure you want to reset the device role?',
                )
              ) {
                resetRoleMutation.mutate(undefined, {
                  onSuccess: () => {
                    addNotification({
                      type: 'success',
                      title: 'Role Reset',
                      message: 'The device role has been cleared.',
                    });
                  },
                });
              }
            }}
            disabled={resetRoleMutation.isPending}
          >
            {resetRoleMutation.isPending ? 'Resetting...' : 'Reset Role'}
          </Button>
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
      </div>
    );
  }

  // If we are discovering
  if (isLoadingMasters) {
    return (
      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <Spinner size="sm" />
          <p className="text-sm font-semibold text-slate-700">
            Scanning local subnet for active Master nodes…
          </p>
        </div>
        <div className="space-y-2 pt-2">
          <Skeleton height={42} borderRadius={8} />
          <Skeleton height={42} borderRadius={8} />
        </div>
      </div>
    );
  }

  const hasMaster = masters && masters.length > 0;

  const handleInitMaster = async () => {
    try {
      const defaults = await getDeviceRoleDefaults('master');
      assignRoleMutation.mutate(
        { dns: defaults.dns, role: 'master' },
        {
          onSuccess: () => {
            addNotification({
              type: 'success',
              title: 'Master Initialized',
              message: 'Device is now the Master.',
            });
          },
        },
      );
    } catch (e) {
      addNotification({
        type: 'error',
        title: 'Error',
        message: 'Failed to initialize master.',
      });
    }
  };

  const handleJoinMaster = async (masterIp: string) => {
    try {
      const defaults = await getDeviceRoleDefaults('slave');

      // 1. Send join request to Master
      const joinResponse = await joinMasterMutation.mutateAsync({
        masterIp,
        device_name: defaults.device_name,
        dns: defaults.dns,
        role: 'slave',
        ip: defaults.ip,
        mac: defaults.mac,
      });

      // 2. Set role locally using the assigned DNS and master_ip from the master
      assignRoleMutation.mutate(
        {
          dns: joinResponse.dns,
          role: 'slave',
          device_name: defaults.device_name,
          ip: defaults.ip,
          master_ip: masterIp,
          devices: [{ ip: masterIp }],
        },
        {
          onSuccess: () => {
            addNotification({
              type: 'success',
              title: 'Joined Master',
              message: 'Successfully joined the master device.',
            });
          },
        },
      );
    } catch (e) {
      addNotification({
        type: 'error',
        title: 'Error',
        message: 'Failed to join the master device.',
      });
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {!hasMaster ? (
        <div className="flex flex-col items-center gap-4 rounded-md border bg-slate-50 p-6">
          <div className="text-center">
            <h3 className="text-lg font-semibold text-slate-800">
              No Master Discovered
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              There is no master device on the network. You can either refresh
              the scan or initialize this device as the Master.
            </p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Button
              onClick={() => window.location.reload()}
              className="w-full sm:w-auto"
              variant="outline"
            >
              Refresh Scan
            </Button>
            <Button
              onClick={handleInitMaster}
              disabled={assignRoleMutation.isPending}
              className="w-full sm:w-auto"
            >
              {assignRoleMutation.isPending
                ? 'Initializing...'
                : 'Initialize as Master'}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <h3 className="text-lg font-semibold text-slate-800">
            Discovered Master Devices
          </h3>
          <p className="text-sm text-slate-500">
            Select a master device from the list below to join as a client.
          </p>
          <div className="flex flex-col gap-3">
            {masters.map((master) => (
              <div
                key={master.ip}
                className="flex items-center justify-between rounded-md border bg-white p-4"
              >
                <div>
                  <p className="font-medium">{master.device_name}</p>
                  <p className="text-xs text-slate-500">{master.ip}</p>
                </div>
                <Button
                  onClick={() => handleJoinMaster(master.ip)}
                  disabled={
                    joinMasterMutation.isPending || assignRoleMutation.isPending
                  }
                  size="sm"
                >
                  {joinMasterMutation.isPending ? 'Joining...' : 'Join Master'}
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
