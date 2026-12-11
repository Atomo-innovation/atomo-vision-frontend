/**
 * Company address form — setup wizard step 4.
 * Fields match Address table (form fields only; audit flags omitted).
 * Submits to POST /addresses.
 * Form always starts empty and resets after success.
 */

import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useEffect, useRef, useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Form, Input, Select } from '@/components/ui/form';
import { useNotifications } from '@/components/ui/notifications';
import { Spinner } from '@/components/ui/spinner';

import { useCountries } from '@/features/company-address/api/get-countries';
import { useStatesByCountry } from '@/features/company-address/api/get-states';
import { useUpdateAddress, useAddress } from '@/features/company-address/api/manage-address';
import { useRegisterAddress } from '@/features/company-address/api/register-address';
import { getAddress } from '@/services/addresses.service';
import { queryKeys } from '@/services/query-keys';

import { completeSetupStep, readSetupState } from '@/features/setup/config';
import { useMasterAddress, useMasterConfig } from '@/features/devices/roles/api/master-sync-api';
import { useCompany } from '@/features/company/api/manage-company';
import { useBranch } from '@/features/company-branch/api/manage-branch';
import { api } from '@/lib/api-client';
import { getErrorMessage } from '@/utils/error-handlers';

import { addressSchema, type AddressFormInput } from '@/utils/validations';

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

  const setup = readSetupState();
  const companyId = setup.company?.companyId || '';
  const branchId = setup.companyBranch?.branchId || '';
  const addressId = setup.companyAddress?.addressId || '';

  const { data: localBranchAddress, isLoading: isLoadingLocalBranchAddress } = useAddress(
    addressId && addressId !== 'synced-from-api' ? addressId : '',
  );

  const addressData = localBranchAddress;
  const hasExistingData = Boolean(addressId && addressId !== 'synced-from-api');
  const [isEditing, setIsEditing] = useState(!hasExistingData);

  const countriesQuery = useCountries();
  const statesQuery = useStatesByCountry({
    countryId: selectedCountryId,
  });

  const companyQuery = useCompany(companyId && companyId !== 'synced-from-api' ? companyId : '');
  const branchQuery = useBranch(branchId && branchId !== 'synced-from-api' ? branchId : '');

  const queryClient = useQueryClient();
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
    isLoadingLocalBranchAddress &&
    branchId &&
    branchId !== 'synced-from-api'
  ) {
    return (
      <div className="flex h-48 items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!companyId || !branchId) {
    return null;
  }

  const hasValidBranchId = branchId.trim().length > 0;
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
            Company Name
          </p>
          <p className="mt-1 font-medium text-sm text-slate-800">
            {companyQuery.data?.company_name || companyId}
          </p>
        </div>
        <div className="border-t border-slate-200 pt-3">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Branch Name
          </p>
          <p className="mt-1 font-medium text-sm text-slate-800">
            {branchQuery.data?.branch_name || branchId}
          </p>
        </div>
      </div>

      <Form
        schema={addressSchema}
        onSubmit={(values: AddressFormInput) => {
          if (!hasValidBranchId || branchId === 'synced-from-api') {
            addNotification({
              type: 'error',
              title: 'Branch required',
              message:
                'Register the branch with the backend first, then add an address.',
            });
            return;
          }

          if (hasExistingData) {
            updateAddress.mutate(
              {
                addressId: addressId,
                data: {
                  branch_id: branchId,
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
                onSuccess: async (saved) => {
                  completeSetupStep('address', {
                    companyAddress: {
                      addressId: String(saved?.address_id || addressId),
                      companyId: companyId,
                      branchId: branchId,
                    },
                  });

                  addNotification({
                    type: 'success',
                    title: 'Address updated',
                    message: 'Address saved successfully.',
                  });
                  setIsEditing(false);
                  await queryClient.invalidateQueries({ queryKey: ['setup-status'] });
                  await queryClient.invalidateQueries({ queryKey: ['devices', 'current'] });
                },
                onError: (err: any) => {
                  if (err?.response?.status === 404) {
                    registerAddress.mutate(
                      {
                        branchId: branchId,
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
                        onSuccess: async (address) => {
                          completeSetupStep('address', {
                            companyAddress: {
                              addressId: String(address.address_id),
                              companyId: companyId,
                              branchId: branchId,
                            },
                          });

                          addNotification({
                            type: 'success',
                            title: 'Address registered',
                            message: 'Address saved successfully.',
                          });

                          await queryClient.invalidateQueries({ queryKey: ['setup-status'] });
                          await queryClient.invalidateQueries({ queryKey: ['devices', 'current'] });
                          onSuccess();
                        },
                        onError: (err: any) => {
                          addNotification({
                            type: 'error',
                            title: 'Registration failed',
                            message: getErrorMessage(err, 'Failed to register address.'),
                          });
                        }
                      },
                    );
                  } else {
                    addNotification({
                      type: 'error',
                      title: 'Update failed',
                      message: getErrorMessage(err, 'Failed to update address.'),
                    });
                  }
                },
              },
            );
          } else {
            registerAddress.mutate(
              {
                branchId: branchId,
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
                onSuccess: async (address) => {
                  completeSetupStep('address', {
                    companyAddress: {
                      addressId: String(address.address_id),
                      companyId: companyId,
                      branchId: branchId,
                    },
                  });

                  resetRef.current?.(emptyAddress);
                  setSelectedCountryId('');

                  addNotification({
                    type: 'success',
                    title: 'Address registered',
                    message: 'Company address saved successfully.',
                  });

                  await queryClient.invalidateQueries({ queryKey: ['setup-status'] });
                  await queryClient.invalidateQueries({ queryKey: ['devices', 'current'] });
                  onSuccess();
                },
                onError: (err: any) => {
                  addNotification({
                    type: 'error',
                    title: 'Registration failed',
                    message: getErrorMessage(err, 'Failed to register address.'),
                  });
                },
              },
            );
          }
        }}
        options={{
          mode: 'onChange',
          defaultValues: emptyAddress,
        }}
      >
        {({ register, formState, reset, setValue }) => {
          resetRef.current = reset;
          const countryField = register('countryId');

          return (
            <>
              <div className="mb-6 flex items-center justify-between">
                <p className="text-sm text-slate-600">
                  Enter the company address details.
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
                <Select
                  label="Country *"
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
                  disabled={countriesQuery.isLoading}
                />
                {countriesQuery.isLoading ? (
                  <p className="-mt-2 text-xs text-slate-500">
                    Loading countries…
                  </p>
                ) : countriesQuery.isError ? (
                  <p className="-mt-2 text-xs text-red-600">
                    Could not load countries. Check that FastAPI is running on
                    port 8000.
                  </p>
                ) : (countriesQuery.data?.length ?? 0) === 0 ? (
                  <div className="-mt-2 text-xs text-red-600">
                    <p>No countries returned from GET /countries.</p>
                  </div>
                ) : null}
                <Select
                  label="State *"
                  error={formState.errors['stateId']}
                  registration={register('stateId')}
                  options={stateOptions}
                  disabled={!selectedCountryId || statesQuery.isLoading}
                />
                <Input
                  label="City *"
                  error={formState.errors['city']}
                  registration={register('city')}
                />
                <Input
                  label="Area *"
                  error={formState.errors['area']}
                  registration={register('area')}
                />
                <Input
                  label="Locality *"
                  error={formState.errors['locality']}
                  registration={register('locality')}
                />
                <Input
                  label="Landmark *"
                  error={formState.errors['landmark']}
                  registration={register('landmark')}
                />
                <Input
                  label="Street"
                  error={formState.errors['street']}
                  registration={register('street')}
                />
                <Input
                  label="Postal Code *"
                  error={formState.errors['postalCode']}
                  registration={register('postalCode')}
                />
                <Input
                  label="Latitude"
                  error={formState.errors['latitude']}
                  registration={register('latitude')}
                  placeholder="Optional"
                />
                <Input
                  label="Longitude"
                  error={formState.errors['longitude']}
                  registration={register('longitude')}
                  placeholder="Optional"
                />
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
