import re

with open("src/app/routes/setup/company-address.tsx", "r") as f:
    content = f.read()

content = content.replace(
    "import { SetupStepGuard } from '@/features/setup/components/setup-step-guard';",
    "import { SetupStepGuard } from '@/features/setup/components/setup-step-guard';\nimport { useDeviceRoleStatus } from '@/features/devices/roles/api/device-role-status';"
)

old_code = """const SetupCompanyAddressRoute = () => {
  const navigate = useNavigate();

  return (
    <SetupStepGuard step={5}>
      <SetupLayout currentStep={5} title="Company Address">
        <CompanyAddressForm
          onBack={() => navigate(paths.setup.companyBranch.getHref())}
          onSuccess={() => navigate(paths.setup.user.getHref())}
        />
      </SetupLayout>
    </SetupStepGuard>
  );
};"""

new_code = """const SetupCompanyAddressRoute = () => {
  const navigate = useNavigate();
  const { data: roleStatus } = useDeviceRoleStatus();
  const isSlave = roleStatus?.role === 'slave' || roleStatus?.role === 'client';

  return (
    <SetupStepGuard step={5}>
      <SetupLayout currentStep={5} title="Company Address">
        <CompanyAddressForm
          onBack={() => navigate(paths.setup.companyBranch.getHref())}
          onSuccess={() => navigate(isSlave ? paths.setup.login.getHref() : paths.setup.user.getHref())}
        />
      </SetupLayout>
    </SetupStepGuard>
  );
};"""

content = content.replace(old_code, new_code)

with open("src/app/routes/setup/company-address.tsx", "w") as f:
    f.write(content)
print("done address route")
