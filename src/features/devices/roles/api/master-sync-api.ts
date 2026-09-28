import { queryOptions, useQuery } from '@tanstack/react-query';
import axios from 'axios';

import { Company, CompanyBranch } from '@/types/api';

const getMasterBaseUrl = (ip: string) => `http://${ip}:8000/api/v1`;

export const getMasterConfig = async (ip: string, deviceName: string) => {
  const res = await axios.get(`${getMasterBaseUrl(ip)}/devices/by-name/${deviceName}/config`);
  return res.data;
};

export const getMasterCompany = async (ip: string, companyId: string) => {
  const res = await axios.get(`${getMasterBaseUrl(ip)}/companies/${companyId}`);
  return (res.data?.data || res.data) as Company;
};

export const getMasterBranch = async (ip: string, branchId: string) => {
  const res = await axios.get(`${getMasterBaseUrl(ip)}/branches/${branchId}`);
  return (res.data?.data || res.data) as CompanyBranch;
};

export const getMasterAddress = async (ip: string, branchId: string) => {
  const res = await axios.get(`${getMasterBaseUrl(ip)}/addresses/by-branch/${branchId}`);
  return (res.data?.data || res.data) as any;
};

export const useMasterConfig = (ip?: string | null, deviceName?: string | null, enabled?: boolean) =>
  useQuery({
    queryKey: ['master-config', ip, deviceName],
    queryFn: () => getMasterConfig(ip!, deviceName!),
    enabled: Boolean(enabled && ip && deviceName),
  });

export const useMasterCompany = (ip?: string | null, companyId?: string | null, enabled?: boolean) =>
  useQuery({
    queryKey: ['exact-master-company', ip, companyId],
    queryFn: () => getMasterCompany(ip!, companyId!),
    enabled: Boolean(enabled && ip && companyId),
  });

export const useMasterBranch = (ip?: string | null, branchId?: string | null, enabled?: boolean) =>
  useQuery({
    queryKey: ['exact-master-branch', ip, branchId],
    queryFn: () => getMasterBranch(ip!, branchId!),
    enabled: Boolean(enabled && ip && branchId),
  });

export const useMasterAddress = (ip?: string | null, branchId?: string | null, enabled?: boolean) =>
  useQuery({
    queryKey: ['master-address', ip, branchId],
    queryFn: () => getMasterAddress(ip!, branchId!),
    enabled: Boolean(enabled && ip && branchId),
  });
