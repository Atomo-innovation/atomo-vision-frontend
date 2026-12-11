import React from 'react';
import { Users, CalendarX, Clock, Umbrella, Calendar, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import type { AttendanceSummary, SummaryCardData } from '../types';

const iconMap: Record<string, React.ElementType> = {
  users: Users,
  'calendar-x': CalendarX,
  umbrella: Umbrella,
  clock: Clock,
  calendar: Calendar,
};

export const SummaryCards: React.FC<{ summary: AttendanceSummary }> = ({ summary }) => {
  const cards = [
    summary.present_today || { title: 'Present Today', value: 0, percentage: 0, color: '#10B981', icon: 'users' },
    summary.absent_today || { title: 'Absent Today', value: 0, percentage: 0, color: '#EF4444', icon: 'calendar-x' },
    summary.late_arrivals || { title: 'Late Arrivals', value: 0, percentage: 0, color: '#F59E0B', icon: 'clock' },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {cards.map((card: SummaryCardData, idx) => {
        const Icon = iconMap[card.icon] || Users;
        const isUp = card.trend?.direction === 'up';

        return (
          <div
            key={idx}
            className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-brand-dark-card"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                  {card.title}
                </p>
                <div className="mt-1 flex items-baseline gap-2">
                  <h3 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                    {card.value}
                  </h3>
                  {card.total && (
                    <span className="text-sm font-medium text-slate-400">
                      / {card.total}
                    </span>
                  )}
                </div>
              </div>
              <div
                className="flex size-10 shrink-0 items-center justify-center rounded-xl"
                style={{ backgroundColor: `${card.color}15`, color: card.color }}
              >
                <Icon className="size-5" />
              </div>
            </div>

            {card.trend && (
              <div className="mt-3 flex items-center gap-1.5 text-xs font-medium">
                <div
                  className={`flex items-center gap-0.5 ${
                    isUp ? 'text-emerald-500' : 'text-red-500'
                  }`}
                >
                  {isUp ? (
                    <ArrowUpRight className="size-3.5" />
                  ) : (
                    <ArrowDownRight className="size-3.5" />
                  )}
                  <span>{card.trend.percentage}%</span>
                </div>
                <span className="text-slate-400">{card.trend.comparison}</span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
