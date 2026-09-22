import { Button } from '@/components/ui/button';
import { useNotifications } from '@/components/ui/notifications';
import { useUpdateProfile } from '@/features/auth/api/update-profile';
import { useUser } from '@/lib/auth';

export const ProfileSettings = () => {
  const { addNotification } = useNotifications();
  const userQuery = useUser();
  const user = userQuery.data;
  const updateProfile = useUpdateProfile();

  if (!user) return null;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div>
        <h2 className="text-base font-semibold text-slate-900">
          Personal Information
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Update your profile details and contact information.
        </p>
      </div>

      <form
        className="mt-5 grid gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          updateProfile.mutate(
            {
              name: (form.elements.namedItem('name') as HTMLInputElement).value,
              email: (form.elements.namedItem('email') as HTMLInputElement)
                .value,
            },
            {
              onSuccess: () => {
                void userQuery.refetch();
                addNotification({
                  type: 'success',
                  title: 'Profile updated',
                  message: 'Your profile was saved.',
                });
              },
            },
          );
        }}
      >
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium text-slate-700">
            Full Name
          </span>
          <input
            name="name"
            defaultValue={user.name}
            className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm focus:border-[#1b55f5] focus:outline-none focus:ring-1 focus:ring-[#1b55f5]"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium text-slate-700">
            Email Address
          </span>
          <input
            name="email"
            type="email"
            defaultValue={user.email}
            readOnly
            className="h-9 w-full cursor-not-allowed rounded-md border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500 focus:outline-none"
            title="Email cannot be changed here"
          />
        </label>
        <div className="pt-2 sm:col-span-2">
          <Button type="submit" isLoading={updateProfile.isPending}>
            Save changes
          </Button>
        </div>
      </form>
    </section>
  );
};
