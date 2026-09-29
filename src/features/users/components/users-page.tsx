import { Search, UserPlus } from 'lucide-react';
import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router';

import PaginationUnderlineDemo from '@/components/shadcn-studio/pagination/pagination-09';
import { Button } from '@/components/ui/button';
import { useNotifications } from '@/components/ui/notifications';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useAddCompanyUser,
  useAssignUserRole,
  useCompanyUsers,
  useDeleteCompanyUser,
  useDisableUser,
  useEnableUser,
  useForceLogoutUser,
  useResetUserPassword,
  useRoles,
  useUpdateCompanyUser,
} from '@/features/users/api/manage-users';
import { AddUserDialog } from '@/features/users/components/add-user-dialog';
import { EditUserDialog } from '@/features/users/components/edit-user-dialog';
import { UsersTable } from '@/features/users/components/users-table';
import { useDebounce } from '@/hooks/use-debounce';
import { useUser } from '@/lib/auth';
import type { User } from '@/types/api';

export const UsersPage: React.FC = () => {
  const { addNotification } = useNotifications();
  const currentUser = useUser();
  const companyId = currentUser.data?.company_id ?? '';

  const usersQuery = useCompanyUsers(companyId);
  const rolesQuery = useRoles();

  const addUser = useAddCompanyUser();
  const updateUser = useUpdateCompanyUser();
  const deleteUser = useDeleteCompanyUser();
  const enableUser = useEnableUser();
  const disableUser = useDisableUser();
  const assignRole = useAssignUserRole();
  const resetPassword = useResetUserPassword();
  const forceLogout = useForceLogoutUser();

  const [searchParams, setSearchParams] = useSearchParams();
  const currentPage = parseInt(searchParams.get('page') || '1', 10);

  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearchQuery = useDebounce(searchQuery, 300);
  const [roleFilter, setRoleFilter] = useState('');


  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);

  // Client-side search & filtering
  const allFilteredUsers = useMemo(() => {
    let result = usersQuery.data ?? [];

    if (debouncedSearchQuery.trim() !== '') {
      const lowerQuery = debouncedSearchQuery.toLowerCase();
      result = result.filter(
        (u) =>
          u.name?.toLowerCase().includes(lowerQuery) ||
          u.email?.toLowerCase().includes(lowerQuery),
      );
    }

    if (roleFilter !== '') {
      result = result.filter((u) => String(u.role_id) === roleFilter);
    }

    return result;
  }, [usersQuery.data, debouncedSearchQuery, roleFilter]);

  const totalPages = Math.ceil(allFilteredUsers.length / 10);
  const paginatedUsers = useMemo(() => {
    return allFilteredUsers.slice((currentPage - 1) * 10, currentPage * 10);
  }, [allFilteredUsers, currentPage]);

  const handleAddUser = (data: {
    name: string;
    email: string;
    password: string;
    role_id: number;
  }) => {
    addUser.mutate(
      { companyId, data },
      {
        onSuccess: () => {
          addNotification({
            type: 'success',
            title: 'User added',
            message: `${data.name} was successfully added.`,
          });
          setIsAddOpen(false);
        },
      },
    );
  };

  const handleEditUser = (data: {
    name: string;
    email: string;
    role_id: number;
  }) => {
    if (!editingUser) return;

    // Check if role changed
    const roleChanged = editingUser.role_id !== data.role_id;

    updateUser.mutate(
      {
        userId: editingUser.user_id,
        data: { name: data.name, email: data.email },
      },
      {
        onSuccess: () => {
          if (roleChanged) {
            assignRole.mutate(
              { userId: editingUser.user_id, roleId: data.role_id },
              {
                onSuccess: () => {
                  addNotification({
                    type: 'success',
                    title: 'User updated',
                    message: `${data.name} details and role updated.`,
                  });
                  setEditingUser(null);
                },
              },
            );
          } else {
            addNotification({
              type: 'success',
              title: 'User updated',
              message: `${data.name} details updated.`,
            });
            setEditingUser(null);
          }
        },
      },
    );
  };

  const handleDelete = (user: User) => {
    if (
      !window.confirm(
        `Are you sure you want to delete ${user.name}? This action cannot be undone.`,
      )
    )
      return;
    deleteUser.mutate(user.user_id, {
      onSuccess: () => {
        addNotification({
          type: 'success',
          title: 'User deleted',
          message: `${user.name} was removed.`,
        });
      },
    });
  };

  const handleEnableDisable = (user: User) => {
    if (user.status === 'Active') {
      disableUser.mutate(user.user_id, {
        onSuccess: () =>
          addNotification({
            type: 'success',
            title: 'User disabled',
            message: `${user.name} is now disabled.`,
          }),
      });
    } else {
      enableUser.mutate(user.user_id, {
        onSuccess: () =>
          addNotification({
            type: 'success',
            title: 'User enabled',
            message: `${user.name} is now active.`,
          }),
      });
    }
  };

  const handleResetPassword = (user: User) => {
    resetPassword.mutate(user.user_id, {
      onSuccess: (result: any) => {
        const token = result?.reset_token || 'Password reset started.';
        addNotification({
          type: 'success',
          title: 'Password Reset',
          message: token,
        });
      },
    });
  };

  const handleForceLogout = (user: User) => {
    forceLogout.mutate(user.user_id, {
      onSuccess: () => {
        addNotification({
          type: 'success',
          title: 'Forced Logout',
          message: `${user.name} has been logged out.`,
        });
      },
    });
  };

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Header section */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/85 bg-white p-4 shadow-[0_1px_3px_0_rgba(0,0,0,0.03),0_4px_16px_-4px_rgba(0,0,0,0.03)] transition-colors duration-150 dark:border-white/10 dark:bg-[#111724] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-heading text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-lg">
                User Management
              </h1>
              {usersQuery.isSuccess && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono text-[10px] font-bold text-slate-700 shadow-sm dark:border-white/10 dark:bg-[#182030] dark:text-slate-300">
                  {usersQuery.data.length} Total Users
                </span>
              )}
            </div>
            <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              Manage organization members, roles, and access controls.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <Button onClick={() => setIsAddOpen(true)}>
              <UserPlus className="mr-2 size-4" />
              Add User
            </Button>
          </div>
        </div>

        {/* Filters and Search */}
        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative max-w-sm flex-1">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
              <Search className="size-4 text-slate-400" />
            </div>
            <input
              type="text"
              aria-label="Search users by name or email"
              placeholder="Search users by name or email..."
              className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-1 focus:ring-emerald-500 dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-[#182030]"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (currentPage !== 1) {
                  setSearchParams((prev) => {
                    const next = new URLSearchParams(prev);
                    next.set('page', '1');
                    return next;
                  });
                }
              }}
            />
          </div>

          <select
            aria-label="Filter by role"
            className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none transition-all focus:border-emerald-500 focus:bg-white focus:ring-1 focus:ring-emerald-500 dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-100 dark:focus:bg-[#182030] sm:max-w-[200px]"
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              if (currentPage !== 1) {
                setSearchParams((prev) => {
                  const next = new URLSearchParams(prev);
                  next.set('page', '1');
                  return next;
                });
              }
            }}
          >
            <option value="">All Roles</option>
            {(rolesQuery.data ?? []).map((role) => (
              <option key={role.role_id} value={role.role_id}>
                {role.role_name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Table Content */}
      {usersQuery.isLoading ? (
        <div className="space-y-4 rounded-2xl border border-slate-200/85 bg-white p-6 shadow-[0_1px_3px_0_rgba(0,0,0,0.03)] dark:border-white/10 dark:bg-[#111724]">
          <Skeleton height={40} className="w-full" />
          <Skeleton height={40} className="w-full" />
          <Skeleton height={40} className="w-full" />
          <Skeleton height={40} className="w-full" />
        </div>
      ) : usersQuery.isError ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-900/30 dark:bg-red-900/10">
          <p className="text-sm font-medium text-red-600 dark:text-red-400">
            Failed to load users.
          </p>
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => usersQuery.refetch()}
          >
            Retry
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <UsersTable
            users={paginatedUsers}
            onEdit={(user) => setEditingUser(user)}
            onDelete={handleDelete}
            onEnableDisable={handleEnableDisable}
            onResetPassword={handleResetPassword}
            onForceLogout={handleForceLogout}
          />
          {totalPages > 1 && (
            <div className="flex justify-center pb-4 pt-2">
              <PaginationUnderlineDemo
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={(p) => {
                  setSearchParams((prev) => {
                    const next = new URLSearchParams(prev);
                    next.set('page', p.toString());
                    return next;
                  });
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* Dialogs */}
      <AddUserDialog
        open={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        onSave={handleAddUser}
        isSaving={addUser.isPending}
      />

      <EditUserDialog
        open={Boolean(editingUser)}
        user={editingUser}
        onClose={() => setEditingUser(null)}
        onSave={handleEditUser}
        onDelete={handleDelete}
        isSaving={updateUser.isPending || assignRole.isPending}
      />
    </div>
  );
};
