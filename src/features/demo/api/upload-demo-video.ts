import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api-client';
import { MutationConfig } from '@/lib/react-query';
import { API_URLS } from '@/services/api.config';
import { queryKeys } from '@/services/query-keys';

import { DemoVideo, UploadDemoVideoInput } from '../types';

import { DemoVideoApiDto, mapDemoVideoFromApi } from './get-demo-videos';

const UPLOAD_TIMEOUT_MS = 5 * 60 * 1000;

export const uploadDemoVideo = async (
  input: UploadDemoVideoInput,
): Promise<DemoVideo> => {
  const formData = new FormData();
  formData.append('file', input.file);
  formData.append('title', input.title.trim());
  formData.append('label', input.label.trim());
  formData.append('category', input.category.trim());
  if (input.description && input.description.trim()) {
    formData.append('description', input.description.trim());
  }
  if (typeof input.sortOrder === 'number' && Number.isFinite(input.sortOrder)) {
    formData.append('sort_order', String(input.sortOrder));
  }

  const dto = await api.post<FormData, DemoVideoApiDto>(
    API_URLS.demoVideos.create.url,
    formData,
    {
      timeout: UPLOAD_TIMEOUT_MS,
      onUploadProgress: (event) => {
        if (!input.onUploadProgress || !event.total) return;
        const percent = Math.min(
          100,
          Math.round((event.loaded * 100) / event.total),
        );
        input.onUploadProgress(percent);
      },
    },
  );

  return mapDemoVideoFromApi(dto);
};

type UseUploadDemoVideoOptions = {
  mutationConfig?: MutationConfig<typeof uploadDemoVideo>;
};

export const useUploadDemoVideo = ({
  mutationConfig,
}: UseUploadDemoVideoOptions = {}) => {
  const queryClient = useQueryClient();
  const { onSuccess, ...restConfig } = mutationConfig || {};

  return useMutation({
    onSuccess: (...args) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.demoVideos.all,
      });
      onSuccess?.(...args);
    },
    ...restConfig,
    mutationFn: uploadDemoVideo,
  });
};
