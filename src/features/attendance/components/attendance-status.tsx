import React from 'react';
import type { AttendanceStatus as AttendanceStatusType } from '../types';

export const AttendanceStatus: React.FC<{ data: AttendanceStatusType }> = ({ data }) => {
  if (!data) return null;
  const radius = 65;
  const strokeWidth = 24;
  const circumference = 2 * Math.PI * radius;

  let currentAngle = 0;

  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
      <h3 className="mb-6 text-lg font-bold text-slate-900 dark:text-white">{data.title}</h3>

      <div className="relative mx-auto flex size-[180px] shrink-0 items-center justify-center">
        <svg width="180" height="180" className="-rotate-90 transform">
          {data.total_employees === 0 ? (
            <circle cx="90" cy="90" r={radius} fill="none" stroke="#e2e8f0" strokeWidth={strokeWidth} className="dark:stroke-slate-800" />
          ) : (
            (data.statuses || []).filter((s) => s.status !== 'on_leave').map((status) => {
              const strokeDasharray = `${(status.percentage / 100) * circumference} ${circumference}`;
              const strokeDashoffset = -((currentAngle / 100) * circumference);
              currentAngle += status.percentage;
              return (
                <circle
                  key={status.status} cx="90" cy="90" r={radius} fill="none" stroke={status.color} strokeWidth={strokeWidth}
                  strokeDasharray={strokeDasharray} strokeDashoffset={strokeDashoffset} className="transition-all duration-500 ease-out"
                />
              );
            })
          )}
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-bold text-slate-900 dark:text-white">
            {data.total_employees}
          </span>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Employees
          </span>
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-3">
        {(data.statuses || []).filter(s => s.status !== 'on_leave').map((status) => (
          <div key={status.status} className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="size-3 rounded-full" style={{ backgroundColor: status.color }} />
              <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                {status.label}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                {status.count}
              </span>
              <span className="w-10 text-right text-xs font-medium text-slate-400">
                ({status.percentage}%)
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
