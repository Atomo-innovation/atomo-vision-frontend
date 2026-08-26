import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useNotifications } from '@/components/ui/notifications';
import { api } from '@/lib/api-client';

export const removeDevice = (dns: string): Promise<any> => {
  // Pass the dns in the body, as the backend expects it: @router.post("/remove") with dns: str = Body(...)
  return api.post('/v1/device-role/devices/remove', dns, {
    headers: {
      'Content-Type': 'application/json',
    },
  });
};

export const useRemoveDevice = () => {
  const queryClient = useQueryClient();
  const { addNotification } = useNotifications();

  return useMutation({
    mutationFn: removeDevice,
    onSuccess: () => {
      addNotification({
        type: 'success',
        title: 'Device Removed',
        message: 'The device has been successfully removed.',
      });
      queryClient.invalidateQueries({ queryKey: ['device-registry'] });
    },
    onError: () => {
      addNotification({
        type: 'error',
        title: 'Error',
        message: 'Failed to remove the device.',
      });
    },
  });
};
