import { queryOptions, useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api-client';
import { QueryConfig } from '@/lib/react-query';
import { API_URLS } from '@/services/api.config';
import { queryKeys } from '@/services/query-keys';

import { DemoVideo, DemoVideoListParams, DemoVideoStatus } from '../types';

export type DemoVideoApiDto = {
  id: string;
  title: string;
  label: string;
  category: string;
  description?: string | null;
  status?: string | null;
  error_message?: string | null;
  original_filename?: string | null;
  poster_url?: string | null;
  preview_url?: string | null;
  full_video_url?: string | null;
  duration_seconds?: number | null;
  width?: number | null;
  height?: number | null;
  original_size_bytes?: number | null;
  compressed_size_bytes?: number | null;
  sort_order?: number | null;
  is_active?: boolean | null;
  created_at?: string | null;
  updated_at?: string | null;
};

type DemoVideosListResponse =
  DemoVideoApiDto[] | { items?: DemoVideoApiDto[]; data?: DemoVideoApiDto[] };

const normalizeStatus = (status?: string | null): DemoVideoStatus => {
  if (status === 'processing' || status === 'ready' || status === 'failed') {
    return status;
  }
  return 'ready';
};

export const mapDemoVideoFromApi = (dto: DemoVideoApiDto): DemoVideo => ({
  id: dto.id,
  title: dto.title,
  label: dto.label,
  category: dto.category,
  description: dto.description ?? '',
  status: normalizeStatus(dto.status),
  errorMessage: dto.error_message ?? null,
  originalFilename: dto.original_filename ?? null,
  posterUrl: dto.poster_url ?? null,
  previewUrl: dto.preview_url ?? null,
  fullVideoUrl: dto.full_video_url ?? null,
  durationSeconds: dto.duration_seconds ?? null,
  width: dto.width ?? null,
  height: dto.height ?? null,
  originalSizeBytes: dto.original_size_bytes ?? null,
  compressedSizeBytes: dto.compressed_size_bytes ?? null,
  sortOrder: dto.sort_order ?? 0,
  isActive: dto.is_active ?? true,
  createdAt: dto.created_at ?? null,
  updatedAt: dto.updated_at ?? null,
});

export const getDemoVideos = async (
  params: DemoVideoListParams = {},
): Promise<DemoVideo[]> => {
  const cleanParams: Record<string, string> = {};
  if (params.category && params.category.trim()) {
    cleanParams.category = params.category.trim();
  }
  if (params.search && params.search.trim()) {
    cleanParams.search = params.search.trim();
  }

  const response = await api.get<never, DemoVideosListResponse>(
    API_URLS.demoVideos.list.url,
    { params: cleanParams },
  );

  const rawList = Array.isArray(response)
    ? response
    : Array.isArray(response?.items)
      ? response.items
      : Array.isArray(response?.data)
        ? response.data
        : [];

  return rawList.map(mapDemoVideoFromApi);
};

export const getDemoVideosQueryOptions = (params: DemoVideoListParams = {}) =>
  queryOptions({
    queryKey: queryKeys.demoVideos.list(params),
    queryFn: () => getDemoVideos(params),
    staleTime: 60_000,
    // Poll automatically while any demo video is compressing on the backend.
    refetchInterval: (query) => {
      const items = query.state.data;
      if (items?.some((video) => video.status === 'processing')) {
        return 3000;
      }
      return false;
    },
  });

type UseDemoVideosOptions = {
  params?: DemoVideoListParams;
  queryConfig?: QueryConfig<typeof getDemoVideosQueryOptions>;
};

export const useDemoVideos = ({
  params = {},
  queryConfig,
}: UseDemoVideosOptions = {}) => {
  return useQuery({
    ...getDemoVideosQueryOptions(params),
    ...queryConfig,
  });
};
