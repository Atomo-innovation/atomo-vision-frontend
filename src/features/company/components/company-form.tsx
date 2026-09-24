/**
 * Company registration form — setup wizard step 2.
 * Submits to POST /v1/companies, then saves company_id in setup state.
 * Form always starts empty (no older values shown when revisiting).
 */

import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Form, Input } from '@/components/ui/form';
import { FieldWrapper } from '@/components/ui/form/field-wrapper';
import { useNotifications } from '@/components/ui/notifications';
import { SettingsFormSkeleton } from '@/components/ui/skeleton';
import {
  useCompanies,
  useCompany,
  useUpdateCompany,
} from '@/features/company/api/manage-company';
import { useRegisterCompany } from '@/features/company/api/register-company';
import { useDiscoverMasters } from '@/features/devices/roles/api/discover-masters';
import { useDeviceRoleStatus } from '@/features/devices/roles/api/get-role-status';
import { completeSetupStep, readSetupState } from '@/features/setup/config';
import { Company } from '@/types/api';

const companySchema = z.object({
  companyName: z
    .string()
    .trim()
    .min(3, 'Must be at least 3 characters')
    .max(64, 'Must be at most 64 characters')
    .regex(/[a-zA-Z]/, 'Must include at least one letter'),
  companyDescription: z
    .string()
    .trim()
    .min(1, 'Required')
    .max(256, 'Must be at most 256 characters'),
  contactPersonName: z
    .string()
    .trim()
    .min(3, 'Must be at least 3 characters')
    .max(64, 'Must be at most 64 characters')
    .regex(/[a-zA-Z]/, 'Must include at least one letter'),
  contactPersonDesignation: z
    .string()
    .trim()
    .min(2, 'Must be at least 2 characters')
    .max(64, 'Must be at most 64 characters')
    .regex(/[a-zA-Z]/, 'Must include at least one letter'),
  contactPersonEmail: z
    .string()
    .trim()
    .min(1, 'Required')
    .email('Invalid email'),
  contactPersonMobile: z
    .string()
    .trim()
    .regex(/^\d{10}$/, 'Mobile number must be exactly 10 digits'),
});

type CompanyFormInput = z.infer<typeof companySchema>;

const emptyCompany: CompanyFormInput = {
  companyName: '',
  companyDescription: '',
  contactPersonName: '',
  contactPersonDesignation: '',
  contactPersonEmail: '',
  contactPersonMobile: '',
};

type CompanyFormProps = {
  onBack: () => void;
  onSuccess: () => void;
};

export const CompanyForm = ({ onBack, onSuccess }: CompanyFormProps) => {
  const { addNotification } = useNotifications();

  const { data: roleStatus, isLoading: isLoadingRole } = useDeviceRoleStatus();
  const isSlave = roleStatus?.role === 'slave' || roleStatus?.role === 'client';

  const { data: masters, isLoading: isLoadingMasters } =
    useDiscoverMasters(isSlave);
  const masterIp = roleStatus?.master_ip || masters?.[0]?.ip;

  const masterDeviceName =
    roleStatus?.device_name ||
    (masters && masters.length > 0 ? masters[0].device_name : null);

  const { data: masterConfig, isLoading: isLoadingMasterConfig } = useQuery({
    queryKey: ['master-config', masterIp, masterDeviceName],
    queryFn: async () => {
      const res = await axios.get(
        `http://${masterIp}:8000/v1/devices/by-name/${masterDeviceName}/config`,
      );
      return res.data;
    },
    enabled: isSlave && !!masterIp && !!masterDeviceName,
    refetchInterval: isSlave ? 3000 : false,
  });

  const masterCompanyId = masterConfig?.company_id;

  const { data: exactMasterCompany, isLoading: isLoadingExactMasterCompany } =
    useQuery({
      queryKey: ['exact-master-company', masterIp, masterCompanyId],
      queryFn: async () => {
        const res = await axios.get(
          `http://${masterIp}:8000/v1/companies/${masterCompanyId}`,
        );
        return (res.data?.data || res.data) as Company;
      },
      enabled: isSlave && !!masterIp && !!masterCompanyId,
      refetchInterval: isSlave ? 3000 : false,
    });

  const { data: companies, isLoading: isLoadingCompanies } = useCompanies();
  const existingCompany = companies?.[0];

  const setupState = readSetupState();
  const matchedCompany = companies?.find(
    (c) => String(c.company_id) === setupState.company?.companyId,
  );
  const activeCompany = matchedCompany || existingCompany;
  const companyId = activeCompany ? String(activeCompany.company_id) : '';
  const deviceId = setupState.device?.deviceId;

  const { data: localCompanyData, isLoading: isLoadingCompany } = useCompany(
    !isSlave && companyId ? companyId : '',
  );

  const displayedCompany = isSlave
    ? exactMasterCompany
    : localCompanyData || activeCompany;

  const updateCompany = useUpdateCompany();

  const registerCompany = useRegisterCompany({
    mutationConfig: {
      onSuccess: (company, variables) => {
        completeSetupStep('company', {
          company: {
            companyId: String(company.company_id),
            companyName: variables.companyName,
            companyDescription: variables.companyDescription,
            contactPersonName: variables.contactPersonName,
            contactPersonDesignation: variables.contactPersonDesignation,
            contactPersonEmail: variables.contactPersonEmail,
            contactPersonMobile: variables.contactPersonMobile,
          },
        });

        addNotification({
          type: 'success',
          title: 'Company registered',
          message: 'Company saved successfully.',
        });

        onSuccess();
      },
    },
  });

  if (
    isLoadingRole ||
    isLoadingCompanies ||
    (isSlave &&
      (isLoadingMasters ||
        isLoadingMasterConfig ||
        isLoadingExactMasterCompany)) ||
    (!isSlave && companyId && isLoadingCompany)
  ) {
    return <SettingsFormSkeleton fields={5} />;
  }

  const isPending = registerCompany.isPending || updateCompany.isPending;

  return (
    <>
      <p className="mb-6 text-sm text-slate-600">
        Enter your company and primary contact details.
      </p>

      <Form
        schema={companySchema}
        onSubmit={(values: CompanyFormInput) => {
          if (isSlave) {
            completeSetupStep('company', {
              company: {
                companyId: String(displayedCompany?.company_id || ''),
                companyName: displayedCompany?.company_name || '',
                companyDescription: displayedCompany?.company_description || '',
                contactPersonName: displayedCompany?.contact_person_name || '',
                contactPersonDesignation:
                  displayedCompany?.contact_person_designation || '',
                contactPersonEmail:
                  displayedCompany?.contact_person_email || '',
                contactPersonMobile:
                  displayedCompany?.contact_person_mobile_no || '',
              },
            });
            onSuccess();
            return;
          }

          const targetCompanyId =
            !isSlave && activeCompany ? String(activeCompany.company_id) : '';
          const isSameCompany =
            Boolean(targetCompanyId) &&
            (values.companyName === displayedCompany?.company_name ||
              values.companyName === setupState.company?.companyName ||
              values.companyName === existingCompany?.company_name);

          if (targetCompanyId && isSameCompany) {
            updateCompany.mutate(
              {
                companyId: targetCompanyId,
                data: {
                  company_name: values.companyName,
                  company_description: values.companyDescription,
                  contact_person_name: values.contactPersonName,
                  contact_person_designation: values.contactPersonDesignation,
                  contact_person_email: values.contactPersonEmail,
                  contact_person_mobile_no: values.contactPersonMobile,
                  device_id: deviceId,
                },
              },
              {
                onSuccess: (company) => {
                  completeSetupStep('company', {
                    company: {
                      companyId: String(company.company_id || targetCompanyId),
                      companyName: values.companyName,
                      companyDescription: values.companyDescription,
                      contactPersonName: values.contactPersonName,
                      contactPersonDesignation: values.contactPersonDesignation,
                      contactPersonEmail: values.contactPersonEmail,
                      contactPersonMobile: values.contactPersonMobile,
                    },
                  });

                  addNotification({
                    type: 'success',
                    title: 'Company updated',
                    message: 'Company saved successfully.',
                  });

                  onSuccess();
                },
                onError: (err: any) => {
                  if (err?.response?.status === 404) {
                    registerCompany.mutate({ ...values, deviceId });
                  }
                },
              },
            );
          } else {
            registerCompany.mutate({ ...values, deviceId });
          }
        }}
        options={{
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
            <div className="space-y-4">
              <Input
                label="Company Name"
                error={formState.errors['companyName']}
                registration={register('companyName')}
                disabled={isSlave}
              />

              <FieldWrapper
                label="Company Description"
                error={formState.errors['companyDescription']}
              >
                <textarea
                  className="flex min-h-[88px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={isSlave}
                  {...register('companyDescription')}
                />
              </FieldWrapper>

              <div className="border-t border-slate-100 pt-4">
                <p className="mb-3 text-sm font-medium text-slate-900">
                  Contact Person
                </p>
                <div className="space-y-4">
                  <Input
                    label="Contact Person Name"
                    error={formState.errors['contactPersonName']}
                    registration={register('contactPersonName')}
                    disabled={isSlave}
                  />
                  <Input
                    label="Contact Person Designation"
                    error={formState.errors['contactPersonDesignation']}
                    registration={register('contactPersonDesignation')}
                    disabled={isSlave}
                  />
                  <Input
                    type="email"
                    label="Contact Person Email"
                    error={formState.errors['contactPersonEmail']}
                    registration={register('contactPersonEmail')}
                    autoComplete="email"
                    disabled={isSlave}
                  />
                  <Input
                    type="tel"
                    label="Contact Person Mobile No."
                    error={formState.errors['contactPersonMobile']}
                    registration={register('contactPersonMobile')}
                    autoComplete="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="10 digits"
                    disabled={isSlave}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <Button type="button" variant="outline" onClick={onBack}>
                  Back
                </Button>
                <Button type="submit" isLoading={isSlave ? false : isPending}>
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
