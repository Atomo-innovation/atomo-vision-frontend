import { request } from './http.utils';
import { API_URLS, resolveApiUrl } from './api.config';
import { CompanyBranch } from '@/types/api';

export type RegisterBranchInput = {
  companyId: string;
  branchName: string;
  branchContactPersonName: string;
  branchContactPersonEmail: string;
  branchContactPersonPhone: string;
  branchContactPersonDesignation: string;
  deviceId?: string;
};

const toBranchCreatePayload = (data: RegisterBranchInput) => ({
  branch_name: data.branchName,
  company_id: data.companyId,
  branch_contact_person_name: data.branchContactPersonName,
  branch_contact_person_email: data.branchContactPersonEmail,
  branch_contact_person_mobile_no: data.branchContactPersonPhone,
  branch_contact_person_designation: data.branchContactPersonDesignation,
  device_id: data.deviceId,
});

export const registerBranch = async (
  data: RegisterBranchInput,
): Promise<CompanyBranch> => {
  const url = resolveApiUrl(API_URLS.branches.register.url, { companyId: data.companyId });
  
  const branch = await request<CompanyBranch>(url, {
    method: API_URLS.branches.register.method,
    data: toBranchCreatePayload(data),
  });

  if (!branch.branch_id) {
    throw new Error('Branch registration failed');
  }

  return branch;
};

export const getBranch = async (id: string): Promise<CompanyBranch> => {
  const url = resolveApiUrl(API_URLS.branches.get.url, { id });
  
  return await request<CompanyBranch>(url, {
    method: API_URLS.branches.get.method,
  });
};

export const getBranches = async (companyId: string): Promise<CompanyBranch[]> => {
  return await request<CompanyBranch[]>(`/companies/${companyId}/branches`, {
    method: 'GET',
  });
};

export type UpdateBranchInput = {
  branchId: string;
  data: Partial<Omit<ReturnType<typeof toBranchCreatePayload>, 'company_id'>>;
};

export const updateBranch = async ({ branchId, data }: UpdateBranchInput): Promise<CompanyBranch> => {
  return await request<CompanyBranch>(`/branches/${branchId}`, {
    method: 'PATCH',
    data,
  });
};

export const deleteBranch = async (branchId: string): Promise<void> => {
  return await request<void>(`/branches/${branchId}`, {
    method: 'DELETE',
  });
};
