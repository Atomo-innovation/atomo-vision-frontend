/**
 * Update camera — PATCH /cameras/{id}
 */

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { parseCameraResponse } from '@/features/cameras/adopted/api/get-adopted-cameras';
import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import { api } from '@/lib/api-client';
import { MutationConfig } from '@/lib/react-query';
import { CameraDto, CameraUpdatePayload } from '@/types/api';

type UpdateCameraInput = {
  cameraId: string;
  data: CameraUpdatePayload;
};

export const updateCamera = async ({
  cameraId,
  data,
}: UpdateCameraInput): Promise<AdoptedCamera> => {
  const camera = await api.patch<CameraUpdatePayload, CameraDto>(
    `/cameras/${cameraId}`,
    data,
  );

  return parseCameraResponse(camera);
};

type UseUpdateCameraOptions = {
  mutationConfig?: MutationConfig<typeof updateCamera>;
};

export const useUpdateCamera = ({
  mutationConfig,
}: UseUpdateCameraOptions = {}) => {
  const queryClient = useQueryClient();

  return useMutation({
    ...mutationConfig,
    mutationFn: updateCamera,
    onSuccess: (...args) => {
      void queryClient.invalidateQueries({ queryKey: ['cameras'] });
      void queryClient.invalidateQueries({ queryKey: ['home'] });
      void queryClient.invalidateQueries({
        queryKey: ['devices', 'desired-jobs'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['devices', 'assignments'],
      });
      mutationConfig?.onSuccess?.(...args);
    },
  });
};
