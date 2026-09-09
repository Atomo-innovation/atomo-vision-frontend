/**
 * ========== API CLIENT (how the frontend talks to the backend) ==========
 * Axios instance with Bearer token + shared error handling.
 */

import Axios, { InternalAxiosRequestConfig } from 'axios';

import { useNotifications } from '@/components/ui/notifications';
import { env } from '@/config/env';
import { paths } from '@/config/paths';

import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  setTokens,
} from './auth-tokens';

const _retry = '_retry';

async function refreshAuthTokens(refreshToken: string) {
  const response = await Axios.post(
    `${env.API_URL || ''}/v1/auth/refresh-token`,
    { refresh_token: refreshToken },
    { headers: { 'Content-Type': 'application/json' } },
  );
  return response.data;
}

function authRequestInterceptor(config: InternalAxiosRequestConfig) {
  if (config.headers) {
    config.headers.Accept = 'application/json';

    const token = getAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }

  config.withCredentials = false;

  return config;
}

export const api = Axios.create({
  baseURL: env.API_URL,
  // Prevent AuthLoader / forms from spinning forever if the API is unreachable
  timeout: 10000,
});

api.interceptors.request.use(authRequestInterceptor);

api.interceptors.response.use(
  (response) => {
    return response.data;
  },

  async (error) => {
    const requestUrl = String(error.config?.url ?? '');
    const method = String(error.config?.method ?? '').toUpperCase();

    // Quiet session check — used by getUser / AuthLoader
    const isSilentAuthCheck =
      requestUrl.includes('/v1/profile') ||
      requestUrl.includes('/api/v1/profile');
    // First setup step loads this unit before login
    const isCurrentDevice =
      requestUrl.includes('/v1/devices/current') ||
      requestUrl.includes('/api/v1/devices/current');
    // Do not redirect on login endpoint 401s (let the form handle invalid credentials)
    const isAuthEndpoint =
      requestUrl.includes('/v1/auth/login') ||
      requestUrl.includes('/api/v1/auth/login');
    const isSilentHealthMiss =
      method === 'GET' &&
      requestUrl.includes('/health/latest') &&
      error.response?.status === 404;

    if (!isSilentAuthCheck && !isSilentHealthMiss) {
      const status = error.response?.status;
      const responseData = error.response?.data;
      const responseText =
        typeof responseData === 'string' ? responseData : undefined;

      const detail =
        responseData &&
        typeof responseData === 'object' &&
        'detail' in responseData
          ? (responseData as { detail?: unknown }).detail
          : undefined;

      const messageFromDetail =
        (typeof detail === 'string' && detail) ||
        (Array.isArray(detail) &&
          detail
            .map((item: { msg?: string }) => item?.msg)
            .filter(Boolean)
            .join(', '));

      const messageFromResponse =
        messageFromDetail ||
        (responseData &&
        typeof responseData === 'object' &&
        'message' in responseData
          ? String((responseData as { message?: unknown }).message ?? '')
          : undefined) ||
        (responseData &&
        typeof responseData === 'object' &&
        'error' in responseData
          ? String((responseData as { error?: unknown }).error ?? '')
          : undefined);

      const isNetworkError =
        !error.response &&
        (error.code === 'ERR_NETWORK' || error.message === 'Network Error');

      const isHtmlErrorPage =
        typeof responseText === 'string' &&
        (responseText.includes('<!DOCTYPE') ||
          responseText.includes('Traceback (most recent call last)'));

      const message = isNetworkError
        ? 'Cannot reach the backend. Start FastAPI on port 8000, then restart `npm run dev` so the Vite proxy picks up .env changes.'
        : isHtmlErrorPage && status === 500
          ? `Backend error (HTTP 500) on ${method} ${requestUrl}. Check the FastAPI terminal — this is often a database connection or migration issue.`
          : messageFromResponse ||
            (typeof error.message === 'string' ? error.message : null) ||
            `Request failed${typeof status === 'number' ? ` (HTTP ${status})` : ''}.`;

      const safeMessage =
        typeof message === 'string' && message.trim().length > 0
          ? message
          : 'Request failed';

      useNotifications.getState().addNotification({
        type: 'error',
        title: 'Request failed',
        message: safeMessage,
      });
    }

    if (
      error.response?.status === 401 &&
      !isSilentAuthCheck &&
      !isCurrentDevice &&
      !isAuthEndpoint
    ) {
      // Prevent infinite refresh loops
      if (error.config?.[_retry] === true) {
        // Refresh token failed or not available, clear tokens and redirect to login
        clearTokens();
        const searchParams = new URLSearchParams(window.location.search);
        let redirectTo =
          searchParams.get('redirectTo') || window.location.pathname;
        if (redirectTo.includes('/setup/login')) {
          redirectTo = paths.app.home.getHref();
        }
        window.location.href = paths.setup.login.getHref(redirectTo);
        return Promise.reject(error);
      }

      const refreshToken = getRefreshToken();
      if (refreshToken) {
        // Mark request for retry to prevent infinite loops
        error.config[_retry] = true;

        try {
          // Attempt to refresh the access token
          const newTokens = await refreshAuthTokens(refreshToken);

          // Update tokens in localStorage
          setTokens({
            accessToken: newTokens.access_token,
            refreshToken: newTokens.refresh_token || refreshToken,
          });

          // Retry the original request with new access token
          error.config.headers.Authorization = `Bearer ${newTokens.access_token}`;
          return api(error.config);
        } catch (refreshError) {
          // Refresh token failed, clear tokens and redirect to login
          clearTokens();
        }
      }

      // No refresh token available or refresh failed, redirect to login
      const searchParams = new URLSearchParams(window.location.search);
      let redirectTo =
        searchParams.get('redirectTo') || window.location.pathname;
      if (redirectTo.includes('/setup/login')) {
        redirectTo = paths.app.home.getHref();
      }
      window.location.href = paths.setup.login.getHref(redirectTo);
    }

    return Promise.reject(error);
  },
);
