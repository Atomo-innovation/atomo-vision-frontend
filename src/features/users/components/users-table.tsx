import { MoreHorizontal } from 'lucide-react';
import React, { useState } from 'react';

import { Button } from '@/components/ui/button';
import type { User } from '@/types/api';

type UsersTableProps = {
  users: User[];
  onEdit: (user: User) => void;
  onEnableDisable: (user: User) => void;
  onResetPassword: (user: User) => void;
  onForceLogout: (user: User) => void;
  onDelete: (user: User) => void;
};

export const UsersTable: React.FC<UsersTableProps> = ({
  users,
  onEdit,
  onEnableDisable,
  onResetPassword,
  onForceLogout,
  onDelete,
}) => {
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

  const toggleDropdown = (id: string) => {
    setOpenDropdownId((prev) => (prev === id ? null : id));
  };

  if (users.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200/85 bg-white py-16 shadow-[0_1px_3px_0_rgba(0,0,0,0.03)] dark:border-white/10 dark:bg-[#182030]">
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
          No users found matching your criteria.
        </p>
      </div>
    );
  }

  return (
    <div className="w-full overflow-visible rounded-xl border border-slate-200/85 bg-white shadow-[0_1px_3px_0_rgba(0,0,0,0.03)] dark:border-white/10 dark:bg-[#182030]">
      <table className="w-full text-left text-sm text-slate-600 dark:text-slate-300">
        <thead className="border-b border-slate-200/85 bg-slate-50/50 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-white/10 dark:bg-[#111724]">
          <tr>
            <th scope="col" className="px-5 py-4">
              User
            </th>
            <th scope="col" className="px-5 py-4">
              Role / Access
            </th>
            <th scope="col" className="px-5 py-4">
              Status
            </th>
            <th scope="col" className="px-5 py-4">
              Date Added
            </th>
            <th scope="col" className="px-5 py-4 text-right">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-white/5">
          {users.map((user) => {
            const initial = (user.name || user.email || '?')
              .charAt(0)
              .toUpperCase();

            return (
              <tr
                key={user.id}
                className="transition-colors hover:bg-slate-50/70 dark:hover:bg-white/[0.02]"
              >
                <td className="px-5 py-4">
                  <div className="flex items-center gap-3">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-200 text-sm font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-300">
                      {initial}
                    </div>
                    <div>
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {user.name || 'Unknown'}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {user.email}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-5 py-4">
                  <div className="flex flex-wrap gap-1.5">
                    <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:border-white/10 dark:bg-white/10 dark:text-slate-300">
                      {user.role_name ||
                        user.role ||
                        `Role ID: ${user.role_id}`}
                    </span>
                  </div>
                </td>
                <td className="px-5 py-4">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                      user.status === 'Active'
                        ? 'border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-800/40 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400'
                    }`}
                  >
                    {user.status || 'Unknown'}
                  </span>
                </td>
                <td className="px-5 py-4 text-xs text-slate-500 dark:text-slate-400">
                  {user.createdAt
                    ? new Date(user.createdAt).toLocaleDateString()
                    : 'N/A'}
                </td>
                <td className="px-5 py-4 text-right">
                  <div className="relative inline-block text-left">
                    <Button
                      variant="outline"
                      size="sm"
                      className="size-8 p-0"
                      onClick={() => toggleDropdown(user.id)}
                    >
                      <MoreHorizontal className="size-4" />
                      <span className="sr-only">Open options</span>
                    </Button>

                    {openDropdownId === user.id && (
                      <div className="absolute right-0 z-50 mt-2 w-48 origin-top-right rounded-md border border-slate-200 bg-white py-1 shadow-lg ring-1 ring-black/5 dark:border-white/10 dark:bg-[#182030]">
                        <button
                          type="button"
                          className="block w-full px-4 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5"
                          onClick={() => {
                            setOpenDropdownId(null);
                            onEdit(user);
                          }}
                        >
                          Edit & Roles
                        </button>
                        <button
                          type="button"
                          className="block w-full px-4 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5"
                          onClick={() => {
                            setOpenDropdownId(null);
                            onEnableDisable(user);
                          }}
                        >
                          {user.status === 'Active'
                            ? 'Disable User'
                            : 'Enable User'}
                        </button>
                        <button
                          type="button"
                          className="block w-full px-4 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5"
                          onClick={() => {
                            setOpenDropdownId(null);
                            onResetPassword(user);
                          }}
                        >
                          Reset Password
                        </button>
                        <button
                          type="button"
                          className="block w-full px-4 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5"
                          onClick={() => {
                            setOpenDropdownId(null);
                            onForceLogout(user);
                          }}
                        >
                          Force Logout
                        </button>
                        <div className="my-1 h-px bg-slate-200 dark:bg-white/10" />
                        <button
                          type="button"
                          className="block w-full px-4 py-2 text-left text-sm text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                          onClick={() => {
                            setOpenDropdownId(null);
                            onDelete(user);
                          }}
                        >
                          Delete User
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
