/**
 * Company branch form — setup wizard step 3.
 * Submits to POST /v1/companies/{company_id}/branches.
 * Form always starts empty and resets after success (no older values shown).
 */

import { useEffect, useRef } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Form, Input } from '@/components/ui/form';
import { useNotifications } from '@/components/ui/notifications';
import { Spinner } from '@/components/ui/spinner';
import { useBranch, useUpdateBranch } from '@/features/company-branch/api/manage-branch';
import { useRegisterBranch } from '@/features/company-branch/api/register-branch';
import { completeSetupStep, readSetupState } from '@/features/setup/config';

const branchSchema = z.object({
  branchName: z
    .string()
    .trim()
    .min(3, 'Must be at least 3 characters')
    .max(64, 'Must be at most 64 characters')
    .regex(/[a-zA-Z]/, 'Must include at least one letter'),
  branchContactPersonName: z
    .string()
    .trim()
    .min(3, 'Must be at least 3 characters')
    .max(64, 'Must be at most 64 characters')
    .regex(/[a-zA-Z]/, 'Must include at least one letter'),
  branchContactPersonDesignation: z
    .string()
    .trim()
    .min(2, 'Must be at least 2 characters')
    .max(64, 'Must be at most 64 characters')
    .regex(/[a-zA-Z]/, 'Must include at least one letter'),
  branchContactPersonEmail: z
    .string()
    .trim()
    .min(1, 'Required')
    .email('Invalid email'),
  branchContactPersonPhone: z
    .string()
    .trim()
    .regex(/^\d{10}$/, 'Mobile number must be exactly 10 digits'),
});

type BranchFormInput = z.infer<typeof branchSchema>;

const emptyBranch: BranchFormInput = {
  branchName: '',
  branchContactPersonName: '',
  branchContactPersonDesignation: '',
  branchContactPersonEmail: '',
  branchContactPersonPhone: '',
};

type CompanyBranchFormProps = {
  onBack: () => void;
  onSuccess: () => void;
};

export const CompanyBranchForm = ({
  onBack,
  onSuccess,
}: CompanyBranchFormProps) => {
  const { addNotification } = useNotifications();
  const resetRef = useRef<UseFormReturn<BranchFormInput>['reset'] | null>(null);
  const setup = readSetupState();
  const company = setup.company;
  const branchId = setup.companyBranch?.branchId;

  const { data: branchData, isLoading: isLoadingBranch } = useBranch(branchId || '');

  useEffect(() => {
    if (branchData) {
      resetRef.current?.({
        branchName: branchData.branch_name,
        branchContactPersonName: branchData.branch_contact_person_name || '',
        branchContactPersonDesignation: branchData.branch_contact_person_designation || '',
        branchContactPersonEmail: branchData.branch_contact_person_email || '',
        branchContactPersonPhone: branchData.branch_contact_person_mobile_no || '',
      });
    }
  }, [branchData]);

  const updateBranch = useUpdateBranch();

  const registerBranch = useRegisterBranch({
    mutationConfig: {
      onSuccess: (branch, variables) => {
        if (!company?.companyId) return;

        completeSetupStep('branch', {
          companyBranch: {
            branchId: String(branch.branch_id),
            companyId: company.companyId,
            branchName: variables.branchName,
          },
        });

        resetRef.current?.(emptyBranch);

        addNotification({
          type: 'success',
          title: 'Branch registered',
          message: 'Branch saved successfully.',
        });

        onSuccess();
      },
    },
  });

  if (!company?.companyId) {
    return null;
  }

  if (branchId && isLoadingBranch) {
    return (
      <div className="flex h-48 items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  const hasValidCompanyId = company.companyId.trim().length > 0;
  const isPending = registerBranch.isPending || updateBranch.isPending;

  return (
    <>
      <p className="mb-6 text-sm text-slate-600">
        Add a branch for {company.companyName}.
      </p>

      <Form
        schema={branchSchema}
        onSubmit={(values: BranchFormInput) => {
          if (!hasValidCompanyId) {
            addNotification({
              type: 'error',
              title: 'Company required',
              message:
                'Register the company with the backend first, then add a branch.',
            });
            return;
          }

          if (branchId) {
            updateBranch.mutate(
              {
                branchId,
                data: {
                  branch_name: values.branchName,
                  branch_contact_person_name: values.branchContactPersonName,
                  branch_contact_person_email: values.branchContactPersonEmail,
                  branch_contact_person_mobile_no: values.branchContactPersonPhone,
                  branch_contact_person_designation: values.branchContactPersonDesignation,
                }
              },
              {
                onSuccess: (branch) => {
                  completeSetupStep('branch', {
                    companyBranch: {
                      branchId: String(branch.branch_id),
                      companyId: company.companyId,
                      branchName: values.branchName,
                    },
                  });

                  addNotification({
                    type: 'success',
                    title: 'Branch updated',
                    message: 'Branch updated successfully.',
                  });

                  onSuccess();
                }
              }
            );
          } else {
            registerBranch.mutate({
              companyId: company.companyId,
              ...values,
            });
          }
        }}
        options={{
          defaultValues: emptyBranch,
        }}
      >
        {({ register, formState, reset }) => {
          resetRef.current = reset;

          return (
            <div className="space-y-4">
              <Input
                label="Branch Name"
                error={formState.errors['branchName']}
                registration={register('branchName')}
              />

              <div className="border-t border-slate-100 pt-4">
                <p className="mb-3 text-sm font-medium text-slate-900">
                  Branch Contact Person
                </p>
                <div className="space-y-4">
                  <Input
                    label="Contact Person Name"
                    error={formState.errors['branchContactPersonName']}
                    registration={register('branchContactPersonName')}
                  />
                  <Input
                    label="Contact Person Designation"
                    error={formState.errors['branchContactPersonDesignation']}
                    registration={register('branchContactPersonDesignation')}
                  />
                  <Input
                    type="email"
                    label="Contact Person Email"
                    error={formState.errors['branchContactPersonEmail']}
                    registration={register('branchContactPersonEmail')}
                    autoComplete="email"
                  />
                  <Input
                    type="tel"
                    label="Contact Person Mobile No."
                    error={formState.errors['branchContactPersonPhone']}
                    registration={register('branchContactPersonPhone')}
                    autoComplete="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="10 digits"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <Button type="button" variant="outline" onClick={onBack}>
                  Back
                </Button>
                <Button type="submit" isLoading={isPending}>
                  Continue
                </Button>
              </div>
            </div>
          );
        }}
      </Form>
    </>
  );
};
