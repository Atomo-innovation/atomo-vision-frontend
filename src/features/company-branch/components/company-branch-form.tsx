/**
 * Company branch form — setup wizard step 3.
 * Submits to POST /companies/{company_id}/branches.
 * Form always starts empty and resets after success (no older values shown).
 */

import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useState } from 'react';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Form, Input } from '@/components/ui/form';
import { useNotifications } from '@/components/ui/notifications';
import { SettingsFormSkeleton } from '@/components/ui/skeleton';
import {
  useBranch,
  useUpdateBranch,
} from '@/features/company-branch/api/manage-branch';
import { useRegisterBranch } from '@/features/company-branch/api/register-branch';
import { completeSetupStep, readSetupState } from '@/features/setup/config';
import { useMasterBranch, useMasterConfig } from '@/features/devices/roles/api/master-sync-api';
import { getErrorMessage } from '@/utils/error-handlers';
import { CompanyBranch } from '@/types/api';

import { branchSchema, type BranchFormInput } from '@/utils/validations';

const emptyBranch: BranchFormInput = {
  branchName: '',
  branchContactPersonName: '',
  branchContactPersonDesignation: '',
  branchContactPersonEmail: '',
  branchContactPersonPhone: '',
};

type FieldConfig<T> = {
  name: T;
  label: string;
  type?: string;
  autoComplete?: string;
  inputMode?: 'text' | 'none' | 'tel' | 'url' | 'email' | 'numeric' | 'decimal' | 'search';
  maxLength?: number;
  placeholder?: string;
};

const BRANCH_CONTACT_FIELDS: FieldConfig<keyof BranchFormInput>[] = [
  { name: 'branchContactPersonName', label: 'Contact Person Name *' },
  { name: 'branchContactPersonDesignation', label: 'Contact Person Designation *' },
  { name: 'branchContactPersonEmail', label: 'Contact Person Email *', type: 'email', autoComplete: 'email' },
  {
    name: 'branchContactPersonPhone',
    label: 'Contact Person Mobile No. *',
    type: 'tel',
    autoComplete: 'tel',
    inputMode: 'numeric',
    maxLength: 10,
    placeholder: '10 digits'
  },
];

type CompanyBranchFormProps = {
  onBack: () => void;
  onSuccess: () => void;
};

export const CompanyBranchForm = ({
  onBack,
  onSuccess,
}: CompanyBranchFormProps) => {
  const { addNotification } = useNotifications();

  const setup = readSetupState();
  const companyId = setup.company?.companyId || '';
  const branchId = setup.companyBranch?.branchId || '';
  const hasExistingData = Boolean(branchId && branchId !== 'synced-from-api');
  const [isEditing, setIsEditing] = useState(!hasExistingData);

  const { data: localBranchData, isLoading: isLoadingBranch } = useBranch(
    branchId && branchId !== 'synced-from-api' ? branchId : '',
  );

  const displayedBranch = localBranchData;

  const queryClient = useQueryClient();
  const updateBranch = useUpdateBranch();

  const registerBranch = useRegisterBranch({
    mutationConfig: {
      onSuccess: async (branch) => {
        if (!companyId) return;

        completeSetupStep('branch', {
          companyBranch: {
            branchId: String(branch.branch_id),
            companyId: companyId,
          },
        });

        addNotification({
          type: 'success',
          title: 'Branch registered',
          message: 'Branch saved successfully.',
        });

        await queryClient.invalidateQueries({ queryKey: ['setup-status'] });
        await queryClient.invalidateQueries({ queryKey: ['devices', 'current'] });
        onSuccess();
      },
    },
  });

  if (branchId && branchId !== 'synced-from-api' && isLoadingBranch) {
    return <SettingsFormSkeleton fields={5} />;
  }

  if (!companyId) {
    return null;
  }

  const hasValidCompanyId = companyId.trim().length > 0;
  const isPending = registerBranch.isPending || updateBranch.isPending;

  return (
    <>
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

          if (hasExistingData) {
            updateBranch.mutate(
              {
                branchId: branchId,
                data: {
                  branch_name: values.branchName,
                  branch_contact_person_name: values.branchContactPersonName,
                  branch_contact_person_email: values.branchContactPersonEmail,
                  branch_contact_person_mobile_no:
                    values.branchContactPersonPhone,
                  branch_contact_person_designation:
                    values.branchContactPersonDesignation,
                },
              },
              {
                onSuccess: async (branch) => {
                  completeSetupStep('branch', {
                    companyBranch: {
                      branchId: String(branch.branch_id || branchId),
                      companyId: companyId,
                    },
                  });

                  addNotification({
                    type: 'success',
                    title: 'Branch updated',
                    message: 'Branch updated successfully.',
                  });
                  setIsEditing(false);
                  await queryClient.invalidateQueries({ queryKey: ['setup-status'] });
                  await queryClient.invalidateQueries({ queryKey: ['devices', 'current'] });
                },
                onError: (err: any) => {
                  if (err?.response?.status === 404) {
                    registerBranch.mutate({
                      companyId: companyId,
                      ...values,
                    });
                  } else {
                    addNotification({
                      type: 'error',
                      title: 'Update failed',
                      message: getErrorMessage(err, 'Failed to update branch.'),
                    });
                  }
                },
              },
            );
          } else {
            registerBranch.mutate({
              companyId: companyId,
              ...values,
            }, {
              onError: (err: any) => {
                addNotification({
                  type: 'error',
                  title: 'Registration failed',
                  message: getErrorMessage(err, 'Failed to register branch.'),
                });
              }
            });
          }
        }}
        options={{
          mode: 'onChange',
          defaultValues: emptyBranch,
          values: displayedBranch
            ? {
              branchName: displayedBranch.branch_name,
              branchContactPersonName:
                displayedBranch.branch_contact_person_name || '',
              branchContactPersonDesignation:
                displayedBranch.branch_contact_person_designation || '',
              branchContactPersonEmail:
                displayedBranch.branch_contact_person_email || '',
              branchContactPersonPhone:
                displayedBranch.branch_contact_person_mobile_no || '',
            }
            : undefined,
        }}
      >
        {({ register, formState }) => {
          return (
            <>
              <div className="mb-6 flex items-center justify-between">
                <p className="text-sm text-slate-600">
                  Add a branch for the company.
                </p>
                <p className="text-xs font-medium text-red-500">
                  * indicates required field
                </p>
              </div>
              <div className="mb-6 flex items-center justify-end">
                {hasExistingData && !isEditing ? (
                  <Button type="button" variant="secondary" size="sm" onClick={(e) => { e.preventDefault(); setIsEditing(true); }}>
                    Edit
                  </Button>
                ) : hasExistingData && isEditing ? (
                  <Button
                    type="submit"
                    size="sm"
                    isLoading={isPending}
                    disabled={!formState.isValid || !formState.isDirty || isPending}
                  >
                    {isPending ? 'Updating...' : 'Update'}
                  </Button>
                ) : null}
              </div>

              <div className="space-y-4">
                <fieldset disabled={!isEditing} className="space-y-4">
                  <Input
                    label="Branch Name *"
                    error={formState.errors['branchName']}
                    registration={register('branchName')}
                  />

                  <div className="border-t border-slate-100 pt-4">
                    <p className="mb-3 text-sm font-medium text-slate-900">
                      Branch Contact Person
                    </p>
                    <div className="space-y-4">
                      {BRANCH_CONTACT_FIELDS.map((field) => (
                        <Input
                          key={field.name}
                          label={field.label}
                          type={field.type}
                          error={formState.errors[field.name as keyof BranchFormInput]}
                          registration={register(field.name as keyof BranchFormInput)}
                          autoComplete={field.autoComplete}
                          inputMode={field.inputMode}
                          maxLength={field.maxLength}
                          placeholder={field.placeholder}
                        />
                      ))}
                    </div>
                  </div>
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
                      Continue
                    </Button>
                  )}
                </div>
              </div>
            </>
          );
        }}
      </Form>
    </>
  );
};
