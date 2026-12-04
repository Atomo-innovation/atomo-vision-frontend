import { Head } from '@/components/seo';
import { SettingsFormSkeleton } from '@/components/ui/skeleton';
import { ProfileSettings } from '@/features/auth/components/profile-settings';
import { SecuritySettings } from '@/features/auth/components/security-settings';
import { CompanySettings } from '@/features/company/components/company-settings';
import { AddressSettings } from '@/features/company-address/components/address-settings';
import { BranchSettings } from '@/features/company-branch/components/branch-settings';
import { MediaServersSettings } from '@/features/media-servers/components/media-servers-settings';
import { SettingsPage } from '@/features/settings/components/settings-page';
import { readSetupState } from '@/features/setup/config';
import { useUser } from '@/lib/auth';

const SettingsRoute = () => {
  const userQuery = useUser();
  const user = userQuery.data;
  const addressId = readSetupState().companyAddress?.addressId ?? '';

  if (userQuery.isLoading) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <SettingsFormSkeleton fields={5} />
      </div>
    );
  }

  if (!user) return null;

  return (
    <>
      <Head title="Settings" />
      <SettingsPage
        sections={[
          { id: 'profile', label: 'Profile', content: <ProfileSettings /> },
          {
            id: 'company',
            label: 'Company',
            content: (
              <div className="space-y-6">
                <CompanySettings companyId={user.company_id} />
                <BranchSettings companyId={user.company_id} />
                <AddressSettings addressId={addressId} />
              </div>
            ),
          },
          {
            id: 'media-servers',
            label: 'Media Servers',
            content: <MediaServersSettings />,
          },
          { id: 'security', label: 'Security', content: <SecuritySettings /> },
        ]}
      />
    </>
  );
};

export default SettingsRoute;
