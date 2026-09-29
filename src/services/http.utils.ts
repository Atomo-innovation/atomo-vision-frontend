import { AxiosRequestConfig, AxiosResponse } from 'axios';
import { api } from '@/lib/api-client';

export interface RequestOptions extends Omit<AxiosRequestConfig, 'url' | 'method'> {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
}

/**
 * Centralized HTTP request utility wrapping the Axios client.
 * This ensures services don't have to deal with Axios-specific logic directly.
 *
 * @param url The resolved API URL
 * @param options Axios request options (headers, params, data)
 * @returns The typed response data
 */
export const request = async <T = unknown>(
  url: string,
  options: RequestOptions = {},
): Promise<T> => {
  const method = options.method || 'GET';
  
  // The api-client interceptor unwraps AxiosResponse directly to response.data
  // However, the backend often wraps the actual payload in { code, message, data } or { data }
  // We unwrap that generic structure if present so services don't have to deal with it
  const response = await api({
    ...options,
    url,
    method,
  }) as any;
  
  if (response && typeof response === 'object' && 'data' in response && 'code' in response) {
    return response.data as T;
  }
  
  return response as T;
};
