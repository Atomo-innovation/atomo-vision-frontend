import React from 'react';
import type { LeaveBalance as LeaveBalanceType } from '../types';

export const LeaveBalance: React.FC<{ data: LeaveBalanceType }> = ({ data }) => {
  return (
    <div className="flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-brand-dark-card">
      <div className="mb-6 flex items-center justify-between">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">{data.title}</h3>
        <button className="text-xs font-semibold text-brand-blue hover:underline dark:text-blue-400">
          View All
        </button>
      </div>

      <div className="flex flex-col gap-4">
        {data.leave_balances.map((item, idx) => (
          <div key={idx} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/50 p-4 dark:border-white/5 dark:bg-white/5">
            <div className="flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-blue/10 text-brand-blue dark:bg-blue-500/20 dark:text-blue-300">
                <span className="text-sm font-bold">{item.label.charAt(0)}</span>
              </div>
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">{item.label}</p>
                <p className="text-[11px] text-slate-500">Total: {item.total_allocated}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-lg font-bold text-slate-900 dark:text-white">{item.available} <span className="text-sm font-medium text-slate-500">days</span></p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
