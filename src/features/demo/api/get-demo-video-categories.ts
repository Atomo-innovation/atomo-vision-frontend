import { queryOptions, useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api-client';
import { QueryConfig } from '@/lib/react-query';
import { API_URLS } from '@/services/api.config';
import { queryKeys } from '@/services/query-keys';

import { DEFAULT_DEMO_CATEGORIES } from '../data/demo-videos';

type DemoVideoCategoriesResponse = {
  categories?: string[];
};

export const getDemoVideoCategories = async (
  includeInactive = false,
): Promise<string[]> => {
  const params = includeInactive ? { include_inactive: true } : undefined;
  const response = await api.get<never, DemoVideoCategoriesResponse>(
    API_URLS.demoVideos.categories.url,
    { params },
  );

  if (Array.isArray(response?.categories) && response.categories.length > 0) {
    return response.categories;
  }

  return [...DEFAULT_DEMO_CATEGORIES];
};

export const getDemoVideoCategoriesQueryOptions = (includeInactive = false) =>
  queryOptions({
    queryKey: queryKeys.demoVideos.categories(includeInactive),
    queryFn: () => getDemoVideoCategories(includeInactive),
    staleTime: 60_000,
    placeholderData: [...DEFAULT_DEMO_CATEGORIES],
  });

type UseDemoVideoCategoriesOptions = {
  includeInactive?: boolean;
  queryConfig?: QueryConfig<typeof getDemoVideoCategoriesQueryOptions>;
};

export const useDemoVideoCategories = ({
  includeInactive = false,
  queryConfig,
}: UseDemoVideoCategoriesOptions = {}) => {
  return useQuery({
    ...getDemoVideoCategoriesQueryOptions(includeInactive),
    ...queryConfig,
  });
};
