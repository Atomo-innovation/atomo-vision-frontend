import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getAddress, updateAddress, deleteAddress } from '@/services/addresses.service';
import { queryKeys } from '@/services/query-keys';

export const useAddress = (addressId: string) =>
  useQuery({
    queryKey: queryKeys.addresses.detail(addressId),
    queryFn: () => getAddress(addressId),
    enabled: Boolean(addressId),
    staleTime: 1000 * 60 * 5, // Cache for 5 minutes
  });

export const useUpdateAddress = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateAddress,
    onSuccess: (data, vars) => {
      if (data) {
        queryClient.setQueryData(queryKeys.addresses.detail(vars.addressId), data);
      }
      void queryClient.invalidateQueries({
        queryKey: queryKeys.addresses.detail(vars.addressId),
      });
    },
  });
};

export const useDeleteAddress = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteAddress,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.addresses.all });
    },
  });
};

