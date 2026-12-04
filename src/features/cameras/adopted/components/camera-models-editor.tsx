import { useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useMemo } from 'react';

import { useNotifications } from '@/components/ui/notifications';
import { assignModelToCamera } from '@/features/cameras/add/api/assign-models-to-camera';
import { useDeleteCameraModelAssignment } from '@/features/cameras/adopted/api/delete-camera-model-assignment';
import { useCameraModelAssignments } from '@/features/cameras/adopted/api/get-camera-model-assignments';
import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import { useModels } from '@/features/models/api/get-models';
import { getModelIcon } from '@/features/models/utils/icons';

type CameraModelsEditorProps = {
  camera: AdoptedCamera;
};

export const CameraModelsEditor = ({ camera }: CameraModelsEditorProps) => {
  const queryClient = useQueryClient();
  const { data: allModels = [], isLoading: isLoadingModels } = useModels();
  const { data: assignments = [], isLoading: isLoadingAssignments } =
    useCameraModelAssignments({ cameraId: camera.id });

  const deleteAssignment = useDeleteCameraModelAssignment({
    cameraId: camera.id,
  });

  const { addNotification } = useNotifications();

  const activeAssignments = useMemo(
    () => assignments.filter((a) => !a.is_deleted),
    [assignments],
  );

  const assignedModelIds = useMemo(() => {
    return new Set(activeAssignments.map((a) => a.model_id));
  }, [activeAssignments]);

  const handleToggle = async (modelId: string, isAssigned: boolean) => {
    if (isAssigned) {
      // Find the assignment to delete
      const assignment = activeAssignments.find((a) => a.model_id === modelId);
      if (assignment) {
        deleteAssignment.mutate(assignment.camera_model_assign_id, {
          onError: (error: any) => {
            addNotification({
              type: 'error',
              title: 'Failed to unassign model',
              message:
                error?.response?.data?.detail ||
                error?.message ||
                'Could not unassign model.',
            });
          },
        });
      }
    } else {
      // Assign the model
      try {
        await assignModelToCamera(camera.id, modelId, camera.companyDeviceId);
        // Refresh assignments list
        queryClient.invalidateQueries({
          queryKey: ['camera-model-assignments', camera.id],
        });
        queryClient.invalidateQueries({
          queryKey: ['devices', 'desired-jobs'],
        });
      } catch (error: any) {
        addNotification({
          type: 'error',
          title: 'Failed to assign model',
          message:
            error?.response?.data?.detail ||
            error?.message ||
            'Unknown error occurred.',
        });
      }
    }
  };

  if (isLoadingModels || isLoadingAssignments) {
    return (
      <div className="flex items-center justify-center py-10">
        <Loader2 className="size-5 animate-spin text-slate-400" />
      </div>
    );
  }

  if (allModels.length === 0) {
    return (
      <p className="py-4 text-center text-sm text-slate-500">
        No AI models available in the system.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-slate-900">
          Detection Models
        </h3>
        <p className="text-xs text-slate-500">
          Select which AI models should run on this camera&apos;s live stream.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3">
        {allModels.map((model) => {
          const Icon = getModelIcon(model.model_name);
          const isAssigned = assignedModelIds.has(model.model_id);

          return (
            <button
              key={model.model_id}
              type="button"
              onClick={() => handleToggle(model.model_id, isAssigned)}
              className={`relative flex w-full cursor-pointer items-start gap-4 rounded-xl border p-4 text-left transition-all duration-200 ${
                isAssigned
                  ? 'border-[#1b55f5] bg-blue-50/50 shadow-sm ring-1 ring-[#1b55f5]/20'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 p-2 shadow-sm">
                <Icon className="size-6" aria-hidden="true" />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900">
                  {model.model_name}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <span className="inline-flex rounded-md bg-slate-100 px-2.5 py-0.5 text-[10px] font-medium text-slate-600">
                    Confidence: {(model.confidence_threshold * 100).toFixed(0)}%
                  </span>
                </div>
              </div>

              <div
                className={`mt-2 flex size-5 shrink-0 items-center justify-center rounded border transition-colors ${
                  isAssigned
                    ? 'border-[#1b55f5] bg-[#1b55f5] text-white'
                    : 'border-slate-300 bg-white'
                }`}
              >
                {isAssigned && (
                  <svg
                    className="size-3"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={3}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
