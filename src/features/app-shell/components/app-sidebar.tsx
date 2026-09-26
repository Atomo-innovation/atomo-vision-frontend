import { Camera, Cpu, Home, Radio, ScanFace, Settings, ShieldCheck } from 'lucide-react';
import React from 'react';
import { NavLink } from 'react-router';

import { paths } from '@/config/paths';
import { AtomoLogo } from '@/features/app-shell/components/atomo-logo';
import { cn } from '@/utils/cn';

const navItems = [
  {
    label: 'Home',
    to: paths.app.home.getHref(),
    icon: Home,
  },
  {
    label: 'Cameras',
    to: paths.app.cameras.getHref(),
    icon: Camera,
  },
  {
    label: 'Face Recognition',
    to: paths.app.faceRecognition.getHref(),
    icon: ScanFace,
  },
  {
    label: 'Devices',
    to: paths.app.devices.getHref(),
    icon: Cpu,
  },
  {
    label: 'Settings',
    to: paths.app.settings.getHref(),
    icon: Settings,
  },
] as const;

export const AppSidebar: React.FC = () => {
  return (
    <aside className="flex h-screen w-64 shrink-0 select-none flex-col overflow-hidden border-r border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#111724] shadow-[1px_0_4px_0_rgba(0,0,0,0.02)] transition-colors duration-150">
      {/* Brand Header */}
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200/80 dark:border-white/10 px-5">
        <AtomoLogo className="text-slate-900 dark:text-white" />
        <span className="flex items-center gap-1.5 rounded-full border border-emerald-200/80 dark:border-emerald-800/40 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-300 shadow-sm">
          <span className="relative flex size-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex size-2 rounded-full bg-emerald-500 shadow-[0_0_6px_#10b981]" />
          </span>
          LIVE
        </span>
      </div>

      {/* Main Navigation Links */}
      <nav
        aria-label="App Navigation"
        className="flex flex-1 flex-col gap-1.5 p-3.5"
      >
        <div className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
          Console Navigation
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === paths.app.home.getHref()}
              className={({ isActive }) =>
                cn(
                  'group relative flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-xs font-semibold tracking-tight transition-[transform,background-color,color,box-shadow] duration-150 ease-spring active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b55f5] focus-visible:ring-offset-2',
                  isActive
                    ? 'bg-[#1b55f5] text-white shadow-[0_1px_3px_0_rgba(27,85,245,0.25),inset_0_1px_0_0_rgba(255,255,255,0.2)]'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={cn(
                      'size-4.5 shrink-0 transition-colors duration-150',
                      isActive
                        ? 'text-white'
                        : 'text-slate-500 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white',
                    )}
                    aria-hidden="true"
                  />
                  <span className="flex-1 font-medium">{item.label}</span>
                  {isActive ? (
                    <span className="size-1.5 rounded-full bg-white shadow-[0_0_6px_#ffffff]" />
                  ) : null}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Bottom Status Card */}
      <div className="border-t border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-[#182030]/50 p-3.5">
        <div className="flex items-center gap-3 rounded-xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#182030] p-3 shadow-[0_1px_2px_0_rgba(0,0,0,0.03)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.4)]">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 dark:bg-[#0c121e] text-white shadow-sm border border-transparent dark:border-white/10">
            <ShieldCheck
              className="size-4 text-emerald-400"
              aria-hidden="true"
            />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Atomo Vision Engine
            </p>
            <p className="flex items-center gap-1.5 truncate font-mono text-[10px] font-medium text-slate-500 dark:text-slate-400">
              <Radio
                className="size-2.5 animate-pulse text-emerald-600 dark:text-emerald-400"
                aria-hidden="true"
              />
              <span>NVR v2.4 · WebRTC Active</span>
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
};
