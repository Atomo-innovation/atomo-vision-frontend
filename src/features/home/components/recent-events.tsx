import { Activity, Car, Bell, Shield, User, Zap } from 'lucide-react';
import React from 'react';

import { Skeleton } from '@/components/ui/skeleton';
import type { HomeEvent } from '@/features/home/api/get-recent-events';
import { cn } from '@/utils/cn';

type RecentEventsProps = {
  events: HomeEvent[];
  isLoading?: boolean;
};

const RecentEventsComponent: React.FC<RecentEventsProps> = ({
  events,
  isLoading,
}) => {
  const getEventIcon = (kind: string) => {
    const k = kind.toLowerCase();
    if (k.includes('person'))
      return <User className="size-4 text-emerald-600" aria-hidden="true" />;
    if (k.includes('vehicle') || k.includes('car'))
      return <Car className="size-4 text-amber-600" aria-hidden="true" />;
    if (k.includes('doorbell'))
      return <Bell className="size-4 text-cyan-600" aria-hidden="true" />;
    return <Activity className="size-4 text-sky-600" aria-hidden="true" />;
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/85 bg-white text-slate-900 shadow-[0_1px_3px_0_rgba(0,0,0,0.03),0_4px_16px_-4px_rgba(0,0,0,0.03)] transition-colors duration-150 dark:border-white/10 dark:bg-[#111724] dark:text-slate-100 dark:shadow-[0_2px_8px_rgba(0,0,0,0.4)]">
      <header className="flex items-center justify-between border-b border-slate-200/80 bg-slate-50/70 px-6 py-4 dark:border-white/10 dark:bg-[#182030]/50">
        <div>
          <h2 className="flex items-center gap-2 font-heading text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-base">
            <Zap className="size-4 text-[#1b55f5]" aria-hidden="true" />
            Live AI Detection Feed
          </h2>
          <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            Chronological audit of neural edge detections and event triggers
          </p>
        </div>
        {isLoading ? (
          <Skeleton width={60} height={20} borderRadius={9999} />
        ) : (
          <span className="rounded-full border border-slate-200/90 bg-white px-2.5 py-1 font-mono text-[10px] font-bold tabular-nums text-slate-700 shadow-sm dark:border-white/10 dark:bg-[#182030] dark:text-slate-300">
            {events.length} Events
          </span>
        )}
      </header>

      {isLoading ? (
        <ul className="divide-y divide-slate-100/90 dark:divide-white/5">
          {Array.from({ length: 4 }).map((_, i) => (
            <li key={i} className="flex items-center gap-3.5 px-6 py-3.5">
              <Skeleton circle width={36} height={36} />
              <div className="min-w-0 flex-1 space-y-1.5">
                <Skeleton width={140} height={14} />
                <Skeleton width={100} height={11} />
              </div>
              <Skeleton width={55} height={20} borderRadius={9999} />
            </li>
          ))}
        </ul>
      ) : events.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <Shield
            className="mx-auto mb-2 size-8 text-slate-300 dark:text-slate-600"
            aria-hidden="true"
          />
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            No recent events recorded in the surveillance log.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100/90 dark:divide-white/5">
          {events.map((event) => {
            const isPerson = event.kind.toLowerCase().includes('person');
            const isVehicle = event.kind.toLowerCase().includes('vehicle');

            return (
              <li
                key={event.id}
                className="flex items-center gap-3.5 px-6 py-3.5 transition-[background-color] duration-150 ease-out hover:bg-slate-50/80 dark:hover:bg-[#182030]/60"
              >
                <span
                  className={cn(
                    'flex size-9 shrink-0 items-center justify-center rounded-xl border',
                    isPerson &&
                      'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200/80 dark:border-emerald-800/40 text-emerald-600 dark:text-emerald-400 shadow-sm',
                    isVehicle &&
                      'bg-amber-50 dark:bg-amber-950/40 border-amber-200/80 dark:border-amber-800/40 text-amber-600 dark:text-amber-400 shadow-sm',
                    !isPerson &&
                      !isVehicle &&
                      'bg-cyan-50 dark:bg-cyan-950/40 border-cyan-200/80 dark:border-cyan-800/40 text-cyan-600 dark:text-cyan-400 shadow-sm',
                  )}
                >
                  {getEventIcon(event.kind)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold tracking-tight text-slate-900 dark:text-slate-100">
                    {event.label}
                  </p>
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {event.cameraName} ·{' '}
                    <span className="font-mono text-[10px] tabular-nums">
                      {event.time}
                    </span>
                  </p>
                </div>
                <span className="shrink-0 rounded-full border border-slate-200/80 bg-slate-100/80 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tabular-nums text-slate-600 dark:border-white/10 dark:bg-[#182030] dark:text-slate-300">
                  {event.kind}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

export const RecentEvents = React.memo(RecentEventsComponent);
