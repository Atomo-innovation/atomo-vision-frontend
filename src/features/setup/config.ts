/**
 * Setup config — shared data + helpers for the whole setup wizard.
 *
 * Storage key in the browser: "bp-setup"
 */

import { paths } from '@/config/paths';

// --- Wizard step list (used by SetupStepper) ---
export const SETUP_STEPS = [
  {
    step: 1,
    key: 'device-role',
    label: 'Device Role',
    path: '/setup/device-role',
  },
  { step: 2, key: 'device', label: 'Device', path: '/setup/device' },
  {
    step: 3,
    key: 'company',
    label: 'Company',
    path: '/setup/company',
  },
  {
    step: 4,
    key: 'company-branch',
    label: 'Branch',
    path: '/setup/company-branch',
  },
  {
    step: 5,
    key: 'company-address',
    label: 'Address',
    path: '/setup/company-address',
  },
  {
    step: 6,
    key: 'user',
    label: 'User',
    path: '/setup/user',
  },
  { step: 7, key: 'login', label: 'Login', path: '/setup/login' },
] as const;

// Allowed step numbers: 1 | 2 | 3 | 4 | 5 | 6 | 7
export type SetupStepNumber = (typeof SETUP_STEPS)[number]['step'];

// Device role chosen on Master / Slave page
export type DeviceRole = 'master' | 'slave' | 'client';

/** Device role on Device Registration (matches Device table enum). */
export type DeviceRegistrationRole =
  'standalone' | 'master' | 'slave' | 'client';

/** Device status on Device Registration (matches Device table enum). */
export type DeviceStatus = 'Active' | 'Inactive' | 'Maintenance' | 'offline';

/** Company fields saved in step 2. */
type CompanyRegistration = {
  companyId: string;
};

/** Branch fields saved in step 3. */
type CompanyBranchRegistration = {
  branchId: string;
  companyId: string;
};

/** Address fields saved in step 4 (Address table — form fields only). */
type CompanyAddressRegistration = {
  addressId: string;
  companyId: string;
  branchId: string;
};

/** Device fields saved in step 1 (Device table — form fields only). */
type DeviceRegistration = {
  deviceId: string;
  deviceRole?: DeviceRegistrationRole;
};

/** User fields saved in step 5. */
type UserRegistration = {
  userId: string;
};

export const SETUP_ROLES = [
  { roleId: 'role_owner', label: 'Owner' },
  { roleId: 'role_admin', label: 'Admin' },
  { roleId: 'role_operator', label: 'Operator' },
  { roleId: 'role_viewer', label: 'Viewer' },
] as const;

export const DEVICE_ROLES = [
  { value: 'standalone', label: 'Standalone' },
  { value: 'master', label: 'Master' },
  { value: 'slave', label: 'Slave' },
] as const;

export const DEVICE_STATUSES = [
  { value: 'Active', label: 'Active' },
  { value: 'Inactive', label: 'Inactive' },
  { value: 'Maintenance', label: 'Maintenance' },
  { value: 'offline', label: 'Offline' },
] as const;

export const createCompanyId = () =>
  `cmp_${Date.now().toString(36)}_${crypto.randomUUID().split('-')[0]}`;

export const createBranchId = () =>
  `br_${Date.now().toString(36)}_${crypto.randomUUID().split('-')[0]}`;

export const createAddressId = () =>
  `addr_${Date.now().toString(36)}_${crypto.randomUUID().split('-')[0]}`;

export const createDeviceId = () =>
  `dev_${Date.now().toString(36)}_${crypto.randomUUID().split('-')[0]}`;

export const createUserId = () =>
  `usr_${Date.now().toString(36)}_${crypto.randomUUID().split('-')[0]}`;

const SETUP_STORAGE_KEY = 'bp-setup';
const SETUP_PROGRESS_KEY = 'bp-setup-progress';

/** Tracks which wizard steps were completed in order (not just stale IDs). */
export type SetupProgressKey =
  'device-role' | 'device' | 'company' | 'branch' | 'address' | 'user';

export type SetupProgress = Partial<Record<SetupProgressKey, boolean>>;

const SETUP_STEP_ORDER: SetupProgressKey[] = [
  'device-role',
  'device',
  'company',
  'branch',
  'address',
  'user',
];

const SETUP_STEP_PATHS: Record<SetupProgressKey, string> = {
  'device-role': paths.setup.deviceRole.getHref(),
  device: paths.setup.device.getHref(),
  company: paths.setup.company.getHref(),
  branch: paths.setup.companyBranch.getHref(),
  address: paths.setup.companyAddress.getHref(),
  user: paths.setup.user.getHref(),
};

const SETUP_STEP_REQUIREMENTS: Record<SetupStepNumber, SetupProgressKey[]> = {
  1: [],
  2: ['device-role'],
  3: ['device-role', 'device'],
  4: ['device-role', 'device', 'company'],
  5: ['device-role', 'device', 'company', 'branch'],
  6: ['device-role', 'device', 'company', 'branch', 'address'],
  7: ['device-role', 'device', 'company', 'branch', 'address', 'user'],
};

export const SETUP_STEP_DATA_KEYS: Record<
  SetupProgressKey,
  keyof Pick<
    SetupState,
    | 'deviceRole'
    | 'device'
    | 'company'
    | 'companyBranch'
    | 'companyAddress'
    | 'user'
  >
> = {
  'device-role': 'deviceRole',
  device: 'device',
  company: 'company',
  branch: 'companyBranch',
  address: 'companyAddress',
  user: 'user',
};

export type OnboardingMode = 'initial' | 'master' | 'slave' | 'completed';

export type OnboardingFlowType = 'full' | 'existing-master' | 'resume';

export type OnboardingState = {
  hasExistingMaster: boolean;
  canJoinAsSlave: boolean;
  isCurrentDeviceMaster: boolean;
  isFullyConfigured: boolean;
  firstPendingStep: SetupProgressKey | 'login' | 'complete';
  flowType: OnboardingFlowType;
  // Keep legacy properties for backward compatibility
  mode: OnboardingMode;
  nextStep: SetupProgressKey | 'login';
};

export const getOnboardingState = (
  statusData: any,
  currentDevice: any,
): OnboardingState => {
  if (!statusData || !currentDevice) {
    return {
      hasExistingMaster: false,
      canJoinAsSlave: false,
      isCurrentDeviceMaster: false,
      isFullyConfigured: false,
      firstPendingStep: 'device-role',
      flowType: 'full',
      mode: 'initial',
      nextStep: 'device-role',
    };
  }

  const isRoleConfigured = statusData.is_role_configured;
  const isDeviceConfigured = statusData.is_device_configured;
  const isCompanyConfigured = statusData.is_company_configured;
  const isBranchConfigured = statusData.is_branch_configured;
  const isAddressConfigured = statusData.is_address_configured;
  const isUserConfigured = statusData.is_user_configured;
  
  const deviceRole = currentDevice.deviceRole;
  const isActuallyNoRole = !deviceRole || deviceRole === 'standalone' || (deviceRole === 'slave' && !isDeviceConfigured);
  const masterIp = currentDevice.masterIp;

  const isCurrentDeviceMaster = deviceRole === 'master' && !!masterIp;
  const isStatusMaster = statusData.current_role === 'master';
  
  // A master is considered available when device_role === "master" && master_ip !== null
  // Also consider status API current_role === "master"
  const masterExistsOnNetwork = !!masterIp || isStatusMaster;
  
  const hasExistingMaster = isCurrentDeviceMaster || masterExistsOnNetwork;
  
  // Can join as slave if a master exists on the network and this device has no role
  const canJoinAsSlave = masterExistsOnNetwork && isActuallyNoRole;

  let firstPendingStep: SetupProgressKey | 'login' | 'complete';
  if (!isRoleConfigured || isActuallyNoRole) {
    firstPendingStep = 'device-role';
  } else if (!isDeviceConfigured) {
    firstPendingStep = 'device';
  } else if (!isCompanyConfigured) {
    firstPendingStep = 'company';
  } else if (!isBranchConfigured) {
    firstPendingStep = 'branch';
  } else if (!isAddressConfigured) {
    firstPendingStep = 'address';
  } else if (!isUserConfigured) {
    firstPendingStep = 'user';
  } else {
    firstPendingStep = 'complete';
  }

  const isFullyConfigured = firstPendingStep === 'complete';

  let flowType: OnboardingFlowType = 'full';
  
  if (canJoinAsSlave) {
    flowType = 'existing-master';
  } else if (isCurrentDeviceMaster) {
    if (isFullyConfigured) {
      flowType = 'existing-master'; // Shows "Join as Master" -> Login
    } else {
      flowType = 'resume';
    }
  } else if (!hasExistingMaster && isActuallyNoRole) {
    flowType = 'full';
  } else {
    flowType = 'resume';
  }

  // Calculate legacy mode
  let mode: OnboardingMode = 'initial';
  if (isCurrentDeviceMaster) {
    mode = isFullyConfigured ? 'completed' : 'master';
  } else if (masterExistsOnNetwork) {
    if (deviceRole === 'slave' || deviceRole === 'client') {
      mode = isFullyConfigured ? 'completed' : 'slave';
    } else {
      mode = 'slave';
    }
  } else {
    mode = 'initial';
  }

  // Special override for slave flow next steps
  let nextStep: SetupProgressKey | 'login' = firstPendingStep === 'complete' ? 'login' : firstPendingStep;
  
  if (mode === 'slave' && !isFullyConfigured) {
    if (deviceRole !== 'slave' && deviceRole !== 'client') {
      nextStep = 'device-role'; // Needs to click 'Join as Slave'
    } else if (!isDeviceConfigured) {
      nextStep = 'login'; // Go straight to login for slaves
    } else {
      nextStep = 'login';
    }
  }

  if (mode === 'completed') {
    nextStep = 'login';
  }

  return {
    hasExistingMaster,
    canJoinAsSlave,
    isCurrentDeviceMaster,
    isFullyConfigured,
    firstPendingStep,
    flowType,
    mode,
    nextStep,
  };
};

type SetupState = {
  loggedIn?: boolean;
  email?: string;
  role?: DeviceRole;
  deviceRole?: { roleSelected: boolean };
  company?: CompanyRegistration;
  companyBranch?: CompanyBranchRegistration;
  companyAddress?: CompanyAddressRegistration;
  device?: DeviceRegistration;
  user?: UserRegistration;
};

/** Session-only progress — typing a URL in a new tab cannot reuse old wizard state. */
export const readSetupProgress = (): SetupProgress => {
  try {
    const raw = sessionStorage.getItem(SETUP_PROGRESS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as SetupProgress;
  } catch {
    return {};
  }
};

const writeSetupProgress = (progress: SetupProgress) => {
  sessionStorage.setItem(SETUP_PROGRESS_KEY, JSON.stringify(progress));
};

/** First setup step the user must complete before accessing `targetStep`. */
export const getSetupStepRedirect = (
  targetStep: SetupStepNumber,
  statusData: any,
  currentDevice: any,
  progress: SetupProgress = readSetupProgress(),
): string | null => {
  // Setup routing no longer depends on the deprecated /status endpoint.
  // When API state is unavailable, derive the pending step from local wizard progress.
  if (!statusData || !currentDevice) {
    const orderedSteps: SetupProgressKey[] = [
      'device-role',
      'device',
      'company',
      'branch',
      'address',
      'user',
    ];
    const firstPendingStep = orderedSteps.find((key) => !progress[key]);
    const pendingStepNum = firstPendingStep
      ? orderedSteps.indexOf(firstPendingStep) + 1
      : 7;

    if (targetStep > pendingStepNum) {
      if (pendingStepNum >= 7) return paths.setup.login.getHref();
      return SETUP_STEP_PATHS[firstPendingStep as SetupProgressKey];
    }
    return null;
  }

  const { mode, flowType, isFullyConfigured, firstPendingStep } = getOnboardingState(statusData, currentDevice);

  // Map steps to numbers to determine order
  const stepMapping: Record<SetupProgressKey | 'login' | 'complete', number> = {
    'device-role': 1,
    'device': 2,
    'company': 3,
    'branch': 4,
    'address': 5,
    'user': 6,
    'login': 7,
    'complete': 8
  };

  const pendingStepNum = stepMapping[firstPendingStep] || 1;

  // If the flow is already completed, they should only access the login step.
  if (isFullyConfigured && targetStep !== 7) {
    return paths.setup.login.getHref();
  }

  // Prevent users from accessing invalid steps for slave flow (company, address, branch, user)
  if (flowType === 'existing-master') {
    if (targetStep > 2 && targetStep < 7) {
      return firstPendingStep === 'complete' ? paths.setup.login.getHref() : (SETUP_STEP_PATHS[firstPendingStep as SetupProgressKey] || paths.setup.login.getHref());
    }
  }

  // If the user tries to access a step beyond what they are allowed
  if (targetStep > pendingStepNum) {
    if (firstPendingStep === 'login' || firstPendingStep === 'complete') return paths.setup.login.getHref();
    return SETUP_STEP_PATHS[firstPendingStep as SetupProgressKey];
  }

  // Also prevent users from going backwards if the backend says they're already past it,
  // but only if flowType is 'resume' or 'existing-master' and the step is fully complete in backend.
  // Actually, usually users can go back. The prompt says "Never restart onboarding from the beginning when backend configuration already exists. Always derive the correct flow and first step...". 
  // If they land on `/setup/device-role` (step 1) but pending is `company` (step 3), we should redirect them to `company`.
  // Wait, if we redirect them to `company` whenever `targetStep < pendingStepNum`, they can never go back to edit `device-role`!
  // But the prompt says "Do not make the user repeat... Navigate/show Address -> Branch -> Login".
  // Let's strictly redirect to firstPendingStep if they try to go to an earlier step, EXCEPT if they are explicitly clicking a navigation link.
  // Wait, the guard runs on every render. If we block backwards navigation, they can't go back.
  // Let's just follow the prompt: "When onboarding starts, do not always navigate to the first step. First resolve the onboarding state. Then navigate to the correct step."
  // Typically, this is handled by the root `/setup` route which redirects to `firstPendingStep`.
  // Let's only enforce `targetStep > pendingStepNum`. 

  return null;
};

/** Mark a step complete and clear any later step data/progress. */
export const completeSetupStep = (
  step: SetupProgressKey,
  patch: Partial<SetupState> = {},
) => {
  const current = readSetupState();
  const stepIndex = SETUP_STEP_ORDER.indexOf(step);
  const progress: SetupProgress = {};

  for (let i = 0; i <= stepIndex; i++) {
    progress[SETUP_STEP_ORDER[i]] = true;
  }

  const next: SetupState = {
    ...current,
    ...patch,
  };

  // We intentionally do not delete subsequent step data here anymore.
  // This preserves the user's input if they go back to a previous step
  // and then navigate forward again.

  localStorage.setItem(SETUP_STORAGE_KEY, JSON.stringify(next));
  writeSetupProgress(progress);
  return next;
};

export const readSetupState = (): SetupState => {
  try {
    const raw = localStorage.getItem(SETUP_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as SetupState & { progress?: SetupProgress };
    // Legacy progress lived in localStorage — guards now use sessionStorage only.
    delete parsed.progress;
    return parsed;
  } catch {
    return {};
  }
};

export const writeSetupState = (patch: Partial<SetupState>) => {
  const next = { ...readSetupState(), ...patch };
  localStorage.setItem(SETUP_STORAGE_KEY, JSON.stringify(next));
  return next;
};

export const clearSetupState = () => {
  localStorage.removeItem(SETUP_STORAGE_KEY);
  sessionStorage.removeItem(SETUP_PROGRESS_KEY);
};

export const syncSetupStateFromApi = (apiStatus: any) => {
  const current = readSetupState();
  const progress = readSetupProgress();

  if (apiStatus.is_role_configured) {
    current.deviceRole = { roleSelected: true };
    progress['device-role'] = true;
    if (apiStatus.current_role) {
      current.device = {
        ...current.device,
        deviceRole: apiStatus.current_role as any,
      } as any;
    }
  }
  if (apiStatus.is_device_configured) {
    current.device = {
      ...current.device,
      deviceId: current.device?.deviceId && current.device.deviceId !== 'synced-from-api'
        ? current.device.deviceId
        : apiStatus.device_id || 'synced-from-api',
    } as any;
    progress['device'] = true;
  }
  if (apiStatus.is_company_configured) {
    current.company = {
      ...current.company,
      companyId: current.company?.companyId && current.company.companyId !== 'synced-from-api'
        ? current.company.companyId
        : apiStatus.company_id || 'synced-from-api',
    } as any;
    progress['company'] = true;
  }
  if (apiStatus.is_branch_configured) {
    current.companyBranch = {
      ...current.companyBranch,
      branchId: current.companyBranch?.branchId && current.companyBranch.branchId !== 'synced-from-api'
        ? current.companyBranch.branchId
        : apiStatus.branch_id || 'synced-from-api',
    } as any;
    progress['branch'] = true;
  }
  if (apiStatus.is_address_configured) {
    current.companyAddress = {
      ...current.companyAddress,
      addressId: current.companyAddress?.addressId && current.companyAddress.addressId !== 'synced-from-api'
        ? current.companyAddress.addressId
        : apiStatus.address_id || 'synced-from-api',
    } as any;
    progress['address'] = true;
  }
  if (apiStatus.is_user_configured) {
    current.user = {
      ...current.user,
      userId: current.user?.userId && current.user.userId !== 'synced-from-api'
        ? current.user.userId
        : apiStatus.user_id || 'synced-from-api',
    } as any;
    progress['user'] = true;
  }

  localStorage.setItem(SETUP_STORAGE_KEY, JSON.stringify(current));
  writeSetupProgress(progress);
  return current;
};
