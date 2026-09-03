/**
 * User Registration page — setup wizard STEP 5.
 * Creates a new account, then continues to login.
 */

import { useEffect } from 'react';
import { useNavigate } from 'react-router';

import { paths } from '@/config/paths';
import { useDeviceRoleStatus } from '@/features/devices/roles/api/get-role-status';
import { SetupLayout } from '@/features/setup/components/setup-layout';
import { SetupStepGuard } from '@/features/setup/components/setup-step-guard';
import { readSetupState } from '@/features/setup/config';
import { UserForm } from '@/features/user/components/user-form';

const SetupUserRoute = () => {
  const navigate = useNavigate();
  const { data: roleStatus, isLoading } = useDeviceRoleStatus();
  const setupState = readSetupState();
  const localRole = setupState.device?.deviceRole;
  const isSlave =
    roleStatus?.role === 'slave' ||
    roleStatus?.role === 'client' ||
    localRole === 'slave' ||
    localRole === 'client';

  useEffect(() => {
    if (!isLoading && isSlave) {
      navigate(paths.setup.login.getHref(), { replace: true });
    }
  }, [isLoading, isSlave, navigate]);

  return (
    <SetupStepGuard step={6}>
      <SetupLayout currentStep={6} title="User Configuration">
        <UserForm
          onBack={() => navigate(paths.setup.companyAddress.getHref())}
          onSuccess={() => navigate(paths.setup.login.getHref())}
        />
      </SetupLayout>
    </SetupStepGuard>
  );
};

export default SetupUserRoute;
