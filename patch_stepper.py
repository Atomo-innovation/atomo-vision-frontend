import re

with open("src/features/setup/components/setup-stepper.tsx", "r") as f:
    content = f.read()

# Add useDeviceRoleStatus import
content = content.replace(
    "import { cn } from '@/utils/cn';",
    "import { cn } from '@/utils/cn';\nimport { useDeviceRoleStatus } from '@/features/devices/roles/api/device-role-status';"
)

old_code = """export const SetupStepper = ({ currentStep }: SetupStepperProps) => {
  // Total number of steps (currently 6)
  const total = SETUP_STEPS.length;
  // Find label for current step (e.g. "Company")
  const currentMeta = SETUP_STEPS.find((s) => s.step === currentStep);"""

new_code = """export const SetupStepper = ({ currentStep }: SetupStepperProps) => {
  const { data: roleStatus } = useDeviceRoleStatus();
  const isSlave = roleStatus?.role === 'slave' || roleStatus?.role === 'client';

  let activeSteps = [...SETUP_STEPS];
  if (isSlave) {
    activeSteps = activeSteps.filter(s => s.key !== 'user');
    // Map remaining steps so they are 1 to 6 visually
    activeSteps = activeSteps.map((s, idx) => ({
      ...s,
      step: (idx + 1) as SetupStepNumber,
    }));
  }

  // Total number of steps
  const total = activeSteps.length;
  // Find label for current step. Note: Login route passes currentStep=6 for slaves, and 7 for masters.
  // The remapping above means Login is step 6 when isSlave=true, so this matches perfectly!
  const currentMeta = activeSteps.find((s) => s.step === currentStep);"""

content = content.replace(old_code, new_code)
content = content.replace("SETUP_STEPS.map(({ step, label }, index) =>", "activeSteps.map(({ step, label }, index) =>")
content = content.replace("const isLast = index === SETUP_STEPS.length - 1;", "const isLast = index === activeSteps.length - 1;")

with open("src/features/setup/components/setup-stepper.tsx", "w") as f:
    f.write(content)
print("done stepper")
