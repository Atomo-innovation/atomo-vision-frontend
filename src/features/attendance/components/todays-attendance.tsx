import React from 'react';
import type { TodaysAttendance as TodaysAttendanceType } from '../types';

export const TodaysAttendance: React.FC<{ data: TodaysAttendanceType }> = ({ data }) => {
  const safeData = data || { title: "Today's Attendance", employees: [] };
  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
      <div className="mb-6 flex items-center justify-between">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">{safeData.title}</h3>
        <button className="text-xs font-semibold text-brand-blue hover:underline dark:text-blue-400">
          View All
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-white/10">
              <th className="pb-3 pr-4 font-semibold text-slate-500 dark:text-slate-400">Employee</th>
              <th className="pb-3 px-4 font-semibold text-slate-500 dark:text-slate-400">Check In</th>
              <th className="pb-3 px-4 font-semibold text-slate-500 dark:text-slate-400">Check Out</th>
              <th className="pb-3 pl-4 text-right font-semibold text-slate-500 dark:text-slate-400">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-white/5">
            {(!safeData.employees || safeData.employees.length === 0) ? (
               <tr><td colSpan={4} className="py-4 text-center text-slate-500">No records found for today</td></tr>
            ) : safeData.employees.map((record, idx) => (
              <tr key={idx}>
                <td className="py-3 pr-4">
                  <div className="flex items-center gap-3">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                      {record.employee_name.charAt(0)}
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{record.employee_name}</p>
                      <p className="text-[11px] text-slate-500">{record.employee_id}</p>
                    </div>
                  </div>
                </td>
                <td className="py-3 px-4 font-medium text-slate-600 dark:text-slate-300">
                  {record.check_in || '-'}
                </td>
                <td className="py-3 px-4 font-medium text-slate-600 dark:text-slate-300">
                  {record.check_out || '-'}
                </td>
                <td className="py-3 pl-4 text-right">
                  {record.status.toLowerCase() === 'present' ? (
                    <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
                      Present
                    </span>
                  ) : record.status.toLowerCase() === 'late' ? (
                    <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
                      Late
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-300">
                      {record.status}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
