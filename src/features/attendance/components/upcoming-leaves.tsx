import React from 'react';
import type { UpcomingLeaves as UpcomingLeavesType } from '../types';

export const UpcomingLeaves: React.FC<{ data: UpcomingLeavesType }> = ({ data }) => {
  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
      <div className="mb-6 flex items-center justify-between">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">{data.title}</h3>
        <button className="text-xs font-semibold text-brand-blue hover:underline dark:text-blue-400">
          View All
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-white/10">
              <th className="pb-3 pr-4 font-semibold text-slate-500 dark:text-slate-400">Employee</th>
              <th className="pb-3 px-4 font-semibold text-slate-500 dark:text-slate-400">Leave Type</th>
              <th className="pb-3 px-4 font-semibold text-slate-500 dark:text-slate-400">Duration</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-white/5">
            {data.items.length === 0 ? (
               <tr><td colSpan={3} className="py-4 text-center text-slate-500">No upcoming leaves</td></tr>
            ) : data.items.map((leave, idx) => (
              <tr key={idx}>
                <td className="py-3 pr-4">
                  <div className="flex items-center gap-3">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-blue/10 text-xs font-bold text-brand-blue dark:bg-blue-500/20 dark:text-blue-300">
                      {leave.employee_name.charAt(0)}
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{leave.employee_name}</p>
                      <p className="text-[11px] text-slate-500">{leave.employee_id}</p>
                    </div>
                  </div>
                </td>
                <td className="py-3 px-4 font-medium text-slate-600 dark:text-slate-300">
                  {leave.leave_type}
                </td>
                <td className="py-3 px-4">
                  <span className="font-medium text-slate-900 dark:text-white">{leave.from}</span>
                  <span className="block text-[11px] text-slate-500">to {leave.to}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
