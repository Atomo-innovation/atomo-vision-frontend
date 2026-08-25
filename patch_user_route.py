import re

with open("src/app/routes/setup/user.tsx", "r") as f:
    content = f.read()

content = content.replace(
    "import { useNavigate } from 'react-router';",
    "import { useNavigate } from 'react-router';\nimport { useEffect } from 'react';\nimport { useDeviceRoleStatus } from '@/features/devices/roles/api/device-role-status';"
)

old_code = """const SetupUserRoute = () => {
  const navigate = useNavigate();

  return (
    <SetupStepGuard step={6}>"""

new_code = """const SetupUserRoute = () => {
  const navigate = useNavigate();
  const { data: roleStatus, isLoading } = useDeviceRoleStatus();
  const isSlave = roleStatus?.role === 'slave' || roleStatus?.role === 'client';

  useEffect(() => {
    if (!isLoading && isSlave) {
      navigate(paths.setup.login.getHref(), { replace: true });
    }
  }, [isLoading, isSlave, navigate]);

  return (
    <SetupStepGuard step={6}>"""

content = content.replace(old_code, new_code)

with open("src/app/routes/setup/user.tsx", "w") as f:
    f.write(content)
print("done user route")
