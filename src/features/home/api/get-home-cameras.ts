import { queryOptions, useQuery } from '@tanstack/react-query';

import { mapCameraDto } from '@/features/cameras/adopted/api/get-adopted-cameras';
import type { AdoptedCamera } from '@/features/cameras/adopted/components/adopted-cameras';
import { api } from '@/lib/api-client';
import { QueryConfig } from '@/lib/react-query';
import { CameraDto } from '@/types/api';

export type HomeCamera = AdoptedCamera & {
  snapshotLabel: string;
  latencyMs: number;
};

const unwrapList = (
  response: CameraDto[] | { data?: CameraDto[] },
): CameraDto[] => (Array.isArray(response) ? response : response.data ?? []);

const toHomeCamera = (dto: CameraDto): HomeCamera => {
  const base = mapCameraDto(dto);
  return {
    ...base,
    snapshotLabel: base.room || base.name,
    latencyMs: 0,
  };
};

export const getHomeCameras = async (): Promise<HomeCamera[]> => {
  const response = await api.get<unknown, CameraDto[] | { data?: CameraDto[] }>(
    '/v1/cameras',
  );

  return unwrapList(response).map(toHomeCamera);
};

export const getHomeCamerasQueryOptions = () =>
  queryOptions({
    queryKey: ['home', 'cameras'],
    queryFn: getHomeCameras,
  });

type UseHomeCamerasOptions = {
  queryConfig?: QueryConfig<typeof getHomeCamerasQueryOptions>;
};

export const useHomeCameras = ({ queryConfig }: UseHomeCamerasOptions = {}) => {
  return useQuery({
    ...getHomeCamerasQueryOptions(),
    ...queryConfig,
  });
};
