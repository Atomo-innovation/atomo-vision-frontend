import { Button } from '@/components/ui/button';
import { useNotifications } from '@/components/ui/notifications';
import {
  useRefreshAuthToken,
  useResetPassword,
  useRestorePassword,
} from '@/features/auth/api/security';
import { useUser } from '@/lib/auth';
import { getRefreshToken } from '@/lib/auth-tokens';

export const SecuritySettings = () => {
  const { addNotification } = useNotifications();
  const userQuery = useUser();
  const user = userQuery.data;
  const restore = useRestorePassword();
  const reset = useResetPassword();
  const refresh = useRefreshAuthToken();

  if (!user) return null;

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Password reset
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Request a reset token and use it to set a new password.
          </p>
        </div>
        <div className="mt-4">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              restore.mutate(user.email, {
                onSuccess: (data) =>
                  addNotification({
                    type: 'info',
                    title: 'Reset token',
                    message: data.reset_token || 'Check email / token issued.',
                  }),
              })
            }
          >
            Request reset token
          </Button>
        </div>
        <form
          className="mt-4 grid gap-3 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            reset.mutate({
              token: (form.elements.namedItem('token') as HTMLInputElement)
                .value,
              newPassword: (
                form.elements.namedItem('newPassword') as HTMLInputElement
              ).value,
            });
          }}
        >
          <label className="block text-sm">
            <span className="mb-1.5 block text-slate-700">Reset Token</span>
            <input
              name="token"
              placeholder="Enter your token"
              className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm focus:border-[#1b55f5] focus:outline-none focus:ring-1 focus:ring-[#1b55f5]"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1.5 block text-slate-700">New Password</span>
            <input
              name="newPassword"
              type="password"
              placeholder="Enter new password"
              className="h-9 w-full rounded-md border border-slate-200 px-3 text-sm focus:border-[#1b55f5] focus:outline-none focus:ring-1 focus:ring-[#1b55f5]"
            />
          </label>
          <div className="sm:col-span-2">
            <Button type="submit" size="sm">
              Reset password
            </Button>
          </div>
        </form>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Session Management
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Refresh your current authentication session to extend your access
            token.
          </p>
        </div>
        <div className="mt-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const token = getRefreshToken();
              if (!token) {
                addNotification({
                  type: 'error',
                  title: 'No refresh token',
                  message: 'Log in again to get a refresh token.',
                });
                return;
              }
              refresh.mutate(token);
            }}
          >
            Refresh session
          </Button>
        </div>
      </section>
    </div>
  );
};
