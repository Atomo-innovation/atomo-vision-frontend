import {
  Camera,
  MapPinned,
  Cpu,
  Home,
  Radio,
  ScanFace,
  LogOut,
  Settings,
  ShieldCheck,
  User as UserIcon,
  Users,
  ShieldAlert,
  Bell,
  CalendarDays,
  Menu,
} from 'lucide-react';
import { motion } from 'motion/react';
import React, { useState } from 'react';
import { useNavigate } from 'react-router';

import { Sidebar, SidebarBody, SidebarLink } from '@/components/ui/sidebar';
import { paths } from '@/config/paths';
import { AtomoLogo } from '@/features/app-shell/components/atomo-logo';
import { useLogout, useUser } from '@/lib/auth';

const navItems = [
  {
    label: 'Dashboard',
    to: paths.app.attendanceDashboard.getHref(),
    icon: <Home aria-hidden="true" />,
  },
  {
    label: 'Live Surveillance',
    to: paths.app.home.getHref(),
    icon: <Radio aria-hidden="true" />,
  },
  {
    label: 'Cameras',
    to: paths.app.cameras.getHref(),
    icon: <Camera aria-hidden="true" />,
  },
  {
    label: 'GIS Tracking',
    to: paths.app.gisTracking.getHref(),
    icon: <MapPinned aria-hidden="true" />,
  },
  {
    label: 'Face Recognition',
    to: paths.app.faceRecognition.getHref(),
    icon: <ScanFace aria-hidden="true" />,
  },
  {
    label: 'Devices',
    to: paths.app.devices.getHref(),
    icon: <Cpu aria-hidden="true" />,
  },
  {
    label: 'Users',
    to: paths.app.users.getHref(),
    icon: <Users aria-hidden="true" />,
  },
  {
    label: 'Models',
    to: paths.app.models.getHref(),
    icon: <ShieldAlert aria-hidden="true" />,
  },
  {
    label: 'Alert Rules',
    to: paths.app.alertRules.getHref(),
    icon: <Bell aria-hidden="true" />,
  },
  {
    label: 'Settings',
    to: paths.app.settings.getHref(),
    icon: <Settings aria-hidden="true" />,
  },
] as const;

export const AppSidebar: React.FC = () => {
  const [open, setOpen] = useState(false);

  return (
    <Sidebar open={open} setOpen={setOpen}>
      <SidebarBody className="justify-between gap-10 border-r border-slate-200/80 bg-white shadow-sm transition-colors duration-150 dark:border-white/10 dark:bg-brand-dark-card md:px-3">
        <div className="flex flex-1 flex-col overflow-y-auto overflow-x-hidden">
          {/* Brand Header */}
          <div className="flex h-16 shrink-0 items-center justify-between px-2">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setOpen(!open)}
                aria-label="Toggle Sidebar"
                className="flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 transition-colors dark:text-slate-400 dark:hover:bg-white/10"
              >
                <Menu className="size-5" />
              </button>
              {open && (
                <AtomoLogo
                  aria-label="Atomo Vision Logo"
                  className="text-slate-900 dark:text-white"
                />
              )}
            </div>
            {open && (
              <motion.span
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 font-mono text-xs font-bold text-emerald-700 shadow-sm dark:border-emerald-800/40 dark:bg-emerald-950/40 dark:text-emerald-300"
              >
                <span className="relative flex size-2">
                  <span className="relative inline-flex size-2 rounded-full bg-emerald-500 shadow-[0_0_6px_#10b981]" />
                </span>
                LIVE
              </motion.span>
            )}
          </div>

          {/* Main Navigation Links */}
          <div className="mt-6 flex flex-col gap-1.5 px-0.5">
            {open && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="mb-1.5 px-3 text-xs font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500"
              >
                Console Navigation
              </motion.div>
            )}
            {navItems.map((item) => (
              <SidebarLink
                key={item.to}
                link={{
                  label: item.label,
                  href: item.to,
                  icon: item.icon,
                }}
              />
            ))}
          </div>
        </div>

        {/* Bottom User Profile & Status */}
        <SidebarFooter open={open} />
      </SidebarBody>
    </Sidebar>
  );
};

const SidebarFooter = ({ open }: { open: boolean }) => {
  const user = useUser();
  const logout = useLogout();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout.mutate(
      {},
      {
        onSettled: () => {
          navigate(paths.setup.login.getHref(), { replace: true });
        },
      },
    );
  };

  const userRole = user.data?.role;
  const roleLabel =
    userRole === 'admin'
      ? 'System Admin'
      : userRole === 'operator'
        ? 'Operator'
        : 'User';

  return (
    <div className="flex flex-col gap-2.5 px-1 pb-4">
      {/* User Card */}
      {user.data ? (
        <div className="flex items-center justify-between rounded-2xl border border-slate-200/90 bg-slate-50/70 p-2 shadow-card dark:border-white/10 dark:bg-brand-dark-elevated">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-slate-200/60 bg-white text-slate-700 shadow-sm dark:border-white/10 dark:bg-white/5 dark:text-slate-300">
              <UserIcon className="size-4" />
            </div>
            {open && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="min-w-0 flex-1"
              >
                <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {user.data.firstName || user.data.lastName
                    ? `${user.data.firstName ?? ''} ${user.data.lastName ?? ''}`.trim()
                    : user.data.email}
                </p>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <span className="inline-flex rounded-full bg-slate-200/60 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-white/20 dark:text-slate-300">
                    {roleLabel}
                  </span>
                </div>
              </motion.div>
            )}
          </div>
          {open && (
            <motion.button
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              type="button"
              onClick={handleLogout}
              disabled={logout.isPending}
              title="Sign Out"
              aria-label="Sign Out"
              className="flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.97] dark:hover:bg-red-950/40 dark:hover:text-red-400"
            >
              <LogOut className="size-4" />
            </motion.button>
          )}
        </div>
      ) : null}
    </div>
  );
};
