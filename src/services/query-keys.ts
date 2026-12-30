export const queryKeys = {
  auth: {
    user: ['auth-user'] as const,
  },
  setup: {
    status: ['setup-status'] as const,
  },
  company: {
    all: ['company'] as const,
    detail: (id: string) => [...queryKeys.company.all, 'detail', id] as const,
  },
  devices: {
    all: ['devices'] as const,
    current: () => [...queryKeys.devices.all, 'current'] as const,
  },
  branches: {
    all: ['branches'] as const,
    detail: (id: string) => [...queryKeys.branches.all, 'detail', id] as const,
  },
  addresses: {
    all: ['addresses'] as const,
    detail: (id: string) => [...queryKeys.addresses.all, 'detail', id] as const,
    byBranch: (branchId: string) =>
      [...queryKeys.addresses.all, 'by-branch', branchId] as const,
  },
  alertRules: {
    all: ['alert-rules'] as const,
    lists: () => [...queryKeys.alertRules.all, 'list'] as const,
    list: (filters: Record<string, unknown>) =>
      [...queryKeys.alertRules.lists(), filters] as const,
    detail: (id: string) =>
      [...queryKeys.alertRules.all, 'detail', id] as const,
  },
  mediaServers: {
    all: ['media-servers'] as const,
    detail: (id: string) => [...queryKeys.mediaServers.all, id] as const,
  },
  zones: {
    all: ['zones'] as const,
    byBranch: (companyId: string, branchId: string) =>
      ['zones', companyId, branchId] as const,
  },
  demoVideos: {
    all: ['demo-videos'] as const,
    list: (filters: Record<string, unknown> = {}) =>
      ['demo-videos', 'list', filters] as const,
    categories: (includeInactive = false) =>
      ['demo-videos', 'categories', { includeInactive }] as const,
    detail: (id: string) => ['demo-videos', 'detail', id] as const,
  },
};
