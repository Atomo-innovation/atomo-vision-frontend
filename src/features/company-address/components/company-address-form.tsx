/**
 * Company address form — setup wizard step 4.
 * Fields match Address table (form fields only; audit flags omitted).
 * Submits to POST /v1/addresses.
 * Form always starts empty and resets after success.
 */

import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { useEffect, useRef, useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Form, Input, Select } from '@/components/ui/form';
import { useNotifications } from '@/components/ui/notifications';
import { Spinner } from '@/components/ui/spinner';
import { useCompanies } from '@/features/company/api/manage-company';
import { useCountries } from '@/features/company-address/api/get-countries';
import { useStatesByCountry } from '@/features/company-address/api/get-states';
import { useUpdateAddress } from '@/features/company-address/api/manage-address';
import { useRegisterAddress } from '@/features/company-address/api/register-address';
import { useBranches } from '@/features/company-branch/api/manage-branch';
import { useDiscoverMasters } from '@/features/devices/roles/api/discover-masters';
import { useDeviceRoleStatus } from '@/features/devices/roles/api/get-role-status';
import { completeSetupStep, readSetupState } from '@/features/setup/config';
import { api } from '@/lib/api-client';

const addressSchema = z.object({
  countryId: z.string().min(1, 'Required'),
  stateId: z.string().min(1, 'Required'),
  city: z
    .string()
    .trim()
    .min(1, 'Required')
    .max(64, 'Must be at most 64 characters'),
  area: z
    .string()
    .trim()
    .min(1, 'Required')
    .max(128, 'Must be at most 128 characters'),
  locality: z
    .string()
    .trim()
    .min(1, 'Required')
    .max(128, 'Must be at most 128 characters'),
  landmark: z.string().trim().max(128, 'Must be at most 128 characters'),
  street: z
    .string()
    .trim()
    .min(1, 'Required')
    .max(128, 'Must be at most 128 characters'),
  postalCode: z
    .string()
    .trim()
    .min(1, 'Required')
    .max(20, 'Must be at most 20 characters'),
  latitude: z.string().trim().max(64, 'Must be at most 64 characters'),
  longitude: z.string().trim().max(64, 'Must be at most 64 characters'),
});

type AddressFormInput = z.infer<typeof addressSchema>;

const emptyAddress: AddressFormInput = {
  countryId: '',
  stateId: '',
  city: '',
  area: '',
  locality: '',
  landmark: '',
  street: '',
  postalCode: '',
  latitude: '',
  longitude: '',
};

type CompanyAddressFormProps = {
  onBack: () => void;
  onSuccess: () => void;
};

export const CompanyAddressForm = ({
  onBack,
  onSuccess,
}: CompanyAddressFormProps) => {
  const { addNotification } = useNotifications();
  const resetRef = useRef<UseFormReturn<AddressFormInput>['reset'] | null>(
    null,
  );
  const [selectedCountryId, setSelectedCountryId] = useState('');

  const { data: roleStatus, isLoading: isLoadingRole } = useDeviceRoleStatus();
  const isSlave = roleStatus?.role === 'slave' || roleStatus?.role === 'client';

  const { data: companies, isLoading: isLoadingCompanies } = useCompanies();
  const defaultCompany = companies?.[0];

  const setup = readSetupState();
  const company =
    setup.company ||
    (defaultCompany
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
      : undefined);
  const companyId = company?.companyId || '';

  const { data: existingBranches, isLoading: isLoadingBranches } =
    useBranches(companyId);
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
  const branchId = branch?.branchId || '';

  const { data: masters, isLoading: isLoadingMasters } =
    useDiscoverMasters(isSlave);
  const masterIp = roleStatus?.master_ip || masters?.[0]?.ip;
  const masterDeviceName = roleStatus?.device_name || masters?.[0]?.device_name;

  const { data: masterConfig, isLoading: isLoadingMasterConfig } = useQuery({
    queryKey: ['master-config', masterIp, masterDeviceName],
    queryFn: async () => {
      const res = await axios.get(
        `http://${masterIp}:8000/v1/devices/by-name/${masterDeviceName}/config`,
      );
      return res.data;
    },
    enabled: isSlave && !!masterIp && !!masterDeviceName,
  });

  const masterBranchId = masterConfig?.branch_id;

  const { data: masterAddress, isLoading: isLoadingMasterAddress } = useQuery({
    queryKey: ['master-address', masterIp, masterBranchId],
    queryFn: async () => {
      const res = await axios.get(
        `http://${masterIp}:8000/v1/addresses/by-branch/${masterBranchId}`,
      );
      return (res.data?.data || res.data) as any;
    },
    enabled: isSlave && !!masterIp && !!masterBranchId,
    refetchInterval: isSlave ? 3000 : false,
  });

  const { data: localBranchAddress, isLoading: isLoadingLocalBranchAddress } =
    useQuery({
      queryKey: ['address-by-branch', branchId],
      queryFn: async () => {
        try {
          const res = await api.get<never, any>(
            `/v1/addresses/by-branch/${branchId}`,
          );
          return res?.data || res;
        } catch {
          return null;
        }
      },
      enabled: !isSlave && Boolean(branchId),
    });

  const addressData = isSlave ? masterAddress : localBranchAddress;

  const countriesQuery = useCountries();
  const statesQuery = useStatesByCountry({
    countryId: selectedCountryId,
  });

  const updateAddress = useUpdateAddress();
  const registerAddress = useRegisterAddress();

  useEffect(() => {
    if (addressData) {
      setSelectedCountryId(String(addressData.country_id));
      resetRef.current?.({
        countryId: String(addressData.country_id),
        stateId: String(addressData.state_id),
        city: addressData.city,
        area: addressData.area || '',
        locality: addressData.locality || '',
        landmark: addressData.landmark || '',
        street: addressData.street || '',
        postalCode: addressData.postal_code || '',
        latitude: addressData.latitude ? String(addressData.latitude) : '',
        longitude: addressData.longitude ? String(addressData.longitude) : '',
      });
    }
  }, [addressData]);

  if (
    isLoadingRole ||
    isLoadingCompanies ||
    isLoadingBranches ||
    isLoadingLocalBranchAddress ||
    (isSlave &&
      (isLoadingMasters || isLoadingMasterConfig || isLoadingMasterAddress))
  ) {
    return (
      <div className="flex h-48 items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!company?.companyId || !branch?.branchId) {
    return null;
  }

  const hasValidBranchId = branch.branchId.trim().length > 0;
  const isPending = registerAddress.isPending || updateAddress.isPending;

  const countryOptions = [
    { label: 'Select country', value: '' },
    ...(countriesQuery.data ?? []).map((c) => ({
      label: c.country_name,
      value: String(c.country_id),
    })),
  ];

  const stateOptions = [
    { label: 'Select state', value: '' },
    ...(statesQuery.data ?? []).map((s) => ({
      label: s.state_name,
      value: String(s.state_id),
    })),
  ];

  return (
    <>
      <div className="mb-6 rounded-lg border border-slate-200 bg-slate-50/50 p-4">
        <div className="mb-3">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Company ID
          </p>
          <p className="mt-1 font-mono text-sm text-slate-800">
            {company.companyId}
          </p>
        </div>
        <div className="border-t border-slate-200 pt-3">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Branch ID
          </p>
          <p className="mt-1 font-mono text-sm text-slate-800">
            {branch.branchId}
          </p>
        </div>
      </div>

      <Form
        schema={addressSchema}
        onSubmit={(values: AddressFormInput) => {
          if (!hasValidBranchId) {
            addNotification({
              type: 'error',
              title: 'Branch required',
              message:
                'Register the branch with the backend first, then add an address.',
            });
            return;
          }

          if (isSlave) {
            completeSetupStep('address', {
              companyAddress: {
                addressId: String(addressData?.address_id || ''),
                companyId: company.companyId,
                branchId: masterBranchId || branch.branchId,
                countryId: String(addressData?.country_id || ''),
                stateId: String(addressData?.state_id || ''),
                city: addressData?.city || '',
                area: addressData?.area || '',
                locality: addressData?.locality || '',
                landmark: addressData?.landmark || '',
                street: addressData?.street || '',
                postalCode: addressData?.postal_code || '',
                latitude: addressData?.latitude
                  ? String(addressData?.latitude)
                  : '',
                longitude: addressData?.longitude
                  ? String(addressData?.longitude)
                  : '',
              },
            });
            onSuccess();
            return;
          }

          const resolvedAddressId =
            !isSlave && addressData?.address_id
              ? String(addressData.address_id)
              : '';
          if (resolvedAddressId) {
            updateAddress.mutate(
              {
                addressId: resolvedAddressId,
                data: {
                  branch_id: branch.branchId,
                  country_id: values.countryId,
                  state_id: values.stateId,
                  city: values.city,
                  area: values.area,
                  locality: values.locality || undefined,
                  landmark: values.landmark || undefined,
                  street: values.street || undefined,
                  postal_code: values.postalCode,
                  latitude: values.latitude
                    ? Number(values.latitude)
                    : undefined,
                  longitude: values.longitude
                    ? Number(values.longitude)
                    : undefined,
                },
              },
              {
                onSuccess: (saved) => {
                  completeSetupStep('address', {
                    companyAddress: {
                      addressId: String(saved?.address_id || resolvedAddressId),
                      companyId: company.companyId,
                      branchId: branch.branchId,
                      countryId: values.countryId,
                      stateId: values.stateId,
                      city: values.city,
                      area: values.area,
                      locality: values.locality,
                      landmark: values.landmark,
                      street: values.street,
                      postalCode: values.postalCode,
                      latitude: values.latitude,
                      longitude: values.longitude,
                    },
                  });

                  addNotification({
                    type: 'success',
                    title: 'Address updated',
                    message: 'Address saved successfully.',
                  });

                  onSuccess();
                },
                onError: (err: any) => {
                  if (err?.response?.status === 404) {
                    registerAddress.mutate(
                      {
                        branchId: branch.branchId,
                        countryId: values.countryId,
                        stateId: values.stateId,
                        city: values.city,
                        area: values.area,
                        locality: values.locality || undefined,
                        landmark: values.landmark || undefined,
                        street: values.street || undefined,
                        postalCode: values.postalCode,
                        latitude: values.latitude || undefined,
                        longitude: values.longitude || undefined,
                      },
                      {
                        onSuccess: (address) => {
                          completeSetupStep('address', {
                            companyAddress: {
                              addressId: String(address.address_id),
                              companyId: company.companyId,
                              branchId: branch.branchId,
                              countryId: values.countryId,
                              stateId: values.stateId,
                              city: values.city,
                              area: values.area,
                              locality: values.locality,
                              landmark: values.landmark,
                              street: values.street,
                              postalCode: values.postalCode,
                              latitude: values.latitude,
                              longitude: values.longitude,
                            },
                          });

                          addNotification({
                            type: 'success',
                            title: 'Address registered',
                            message: 'Address saved successfully.',
                          });

                          onSuccess();
                        },
                      },
                    );
                  }
                },
              },
            );
          } else {
            registerAddress.mutate(
              {
                branchId: branch.branchId,
                countryId: values.countryId,
                stateId: values.stateId,
                city: values.city,
                area: values.area,
                locality: values.locality || undefined,
                landmark: values.landmark || undefined,
                street: values.street || undefined,
                postalCode: values.postalCode,
                latitude: values.latitude || undefined,
                longitude: values.longitude || undefined,
              },
              {
                onSuccess: (address) => {
                  completeSetupStep('address', {
                    companyAddress: {
                      addressId: String(address.address_id),
                      companyId: company.companyId,
                      branchId: branch.branchId,
                      countryId: values.countryId,
                      stateId: values.stateId,
                      city: values.city,
                      area: values.area,
                      locality: values.locality,
                      landmark: values.landmark,
                      street: values.street,
                      postalCode: values.postalCode,
                      latitude: values.latitude,
                      longitude: values.longitude,
                    },
                  });

                  resetRef.current?.(emptyAddress);
                  setSelectedCountryId('');

                  addNotification({
                    type: 'success',
                    title: 'Address registered',
                    message: 'Company address saved successfully.',
                  });

                  onSuccess();
                },
              },
            );
          }
        }}
        options={{
          defaultValues: emptyAddress,
        }}
      >
        {({ register, formState, reset, setValue }) => {
          resetRef.current = reset;
          const countryField = register('countryId');

          return (
            <div className="space-y-4">
              <Select
                label="Country"
                error={formState.errors['countryId']}
                registration={{
                  ...countryField,
                  onChange: async (e) => {
                    const result = await countryField.onChange(e);
                    const next = e.target.value;
                    setSelectedCountryId(next);
                    setValue('stateId', '');
                    return result;
                  },
                }}
                options={countryOptions}
                disabled={countriesQuery.isLoading || isSlave}
              />
              {countriesQuery.isLoading ? (
                <p className="-mt-2 text-xs text-slate-500">
                  Loading countries…
                </p>
              ) : countriesQuery.isError && !isSlave ? (
                <p className="-mt-2 text-xs text-red-600">
                  Could not load countries. Check that FastAPI is running on
                  port 8000.
                </p>
              ) : !isSlave && (countriesQuery.data?.length ?? 0) === 0 ? (
                <p className="-mt-2 text-xs text-red-600">
                  No countries returned from GET /v1/countries.
                </p>
              ) : null}
              <Select
                label="State"
                error={formState.errors['stateId']}
                registration={register('stateId')}
                options={stateOptions}
                disabled={
                  !selectedCountryId || statesQuery.isLoading || isSlave
                }
              />
              <Input
                label="City"
                error={formState.errors['city']}
                registration={register('city')}
                disabled={isSlave}
              />
              <Input
                label="Area"
                error={formState.errors['area']}
                registration={register('area')}
                disabled={isSlave}
              />
              <Input
                label="Locality"
                error={formState.errors['locality']}
                registration={register('locality')}
                disabled={isSlave}
              />
              <Input
                label="Landmark"
                error={formState.errors['landmark']}
                registration={register('landmark')}
                disabled={isSlave}
              />
              <Input
                label="Street"
                error={formState.errors['street']}
                registration={register('street')}
                disabled={isSlave}
              />
              <Input
                label="Postal Code"
                error={formState.errors['postalCode']}
                registration={register('postalCode')}
                disabled={isSlave}
              />
              <Input
                label="Latitude"
                error={formState.errors['latitude']}
                registration={register('latitude')}
                placeholder="Optional"
                disabled={isSlave}
              />
              <Input
                label="Longitude"
                error={formState.errors['longitude']}
                registration={register('longitude')}
                placeholder="Optional"
                disabled={isSlave}
              />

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
