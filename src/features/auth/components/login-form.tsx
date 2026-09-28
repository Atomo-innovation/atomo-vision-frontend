import axios from 'axios';
import { AlertCircle } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { Button } from '@/components/ui/button';
import { Form, Input } from '@/components/ui/form';
import { useNotifications } from '@/components/ui/notifications';
import { paths } from '@/config/paths';
import { MfaRequiredError } from '@/features/auth/api/login';
import { login2faInputSchema, loginInputSchema, useLogin } from '@/lib/auth';

type LoginFormProps = {
  onSuccess: () => void;
  defaultEmail?: string;
  hideRegistrationLinks?: boolean;
};

const getLoginErrorMessage = (error: unknown): string => {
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
    if (error.response?.status === 401) {
      return 'Invalid email or password. If you have not created an account yet, please complete user registration.';
    }
    if (error.code === 'ERR_NETWORK') {
      return 'Cannot connect to backend server. Ensure FastAPI is running on port 8000.';
    }
    if (
      error.code === 'ECONNABORTED' ||
      error.code === 'ETIMEDOUT' ||
      (typeof error.message === 'string' &&
        error.message.toLowerCase().includes('timeout'))
    ) {
      return 'Request timed out. The backend server took too long to respond. Ensure FastAPI is running and responsive on port 8000.';
    }
  }
  if (error instanceof Error && error.message) {
    if (error.message.toLowerCase().includes('timeout')) {
      return 'Request timed out. The backend server took too long to respond. Ensure FastAPI is running and responsive on port 8000.';
    }
    return error.message;
  }
  return 'Login failed. Please verify your credentials or register an account.';
};

export const LoginForm = ({ onSuccess, defaultEmail = '', hideRegistrationLinks = false }: LoginFormProps) => {
  const { addNotification } = useNotifications();
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const login = useLogin({
    onSuccess: () => {
      addNotification({
        type: 'success',
        title: 'Logged in',
        message: 'Welcome back.',
      });
      onSuccess();
    },
  });

  if (challengeToken) {
    return (
      <Form
        schema={login2faInputSchema}
        onSubmit={(values) => {
          login.mutate({
            challengeToken,
            code: values.code,
          });
        }}
        autoComplete="off"
        options={{
          defaultValues: { code: '' },
        }}
      >
        {({ register, formState }) => (
          <>
            <p className="mb-4 text-sm text-slate-600">
              Enter the 6-digit code from your authenticator app.
            </p>

            {login.isError && (
              <div
                role="alert"
                className="mb-4 rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
                  <p>{getLoginErrorMessage(login.error)}</p>
                </div>
              </div>
            )}

            <Input
              label="Authentication code"
              error={formState.errors['code']}
              registration={register('code')}
              autoComplete="one-time-code"
            />
            <div className="flex flex-col gap-2">
              <Button
                isLoading={login.isPending}
                type="submit"
                className="w-full"
              >
                Verify
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => {
                  setChallengeToken(null);
                  login.reset();
                }}
              >
                Back to login
              </Button>
            </div>
          </>
        )}
      </Form>
    );
  }

  return (
    <Form
      onSubmit={(values) => {
        login.mutate(values, {
          onError: (error) => {
            if (error instanceof MfaRequiredError) {
              setChallengeToken(error.challengeToken);
              login.reset();
            }
          },
        });
      }}
      schema={loginInputSchema}
      autoComplete="off"
      options={{
        defaultValues: {
          email: defaultEmail,
          password: '',
        },
      }}
    >
      {({ register, formState }) => (
        <>
          {login.isError && (
            <div
              role="alert"
              className="mb-4 rounded-md border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 size-5 shrink-0 text-rose-600" />
                <div className="space-y-1">
                  <p className="font-semibold text-rose-900">
                    Authentication Failed
                  </p>
                  <p className="text-rose-700">
                    {getLoginErrorMessage(login.error)}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1.5 text-xs">
                    {!hideRegistrationLinks && (
                      <>
                        <Link
                          to={paths.setup.user.getHref()}
                          className="font-medium text-rose-900 underline hover:text-rose-950"
                        >
                          Register Account &rarr;
                        </Link>
                        <span className="text-rose-400">•</span>
                        <Link
                          to={paths.setup.deviceRole.getHref()}
                          className="font-medium text-rose-900 underline hover:text-rose-950"
                        >
                          Start Setup Wizard &rarr;
                        </Link>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          <Input
            type="email"
            label="Email Address"
            error={formState.errors['email']}
            registration={register('email')}
            autoComplete="off"
          />
          <Input
            type="password"
            label="Password"
            error={formState.errors['password']}
            registration={register('password')}
            autoComplete="current-password"
          />
          <div className="pt-2">
            <Button
              isLoading={login.isPending}
              type="submit"
              className="w-full"
            >
              Log in
            </Button>
          </div>

          {!hideRegistrationLinks && (
            <div className="pt-3 text-center text-xs text-slate-500">
              <span>First time setting up? </span>
              <Link
                to={paths.setup.deviceRole.getHref()}
                className="font-medium text-slate-700 underline underline-offset-2 hover:text-slate-900"
              >
                Start setup wizard
              </Link>
              <span className="mx-1.5 text-slate-300">•</span>
              <Link
                to={paths.setup.user.getHref()}
                className="font-medium text-slate-700 underline underline-offset-2 hover:text-slate-900"
              >
                Create account
              </Link>
            </div>
          )}
        </>
      )}
    </Form>
  );
};
