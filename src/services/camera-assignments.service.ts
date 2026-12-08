import {
  queryOptions,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { api } from '@/lib/api-client';
import { MutationConfig, QueryConfig } from '@/lib/react-query';
import type {
  CameraDto,
  DeviceCameraAssignmentCreatePayload,
  DeviceCameraAssignmentDto,
  DeviceCameraAssignmentUpdatePayload,
  DeviceDesiredJobsDto,
} from '@/types/api';

const unwrapList = (response: DeviceCameraAssignmentDto[]) => response;

export type AssignmentCameraOption = {
  id: string;
  name: string;
  companyDeviceId: string;
  rtspUrl?: string | null;
  zoneId?: string | null;
  zone?: string | null;
};

export const getCamerasForAssignment = async (): Promise<
  AssignmentCameraOption[]
> => {
  const response = await api.get<never, CameraDto[]>('/cameras');
  return response.map((camera) => ({
    id: String(camera.camera_id),
    name: camera.camera_name,
    companyDeviceId: String(camera.company_device_id),
    rtspUrl: camera.rtsp_url ?? null,
    zoneId: camera.zone_id ?? null,
    zone: camera.zone_name ?? camera.zone ?? null,
  }));
};

export const getCameraAssignments = async (
  deviceId: string,
): Promise<DeviceCameraAssignmentDto[]> => {
  const response = await api.get<never, DeviceCameraAssignmentDto[]>(
    `/devices/${deviceId}/camera-assignments`,
  );
  return unwrapList(response);
};

export const getDeviceDesiredJobs = async (
  deviceId: string,
): Promise<DeviceDesiredJobsDto> => {
  return api.get<never, DeviceDesiredJobsDto>(
    `/devices/${deviceId}/desired-jobs`,
  );
};

export const createCameraAssignment = async ({
  deviceId,
  data,
}: {
  deviceId: string;
  data: DeviceCameraAssignmentCreatePayload;
}): Promise<DeviceCameraAssignmentDto> => {
  return api.post(`/devices/${deviceId}/camera-assignments`, {
    ...data,
    status: data.status ?? 'running',
  });
};

export const updateCameraAssignment = async ({
  assignmentId,
  data,
}: {
  assignmentId: string;
  data: DeviceCameraAssignmentUpdatePayload;
}): Promise<DeviceCameraAssignmentDto> => {
  return api.patch(`/camera-assignments/${assignmentId}`, data);
};

export const deleteCameraAssignment = async (
  assignmentId: string,
): Promise<void> => {
  await api.delete(`/camera-assignments/${assignmentId}`);
};

export const getCameraAssignmentsQueryOptions = (deviceId: string) =>
  queryOptions({
    queryKey: ['devices', 'assignments', deviceId],
    queryFn: () => getCameraAssignments(deviceId),
    enabled: Boolean(deviceId),
  });

export const getDeviceDesiredJobsQueryOptions = (deviceId: string) =>
  queryOptions({
    queryKey: ['devices', 'desired-jobs', deviceId],
    queryFn: () => getDeviceDesiredJobs(deviceId),
    enabled: Boolean(deviceId),
  });

export const useCamerasForAssignment = () => {
  return useQuery({
    queryKey: ['devices', 'assignment-cameras'],
    queryFn: getCamerasForAssignment,
  });
};

export const useCameraAssignments = ({
  deviceId,
  queryConfig,
}: {
  deviceId: string;
  queryConfig?: QueryConfig<typeof getCameraAssignmentsQueryOptions>;
}) => {
  return useQuery({
    ...getCameraAssignmentsQueryOptions(deviceId),
    ...queryConfig,
  });
};

export const useDeviceDesiredJobs = ({
  deviceId,
  queryConfig,
}: {
  deviceId: string;
  queryConfig?: QueryConfig<typeof getDeviceDesiredJobsQueryOptions>;
}) => {
  return useQuery({
    ...getDeviceDesiredJobsQueryOptions(deviceId),
    ...queryConfig,
  });
};

type CameraModelAssignmentSummaryDto = {
  camera_model_assign_id: string;
  camera_id: string;
  model_id: string;
  is_deleted?: boolean;
};

export const useCamerasActiveModelsCount = (cameraIds: string[]) => {
  const uniqueIds = Array.from(new Set(cameraIds.filter(Boolean)));
  const queries = useQueries({
    queries: uniqueIds.map((cameraId) => ({
      queryKey: ['camera-model-assignments', cameraId],
      queryFn: () =>
        api.get<never, CameraModelAssignmentSummaryDto[]>(
          `/cameras/${cameraId}/model-assignments`,
        ),
      enabled: Boolean(cameraId),
    })),
  });

  const countByCameraId = new Map<string, number>();
  uniqueIds.forEach((cameraId, index) => {
    const query = queries[index];
    if (query?.data) {
      const activeCount = query.data.filter((item) => !item.is_deleted).length;
      countByCameraId.set(cameraId, activeCount);
    }
  });

  return {
    countByCameraId,
    isLoading: queries.some((q) => q.isLoading),
  };
};

export const useCreateCameraAssignment = (
  options: {
    mutationConfig?: MutationConfig<typeof createCameraAssignment>;
  } = {},
) => {
  const queryClient = useQueryClient();
  return useMutation({
    ...options.mutationConfig,
    mutationFn: createCameraAssignment,
    onSuccess: (...args) => {
      void queryClient.invalidateQueries({
        queryKey: ['devices', 'assignments'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['devices', 'desired-jobs'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['cameras'],
      });
      options.mutationConfig?.onSuccess?.(...args);
    },
  });
};

export const useUpdateCameraAssignment = (
  options: {
    mutationConfig?: MutationConfig<typeof updateCameraAssignment>;
  } = {},
) => {
  const queryClient = useQueryClient();
  return useMutation({
    ...options.mutationConfig,
    mutationFn: updateCameraAssignment,
    onSuccess: (...args) => {
      void queryClient.invalidateQueries({
        queryKey: ['devices', 'assignments'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['devices', 'desired-jobs'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['cameras'],
      });
      options.mutationConfig?.onSuccess?.(...args);
    },
  });
};

export const useDeleteCameraAssignment = (
  options: {
    mutationConfig?: MutationConfig<typeof deleteCameraAssignment>;
  } = {},
) => {
  const queryClient = useQueryClient();
  return useMutation({
    ...options.mutationConfig,
    mutationFn: deleteCameraAssignment,
    onSuccess: (...args) => {
      void queryClient.invalidateQueries({
        queryKey: ['devices', 'assignments'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['devices', 'desired-jobs'],
      });
      void queryClient.invalidateQueries({
        queryKey: ['cameras'],
      });
      options.mutationConfig?.onSuccess?.(...args);
    },
  });
};
