import { useMutation, useQueryClient } from '@tanstack/react-query';

import { type CameraModelAssignment } from '@/features/cameras/adopted/api/get-camera-model-assignments';
import { api } from '@/lib/api-client';
import { type MutationConfig } from '@/lib/react-query';

export const deleteCameraModelAssignment = async (
  assignmentId: string,
): Promise<void> => {
  return api.delete(`/v1/model-assignments/${assignmentId}`);
};

type UseDeleteCameraModelAssignmentOptions = {
  cameraId: string;
  config?: MutationConfig<typeof deleteCameraModelAssignment>;
};

export const useDeleteCameraModelAssignment = ({
  cameraId,
  config,
}: UseDeleteCameraModelAssignmentOptions) => {
  const queryClient = useQueryClient();

  return useMutation({
    onMutate: async (deletedAssignmentId) => {
      await queryClient.cancelQueries({
        queryKey: ['camera-model-assignments', cameraId],
      });

      const previousAssignments = queryClient.getQueryData<
        CameraModelAssignment[]
      >(['camera-model-assignments', cameraId]);

      if (previousAssignments) {
        queryClient.setQueryData(
          ['camera-model-assignments', cameraId],
          previousAssignments.filter(
            (a: CameraModelAssignment) =>
              a.camera_model_assign_id !== deletedAssignmentId,
          ),
        );
      }

      return { previousAssignments };
    },
    onError: (_, __, context: any) => {
      if (context?.previousAssignments) {
        queryClient.setQueryData(
          ['camera-model-assignments', cameraId],
          context.previousAssignments,
        );
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['camera-model-assignments', cameraId],
      });
    },
    ...config,
    mutationFn: deleteCameraModelAssignment,
  });
};
