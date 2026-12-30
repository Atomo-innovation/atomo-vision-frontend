export interface ApiConfig {
  url: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  staleTime?: number;
  gcTime?: number;
}

/**
 * Replace URL parameters (e.g. {id}) with actual values
 */
export const resolveApiUrl = (
  url: string,
  params?: Record<string, string | number>,
): string => {
  if (!params) return url;
  return Object.entries(params).reduce(
    (acc, [key, value]) => acc.replace(`{${key}}`, String(value)),
    url,
  );
};

export const API_URLS = {
  auth: {
    login: { url: '/auth/login', method: 'POST' },
    register: { url: '/auth/register', method: 'POST' },
    refreshToken: { url: '/auth/refresh-token', method: 'POST' },
  },
  setup: {},
  company: {
    register: { url: '/companies', method: 'POST' },
    update: { url: '/companies/{id}', method: 'PUT' },
    get: { url: '/companies/{id}', method: 'GET' },
  },
  devices: {
    current: { url: '/devices/current', method: 'GET' },
    joinMaster: { url: '/device-role/devices/join', method: 'POST' },
  },
  users: {
    signup: { url: '/users/signup', method: 'POST' },
  },
  branches: {
    register: { url: '/companies/{companyId}/branches', method: 'POST' },
    get: { url: '/branches/{id}', method: 'GET' },
  },
  addresses: {
    register: { url: '/addresses', method: 'POST' },
    get: { url: '/addresses/{id}', method: 'GET' },
    getByBranch: { url: '/addresses/by-branch/{branchId}', method: 'GET' },
  },
  mediaServers: {
    list: { url: '/media-servers', method: 'GET' },
    create: { url: '/media-servers', method: 'POST' },
    get: { url: '/media-servers/{id}', method: 'GET' },
    update: { url: '/media-servers/{id}', method: 'PATCH' },
    delete: { url: '/media-servers/{id}', method: 'DELETE' },
  },
  zones: {
    listByBranch: {
      url: '/companies/{companyId}/branches/{branchId}/zones',
      method: 'GET',
    },
    createByBranch: {
      url: '/companies/{companyId}/branches/{branchId}/zones',
      method: 'POST',
    },
    update: {
      url: '/zones/{zoneId}',
      method: 'PATCH',
    },
    delete: {
      url: '/zones/{zoneId}',
      method: 'DELETE',
    },
  },
  demoVideos: {
    list: { url: '/demo-videos', method: 'GET' },
    categories: { url: '/demo-videos/categories', method: 'GET' },
    create: { url: '/demo-videos', method: 'POST' },
    get: { url: '/demo-videos/{id}', method: 'GET' },
    update: { url: '/demo-videos/{id}', method: 'PATCH' },
    delete: { url: '/demo-videos/{id}', method: 'DELETE' },
  },
} as const;
