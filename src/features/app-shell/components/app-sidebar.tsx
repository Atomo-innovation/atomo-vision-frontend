import {
  Bell,
  Camera,
  ChevronDown,
  Cpu,
  Home,
  LayoutDashboard,
  LogOut,
  MapPinned,
  Menu,
  PlaySquare,
  Radio,
  ScanFace,
  Settings,
  ShieldAlert,
  User as UserIcon,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';

import {
  Sidebar,
  SidebarBody,
  SidebarLink,
  useSidebar,
} from '@/components/ui/sidebar';
import { paths } from '@/config/paths';
import { AtomoLogo } from '@/features/app-shell/components/atomo-logo';
import { useLogout, useUser } from '@/lib/auth';
import { cn } from '@/utils/cn';

const dashboardSubItems = [
  {
    label: 'Overview',
    to: paths.app.dashboard.getHref(),
    icon: <LayoutDashboard className="size-4" aria-hidden="true" />,
    end: true,
  },
  {
    label: 'Person Analytics',
    to: paths.app.personAnalytics.getHref(),
    icon: <Users className="size-4" aria-hidden="true" />,
    end: true,
  },
] as const;

const navItems = [
  {
    label: 'Live Surveillance',
    to: paths.app.home.getHref(),
    icon: <Radio aria-hidden="true" />,
  },
  {
    label: 'GIS Tracking',
    to: paths.app.gisTracking.getHref(),
    icon: <MapPinned aria-hidden="true" />,
  },
  {
    label: 'Watchlists',
    to: paths.app.alertRules.getHref(),
    icon: <ShieldAlert aria-hidden="true" />,
  },
  {
    label: 'Incidents',
    to: paths.app.incidents.getHref(),
    icon: <Bell aria-hidden="true" />,
  },
  {
    label: 'Cameras',
    to: paths.app.cameras.getHref(),
    icon: <Camera aria-hidden="true" />,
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
    label: 'DEMO',
    to: paths.app.demo.getHref(),
    icon: <PlaySquare aria-hidden="true" />,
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
          <div
            className={cn(
              'flex h-12 shrink-0 items-center',
              open ? 'justify-between px-2' : 'justify-center px-0',
            )}
          >
            <div className="flex items-center gap-3">
              <button
                onClick={() => setOpen(!open)}
                aria-label="Toggle Sidebar"
                className={cn(
                  'flex shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10',
                  open ? 'size-8' : 'size-11',
                )}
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
          <div className="mt-3 flex flex-col gap-1.5 px-0.5">
            <DashboardSidebarGroup />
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

const DashboardSidebarGroup = () => {
  const { open, animate } = useSidebar();
  const location = useLocation();
  const isDashboardActive = location.pathname.startsWith(
    paths.app.dashboard.getHref(),
  );
  const [submenuOpen, setSubmenuOpen] = useState(() => isDashboardActive);

  return (
    <div className="flex flex-col">
      <button
        type="button"
        onClick={() => setSubmenuOpen((prev) => !prev)}
        aria-expanded={submenuOpen}
        aria-label="Dashboard"
        title={!open ? 'Dashboard' : undefined}
        className={cn(
          'relative flex min-h-[44px] items-center gap-3 rounded-xl py-2.5 text-sm font-semibold tracking-tight transition-[transform,background-color,color,box-shadow,width,padding] duration-[200ms] ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
          open
            ? 'w-full justify-start px-3.5'
            : 'mx-auto w-11 justify-center px-0',
          isDashboardActive
            ? 'bg-brand-blue/10 text-brand-blue dark:bg-brand-blue/15 dark:text-blue-400'
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white',
        )}
      >
        {isDashboardActive && (
          <span className="absolute left-0 top-1/2 h-1/2 w-0.5 -translate-y-1/2 rounded-r-full bg-brand-blue dark:bg-blue-400" />
        )}
        <div
          className={cn(
            'size-4.5 shrink-0 transition-colors duration-150',
            isDashboardActive
              ? 'text-brand-blue dark:text-blue-400'
              : 'text-slate-500 dark:text-slate-400',
          )}
        >
          <Home aria-hidden="true" />
        </div>
        <motion.span
          animate={{
            display: animate
              ? open
                ? 'inline-block'
                : 'none'
              : 'inline-block',
            opacity: animate ? (open ? 1 : 0) : 1,
          }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="!m-0 inline-block flex-1 whitespace-pre !p-0 text-left"
        >
          Dashboard
        </motion.span>
        {open && (
          <ChevronDown
            aria-hidden="true"
            className={cn(
              'size-4 shrink-0 transition-transform duration-150',
              submenuOpen && 'rotate-180',
            )}
          />
        )}
      </button>

      {submenuOpen && (
        <div
          className={cn(
            'mt-1 flex flex-col gap-1',
            open
              ? 'ml-3 border-l border-slate-200 pl-2.5 dark:border-white/10'
              : 'mx-auto rounded-xl border border-slate-200/80 bg-slate-50/90 p-1 dark:border-white/10 dark:bg-white/[0.04]',
          )}
        >
          {dashboardSubItems.map((sub) => (
            <SidebarLink
              key={sub.to}
              link={{
                label: sub.label,
                href: sub.to,
                icon: sub.icon,
                end: sub.end,
              }}
              className={open ? 'min-h-[38px] py-2 text-xs' : 'min-h-[38px] w-9 py-1.5'}
            />
          ))}
        </div>
      )}
    </div>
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
    <div
      className={cn(
        'flex flex-col gap-2.5 pb-4',
        open ? 'px-1' : 'items-center px-0',
      )}
    >
      {/* User Card */}
      {user.data ? (
        <div
          className={cn(
            'flex items-center rounded-2xl border border-slate-200/90 bg-slate-50/70 shadow-card dark:border-white/10 dark:bg-brand-dark-elevated',
            open ? 'w-full justify-between p-2' : 'size-11 justify-center p-0',
          )}
        >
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
