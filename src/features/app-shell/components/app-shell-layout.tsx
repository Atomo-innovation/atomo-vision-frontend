import { Outlet } from 'react-router';

import { AppSidebar } from '@/features/app-shell/components/app-sidebar';

export const AppShellLayout = () => {
  return (
    <div className="flex h-screen overflow-hidden bg-slate-100 dark:bg-[#080c14] text-slate-900 dark:text-slate-100">
      <AppSidebar />

      <main className="min-w-0 flex-1 overflow-y-auto bg-slate-100 dark:bg-[#080c14]">
        <Outlet />
      </main>
    </div>
  );
};
