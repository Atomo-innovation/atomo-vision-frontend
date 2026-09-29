import { Button } from '@/components/ui/button';
import { useNotifications } from '@/components/ui/notifications';
import { SettingsFormSkeleton } from '@/components/ui/skeleton';
import {
  useCompanies,
  useCompany,
  useDeleteCompany,
  useUpdateCompany,
} from '@/features/company/api/manage-company';
import { cn } from '@/utils/cn';

type CompanySettingsProps = {
  companyId: string;
};

export const CompanySettings = ({ companyId }: CompanySettingsProps) => {
  const { addNotification } = useNotifications();
  const companyQuery = useCompany(companyId);
  const companiesQuery = useCompanies();
  const updateCompany = useUpdateCompany();
  const deleteCompany = useDeleteCompany();
  const company = companyQuery.data;

  if (companyQuery.isLoading) return <SettingsFormSkeleton fields={6} />;
  if (!company) {
    return <p className="text-sm text-slate-500">No company found.</p>;
  }

  return (
    <div className="space-y-5">
      {(companiesQuery.data ?? []).length > 1 ? (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">
            Your Companies
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            You have access to multiple companies. The current active company is
            highlighted.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {(companiesQuery.data ?? []).map((item) => {
              const isCurrent = item.company_id === companyId;
              return (
                <div
                  key={item.company_id}
                  className={cn(
                    'flex items-center justify-between rounded-lg border p-3 text-sm transition-colors',
                    isCurrent
                      ? 'border-[#1b55f5] bg-blue-50/50 text-[#1b55f5]'
                      : 'border-slate-200 bg-white text-slate-700',
                  )}
                >
                  <span className="font-medium">{item.company_name}</span>
                  {isCurrent && (
                    <span className="rounded-full bg-[#1b55f5]/10 px-2.5 py-0.5 text-xs font-semibold text-[#1b55f5]">
                      Active
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      <form
        className="space-y-6 rounded-xl border border-slate-200 bg-white p-5"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const value = (name: string) =>
            (form.elements.namedItem(name) as HTMLInputElement).value;

          updateCompany.mutate(
            {
              companyId,
              data: {
                company_name: value('company_name'),
                company_description: value('company_description'),
                contact_person_name: value('contact_person_name'),
                contact_person_email: value('contact_person_email'),
                contact_person_mobile_no: value('contact_person_mobile_no'),
                contact_person_designation: value('contact_person_designation'),
              },
            },
            {
              onSuccess: () =>
                addNotification({
                  type: 'success',
                  title: 'Company updated',
                  message: 'Company details were saved.',
                }),
              onError: (error: any) => {
                // Intercept unreadable backend validation errors (e.g. UUID failed)
                const errorStr = String(error);
                let message = 'Failed to update company. Please try again.';

                if (
                  errorStr.includes('valid UUID') ||
                  errorStr.includes('invalid character')
                ) {
                  message =
                    'Unable to save. The current company identity is misconfigured or invalid.';
                } else if (error?.response?.data?.message) {
                  message = error.response.data.message;
                } else if (errorStr.includes('validation')) {
                  message = 'Please check your inputs and try again.';
                }

                addNotification({
                  type: 'error',
                  title: 'Update Failed',
                  message,
                });
              },
            },
          );
        }}
      >
        {/* Company Information Section */}
        <div>
          <h3 className="mb-4 border-b border-slate-100 pb-2 text-sm font-semibold text-slate-900">
            Company Information
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm sm:col-span-2">
              <span className="mb-1.5 block font-medium text-slate-700">
                Company Name
              </span>
              <input
                name="company_name"
                defaultValue={company.company_name}
                required
                className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm focus:border-[#1b55f5] focus:outline-none focus:ring-1 focus:ring-[#1b55f5]"
              />
            </label>
            <label className="block text-sm sm:col-span-2">
              <span className="mb-1.5 block font-medium text-slate-700">
                Description
              </span>
              <input
                name="company_description"
                defaultValue={company.company_description ?? ''}
                className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm focus:border-[#1b55f5] focus:outline-none focus:ring-1 focus:ring-[#1b55f5]"
              />
            </label>
          </div>
        </div>

        {/* Contact Information Section */}
        <div>
          <h3 className="mb-4 mt-6 border-b border-slate-100 pb-2 text-sm font-semibold text-slate-900">
            Contact Person Details
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-slate-700">
                Contact Name
              </span>
              <input
                name="contact_person_name"
                defaultValue={company.contact_person_name ?? ''}
                className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm focus:border-[#1b55f5] focus:outline-none focus:ring-1 focus:ring-[#1b55f5]"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-slate-700">
                Designation
              </span>
              <input
                name="contact_person_designation"
                defaultValue={company.contact_person_designation ?? ''}
                className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm focus:border-[#1b55f5] focus:outline-none focus:ring-1 focus:ring-[#1b55f5]"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-slate-700">
                Email Address
              </span>
              <input
                name="contact_person_email"
                type="email"
                defaultValue={company.contact_person_email ?? ''}
                className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm focus:border-[#1b55f5] focus:outline-none focus:ring-1 focus:ring-[#1b55f5]"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-slate-700">
                Mobile Number
              </span>
              <input
                name="contact_person_mobile_no"
                type="tel"
                defaultValue={company.contact_person_mobile_no ?? ''}
                className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm focus:border-[#1b55f5] focus:outline-none focus:ring-1 focus:ring-[#1b55f5]"
              />
            </label>
          </div>
        </div>

        <div className="flex items-center gap-3 pt-2">
          <Button type="submit" isLoading={updateCompany.isPending}>
            Save company changes
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
            isLoading={deleteCompany.isPending}
            onClick={() => {
              const typed = window.prompt(
                `Type ${company.company_name} to delete this company.`,
              );
              if (typed !== company.company_name) return;
              deleteCompany.mutate(companyId, {
                onSuccess: () =>
                  addNotification({
                    type: 'success',
                    title: 'Company deleted',
                    message: 'The company was removed.',
                  }),
                onError: () =>
                  addNotification({
                    type: 'error',
                    title: 'Deletion Failed',
                    message: 'Failed to delete company.',
                  }),
              });
            }}
          >
            Delete company
          </Button>
        </div>
      </form>
    </div>
  );
};
