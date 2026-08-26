import { Activity, Car, Bell, Shield, User, Zap } from 'lucide-react';
import React from 'react';

import type { HomeEvent } from '@/features/home/api/get-recent-events';
import { cn } from '@/utils/cn';

type RecentEventsProps = {
  events: HomeEvent[];
  isLoading?: boolean;
};

export const RecentEvents: React.FC<RecentEventsProps> = ({
  events,
  isLoading,
}: RecentEventsProps) => {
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
    <section className="overflow-hidden rounded-2xl border border-slate-200/85 bg-white text-slate-900 shadow-[0_1px_3px_0_rgba(0,0,0,0.03),0_4px_16px_-4px_rgba(0,0,0,0.03)]">
      <header className="flex items-center justify-between border-b border-slate-200/80 bg-slate-50/70 px-6 py-4">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold tracking-tight text-slate-900 sm:text-base">
            <Zap className="size-4 text-emerald-600" aria-hidden="true" />
            Live AI Detection Feed
          </h2>
          <p className="mt-0.5 text-xs font-medium text-slate-500">
            Chronological audit of neural edge detections and event triggers
          </p>
        </div>
        <span className="rounded-full border border-slate-200/90 bg-white px-2.5 py-1 font-mono text-[10px] font-bold tabular-nums text-slate-700 shadow-sm">
          {events.length} Events
        </span>
      </header>

      {isLoading ? (
        <p className="px-6 py-8 text-center text-xs font-medium text-slate-500">
          Loading surveillance events…
        </p>
      ) : events.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <Shield
            className="mx-auto mb-2 size-8 text-slate-300"
            aria-hidden="true"
          />
          <p className="text-xs font-medium text-slate-500">
            No recent events recorded in the surveillance log.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100/90">
          {events.map((event) => {
            const isPerson = event.kind.toLowerCase().includes('person');
            const isVehicle = event.kind.toLowerCase().includes('vehicle');

            return (
              <li
                key={event.id}
                className="flex items-center gap-3.5 px-6 py-3.5 transition-[background-color] duration-150 ease-out hover:bg-slate-50/80"
              >
                <span
                  className={cn(
                    'flex size-9 shrink-0 items-center justify-center rounded-xl border',
                    isPerson && 'bg-emerald-50 border-emerald-200/80 shadow-sm',
                    isVehicle && 'bg-amber-50 border-amber-200/80 shadow-sm',
                    !isPerson &&
                      !isVehicle &&
                      'bg-cyan-50 border-cyan-200/80 shadow-sm',
                  )}
                >
                  {getEventIcon(event.kind)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold tracking-tight text-slate-900">
                    {event.label}
                  </p>
                  <p className="text-[11px] font-medium text-slate-500">
                    {event.cameraName} ·{' '}
                    <span className="font-mono text-[10px] tabular-nums">
                      {event.time}
                    </span>
                  </p>
                </div>
                <span className="shrink-0 rounded-full border border-slate-200/80 bg-slate-100/80 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tabular-nums text-slate-600">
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
