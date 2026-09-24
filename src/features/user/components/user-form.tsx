/**
 * User form — setup wizard step 5.
 * Creates a new account for the company, then continues to login.
 * Form always starts empty and resets after success (no older values shown).
 */

import axios from 'axios';
import { AlertCircle } from 'lucide-react';
import { useRef } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Form, Input, Select } from '@/components/ui/form';
import { useNotifications } from '@/components/ui/notifications';
import { paths } from '@/config/paths';
import { useCompanies } from '@/features/company/api/manage-company';
import { useBranches } from '@/features/company-branch/api/manage-branch';
import {
  completeSetupStep,
  readSetupState,
  SETUP_ROLES,
} from '@/features/setup/config';
import { useRegisterUser } from '@/features/user/api/register-user';

const userSchema = z.object({
  roleId: z.string().min(1, 'Required'),
  name: z.string().min(1, 'Required').max(80, 'Too long'),
  email: z.string().min(1, 'Required').email('Invalid email'),
  password: z
    .string()
    .min(8, 'Must be at least 8 characters')
    .max(32, 'Must be at most 32 characters'),
});

type UserFormInput = z.infer<typeof userSchema>;

const emptyUser: UserFormInput = {
  roleId: SETUP_ROLES[0].roleId,
  name: '',
  email: '',
  password: '',
};

type UserFormProps = {
  onBack: () => void;
  onSuccess: () => void;
};

const getRegisterErrorMessage = (error: unknown): string => {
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

export const UserForm = ({ onBack, onSuccess }: UserFormProps) => {
  const { addNotification } = useNotifications();
  const resetRef = useRef<UseFormReturn<UserFormInput>['reset'] | null>(null);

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

  const company =
    setup.company && setup.company.companyId !== 'synced-from-api'
      ? setup.company
      : defaultCompany
        ? {
            companyId: String(defaultCompany.company_id),
            companyName: defaultCompany.company_name,
            companyDescription: defaultCompany.company_description || '',
            contactPersonName: defaultCompany.contact_person_name || '',
            contactPersonDesignation:
              defaultCompany.contact_person_designation || '',
            contactPersonEmail: defaultCompany.contact_person_email || '',
            contactPersonMobile: defaultCompany.contact_person_mobile_no || '',
          }
        : setup.company;

  const companyId = resolvedCompanyId;
  const { data: existingBranches } = useBranches(companyId);
  const defaultBranch = existingBranches?.[0];
  const matchedBranch = existingBranches?.find(
    (b) => String(b.branch_id) === setup.companyBranch?.branchId,
  );
  const activeBranch = matchedBranch || defaultBranch;
  const branch = activeBranch
    ? {
        branchId: String(activeBranch.branch_id),
        companyId,
        branchName: activeBranch.branch_name,
      }
    : setup.companyBranch;

  const registerUser = useRegisterUser({
    mutationConfig: {
      onSuccess: (user, variables) => {
        if (!company?.companyId) return;

        completeSetupStep('user', {
          user: {
            userId: user.userId,
            roleId: variables.roleId,
            companyId: company.companyId,
            name: variables.name,
            email: variables.email,
          },
        });
        resetRef.current?.(emptyUser);
        addNotification({
          type: 'success',
          title: 'Account created',
          message: 'You can now log in with your email and password.',
        });
        onSuccess();
      },
    },
  });

  if (!company?.companyId || !branch?.branchId) {
    return null;
  }

  return (
    <>
      <p className="mb-6 text-sm text-slate-600">
        Create a new account for {company.companyName}. The first user is
        created as Owner. You will log in with this email and password on the
        next step.
      </p>

      <div className="mb-6 space-y-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            User ID
          </p>
          <p className="mt-1 font-mono text-sm text-slate-800">
            Will be assigned automatically on continue
          </p>
        </div>
        <div className="border-t border-slate-200 pt-3">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Company ID
          </p>
          <p className="mt-1 font-mono text-sm text-slate-800">
            {company.companyId}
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
                  onClick={() => {
                    completeSetupStep('user', {
                      user: { userId: 'existing-user-login' },
                    } as any);
                  }}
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
        schema={userSchema}
        onSubmit={(values: UserFormInput) => {
          registerUser.mutate({
            companyId: company.companyId,
            name: values.name,
            email: values.email,
            password: values.password,
            roleId: values.roleId,
          });
        }}
        options={{
          defaultValues: emptyUser,
        }}
      >
        {({ register, formState, reset }) => {
          resetRef.current = reset;

          return (
            <div className="space-y-4">
              <Select
                label="Role"
                error={formState.errors['roleId']}
                registration={register('roleId')}
                options={SETUP_ROLES.map((r) => ({
                  label: r.label,
                  value: r.roleId,
                }))}
              />
              <Input
                label="Name"
                error={formState.errors['name']}
                registration={register('name')}
                autoComplete="name"
              />
              <Input
                type="email"
                label="Email"
                error={formState.errors['email']}
                registration={register('email')}
                autoComplete="email"
              />
              <Input
                type="password"
                label="Password"
                error={formState.errors['password']}
                registration={register('password')}
                autoComplete="new-password"
              />

              <div className="flex flex-wrap gap-3 pt-2">
                <Button type="button" variant="outline" onClick={onBack}>
                  Back
                </Button>
                <Button type="submit" isLoading={registerUser.isPending}>
                  Create account
                </Button>
              </div>

              <p className="pt-2 text-center text-sm text-slate-600">
                Already have an account?{' '}
                <Link
                  to={paths.setup.login.getHref()}
                  onClick={() => {
                    completeSetupStep('user', {
                      user: { userId: 'existing-user-login' },
                    } as any);
                  }}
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
