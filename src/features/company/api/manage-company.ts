import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { api } from '@/lib/api-client';
import { Company, CompanyCreatePayload } from '@/types/api';

export const getCompany = async (companyId: string): Promise<Company> => {
  const company = await api.get<never, Company>(`/companies/${companyId}`);
  if (!company.company_id) throw new Error('Company not found');
  return company;
};

export const listCompanies = async (): Promise<Company[]> => {
  const response = await api.get<never, Company[]>(
    '/companies',
  );
  return response;
};

export const updateCompany = async ({
  companyId,
  data,
}: {
  companyId: string;
  data: Partial<CompanyCreatePayload>;
}): Promise<Company> => {
  return api.patch(`/companies/${companyId}`, data);
};

export const deleteCompany = async (companyId: string): Promise<void> => {
  await api.delete(`/companies/${companyId}`);
};

export const getCompanyQueryOptions = (companyId: string) =>
  queryOptions({
    queryKey: ['company', companyId],
    queryFn: () => getCompany(companyId),
    enabled: Boolean(companyId),
    staleTime: 1000 * 60 * 5, // Cache for 5 minutes
  });

export const useCompany = (companyId: string) =>
  useQuery(getCompanyQueryOptions(companyId));

export const useCompanies = () =>
  useQuery({
    queryKey: ['companies'],
    queryFn: listCompanies,
  });

export const useUpdateCompany = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateCompany,
    onSuccess: (data, vars) => {
      if (data) {
        queryClient.setQueryData(['company', vars.companyId], data);
      }
      void queryClient.invalidateQueries({
        queryKey: ['company', vars.companyId],
      });
    },
  });
};

export const useDeleteCompany = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteCompany,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['company'] });
    },
  });
};
