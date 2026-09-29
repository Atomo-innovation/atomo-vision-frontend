import axios from 'axios';

export const getErrorMessage = (error: unknown, defaultMessage = 'An unexpected error occurred'): string => {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === 'string' && detail.trim().length > 0) {
      return detail;
    }
    if (Array.isArray(detail)) {
      const parsed = detail
        .map((item: { msg?: string }) => item?.msg)
        .filter(Boolean)
        .join(', ');
      if (parsed) return parsed;
    }
    const message =
      error.response?.data?.message || error.response?.data?.error;
    if (typeof message === 'string' && message.trim().length > 0) {
      return message;
    }
    const status = error.response?.status;
    if (status === 400) return 'Invalid request';
    if (status === 401) return 'Authentication required';
    if (status === 403) return 'Permission denied';
    if (status === 404) return 'Record not found';
    if (status === 409) return 'Conflict with existing data';
    if (status === 422) return 'Validation error';
    if (status && status >= 500) return 'Server error';
    return error.message || defaultMessage;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return defaultMessage;
};

export const getRegisterErrorMessage = (error: unknown): string => {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const detail = error.response?.data?.detail;
    if (typeof detail === 'string' && detail.trim().length > 0) {
      return detail;
    }
    if (Array.isArray(detail)) {
      const parsed = detail
        .map((item: { msg?: string }) => item?.msg)
        .filter(Boolean)
        .join(', ');
      if (parsed) return parsed;
    }
    const message =
      error.response?.data?.message || error.response?.data?.error;
    if (typeof message === 'string' && message.trim().length > 0) {
      return message;
    }
    if (status === 403) {
      return 'User registration is restricted or an account already exists on this system. If you already registered, please proceed to Log in.';
    }
    if (status === 409 || status === 400) {
      return 'An account with this email already exists or the registration payload is invalid.';
    }
    if (error.code === 'ERR_NETWORK') {
      return 'Cannot connect to backend server. Ensure FastAPI is running on port 8000.';
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return 'Registration failed. Please check your details and try again.';
};
