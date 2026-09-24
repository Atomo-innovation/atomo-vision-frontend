/**
 * Assign detection models to a camera after creation.
 *
 * Uses POST /v1/cameras/{camera_id}/model-assignments
 * Backend schema: { model_id: UUID, company_device_id: UUID }
 */

import { api } from '@/lib/api-client';

type CameraModelAssignmentPayload = {
  model_id: string;
  company_device_id: string;
};

type CameraModelAssignmentResponse = {
  camera_model_assign_id: string;
  camera_id: string;
  model_id: string;
  company_device_id: string;
  assigned_by: string | null;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
};

/** Assign a single model to a camera. */
export const assignModelToCamera = async (
  cameraId: string,
  modelId: string,
  companyDeviceId: string,
): Promise<CameraModelAssignmentResponse> => {
  return api.post<CameraModelAssignmentPayload, CameraModelAssignmentResponse>(
    `/v1/cameras/${cameraId}/model-assignments`,
    { model_id: modelId, company_device_id: companyDeviceId },
  );
};

type AssignModelsResult = {
  succeeded: string[];
  failed: { modelId: string; error: string }[];
};

/**
 * Assign multiple models to a camera.
 * Calls the endpoint once per model. Returns a summary of successes and failures.
 */
export const assignModelsToCamera = async (
  cameraId: string,
  modelIds: string[],
  companyDeviceId: string,
): Promise<AssignModelsResult> => {
  const result: AssignModelsResult = { succeeded: [], failed: [] };

  const settled = await Promise.allSettled(
    modelIds.map((modelId) =>
      assignModelToCamera(cameraId, modelId, companyDeviceId),
    ),
  );

  settled.forEach((outcome, index) => {
    const modelId = modelIds[index];
    if (outcome.status === 'fulfilled') {
      result.succeeded.push(modelId);
    } else {
      result.failed.push({
        modelId,
        error:
          (outcome.reason as any)?.response?.data?.detail ||
          (outcome.reason instanceof Error
            ? outcome.reason.message
            : 'Unknown error'),
      });
    }
  });

  return result;
};
