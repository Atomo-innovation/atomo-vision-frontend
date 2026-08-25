import { Shield, Zap } from 'lucide-react';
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
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white text-slate-900 shadow-[0_1px_3px_0_rgba(0,0,0,0.04),0_1px_2px_-1px_rgba(0,0,0,0.04)]">
      <header className="flex items-center justify-between border-b border-slate-200/90 bg-slate-50/80 px-6 py-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold tracking-tight text-slate-900">
            <Zap className="size-4 text-emerald-600" aria-hidden="true" />
            Recent AI Activity &amp; Detections
          </h2>
          <p className="mt-0.5 text-xs font-medium text-slate-500">
            Chronological audit of object detections and surveillance events.
          </p>
        </div>
        <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 font-mono text-[10px] font-bold tabular-nums text-slate-700 shadow-sm">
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
            className="mx-auto mb-2 size-8 text-slate-400"
            aria-hidden="true"
          />
          <p className="text-xs font-medium text-slate-500">
            No recent events recorded in the surveillance log.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {events.map((event) => {
            const isPerson = event.kind.toLowerCase().includes('person');
            const isVehicle = event.kind.toLowerCase().includes('vehicle');

            return (
              <li
                key={event.id}
                className="flex items-center gap-3.5 px-6 py-3.5 transition-[background-color] duration-150 ease-out hover:bg-slate-50/90"
              >
                <span
                  className={cn(
                    'flex size-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold ring-1',
                    isPerson &&
                      'bg-emerald-50 text-emerald-700 ring-emerald-200',
                    isVehicle && 'bg-amber-50 text-amber-700 ring-amber-200',
                    !isPerson &&
                      !isVehicle &&
                      'bg-cyan-50 text-cyan-700 ring-cyan-200',
                  )}
                >
                  <Zap className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-slate-900">
                    {event.label}
                  </p>
                  <p className="text-[11px] font-medium text-slate-500">
                    {event.cameraName} ·{' '}
                    <span className="tabular-nums">{event.time}</span>
                  </p>
                </div>
                <span className="shrink-0 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tabular-nums text-slate-600">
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
