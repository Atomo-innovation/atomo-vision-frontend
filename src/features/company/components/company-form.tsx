/**
 * Company registration form — setup wizard step 2.
 * Submits to POST /companies, then saves company_id in setup state.
 * Form always starts empty (no older values shown when revisiting).
 */

import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useState } from 'react';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Form, Input } from '@/components/ui/form';
import { FieldWrapper } from '@/components/ui/form/field-wrapper';
import { useNotifications } from '@/components/ui/notifications';
import { SettingsFormSkeleton } from '@/components/ui/skeleton';
import {
  useCompany,
  useUpdateCompany,
} from '@/features/company/api/manage-company';
import { useRegisterCompany } from '@/features/company/api/register-company';
import { completeSetupStep, readSetupState } from '@/features/setup/config';
import { useMasterCompany, useMasterConfig } from '@/features/devices/roles/api/master-sync-api';
import { getErrorMessage } from '@/utils/error-handlers';
import { Company } from '@/types/api';

import { companySchema, type CompanyFormInput } from '@/utils/validations';

const emptyCompany: CompanyFormInput = {
  companyName: '',
  companyDescription: '',
  contactPersonName: '',
  contactPersonDesignation: '',
  contactPersonEmail: '',
  contactPersonMobile: '',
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

const CONTACT_FIELDS: FieldConfig<keyof CompanyFormInput>[] = [
  { name: 'contactPersonName', label: 'Contact Person Name *' },
  { name: 'contactPersonDesignation', label: 'Contact Person Designation *' },
  { name: 'contactPersonEmail', label: 'Contact Person Email *', type: 'email', autoComplete: 'email' },
  {
    name: 'contactPersonMobile',
    label: 'Contact Person Mobile No. *',
    type: 'tel',
    autoComplete: 'tel',
    inputMode: 'numeric',
    maxLength: 10,
    placeholder: '10 digits'
  },
];

type CompanyFormProps = {
  onBack: () => void;
  onSuccess: () => void;
};

export const CompanyForm = ({ onBack, onSuccess }: CompanyFormProps) => {
  const { addNotification } = useNotifications();

  const setupState = readSetupState();
  const companyId = setupState.company?.companyId || '';
  const hasExistingData = Boolean(companyId && companyId !== 'synced-from-api');
  const [isEditing, setIsEditing] = useState(!hasExistingData);

  const { data: localCompanyData, isLoading: isLoadingCompany } = useCompany(
    companyId && companyId !== 'synced-from-api' ? companyId : '',
  );

  const queryClient = useQueryClient();
  const displayedCompany = localCompanyData;

  const updateCompany = useUpdateCompany();

  const registerCompany = useRegisterCompany({
    mutationConfig: {
      onSuccess: async (company) => {
        completeSetupStep('company', {
          company: {
            companyId: String(company.company_id),
          },
        });

        addNotification({
          type: 'success',
          title: 'Company registered',
          message: 'Company saved successfully.',
        });

        await queryClient.invalidateQueries({ queryKey: ['setup-status'] });
        await queryClient.invalidateQueries({ queryKey: ['devices', 'current'] });
        onSuccess();
      },
    },
  });

  if (companyId && companyId !== 'synced-from-api' && isLoadingCompany) {
    return <SettingsFormSkeleton fields={5} />;
  }

  const isPending = registerCompany.isPending || updateCompany.isPending;

  return (
    <>
      <Form
        schema={companySchema}
        onSubmit={(values: CompanyFormInput) => {
          if (hasExistingData) {
            updateCompany.mutate(
              {
                companyId: companyId,
                data: {
                  company_name: values.companyName,
                  company_description: values.companyDescription,
                  contact_person_name: values.contactPersonName,
                  contact_person_designation: values.contactPersonDesignation,
                  contact_person_email: values.contactPersonEmail,
                  contact_person_mobile_no: values.contactPersonMobile,
                },
              },
              {
                onSuccess: async (company) => {
                  completeSetupStep('company', {
                    company: {
                      companyId: String(company.company_id || companyId),
                    },
                  });

                  addNotification({
                    type: 'success',
                    title: 'Company updated',
                    message: 'Company saved successfully.',
                  });
                  setIsEditing(false);
                  await queryClient.invalidateQueries({ queryKey: ['setup-status'] });
                  await queryClient.invalidateQueries({ queryKey: ['devices', 'current'] });
                },
                onError: (err: any) => {
                  if (err?.response?.status === 404) {
                    registerCompany.mutate({ ...values, companyDescription: values.companyDescription || '' });
                  } else {
                    addNotification({
                      type: 'error',
                      title: 'Update failed',
                      message: getErrorMessage(err, 'Failed to update company.'),
                    });
                  }
                },
              },
            );
          } else {
            registerCompany.mutate({ ...values, companyDescription: values.companyDescription || '' }, {
              onError: (err: any) => {
                addNotification({
                  type: 'error',
                  title: 'Registration failed',
                  message: getErrorMessage(err, 'Failed to register company.'),
                });
              }
            });
          }
        }}
        options={{
          mode: 'onChange',
          defaultValues: emptyCompany,
          values: displayedCompany
            ? {
              companyName: displayedCompany.company_name,
              companyDescription: displayedCompany.company_description || '',
              contactPersonName: displayedCompany.contact_person_name || '',
              contactPersonDesignation:
                displayedCompany.contact_person_designation || '',
              contactPersonEmail: displayedCompany.contact_person_email || '',
              contactPersonMobile:
                displayedCompany.contact_person_mobile_no || '',
            }
            : undefined,
        }}
      >
        {({ register, formState }) => {
          return (
            <>
              <div className="mb-6 flex items-center justify-between">
                <p className="text-sm text-slate-600">
                  Enter your company and primary contact details.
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
                    label="Company Name *"
                    error={formState.errors['companyName']}
                    registration={register('companyName')}
                  />

                  <FieldWrapper
                    label="Company Description"
                    error={formState.errors['companyDescription']}
                  >
                    <textarea
                      className="flex min-h-[88px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                      {...register('companyDescription')}
                    />
                  </FieldWrapper>

                  <div className="border-t border-slate-100 pt-4">
                    <p className="mb-3 text-sm font-medium text-slate-900">
                      Contact Person
                    </p>
                    <div className="space-y-4">
                      {CONTACT_FIELDS.map((field) => (
                        <Input
                          key={field.name}
                          label={field.label}
                          type={field.type}
                          error={formState.errors[field.name as keyof CompanyFormInput]}
                          registration={register(field.name as keyof CompanyFormInput)}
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
