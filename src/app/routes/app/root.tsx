import { QueryClient } from '@tanstack/react-query';
import { lazy, Suspense } from 'react';

import { Spinner } from '@/components/ui/spinner';
import { AppAuthGuard } from '@/features/app-shell/components/app-auth-guard';
import { getUser } from '@/features/auth/api/get-user';

const AppShellLayout = lazy(() =>
  import('@/features/app-shell/components/app-shell-layout').then((m) => ({
    default: m.AppShellLayout,
  })),
);

export const clientLoader = (queryClient: QueryClient) => async () => {
  // Prefetch data before React even begins rendering the components
  queryClient.prefetchQuery({ queryKey: ['auth-user'], queryFn: getUser });
  // Temporarily disabled: backend /status endpoint was removed and the
  // frontend response contract is being aligned with the new device APIs.
  return null;
};

const AppRootRoute = () => {
  return (
    <AppAuthGuard>
      <Suspense
        fallback={
          <div className="flex h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
            <Spinner size="lg" />
          </div>
        }
      >
        <AppShellLayout />
      </Suspense>
    </AppAuthGuard>
  );
};

export default AppRootRoute;
