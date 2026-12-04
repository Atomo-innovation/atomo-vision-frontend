import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { api } from '@/lib/api-client';
import { type MutationConfig, type QueryConfig } from '@/lib/react-query';
import type {
  MediaServerCreate,
  MediaServerDTO,
  MediaServerUpdate,
} from '@/types/api';

type ListMediaServersParams = {
  skip?: number;
  limit?: number;
};

const unwrapList = (response: unknown): MediaServerDTO[] => {
  if (Array.isArray(response)) return response as MediaServerDTO[];
  if (response && typeof response === 'object') {
    const obj = response as { items?: unknown; data?: unknown };
    if (Array.isArray(obj.items)) return obj.items as MediaServerDTO[];
    if (Array.isArray(obj.data)) return obj.data as MediaServerDTO[];
  }
  return [];
};

export const getMediaServers = async (
  params: ListMediaServersParams = {},
): Promise<MediaServerDTO[]> => {
  const { skip = 0, limit = 100 } = params;
  const response = await api.get<never, unknown>('/media-servers', {
    params: { skip, limit },
  });
  return unwrapList(response);
};

export const getMediaServer = async (
  mediaServerId: string,
): Promise<MediaServerDTO> => {
  const response = await api.get<never, MediaServerDTO>(
    `/media-servers/${mediaServerId}`,
  );
  if (!response?.media_server_id) {
    throw new Error('Media server not found');
  }
  return response;
};

export const createMediaServer = async (
  data: MediaServerCreate,
): Promise<MediaServerDTO> => {
  const response = await api.post<MediaServerCreate, MediaServerDTO>(
    '/media-servers',
    data,
  );
  if (!response?.media_server_id) {
    throw new Error('Failed to create media server');
  }
  return response;
};

export const updateMediaServer = async ({
  mediaServerId,
  data,
}: {
  mediaServerId: string;
  data: MediaServerUpdate;
}): Promise<MediaServerDTO> => {
  const response = await api.patch<MediaServerUpdate, MediaServerDTO>(
    `/media-servers/${mediaServerId}`,
    data,
  );
  if (!response?.media_server_id) {
    throw new Error('Failed to update media server');
  }
  return response;
};

export const deleteMediaServer = async (
  mediaServerId: string,
): Promise<void> => {
  await api.delete(`/media-servers/${mediaServerId}`);
};

export const getMediaServersQueryOptions = (
  params: ListMediaServersParams = {},
) =>
  queryOptions({
    queryKey: ['media-servers', params.skip ?? 0, params.limit ?? 100],
    queryFn: () => getMediaServers(params),
  });

export const getMediaServerQueryOptions = (mediaServerId: string) =>
  queryOptions({
    queryKey: ['media-servers', mediaServerId],
    queryFn: () => getMediaServer(mediaServerId),
    enabled: Boolean(mediaServerId),
  });

type UseMediaServersOptions = {
  params?: ListMediaServersParams;
  queryConfig?: QueryConfig<typeof getMediaServersQueryOptions>;
};

export const useMediaServers = ({
  params,
  queryConfig,
}: UseMediaServersOptions = {}) => {
  return useQuery({
    ...getMediaServersQueryOptions(params),
    ...queryConfig,
  });
};

type UseMediaServerOptions = {
  mediaServerId: string;
  queryConfig?: QueryConfig<typeof getMediaServerQueryOptions>;
};

export const useMediaServer = ({
  mediaServerId,
  queryConfig,
}: UseMediaServerOptions) => {
  return useQuery({
    ...getMediaServerQueryOptions(mediaServerId),
    ...queryConfig,
  });
};

export const useCreateMediaServer = ({
  mutationConfig,
}: {
  mutationConfig?: MutationConfig<typeof createMediaServer>;
} = {}) => {
  const queryClient = useQueryClient();

  return useMutation({
    ...mutationConfig,
    mutationFn: createMediaServer,
    onSuccess: (...args) => {
      void queryClient.invalidateQueries({ queryKey: ['media-servers'] });
      mutationConfig?.onSuccess?.(...args);
    },
  });
};

export const useUpdateMediaServer = ({
  mutationConfig,
}: {
  mutationConfig?: MutationConfig<typeof updateMediaServer>;
} = {}) => {
  const queryClient = useQueryClient();

  return useMutation({
    ...mutationConfig,
    mutationFn: updateMediaServer,
    onSuccess: (...args) => {
      void queryClient.invalidateQueries({ queryKey: ['media-servers'] });
      void queryClient.invalidateQueries({ queryKey: ['cameras'] });
      mutationConfig?.onSuccess?.(...args);
    },
  });
};

export const useDeleteMediaServer = ({
  mutationConfig,
}: {
  mutationConfig?: MutationConfig<typeof deleteMediaServer>;
} = {}) => {
  const queryClient = useQueryClient();

  return useMutation({
    ...mutationConfig,
    mutationFn: deleteMediaServer,
    onSuccess: (...args) => {
      void queryClient.invalidateQueries({ queryKey: ['media-servers'] });
      void queryClient.invalidateQueries({ queryKey: ['cameras'] });
      mutationConfig?.onSuccess?.(...args);
    },
  });
};
