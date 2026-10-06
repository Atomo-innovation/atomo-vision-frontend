import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';

import { Button } from '@/components/ui/button';
import { useNotifications } from '@/components/ui/notifications';
import { SetupWizardSkeleton, Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { paths } from '@/config/paths';
import { useJoinMaster } from '@/features/devices/registry/api/join-master';
import { completeSetupStep } from '@/features/setup/config';
import { useOnboardingState } from '@/features/setup/api/use-onboarding-state';
import { useRegisterMaster } from '@/features/devices/add/api/register-master';
import { useRegisterSlave } from '@/features/devices/add/api/register-slave';
import { useQueryClient } from '@tanstack/react-query';

export const DeviceRoleSelect = () => {
  const navigate = useNavigate();
  const { addNotification } = useNotifications();
  const [isInitializing, setIsInitializing] = useState(false);
  const [joiningMasterIp, setJoiningMasterIp] = useState<string | null>(null);

  const { 
    currentDevice, 
    isLoading,
    canJoinAsSlave,
    isCurrentDeviceMaster,
    isFullyConfigured,
    firstPendingStep
  } = useOnboardingState();
  const queryClient = useQueryClient();

  const registerMasterMutation = useRegisterMaster();

  const registerSlaveMutation = useRegisterSlave();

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
      const response = await registerMasterMutation.mutateAsync({
        name: currentDevice.name,
        ip: currentDevice.ip,
        macId: currentDevice.macId,
        serialNo: currentDevice.serialNo,
        dnsName: currentDevice.dns,
      });

      completeSetupStep('device-role', {
        deviceRole: { roleSelected: true },
        device: { deviceRole: 'master', deviceId: response.device_id || currentDevice.id || 'dummy' },
      });

      await queryClient.invalidateQueries({ queryKey: ['devices', 'current'] });
      await queryClient.invalidateQueries({ queryKey: ['devices'] });
      
      navigate(paths.setup.company.getHref(), { replace: true });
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

  const handleJoinSlave = async () => {
    if (!currentDevice || !currentDevice.masterIp) {
      addNotification({
        type: 'error',
        title: 'Error',
        message: 'Master IP is missing from current device info.',
      });
      return;
    }

    try {
      setIsInitializing(true);
      await registerSlaveMutation.mutateAsync({
        name: currentDevice.name,
        ip: currentDevice.ip,
        macId: currentDevice.macId,
        serialNo: currentDevice.serialNo,
        dnsName: currentDevice.dns,
        masterIp: currentDevice.masterIp,
      });

      completeSetupStep('device-role', {
        deviceRole: { roleSelected: true },
        device: { deviceRole: 'slave', deviceId: currentDevice.id || 'dummy' },
      });
      await queryClient.invalidateQueries({ queryKey: ['devices', 'current'] });
      await queryClient.invalidateQueries({ queryKey: ['devices'] });
      await queryClient.invalidateQueries({ queryKey: ['setup-status'] });
      navigate(paths.setup.login.getHref(), { replace: true });
    } catch (error) {
      addNotification({
        type: 'error',
        title: 'Failed to join',
        message: 'There was an error joining this device as a slave.',
      });
    } finally {
      setIsInitializing(false);
    }
  };

  if (isLoading) {
    return <SetupWizardSkeleton />;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-center gap-4 rounded-md border bg-slate-50 p-6">
        <div className="text-center">
          <h3 className="text-lg font-semibold text-slate-800">
            {canJoinAsSlave
              ? 'Your master is already registered.'
              : isCurrentDeviceMaster && isFullyConfigured
                ? 'Your master is already configured.'
                : isCurrentDeviceMaster && !isFullyConfigured
                ? 'Your master setup is incomplete.'
                : 'Your master is not registered'}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {canJoinAsSlave
              ? `A Master is already registered in this network at ${currentDevice?.masterIp}.`
              : isCurrentDeviceMaster && isFullyConfigured
                ? 'This device is fully initialized as the Master node.'
                : isCurrentDeviceMaster && !isFullyConfigured
                ? 'Please complete the remaining steps to finish setting up your Master.'
                : 'Initialize this device as the Master to begin the setup process.'}
          </p>
        </div>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          {canJoinAsSlave ? (
            <Button
              onClick={handleJoinSlave}
              disabled={isInitializing}
              className="w-full sm:w-auto"
            >
              {isInitializing ? 'Joining...' : 'Join as Slave'}
            </Button>
          ) : isCurrentDeviceMaster && isFullyConfigured ? (
            <Button
              onClick={() => navigate(paths.setup.login.getHref(), { replace: true })}
              className="w-full sm:w-auto"
            >
              Proceed to Login
            </Button>
          ) : isCurrentDeviceMaster && !isFullyConfigured ? (
            <Button
              onClick={() => {
                const stepToPathKey: Record<string, keyof typeof paths.setup> = {
                  'device-role': 'deviceRole',
                  'device': 'device',
                  'company': 'company',
                  'branch': 'companyBranch',
                  'address': 'companyAddress',
                  'user': 'user',
                  'login': 'login',
                  'complete': 'login'
                };
                const pathKey = stepToPathKey[firstPendingStep] || 'deviceRole';
                // @ts-ignore
                navigate(paths.setup[pathKey].getHref(), { replace: true });
              }}
              className="w-full sm:w-auto"
            >
              Continue Master Setup
            </Button>
          ) : (
            <Button
              onClick={handleInitMaster}
              disabled={isInitializing}
              className="w-full sm:w-auto"
            >
              {isInitializing ? 'Initializing...' : 'Initialize as Master'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
