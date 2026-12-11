import React from 'react';
import type { AttendanceOverview as AttendanceOverviewType } from '../types';

export const AttendanceOverview: React.FC<{ data: AttendanceOverviewType }> = ({ data }) => {
  if (!data) return null;
  const maxPresent = Math.max(...(data.data || []).map((d) => d.present)) || 1;
  const maxAbsent = Math.max(...(data.data || []).map((d) => d.absent)) || 1;
  const maxLate = Math.max(...(data.data || []).map((d) => d.late)) || 1;
  const maxValue = Math.max(maxPresent, maxAbsent, maxLate) || 400;

  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
      <div className="mb-6 flex items-center justify-between">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">{data.title}</h3>
        <select className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-brand-blue/20 dark:border-white/10 dark:bg-white/5 dark:text-slate-300">
          <option value="this_month">This Month</option>
          <option value="last_month">Last Month</option>
        </select>
      </div>

      <div className="mb-6 flex items-center gap-6">
        <div className="flex items-center gap-2">
          <div className="size-3 rounded-full bg-[#10B981]" />
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Present</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="size-3 rounded-full bg-[#EF4444]" />
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Absent</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="size-3 rounded-full bg-[#F59E0B]" />
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Late</span>
        </div>
      </div>

      <div className="relative mt-auto h-52 w-full">
        {/* Y-Axis Grid Lines */}
        <div className="absolute inset-0 flex flex-col justify-between pt-1">
          {[
            maxValue,
            Math.round(maxValue * 0.75),
            Math.round(maxValue * 0.5),
            Math.round(maxValue * 0.25),
            0
          ].map((val, i) => (
            <div key={i} className="flex w-full items-center gap-4">
              <span className="w-8 text-right text-xs font-medium text-slate-400">{val}</span>
              <div className="flex-1 border-t border-dashed border-slate-200 dark:border-white/10"></div>
            </div>
          ))}
        </div>

        {/* Bars Container */}
        <div className="absolute inset-0 ml-12 flex items-end justify-between px-2 pb-5">
          {(data.data || []).map((point, idx) => {
            const presentH = (point.present / maxValue) * 100;
            const absentH = (point.absent / maxValue) * 100;
            const lateH = (point.late / maxValue) * 100;

            return (
              <div key={idx} className="group relative flex h-full flex-col justify-end">
                <div className="flex items-end gap-[2px] sm:gap-1 h-full pt-10">
                  <div className="w-2 sm:w-3.5 rounded-t-sm bg-[#10B981]" style={{ height: `${presentH}%` }} title={`Present: ${point.present}`} />
                  <div className="w-2 sm:w-3.5 rounded-t-sm bg-[#EF4444]" style={{ height: `${absentH}%` }} title={`Absent: ${point.absent}`} />
                  <div className="w-2 sm:w-3.5 rounded-t-sm bg-[#F59E0B]" style={{ height: `${lateH}%` }} title={`Late: ${point.late}`} />
                </div>
                <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-center">
                  <span className="block text-[10px] font-semibold text-slate-500">{point.day}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
