import re

with open("src/features/company-address/components/company-address-form.tsx", "r") as f:
    content = f.read()

# Add useDiscoverMasters import if missing
if "useDiscoverMasters" not in content:
    content = content.replace(
        "import { readSetupState, completeSetupStep } from '@/features/setup/config';",
        "import { readSetupState, completeSetupStep } from '@/features/setup/config';\nimport { useDiscoverMasters } from '@/features/devices/roles/api/discover-masters';"
    )

old_query = """  const { data: addressData, isLoading: isLoadingAddress } = useAddress(
    (!isSlave && addressId) ? addressId : '',
  );

  useEffect(() => {
    if (addressData) {"""

new_query = """  const { data: masters, isLoading: isLoadingMasters } = useDiscoverMasters(isSlave);
  const masterIp = masters?.[0]?.ip;

  const { data: masterAddress, isLoading: isLoadingMasterAddress } = useQuery({
    queryKey: ['master-address', masterIp, branch.branchId],
    queryFn: async () => {
      const res = await axios.get(`http://${masterIp}:8000/v1/addresses/by-branch/${branch.branchId}`);
      return (res.data?.data || res.data) as CompanyAddress;
    },
    enabled: isSlave && !!masterIp && !!branch.branchId,
  });

  const { data: localAddressData, isLoading: isLoadingAddress } = useAddress(
    (!isSlave && addressId) ? addressId : '',
  );

  const addressData = isSlave ? masterAddress : localAddressData;

  useEffect(() => {
    if (addressData) {"""

content = content.replace(old_query, new_query)

# Fix isLoading conditions
old_is_loading = """  if (
    isLoadingRole ||
    isLoadingCountries ||
    (!isSlave && addressId && isLoadingAddress)
  ) {"""

new_is_loading = """  if (
    isLoadingRole ||
    isLoadingCountries ||
    (isSlave && (isLoadingMasters || isLoadingMasterAddress)) ||
    (!isSlave && addressId && isLoadingAddress)
  ) {"""

content = content.replace(old_is_loading, new_is_loading)

# We need to make sure axios is imported
if "import axios" not in content:
    content = content.replace(
        "import { useQuery } from '@tanstack/react-query';",
        "import { useQuery } from '@tanstack/react-query';\nimport axios from 'axios';"
    )

with open("src/features/company-address/components/company-address-form.tsx", "w") as f:
    f.write(content)
print("done")
