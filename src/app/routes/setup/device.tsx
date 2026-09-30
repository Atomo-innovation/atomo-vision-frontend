/**
 * Device welcome page — setup wizard STEP 2.
 * Fetches this unit's name, IP, and hardware details.
 */

import { useNavigate } from 'react-router';

import { paths } from '@/config/paths';
import { CurrentDevice } from '@/features/device/components/current-device';
import { SetupLayout } from '@/features/setup/components/setup-layout';
import { SetupStepGuard } from '@/features/setup/components/setup-step-guard';

import { readSetupState } from '@/features/setup/config';

const SetupDeviceRoute = () => {
  const navigate = useNavigate();
  const setupState = readSetupState();
  const localRole = setupState.device?.deviceRole;
  const isSlave = localRole === 'slave' || localRole === 'client';

  return (
    <SetupStepGuard step={2}>
      <SetupLayout currentStep={2} title="Device Registry">
        <CurrentDevice
          onBack={() => {
            navigate(paths.setup.deviceRole.getHref());
          }}
          onContinue={() => {
            if (isSlave) {
              navigate(paths.setup.login.getHref());
            } else {
              navigate(paths.setup.company.getHref());
            }
          }}
        />
      </SetupLayout>
    </SetupStepGuard>
  );
};

export default SetupDeviceRoute;
