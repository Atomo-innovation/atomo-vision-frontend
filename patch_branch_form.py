import re

with open("src/features/company-branch/components/company-branch-form.tsx", "r") as f:
    content = f.read()

# Replace masterBranches query with masterConfig and exactMasterBranch
old_query = """  const { data: masters, isLoading: isLoadingMasters } = useDiscoverMasters(isSlave);
  const masterIp = masters?.[0]?.ip;

  const { data: masterBranches, isLoading: isLoadingMasterBranches } = useQuery({
    queryKey: ['master-branches', masterIp, companyId],
    queryFn: async () => {
      const res = await axios.get(`http://${masterIp}:8000/v1/companies/${companyId}/branches`);
      const list = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      return list as CompanyBranch[];
    },
    enabled: isSlave && !!masterIp && !!companyId,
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

  const { data: exactMasterBranch, isLoading: isLoadingExactMasterBranch } = useQuery({
    queryKey: ['exact-master-branch', masterIp, masterBranchId],
    queryFn: async () => {
      const res = await axios.get(`http://${masterIp}:8000/v1/branches/${masterBranchId}`);
      return (res.data?.data || res.data) as CompanyBranch;
    },
    enabled: isSlave && !!masterIp && !!masterBranchId,
  });"""

content = content.replace(old_query, new_query)

# Remove getLatestBranch
latest_fn = """  const getLatestBranch = (branches?: CompanyBranch[]) => {
    if (!branches || branches.length === 0) return undefined;
    return [...branches].sort((a, b) => {
      if (a.created_at && b.created_at) {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
      return 0;
    })[0];
  };

  const displayedBranch = isSlave ? getLatestBranch(masterBranches) : localBranchData;"""

new_latest = """  const displayedBranch = isSlave ? exactMasterBranch : localBranchData;"""

content = content.replace(latest_fn, new_latest)

# Replace isLoading conditions
old_is_loading = """  if (
    isLoadingRole ||
    (isSlave && (isLoadingMasters || isLoadingMasterBranches)) ||
    (!isSlave && branchId && isLoadingBranch)
  ) {"""

new_is_loading = """  if (
    isLoadingRole ||
    (isSlave && (isLoadingMasters || isLoadingMasterConfig || isLoadingExactMasterBranch)) ||
    (!isSlave && branchId && isLoadingBranch)
  ) {"""

content = content.replace(old_is_loading, new_is_loading)

with open("src/features/company-branch/components/company-branch-form.tsx", "w") as f:
    f.write(content)
print("done")
