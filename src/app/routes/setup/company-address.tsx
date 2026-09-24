/**
 * Company Address page — setup wizard STEP 4.
 */

import { useNavigate } from 'react-router';

import { paths } from '@/config/paths';
import { CompanyAddressForm } from '@/features/company-address/components/company-address-form';
import { useDeviceRoleStatus } from '@/features/devices/roles/api/get-role-status';
import { SetupLayout } from '@/features/setup/components/setup-layout';
import { SetupStepGuard } from '@/features/setup/components/setup-step-guard';

const SetupCompanyAddressRoute = () => {
  const navigate = useNavigate();
  const { data: roleStatus } = useDeviceRoleStatus();
  const isSlave = roleStatus?.role === 'slave' || roleStatus?.role === 'client';

  return (
    <SetupStepGuard step={5}>
      <SetupLayout currentStep={5} title="Company Address">
        <CompanyAddressForm
          onBack={() => navigate(paths.setup.companyBranch.getHref())}
          onSuccess={() =>
            navigate(
              isSlave
                ? paths.setup.login.getHref()
                : paths.setup.user.getHref(),
            )
          }
        />
      </SetupLayout>
    </SetupStepGuard>
  );
};

export default SetupCompanyAddressRoute;
