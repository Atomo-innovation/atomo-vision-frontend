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

export type OnboardingState = {
  mode: OnboardingMode;
  nextStep: SetupProgressKey | 'login';
};

export const getOnboardingState = (
  statusData: any,
  currentDevice: any,
): OnboardingState => {
  if (!statusData || !currentDevice) {
    return { mode: 'initial', nextStep: 'device-role' };
  }

  const isRoleConfigured = statusData.is_role_configured;
  const isDeviceConfigured = statusData.is_device_configured;
  const isCompanyConfigured = statusData.is_company_configured;
  const isBranchConfigured = statusData.is_branch_configured;
  const isAddressConfigured = statusData.is_address_configured;
  const isUserConfigured = statusData.is_user_configured;
  
  const deviceRole = currentDevice.deviceRole;
  const masterIp = currentDevice.masterIp;

  let mode: OnboardingMode = 'initial';

  if (deviceRole === 'master') {
    if (
      isRoleConfigured &&
      isDeviceConfigured &&
      isCompanyConfigured &&
      isBranchConfigured &&
      isAddressConfigured &&
      isUserConfigured
    ) {
      mode = 'completed';
    } else {
      mode = 'master';
    }
  } else {
    // deviceRole !== 'master'
    if (masterIp) {
      if (deviceRole === 'slave' || deviceRole === 'client') {
        if (isRoleConfigured && isDeviceConfigured) {
          mode = 'completed';
        } else {
          mode = 'slave';
        }
      } else {
        // standalone but master_ip exists -> Master already registered
        mode = 'slave';
      }
    } else {
      // standalone, no master_ip
      mode = 'initial';
    }
  }

  // Determine next step based on API status
  let nextStep: SetupProgressKey | 'login' = 'login';
  
  if (mode === 'initial') {
    nextStep = 'device-role';
  } else if (mode === 'slave') {
    if (deviceRole !== 'slave' && deviceRole !== 'client') {
      nextStep = 'device-role'; // Still needs to click 'Join as Slave'
    } else if (!isDeviceConfigured) {
      nextStep = 'device';
    } else {
      nextStep = 'login';
    }
  } else if (mode === 'master') {
    if (!isRoleConfigured) nextStep = 'device-role';
    else if (!isDeviceConfigured) nextStep = 'device';
    else if (!isCompanyConfigured) nextStep = 'company';
    else if (!isBranchConfigured) nextStep = 'branch';
    else if (!isAddressConfigured) nextStep = 'address';
    else if (!isUserConfigured) nextStep = 'user';
  } else if (mode === 'completed') {
    nextStep = 'login';
  }

  return { mode, nextStep };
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
): string | null => {
  const { mode, nextStep } = getOnboardingState(statusData, currentDevice);

  // Map steps to numbers to determine order
  const stepMapping: Record<SetupProgressKey | 'login', number> = {
    'device-role': 1,
    'device': 2,
    'company': 3,
    'branch': 4,
    'address': 5,
    'user': 6,
    'login': 7
  };

  const nextStepNum = stepMapping[nextStep];

  // If the flow is already completed, they should only access the login step.
  if (mode === 'completed' && targetStep !== 7) {
    return paths.setup.login.getHref();
  }

  // If the user tries to access a step beyond what they are allowed
  if (targetStep > nextStepNum) {
    if (nextStep === 'login') return paths.setup.login.getHref();
    return SETUP_STEP_PATHS[nextStep];
  }

  // Prevent users from accessing invalid steps (e.g. slave accessing company)
  const isShortFlow = mode === 'slave';
  if (isShortFlow && targetStep > 2 && targetStep < 7) {
    return paths.setup.login.getHref();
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
    current.device = { ...current.device, deviceId: 'synced-from-api' } as any;
    progress['device'] = true;
  }
  if (apiStatus.is_company_configured) {
    current.company = {
      ...current.company,
      companyId: 'synced-from-api',
    } as any;
    progress['company'] = true;
  }
  if (apiStatus.is_branch_configured) {
    current.companyBranch = {
      ...current.companyBranch,
      branchId: 'synced-from-api',
    } as any;
    progress['branch'] = true;
  }
  if (apiStatus.is_address_configured) {
    current.companyAddress = {
      ...current.companyAddress,
      addressId: 'synced-from-api',
    } as any;
    progress['address'] = true;
  }
  if (apiStatus.is_user_configured) {
    current.user = { ...current.user, userId: 'synced-from-api' } as any;
    progress['user'] = true;
  }

  localStorage.setItem(SETUP_STORAGE_KEY, JSON.stringify(current));
  writeSetupProgress(progress);
  return current;
};
