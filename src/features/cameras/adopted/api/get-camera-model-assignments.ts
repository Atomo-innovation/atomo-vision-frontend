import { useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api-client';
import { type QueryConfig } from '@/lib/react-query';

export type CameraModelAssignment = {
  camera_model_assign_id: string;
  camera_id: string;
  model_id: string;
  company_device_id: string;
  assigned_by: string | null;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
};

export const getCameraModelAssignments = async (
  cameraId: string,
): Promise<CameraModelAssignment[]> => {
  return api.get(`/v1/cameras/${cameraId}/model-assignments`);
};

type QueryFnType = typeof getCameraModelAssignments;

type UseCameraModelAssignmentsOptions = {
  cameraId: string;
  config?: QueryConfig<QueryFnType>;
};

export const useCameraModelAssignments = ({
  cameraId,
  config,
}: UseCameraModelAssignmentsOptions) => {
  return useQuery({
    queryKey: ['camera-model-assignments', cameraId],
    queryFn: () => getCameraModelAssignments(cameraId),
    ...config,
  });
};
