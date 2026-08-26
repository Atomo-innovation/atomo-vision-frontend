import re

with open("src/features/company/components/company-form.tsx", "r") as f:
    content = f.read()

# Replace masterCompanies query with masterConfig and exactMasterCompany
old_query = """  const { data: masterCompanies, isLoading: isLoadingMasterCompanies } = useQuery({
    queryKey: ['master-companies', masterIp],
    queryFn: async () => {
      const res = await axios.get(`http://${masterIp}:8000/v1/companies`);
      const list = Array.isArray(res.data) ? res.data : res.data?.data ?? [];
      return list as Company[];
    },
    enabled: isSlave && !!masterIp,
  });"""

new_query = """  const masterDeviceName = masters && masters.length > 0 ? masters[0].device_name : null;

  const { data: masterConfig, isLoading: isLoadingMasterConfig } = useQuery({
    queryKey: ['master-config', masterIp, masterDeviceName],
    queryFn: async () => {
      const res = await axios.get(`http://${masterIp}:8000/v1/devices/by-name/${masterDeviceName}/config`);
      return res.data;
    },
    enabled: isSlave && !!masterIp && !!masterDeviceName,
  });

  const masterCompanyId = masterConfig?.company_id;

  const { data: exactMasterCompany, isLoading: isLoadingExactMasterCompany } = useQuery({
    queryKey: ['exact-master-company', masterIp, masterCompanyId],
    queryFn: async () => {
      const res = await axios.get(`http://${masterIp}:8000/v1/companies/${masterCompanyId}`);
      return (res.data?.data || res.data) as Company;
    },
    enabled: isSlave && !!masterIp && !!masterCompanyId,
  });"""

content = content.replace(old_query, new_query)

# Remove getLatestCompany
latest_fn = """  const getLatestCompany = (companies?: Company[]) => {
    if (!companies || companies.length === 0) return undefined;
    return [...companies].sort((a, b) => {
      if (a.created_at && b.created_at) {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
      return 0;
    })[0];
  };

  const displayedCompany = isSlave ? getLatestCompany(masterCompanies) : localCompanyData;"""

new_latest = """  const displayedCompany = isSlave ? exactMasterCompany : localCompanyData;"""

content = content.replace(latest_fn, new_latest)

# Replace isLoading conditions
old_is_loading = """  if (
    isLoadingRole ||
    (isSlave && (isLoadingMasters || isLoadingMasterCompanies)) ||
    (!isSlave && companyId && isLoadingCompany)
  ) {"""

new_is_loading = """  if (
    isLoadingRole ||
    (isSlave && (isLoadingMasters || isLoadingMasterConfig || isLoadingExactMasterCompany)) ||
    (!isSlave && companyId && isLoadingCompany)
  ) {"""

content = content.replace(old_is_loading, new_is_loading)

with open("src/features/company/components/company-form.tsx", "w") as f:
    f.write(content)
print("done")
