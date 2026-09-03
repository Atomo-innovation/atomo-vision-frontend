/**
 * Company branch form — setup wizard step 3.
 * Submits to POST /v1/companies/{company_id}/branches.
 * Form always starts empty and resets after success (no older values shown).
 */

import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { useEffect, useRef } from 'react';
import type { UseFormReturn } from 'react-hook-form';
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
import { useDiscoverMasters } from '@/features/devices/roles/api/discover-masters';
import { useDeviceRoleStatus } from '@/features/devices/roles/api/get-role-status';
import { completeSetupStep, readSetupState } from '@/features/setup/config';
import { CompanyBranch } from '@/types/api';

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
  const { data: roleStatus, isLoading: isLoadingRole } = useDeviceRoleStatus();
  const isSlave = roleStatus?.role === 'slave' || roleStatus?.role === 'client';

  const setup = readSetupState();
  const company = setup.company;
  const deviceId = setup.device?.deviceId;

  const { data: masters, isLoading: isLoadingMasters } =
    useDiscoverMasters(isSlave);
  const masterIp = masters?.[0]?.ip;
  const masterDeviceName = masters?.[0]?.device_name;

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

  const masterBranchId = masterConfig?.branch_id;

  const { data: exactMasterBranch, isLoading: isLoadingExactMasterBranch } =
    useQuery({
      queryKey: ['exact-master-branch', masterIp, masterBranchId],
      queryFn: async () => {
        const res = await axios.get(
          `http://${masterIp}:8000/v1/branches/${masterBranchId}`,
        );
        return (res.data?.data || res.data) as CompanyBranch;
      },
      enabled: isSlave && !!masterIp && !!masterBranchId,
      refetchInterval: isSlave ? 3000 : false,
    });

  const branchId = setup.companyBranch?.branchId;

  const { data: localBranchData, isLoading: isLoadingBranch } = useBranch(
    !isSlave && branchId ? branchId : '',
  );

  const displayedBranch = isSlave ? exactMasterBranch : localBranchData;

  useEffect(() => {
    if (displayedBranch) {
      resetRef.current?.({
        branchName: displayedBranch.branch_name,
        branchContactPersonName:
          displayedBranch.branch_contact_person_name || '',
        branchContactPersonDesignation:
          displayedBranch.branch_contact_person_designation || '',
        branchContactPersonEmail:
          displayedBranch.branch_contact_person_email || '',
        branchContactPersonPhone:
          displayedBranch.branch_contact_person_mobile_no || '',
      });
    }
  }, [displayedBranch]);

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

  if (
    isLoadingRole ||
    (isSlave &&
      (isLoadingMasters ||
        isLoadingMasterConfig ||
        isLoadingExactMasterBranch)) ||
    (!isSlave && branchId && isLoadingBranch)
  ) {
    return <SettingsFormSkeleton fields={5} />;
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

          if (isSlave) {
            completeSetupStep('branch', {
              companyBranch: {
                branchId: String(displayedBranch?.branch_id || ''),
                companyId: company.companyId,
                branchName: displayedBranch?.branch_name || '',
              },
            });
            onSuccess();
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
                  branch_contact_person_mobile_no:
                    values.branchContactPersonPhone,
                  branch_contact_person_designation:
                    values.branchContactPersonDesignation,
                  device_id: deviceId,
                },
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
                },
              },
            );
          } else {
            registerBranch.mutate({
              companyId: company.companyId,
              deviceId,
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
                disabled={isSlave}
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
                    disabled={isSlave}
                  />
                  <Input
                    label="Contact Person Designation"
                    error={formState.errors['branchContactPersonDesignation']}
                    registration={register('branchContactPersonDesignation')}
                    disabled={isSlave}
                  />
                  <Input
                    type="email"
                    label="Contact Person Email"
                    error={formState.errors['branchContactPersonEmail']}
                    registration={register('branchContactPersonEmail')}
                    autoComplete="email"
                    disabled={isSlave}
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
