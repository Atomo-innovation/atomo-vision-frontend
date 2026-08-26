import re

with open("src/app/routes/setup/login.tsx", "r") as f:
    content = f.read()

content = content.replace(
    "import { readSetupState } from '@/features/setup/config';",
    "import { readSetupState } from '@/features/setup/config';\nimport { useDeviceRoleStatus } from '@/features/devices/roles/api/device-role-status';"
)

old_code = """const SetupLoginRoute = () => {
  const navigate = useNavigate();
  const createdUser = readSetupState().user;

  return (
    <SetupStepGuard step={6}>
      <SetupLayout currentStep={6} title="Login">"""

new_code = """const SetupLoginRoute = () => {
  const navigate = useNavigate();
  const createdUser = readSetupState().user;
  const { data: roleStatus } = useDeviceRoleStatus();
  const isSlave = roleStatus?.role === 'slave' || roleStatus?.role === 'client';

  return (
    <SetupStepGuard step={7}>
      <SetupLayout currentStep={isSlave ? 6 : 7} title="Login">"""

content = content.replace(old_code, new_code)

with open("src/app/routes/setup/login.tsx", "w") as f:
    f.write(content)
print("done login route")
