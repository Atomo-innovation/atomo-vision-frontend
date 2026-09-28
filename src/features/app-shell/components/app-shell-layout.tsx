import { Outlet } from 'react-router';

import { AppSidebar } from '@/features/app-shell/components/app-sidebar';

export const AppShellLayout = () => {
  return (
    <div className="relative flex h-screen flex-col overflow-hidden bg-slate-100 text-slate-900 dark:bg-[#080c14] dark:text-slate-100 md:flex-row">
      <AppSidebar />

      <main className="min-w-0 flex-1 overflow-y-auto bg-slate-100 dark:bg-[#080c14]">
        <Outlet />
      </main>
    </div>
  );
};
