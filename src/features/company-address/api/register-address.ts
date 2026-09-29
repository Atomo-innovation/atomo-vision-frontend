/**
 * Address registration API — POST /addresses
 *
 * Needs branchId from the branch step → returns AddressDTO (address_id).
 */

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MutationConfig } from '@/lib/react-query';
import { registerAddress, RegisterAddressInput } from '@/services/addresses.service';
import { queryKeys } from '@/services/query-keys';

type UseRegisterAddressOptions = {
  mutationConfig?: MutationConfig<typeof registerAddress>;
};

export const useRegisterAddress = ({
  mutationConfig,
}: UseRegisterAddressOptions = {}) => {
  const queryClient = useQueryClient();
  return useMutation({
    ...mutationConfig,
    mutationFn: registerAddress,
    onSuccess: (...args) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.addresses.all });
      mutationConfig?.onSuccess?.(...args);
    },
  });
};
