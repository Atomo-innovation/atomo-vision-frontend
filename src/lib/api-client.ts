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

// ── Declarative endpoint sets (O(1) lookup, no false positives) ─────────

/** Public auth endpoints — Bearer token must NOT be attached. */
const PUBLIC_AUTH_PATHS = new Set([
  '/auth/login',
  '/auth/register',
  '/auth/refresh-token',
  '/users/signup',
  '/device-role/devices/join',
]);

/** Silent auth checks — 401s should NOT trigger error toasts or redirects. */
const SILENT_AUTH_PATHS = new Set([
  '/profile',
  '/',
]);

/** Current device endpoint — loaded before login during setup wizard. */
const CURRENT_DEVICE_PATHS = new Set(['/devices/current', '/']);

/** Auth form endpoints — 401 should be handled by the form, not a redirect. */
const AUTH_FORM_PATHS = new Set([
  '/auth/login',
  '/',
  '/auth/register',
  '/',
  '/users/signup',
  '/device-role/devices/join',
]);

/**
 * Safely extract the pathname from a URL string (handles both relative and
 * absolute URLs) and check it against a Set of known paths.
 *
 * This is strictly safer than `.includes()` because it ignores query
 * parameters, fragments, and host — only the pathname is matched.
 */
function matchesAny(url: string | undefined, pathSet: Set<string>): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url, window.location.origin);
    return pathSet.has(parsed.pathname);
  } catch {
    // Fallback: treat the raw string as a path (strip query string manually)
    const pathname = url.split('?')[0].split('#')[0];
    return pathSet.has(pathname);
  }
}

async function refreshAuthTokens(refreshToken: string) {
  const response = await Axios.post(
    `${env.API_URL || ''}/auth/refresh-token`,
    { refresh_token: refreshToken },
    { headers: { 'Content-Type': 'application/json' } },
  );
  return response.data;
}

function authRequestInterceptor(config: InternalAxiosRequestConfig) {
  if (config.headers) {
    config.headers.Accept = 'application/json';
    config.headers['X-Requested-With'] = 'XMLHttpRequest';

    const isPublicAuthEndpoint = matchesAny(config.url, PUBLIC_AUTH_PATHS);

    if (!isPublicAuthEndpoint) {
      const token = getAccessToken();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } else {
      delete config.headers.Authorization;
    }
  }

  config.withCredentials = false;

  return config;
}

export const api = Axios.create({
  baseURL: env.API_URL,
  // Prevent AuthLoader / forms from spinning forever if the API is unreachable (35s timeout)
  timeout: 35000,
});

api.interceptors.request.use(authRequestInterceptor);

let refreshPromise: Promise<string> | null = null;

api.interceptors.response.use(
  (response) => {
    return response.data;
  },

  async (error) => {
    const requestUrl = String(error.config?.url ?? '');
    const method = String(error.config?.method ?? '').toUpperCase();

    // Quiet session check — used by getUser / AuthLoader
    const isSilentAuthCheck = matchesAny(requestUrl, SILENT_AUTH_PATHS);
    // First setup step loads this unit before login
    const isCurrentDevice = matchesAny(requestUrl, CURRENT_DEVICE_PATHS);
    // Do not redirect on login/register endpoint 401s (let the form handle invalid credentials)
    const isAuthEndpoint = matchesAny(requestUrl, AUTH_FORM_PATHS);
    const isSilentHealthMiss =
      method === 'GET' &&
      requestUrl.includes('/health/latest') &&
      error.response?.status === 404;
    const isGet404 = method === 'GET' && error.response?.status === 404;
    const isValidationError = error.response?.status === 422;
    const isMuted = 
      error.config?.headers?.['X-Mute-Error-Toast'] === 'true' || 
      error.config?.headers?.['x-mute-error-toast'] === 'true';

    if (!isSilentAuthCheck && !isSilentHealthMiss && !isGet404 && !isValidationError && !isMuted) {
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

      const isTimeout =
        error.code === 'ECONNABORTED' ||
        error.code === 'ETIMEDOUT' ||
        (typeof error.message === 'string' &&
          error.message.toLowerCase().includes('timeout'));

      const isNetworkError =
        !error.response &&
        (error.code === 'ERR_NETWORK' ||
          error.message === 'Network Error' ||
          isTimeout);

      const isHtmlErrorPage =
        typeof responseText === 'string' &&
        (responseText.includes('<!DOCTYPE') ||
          responseText.includes('Traceback (most recent call last)'));

      const message = isTimeout
        ? 'The request timed out. The backend server took too long to respond. Ensure FastAPI is running on port 8000.'
        : isNetworkError
          ? 'Cannot reach the backend. Start FastAPI on port 8000, then restart `npm run dev` so the Vite proxy picks up .env changes.'
          : isHtmlErrorPage && status === 500
            ? `Backend error (HTTP 500) on ${method} ${requestUrl}. Check the FastAPI terminal — this is often a database connection or migration issue.`
            : messageFromResponse ||
            (typeof error.message === 'string' ? error.message : null) ||
            `Request failed${typeof status === 'number' ? ` (HTTP ${status})` : ''}.`;

      let safeMessage =
        typeof message === 'string' && message.trim().length > 0
          ? message
          : 'Request failed';

      if (
        safeMessage.includes('psycopg') ||
        safeMessage.includes('SQL') ||
        safeMessage.includes('sqlalchemy') ||
        safeMessage.includes('pg_hba.conf')
      ) {
        safeMessage = 'A database error occurred on the server. Please check the backend configuration and logs.';
      }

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

        if (!refreshPromise) {
          refreshPromise = refreshAuthTokens(refreshToken)
            .then((newTokens) => {
              setTokens({
                accessToken: newTokens.access_token,
                refreshToken: newTokens.refresh_token || refreshToken,
              });
              return newTokens.access_token;
            })
            .catch((refreshError) => {
              clearTokens();
              throw refreshError;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }

        try {
          const newAccessToken = await refreshPromise;
          error.config.headers.Authorization = `Bearer ${newAccessToken}`;
          return api(error.config);
        } catch {
          // Token refresh failed, fall through to login redirect below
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
