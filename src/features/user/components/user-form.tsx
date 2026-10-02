/**
 * User form — setup wizard step 5.
 * Creates a new account for the company, then continues to login.
 * Form always starts empty and resets after success (no older values shown).
 */

import { AlertCircle } from 'lucide-react';
import { useRef } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { useQueryClient, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { useState, useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { Form, Input } from '@/components/ui/form';
import { useNotifications } from '@/components/ui/notifications';
import { paths } from '@/config/paths';
import { useCompanies } from '@/features/company/api/manage-company';
import { useBranches, useBranch } from '@/features/company-branch/api/manage-branch';
import {
  completeSetupStep,
  readSetupState,
} from '@/features/setup/config';
import { useRegisterUser } from '@/features/user/api/register-user';
import { getCompanyUser, useUpdateCompanyUser } from '@/features/users/api/manage-users';
import { getRegisterErrorMessage } from '@/utils/error-handlers';

import { z } from 'zod';
import { userSchema, type UserFormInput } from '@/utils/validations';

const editUserSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email address'),
});

const emptyUser: UserFormInput = {
  name: '',
  email: '',
  password: '',
  confirmPassword: '',
};

type UserFormProps = {
  onBack: () => void;
  onSuccess: () => void;
};

const USER_FIELDS = [
  { name: 'name', label: 'Name *', type: 'text', autoComplete: 'name' },
  { name: 'email', label: 'Email *', type: 'email', autoComplete: 'email' },
  { name: 'password', label: 'Password *', type: 'password', autoComplete: 'new-password' },
  { name: 'confirmPassword', label: 'Confirm Password *', type: 'password', autoComplete: 'new-password' },
] as const;

export const UserForm = ({ onBack, onSuccess }: UserFormProps) => {
  const { addNotification } = useNotifications();
  const resetRef = useRef<UseFormReturn<any>['reset'] | null>(null);
  const queryClient = useQueryClient();

  const { data: companies } = useCompanies();
  const defaultCompany = companies?.[0];

  const setup = readSetupState();
  const rawCompanyId = setup.company?.companyId;
  const resolvedCompanyId =
    rawCompanyId && rawCompanyId !== 'synced-from-api'
      ? rawCompanyId
      : defaultCompany?.company_id
        ? String(defaultCompany.company_id)
        : rawCompanyId || '';

  const activeCompany = companies?.find(c => String(c.company_id) === resolvedCompanyId) || defaultCompany;

  const companyId = resolvedCompanyId;
  const { data: existingBranches } = useBranches(companyId);
  const defaultBranch = existingBranches?.[0];
  const matchedBranch = existingBranches?.find(
    (b) => String(b.branch_id) === setup.companyBranch?.branchId,
  );
  const activeBranch = matchedBranch || defaultBranch;

  const userId = setup.user?.userId || '';
  const hasExistingData = Boolean(userId && userId !== 'synced-from-api' && userId !== 'existing-user-login');
  const [isEditing, setIsEditing] = useState(!hasExistingData);

  useEffect(() => {
    if (hasExistingData) {
      setIsEditing(false);
    }
  }, [hasExistingData]);

  const { data: localUserData, isLoading: isLoadingUser } = useQuery({
    queryKey: ['user', userId],
    queryFn: () => getCompanyUser(userId),
    enabled: hasExistingData,
    staleTime: 0,
    refetchOnMount: 'always',
  });

  const displayedUser = localUserData;
  const updateCompanyUser = useUpdateCompanyUser();

  const registerUser = useRegisterUser({
    mutationConfig: {
      onSuccess: async (user) => {
        if (!activeCompany?.company_id) return;

        completeSetupStep('user', {
          user: {
            userId: user.userId,
          },
        });
        resetRef.current?.(emptyUser);
        addNotification({
          type: 'success',
          title: 'Account created',
          message: 'You can now log in with your email and password.',
        });
        await queryClient.invalidateQueries({ queryKey: ['setup-status'] });
        await queryClient.invalidateQueries({ queryKey: ['devices', 'current'] });
        onSuccess();
      },
    },
  });

  if (!activeCompany?.company_id || !activeBranch?.branch_id) {
    return null;
  }

  if (hasExistingData && isLoadingUser) {
    return (
      <div className="flex h-48 items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-slate-900"></div>
      </div>
    );
  }

  const isPending = registerUser.isPending || updateCompanyUser.isPending;

  const handleGoToLogin = () => {
    completeSetupStep('user', {
      user: { userId: 'existing-user-login' },
    } as any);
  };

  return (
    <>
      <p className="mb-6 text-sm text-slate-600">
        {hasExistingData ? 'Review or update the admin account details for the company.' : 'Create a new account for the company. The first user is created as Owner. You will log in with this email and password on the next step.'}
      </p>

      <div className="mb-6 flex items-center justify-end">
        {hasExistingData && !isEditing ? (
          <Button type="button" variant="secondary" size="sm" onClick={(e) => { e.preventDefault(); setIsEditing(true); }}>
            Edit
          </Button>
        ) : hasExistingData && isEditing ? (
          <Button 
            type="submit" 
            size="sm"
            form="user-setup-form"
            isLoading={isPending}
            disabled={isPending}
          >
            {isPending ? 'Updating...' : 'Update'}
          </Button>
        ) : null}
      </div>

      <div className="mb-6 space-y-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Company Name
          </p>
          <p className="mt-1 font-mono text-sm text-slate-800">
            {activeCompany?.company_name || 'Loading...'}
          </p>
        </div>
        <div className="border-t border-slate-200 pt-3">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Branch name
          </p>
          <p className="mt-1 font-mono text-sm text-slate-800">
            {activeBranch?.branch_name || 'Loading...'}
          </p>
        </div>
      </div>

      {registerUser.isError && (
        <div
          role="alert"
          aria-live="assertive"
          className="mb-6 rounded-md border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="mt-0.5 size-5 shrink-0 text-rose-600"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="font-semibold text-rose-900">Registration Failed</p>
              <p className="text-rose-700">
                {getRegisterErrorMessage(registerUser.error)}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2 text-xs">
                <Link
                  to={paths.setup.login.getHref()}
                  onClick={handleGoToLogin}
                  className="inline-flex items-center rounded-md bg-rose-700 px-3 py-1.5 font-medium text-white shadow-sm hover:bg-rose-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"
                >
                  Proceed to Log In &rarr;
                </Link>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => registerUser.reset()}
                  className="border-rose-300 text-rose-900 hover:bg-rose-100"
                >
                  Dismiss
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      <Form
        id="user-setup-form"
        schema={(hasExistingData && isEditing ? editUserSchema : userSchema) as any}
        onSubmit={(values: any) => {
          if (hasExistingData) {
            updateCompanyUser.mutate({
              userId,
              data: { name: values.name, email: values.email },
            }, {
              onSuccess: async () => {
                addNotification({
                  type: 'success',
                  title: 'Account updated',
                  message: 'User details updated successfully.',
                });
                setIsEditing(false);
                await queryClient.invalidateQueries({ queryKey: ['setup-status'] });
              },
              onError: (err: any) => {
                addNotification({
                  type: 'error',
                  title: 'Update Failed',
                  message: getRegisterErrorMessage(err),
                });
              }
            });
          } else {
            registerUser.mutate({
              companyId: companyId,
              name: values.name!,
              email: values.email!,
              password: values.password!,
            });
          }
        }}
        options={{
          mode: 'onChange',
          defaultValues: emptyUser,
          values: displayedUser ? {
            name: displayedUser.name,
            email: displayedUser.email,
            password: '',
            confirmPassword: '',
          } : undefined,
        }}
      >
        {({ register, formState, reset }) => {
          resetRef.current = reset;

          return (
            <div className="space-y-4">
              <fieldset disabled={!isEditing} className="space-y-4">
                {USER_FIELDS.map((field) => {
                  if (hasExistingData && (field.name === 'password' || field.name === 'confirmPassword')) {
                    return null;
                  }
                  return (
                    <Input
                      key={field.name}
                      type={field.type}
                      label={field.label}
                      error={(formState.errors as any)[field.name]}
                      registration={register(field.name as any)}
                      autoComplete={field.autoComplete}
                    />
                  );
                })}
              </fieldset>

              <div className="flex items-center justify-between pt-4">
                <Button type="button" variant="outline" onClick={onBack}>
                  Back
                </Button>
                {hasExistingData ? (
                  <Button type="button" onClick={onSuccess}>
                    Continue
                  </Button>
                ) : (
                  <Button
                    type="submit"
                    isLoading={isPending}
                    disabled={!formState.isValid || isPending}
                  >
                    Create account
                  </Button>
                )}
              </div>

              <p className="pt-2 text-center text-sm text-slate-600">
                Already have an account?{' '}
                <Link
                  to={paths.setup.login.getHref()}
                  onClick={handleGoToLogin}
                  className="font-medium text-slate-900 underline underline-offset-2 hover:text-slate-700"
                >
                  Log in
                </Link>
              </p>
            </div>
          );
        }}
      </Form>
    </>
  );
};
