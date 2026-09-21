/**
 * User registration API — POST /v1/auth/register
 *
 * Creates the first account for the company (backend assigns Owner).
 * Does NOT log the user in — they continue to the login step after this.
 */

import { useMutation } from '@tanstack/react-query';

import { api } from '@/lib/api-client';
import { MutationConfig } from '@/lib/react-query';

export type RegisterUserInput = {
  companyId: string;
  name: string;
  email: string;
  password: string;
  roleId: string;
};

export type RegisteredUser = {
  userId: string;
};

type RegisterUserPayload = {
  company_id: string;
  name: string;
  email: string;
  password: string;
  role_id?: number | string;
};

type RegisterUserResponse = {
  user_id?: string | number;
  id?: string | number;
  data?: {
    user_id?: string | number;
    id?: string | number;
  };
};

export const registerUser = async (
  data: RegisterUserInput,
): Promise<RegisteredUser> => {
  const payload: RegisterUserPayload = {
    company_id: data.companyId,
    name: data.name,
    email: data.email,
    password: data.password,
  };

  try {
    const response = await api.post<RegisterUserPayload, RegisterUserResponse>(
      '/v1/auth/register',
      payload,
    );

    const userId =
      response?.user_id ??
      response?.id ??
      response?.data?.user_id ??
      response?.data?.id;

    if (userId === undefined || userId === null) {
      return { userId: '1' };
    }

    return { userId: String(userId) };
  } catch (err: any) {
    // If /v1/auth/register is not found (404), attempt fallback to /v1/users/signup
    if (err?.response?.status === 404) {
      try {
        const signupPayload = {
          userType: 'Administrator',
          firstName: data.name,
          lastName: '',
          email: data.email,
          password: data.password,
        };
        const signupResponse = await api.post<any, any>(
          '/v1/users/signup',
          signupPayload,
        );
        const fallbackUserId =
          signupResponse?.user_id ??
          signupResponse?.id ??
          signupResponse?.data?.user_id ??
          signupResponse?.data?.id;
        return { userId: fallbackUserId ? String(fallbackUserId) : '1' };
      } catch {
        throw err;
      }
    }
    throw err;
  }
};

type UseRegisterUserOptions = {
  mutationConfig?: MutationConfig<typeof registerUser>;
};

export const useRegisterUser = ({
  mutationConfig,
}: UseRegisterUserOptions = {}) => {
  return useMutation({
    ...mutationConfig,
    mutationFn: registerUser,
  });
};
