/**
 * Branch registration API — POST /companies/{company_id}/branches
 *
 * Needs companyId from the company step → returns CompanyBranchDTO (branch_id).
 */

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MutationConfig } from '@/lib/react-query';
import { registerBranch, RegisterBranchInput } from '@/services/branches.service';
import { queryKeys } from '@/services/query-keys';

type UseRegisterBranchOptions = {
  mutationConfig?: MutationConfig<typeof registerBranch>;
};

export const useRegisterBranch = ({
  mutationConfig,
}: UseRegisterBranchOptions = {}) => {
  const queryClient = useQueryClient();
  return useMutation({
    ...mutationConfig,
    mutationFn: registerBranch,
    onSuccess: (...args) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.branches.all });
      mutationConfig?.onSuccess?.(...args);
    },
  });
};
