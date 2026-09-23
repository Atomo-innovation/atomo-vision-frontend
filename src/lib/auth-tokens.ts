/**
 * Access / refresh token storage for api_back JWT auth.
 */

const ACCESS_TOKEN_KEY = 'bp-access-token';
const REFRESH_TOKEN_KEY = 'bp-refresh-token';

export const getAccessToken = (): string | null => {
  const token = sessionStorage.getItem(ACCESS_TOKEN_KEY);
  if (!token) return null;
  // Verify token has basic JWT structure: header.payload.signature
  const parts = token.split('.');
  if (parts.length !== 3 || parts.some((p) => p.length === 0)) {
    sessionStorage.removeItem(ACCESS_TOKEN_KEY);
    return null;
  }
  return token;
};

export const getRefreshToken = (): string | null =>
  sessionStorage.getItem(REFRESH_TOKEN_KEY);

export const setTokens = (tokens: {
  accessToken: string;
  refreshToken: string;
}) => {
  sessionStorage.setItem(ACCESS_TOKEN_KEY, tokens.accessToken);
  sessionStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
};

export const clearTokens = () => {
  sessionStorage.removeItem(ACCESS_TOKEN_KEY);
  sessionStorage.removeItem(REFRESH_TOKEN_KEY);
};
