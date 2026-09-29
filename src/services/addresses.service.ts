import { request } from './http.utils';
import { API_URLS, resolveApiUrl } from './api.config';
import { CompanyAddress } from '@/types/api';

export type RegisterAddressInput = {
  branchId: string;
  countryId: string;
  stateId: string;
  city: string;
  area: string;
  locality?: string;
  landmark?: string;
  street?: string;
  postalCode: string;
  latitude?: string | number;
  longitude?: string | number;
};

const toOptionalFloat = (value?: string | number): number | null => {
  if (value === undefined || value === null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const toAddressCreatePayload = (data: RegisterAddressInput) => ({
  branch_id: data.branchId,
  country_id: data.countryId,
  state_id: data.stateId,
  city: data.city,
  area: data.area,
  locality: data.locality,
  landmark: data.landmark,
  street: data.street,
  postal_code: data.postalCode,
  latitude: toOptionalFloat(data.latitude),
  longitude: toOptionalFloat(data.longitude),
});

export const registerAddress = async (
  data: RegisterAddressInput,
): Promise<CompanyAddress> => {
  const url = resolveApiUrl(API_URLS.addresses.register.url);
  
  const address = await request<CompanyAddress>(url, {
    method: API_URLS.addresses.register.method,
    data: toAddressCreatePayload(data),
  });

  if (!address.address_id) {
    throw new Error('Address registration failed');
  }

  return address;
};

export const getAddress = async (id: string): Promise<CompanyAddress> => {
  const url = resolveApiUrl(API_URLS.addresses.get.url, { id });
  
  return await request<CompanyAddress>(url, {
    method: API_URLS.addresses.get.method,
  });
};

export const getAddressByBranch = async (branchId: string): Promise<CompanyAddress | null> => {
  try {
    const url = resolveApiUrl(API_URLS.addresses.getByBranch.url, { branchId });
    // The backend might return { code, data } which request() handles generically if unwrapped by interceptor.
    // If the interceptor unwraps it, we get CompanyAddress directly. If it's a 404, we catch it.
    const res = await request<any>(url, {
      method: API_URLS.addresses.getByBranch.method,
    });
    return res?.data || res;
  } catch (error: any) {
    if (error?.response?.status === 404) return null;
    throw error;
  }
};

export const updateAddress = async ({ addressId, data }: { addressId: string, data: Partial<ReturnType<typeof toAddressCreatePayload>> }): Promise<CompanyAddress> => {
  return await request<CompanyAddress>(`/addresses/${addressId}`, {
    method: 'PATCH',
    data,
  });
};

export const deleteAddress = async (addressId: string): Promise<void> => {
  return await request<void>(`/addresses/${addressId}`, {
    method: 'DELETE',
  });
};
