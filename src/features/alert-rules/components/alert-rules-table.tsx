import { MoreHorizontal } from 'lucide-react';
import React, { useState } from 'react';

import { Button } from '@/components/ui/button';
import { AlertRule } from '../types';

type AlertRulesTableProps = {
  rules: AlertRule[];
  onView: (rule: AlertRule) => void;
  onEdit: (rule: AlertRule) => void;
  onDelete: (rule: AlertRule) => void;
  onToggleStatus: (rule: AlertRule) => void;
};

export const AlertRulesTable: React.FC<AlertRulesTableProps> = ({
  rules,
  onView,
  onEdit,
  onDelete,
  onToggleStatus,
}) => {
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

  const toggleDropdown = (id: string) => {
    setOpenDropdownId((prev) => (prev === id ? null : id));
  };

  if (rules.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200/85 bg-white py-16 shadow-[0_1px_3px_0_rgba(0,0,0,0.03)] dark:border-white/10 dark:bg-[#182030]">
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
          No alert rules found matching your criteria.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200/85 bg-white shadow-[0_1px_3px_0_rgba(0,0,0,0.03)] dark:border-white/10 dark:bg-[#182030]">
      <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
        <thead className="border-b border-slate-200/85 bg-slate-50/50 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-white/10 dark:bg-[#111724]">
          <tr>
            <th scope="col" className="px-5 py-4">
              Rule Name
            </th>
            <th scope="col" className="px-5 py-4">
              Event Type
            </th>
            <th scope="col" className="px-5 py-4">
              Severity
            </th>
            <th scope="col" className="px-5 py-4">
              Status
            </th>
            <th scope="col" className="px-5 py-4 text-right">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-white/5">
          {rules.map((rule) => {
            return (
              <tr
                key={rule.id}
                className="transition-colors hover:bg-slate-50/70 dark:hover:bg-white/[0.02]"
              >
                <td className="px-5 py-4">
                  <div className="flex items-center gap-3">
                    <div>
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {rule.name}
                      </p>
                      {rule.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {rule.description}
                        </p>
                      )}
                    </div>
                  </div>
                </td>
                <td className="px-5 py-4">
                  <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:border-white/10 dark:bg-white/10 dark:text-slate-300">
                    {rule.event_type}
                  </span>
                </td>
                <td className="px-5 py-4">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${
                      rule.severity === 'critical' || rule.severity === 'high'
                        ? 'border-red-200/80 bg-red-50 text-red-700 dark:border-red-800/40 dark:bg-red-950/40 dark:text-red-300'
                        : rule.severity === 'medium'
                        ? 'border-amber-200/80 bg-amber-50 text-amber-700 dark:border-amber-800/40 dark:bg-amber-950/40 dark:text-amber-300'
                        : 'border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-800/40 dark:bg-emerald-950/40 dark:text-emerald-300'
                    }`}
                  >
                    {rule.severity}
                  </span>
                </td>
                <td className="px-5 py-4">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                      rule.enabled
                        ? 'border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-800/40 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400'
                    }`}
                  >
                    {rule.enabled ? 'Enabled' : 'Disabled'}
                  </span>
                </td>
                <td className="px-5 py-4 text-right">
                  <div className="relative inline-block text-left">
                    <Button
                      variant="outline"
                      size="sm"
                      className="size-8 p-0"
                      onClick={() => toggleDropdown(rule.id)}
                    >
                      <MoreHorizontal className="size-4" />
                      <span className="sr-only">Open options</span>
                    </Button>

                    {openDropdownId === rule.id && (
                      <div className="absolute right-0 z-50 mt-2 w-48 origin-top-right rounded-md border border-slate-200 bg-white py-1 shadow-lg ring-1 ring-black/5 dark:border-white/10 dark:bg-[#182030]">
                        <button
                          type="button"
                          className="block w-full px-4 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5"
                          onClick={() => {
                            setOpenDropdownId(null);
                            onView(rule);
                          }}
                        >
                          View Details
                        </button>
                        <button
                          type="button"
                          className="block w-full px-4 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5"
                          onClick={() => {
                            setOpenDropdownId(null);
                            onEdit(rule);
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="block w-full px-4 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5"
                          onClick={() => {
                            setOpenDropdownId(null);
                            onToggleStatus(rule);
                          }}
                        >
                          {rule.enabled ? 'Disable' : 'Enable'}
                        </button>
                        <button
                          type="button"
                          className="block w-full px-4 py-2 text-left text-sm text-red-600 transition-colors hover:bg-slate-100 dark:text-red-400 dark:hover:bg-white/5"
                          onClick={() => {
                            setOpenDropdownId(null);
                            onDelete(rule);
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {openDropdownId && (
        <button
          type="button"
          tabIndex={-1}
          className="fixed inset-0 z-40 size-full cursor-default bg-transparent"
          onClick={() => setOpenDropdownId(null)}
          aria-label="Close dropdown"
        />
      )}
    </div>
  );
};
