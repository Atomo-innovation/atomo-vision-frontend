import re

with open("src/features/company-address/components/company-address-form.tsx", "r") as f:
    content = f.read()

old_query = """  const { data: masters, isLoading: isLoadingMasters } = useDiscoverMasters(isSlave);
  const masterIp = masters?.[0]?.ip;

  const { data: masterAddress, isLoading: isLoadingMasterAddress } = useQuery({
    queryKey: ['master-address', masterIp, branch.branchId],
    queryFn: async () => {
      const res = await axios.get(`http://${masterIp}:8000/v1/addresses/by-branch/${branch.branchId}`);
      return (res.data?.data || res.data) as CompanyAddress;
    },
    enabled: isSlave && !!masterIp && !!branch.branchId,
  });"""

new_query = """  const { data: masters, isLoading: isLoadingMasters } = useDiscoverMasters(isSlave);
  const masterIp = masters?.[0]?.ip;
  const masterDeviceName = masters?.[0]?.device_name;

  const { data: masterConfig, isLoading: isLoadingMasterConfig } = useQuery({
    queryKey: ['master-config', masterIp, masterDeviceName],
    queryFn: async () => {
      const res = await axios.get(`http://${masterIp}:8000/v1/devices/by-name/${masterDeviceName}/config`);
      return res.data;
    },
    enabled: isSlave && !!masterIp && !!masterDeviceName,
  });

  const masterBranchId = masterConfig?.branch_id;

  const { data: masterAddress, isLoading: isLoadingMasterAddress } = useQuery({
    queryKey: ['master-address', masterIp, masterBranchId],
    queryFn: async () => {
      const res = await axios.get(`http://${masterIp}:8000/v1/addresses/by-branch/${masterBranchId}`);
      return (res.data?.data || res.data) as CompanyAddress;
    },
    enabled: isSlave && !!masterIp && !!masterBranchId,
  });"""

content = content.replace(old_query, new_query)

old_loading = """  if (
    isLoadingRole ||
    isLoadingCountries ||
    (isSlave && (isLoadingMasters || isLoadingMasterAddress)) ||
    (!isSlave && addressId && isLoadingAddress)
  ) {"""

new_loading = """  if (
    isLoadingRole ||
    isLoadingCountries ||
    (isSlave && (isLoadingMasters || isLoadingMasterConfig || isLoadingMasterAddress)) ||
    (!isSlave && addressId && isLoadingAddress)
  ) {"""

content = content.replace(old_loading, new_loading)

# Also update the submit button to save the masterBranchId to setup state
old_submit = """          if (isSlave) {
            completeSetupStep('address', {
              companyAddress: {
                addressId: String(addressId || addressData?.address_id || ''),
                companyId: company.companyId,
                branchId: branch.branchId,
                countryId: addressData?.country_id || '',"""

new_submit = """          if (isSlave) {
            completeSetupStep('address', {
              companyAddress: {
                addressId: String(addressId || addressData?.address_id || ''),
                companyId: company.companyId,
                branchId: masterBranchId || branch.branchId,
                countryId: addressData?.country_id || '',"""
                
content = content.replace(old_submit, new_submit)

with open("src/features/company-address/components/company-address-form.tsx", "w") as f:
    f.write(content)
print("done")
