import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { queryKeys } from '@/services/query-keys';
import { getBranch, getBranches, updateBranch, deleteBranch } from '@/services/branches.service';

export const getBranchQueryOptions = (branchId: string) =>
  queryOptions({
    queryKey: queryKeys.branches.detail(branchId),
    queryFn: () => getBranch(branchId),
    enabled: Boolean(branchId),
    staleTime: 1000 * 60 * 5, // Cache for 5 minutes
  });

export const useBranch = (branchId: string) =>
  useQuery(getBranchQueryOptions(branchId));

export const useBranches = (companyId: string) =>
  useQuery(
    queryOptions({
      queryKey: [...queryKeys.branches.all, companyId],
      queryFn: () => getBranches(companyId),
      enabled: Boolean(companyId),
    }),
  );

export const useUpdateBranch = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateBranch,
    onSuccess: (data, vars) => {
      if (data) {
        queryClient.setQueryData(queryKeys.branches.detail(vars.branchId), data);
      }
      void queryClient.invalidateQueries({ queryKey: queryKeys.branches.all });
    },
  });
};

export const useDeleteBranch = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteBranch,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.branches.all });
    },
  });
};

