import { X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import { useRoles } from '@/features/users/api/manage-users';

type AddUserDialogProps = {
  open: boolean;
  onClose: () => void;
  onSave: (data: {
    name: string;
    email: string;
    password: string;
    role_id: number;
  }) => void;
  isSaving?: boolean;
};

export const AddUserDialog: React.FC<AddUserDialogProps> = ({
  open,
  onClose,
  onSave,
  isSaving,
}) => {
  const rolesQuery = useRoles();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [roleId, setRoleId] = useState('');

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  // Reset form when dialog opens
  useEffect(() => {
    if (open) {
      setName('');
      setEmail('');
      setPassword('');
      setRoleId('');
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !password || !roleId) return;

    onSave({
      name,
      email,
      password,
      role_id: Number(roleId),
    });
  };

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close add user dialog"
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-user-title"
        className="relative z-10 flex w-full max-w-md flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-white/10 dark:bg-[#182030]"
      >
        <header className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-white/10 sm:px-6">
          <div className="min-w-0 flex-1">
            <h2
              id="add-user-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Add New User
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Create a new user and assign a role.
            </p>
          </div>
          <button
            type="button"
            title="Close"
            aria-label="Close"
            onClick={onClose}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100"
          >
            <X className="size-4" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto p-5 sm:px-6">
            <div className="space-y-1.5">
              <label
                htmlFor="user-name"
                className="text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Full Name <span className="text-red-500">*</span>
              </label>
              <input
                id="user-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jane Doe"
                required
                className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="user-email"
                className="text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Email Address <span className="text-red-500">*</span>
              </label>
              <input
                id="user-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="jane@example.com"
                required
                className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="user-password"
                className="text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Password <span className="text-red-500">*</span>
              </label>
              <input
                id="user-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter initial password"
                required
                className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="user-role"
                className="text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Role <span className="text-red-500">*</span>
              </label>
              <select
                id="user-role"
                value={roleId}
                onChange={(e) => setRoleId(e.target.value)}
                required
                className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition-all focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-100"
              >
                <option value="" disabled>
                  Select a role
                </option>
                {(rolesQuery.data ?? []).map((role) => (
                  <option key={role.role_id} value={role.role_id}>
                    {role.role_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <footer className="flex shrink-0 items-center justify-end gap-3 border-t border-slate-200 bg-slate-50/50 p-4 dark:border-white/10 dark:bg-white/[0.02]">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={isSaving}>
              Create User
            </Button>
          </footer>
        </form>
      </section>
    </div>,
    document.body,
  );
};
