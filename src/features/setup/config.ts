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
  currentDevice: any,
): OnboardingState => {
  if (!currentDevice) {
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

  const masterIp = currentDevice.masterIp ? String(currentDevice.masterIp).trim() : null;
  const localIp = currentDevice.ip ? String(currentDevice.ip).trim() : null;
  const hasMasterIp = !!masterIp;

  // 1. IP Comparison (Master / Slave logic)
  // local_info.ip === master_ip -> SAME IP -> MASTER
  // local_info.ip !== master_ip -> DIFFERENT IP -> SLAVE candidate
  const isSameIp = hasMasterIp && !!localIp && localIp === masterIp;
  const isDeviceRoleMaster = currentDevice.deviceRole === 'master';
  
  const isCurrentDeviceMaster = hasMasterIp ? isSameIp : isDeviceRoleMaster;

  const deviceId = currentDevice.id;
  const companyId = currentDevice.companyId;
  const branchId = currentDevice.branchId;
  const addressId = currentDevice.addressId;
  const userId = currentDevice.userId;
  const deviceRole = currentDevice.deviceRole;

  // 2. Master completion condition:
  // All six required values must be present: master_ip, device_id, company_id, branch_id, address_id, user_id
  const isMasterFullyConfigured =
    hasMasterIp &&
    !!deviceId &&
    !!companyId &&
    !!branchId &&
    !!addressId &&
    !!userId;

  let isFullyConfigured = false;
  let canJoinAsSlave = false;
  let firstPendingStep: SetupProgressKey | 'login' | 'complete' = 'device-role';

  if (hasMasterIp) {
    if (isCurrentDeviceMaster) {
      // SAME IP → MASTER
      if (isMasterFullyConfigured) {
        isFullyConfigured = true;
        firstPendingStep = 'complete';
      } else {
        isFullyConfigured = false;
        // Resume missing onboarding step in sequence
        if (!deviceId) {
          firstPendingStep = 'device-role';
        } else if (!companyId) {
          firstPendingStep = 'company';
        } else if (!branchId) {
          firstPendingStep = 'branch';
        } else if (!addressId) {
          firstPendingStep = 'address';
        } else if (!userId) {
          firstPendingStep = 'user';
        } else {
          firstPendingStep = 'complete';
          isFullyConfigured = true;
        }
      }
    } else {
      // DIFFERENT IP → SLAVE
      const isSlaveRegistered =
        !!deviceId &&
        (deviceRole === 'slave' ||
          currentDevice.configurationState === 'slave_ready' ||
          currentDevice.isOnboarded);

      if (isSlaveRegistered) {
        isFullyConfigured = true;
        firstPendingStep = 'complete';
      } else {
        isFullyConfigured = false;
        canJoinAsSlave = true;
        firstPendingStep = 'device-role';
      }
    }
  } else {
    // NO master_ip present
    if (isDeviceRoleMaster) {
      if (isMasterFullyConfigured) {
        isFullyConfigured = true;
        firstPendingStep = 'complete';
      } else {
        if (!deviceId) {
          firstPendingStep = 'device-role';
        } else if (!companyId) {
          firstPendingStep = 'company';
        } else if (!branchId) {
          firstPendingStep = 'branch';
        } else if (!addressId) {
          firstPendingStep = 'address';
        } else if (!userId) {
          firstPendingStep = 'user';
        } else {
          firstPendingStep = 'complete';
          isFullyConfigured = true;
        }
      }
    } else {
      firstPendingStep = 'device-role';
    }
  }

  const hasExistingMaster = hasMasterIp || isDeviceRoleMaster;

  let flowType: OnboardingFlowType = 'full';
  if (canJoinAsSlave) {
    flowType = 'existing-master';
  } else if (isCurrentDeviceMaster) {
    flowType = isFullyConfigured ? 'existing-master' : 'resume';
  } else if (!hasExistingMaster) {
    flowType = 'full';
  } else {
    flowType = 'resume';
  }

  let mode: OnboardingMode = 'initial';
  if (isCurrentDeviceMaster) {
    mode = isFullyConfigured ? 'completed' : 'master';
  } else if (hasMasterIp) {
    mode = isFullyConfigured ? 'completed' : 'slave';
  } else {
    mode = 'initial';
  }

  const nextStep: SetupProgressKey | 'login' =
    firstPendingStep === 'complete' ? 'login' : (firstPendingStep as SetupProgressKey);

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
  currentDevice: any,
  progress: SetupProgress = readSetupProgress(),
): string | null => {
<<<<<<< HEAD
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
=======
  const { isFullyConfigured, firstPendingStep, canJoinAsSlave } =
    getOnboardingState(currentDevice);
>>>>>>> 30fc5b2e92dee625f7f6bca7849125d47a94bad8

  // If fully configured (Master with all 6 required values, or registered Slave), ONLY allow login (step 7)
  if (isFullyConfigured) {
    if (targetStep !== 7) {
      return paths.setup.login.getHref();
    }
    return null;
  }

  // If candidate Slave, block Master onboarding steps (3..6) and keep on device-role (step 1)
  if (canJoinAsSlave) {
    if (targetStep !== 1) {
      return paths.setup.deviceRole.getHref();
    }
    return null;
  }

  // Map pending step keys to step numbers
  const stepMapping: Record<SetupProgressKey | 'login' | 'complete', number> = {
    'device-role': 1,
    device: 2,
    company: 3,
    branch: 4,
    address: 5,
    user: 6,
    login: 7,
    complete: 7,
  };

  const pendingStepNum = stepMapping[firstPendingStep] || 1;

  // Prevent accessing steps beyond the first pending required step
  if (targetStep > pendingStepNum) {
    if (firstPendingStep === 'login' || firstPendingStep === 'complete') {
      return paths.setup.login.getHref();
    }
    return SETUP_STEP_PATHS[firstPendingStep as SetupProgressKey] || paths.setup.deviceRole.getHref();
  }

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

export const syncSetupStateFromApi = (currentDevice: any) => {
  const current = readSetupState();
  const progress = readSetupProgress();

  const isRoleConfigured = currentDevice.configurationState !== 'unconfigured' && currentDevice.deviceRole !== null;

  if (isRoleConfigured) {
    current.deviceRole = { roleSelected: true };
    progress['device-role'] = true;
    if (currentDevice.deviceRole) {
      current.device = {
        ...current.device,
        deviceRole: currentDevice.deviceRole as any,
      } as any;
    }
  }
  if (currentDevice.id) {
    current.device = {
      ...current.device,
      deviceId: current.device?.deviceId && current.device.deviceId !== 'synced-from-api'
        ? current.device.deviceId
        : currentDevice.id || 'synced-from-api',
    } as any;
    progress['device'] = true;
  }
  if (currentDevice.companyId) {
    current.company = {
      ...current.company,
      companyId: current.company?.companyId && current.company.companyId !== 'synced-from-api'
        ? current.company.companyId
        : currentDevice.companyId || 'synced-from-api',
    } as any;
    progress['company'] = true;
  }
  if (currentDevice.branchId) {
    current.companyBranch = {
      ...current.companyBranch,
      branchId: current.companyBranch?.branchId && current.companyBranch.branchId !== 'synced-from-api'
        ? current.companyBranch.branchId
        : currentDevice.branchId || 'synced-from-api',
    } as any;
    progress['branch'] = true;
  }
  if (currentDevice.addressId) {
    current.companyAddress = {
      ...current.companyAddress,
      addressId: current.companyAddress?.addressId && current.companyAddress.addressId !== 'synced-from-api'
        ? current.companyAddress.addressId
        : currentDevice.addressId || 'synced-from-api',
    } as any;
    progress['address'] = true;
  }
  if (currentDevice.userId) {
    current.user = {
      ...current.user,
      userId: current.user?.userId && current.user.userId !== 'synced-from-api'
        ? current.user.userId
        : currentDevice.userId || 'synced-from-api',
    } as any;
    progress['user'] = true;
  }

  localStorage.setItem(SETUP_STORAGE_KEY, JSON.stringify(current));
  writeSetupProgress(progress);
  return current;
};
