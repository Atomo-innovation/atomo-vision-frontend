import { X, Pencil, Trash2, Power, Clock, Bell, User, CheckCircle2, AlertCircle } from 'lucide-react';
import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import { useAlertRule } from '../api/manage-alert-rules';
import { useCurrentDevice } from '@/features/device/api/get-current-device';
import { useCompanyUsers } from '@/features/users/api/manage-users';
import { useNotifications } from '@/components/ui/notifications';
import { AlertRule } from '../types';

type ViewAlertRuleDialogProps = {
  open: boolean;
  onClose: () => void;
  ruleId?: string;
  onEdit: (rule: AlertRule) => void;
  onDelete: (rule: AlertRule) => void;
  onToggleStatus: (rule: AlertRule) => void;
};

export const ViewAlertRuleDialog: React.FC<ViewAlertRuleDialogProps> = ({
  open,
  onClose,
  ruleId,
  onEdit,
  onDelete,
  onToggleStatus,
}) => {
  const { data: rule, isLoading, isError } = useAlertRule(ruleId || '');
  const { data: currentDevice } = useCurrentDevice();
  const { data: usersData } = useCompanyUsers(currentDevice?.companyId || '');

  const usersMap = React.useMemo(() => {
    const map = new Map<string, string>();
    if (Array.isArray(usersData)) {
      usersData.forEach((u: any) => map.set(u.user_id || u.id, u.name || u.email));
    }
    return map;
  }, [usersData]);

  const formatField = (field: string) => {
    const labels: Record<string, string> = {
      camera_id: 'Camera',
      zone_id: 'Zone',
      confidence: 'Confidence'
    };
    return labels[field] || field;
  };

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

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <button
        type="button"
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
        onClick={onClose}
      />
      <section className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-white/10 dark:bg-[#182030]">
        <header className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-white/10">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Watchlists Details
          </h2>
          <div className="flex items-center gap-2">
            {rule && (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    onClose();
                    onEdit(rule);
                  }}
                  className="size-8 p-0 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300"
                  title="Edit"
                >
                  <Pencil className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    onClose();
                    onDelete(rule);
                  }}
                  className="size-8 p-0 text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
                  title="Delete"
                >
                  <Trash2 className="size-4" />
                </Button>
                <button
                  type="button"
                  role="switch"
                  aria-checked={rule.enabled}
                  onClick={() => onToggleStatus(rule)}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${rule.enabled ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
                    }`}
                  title={rule.enabled ? 'Disable' : 'Enable'}
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${rule.enabled ? 'translate-x-2' : '-translate-x-2'
                      }`}
                  />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="ml-2 rounded-md p-2 hover:bg-slate-100 dark:hover:bg-white/10"
            >
              <X className="size-4" />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-5">
          {isLoading ? (
            <div className="flex h-48 items-center justify-center">
              <div className="size-8 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
            </div>
          ) : isError || !rule ? (
            <div className="flex h-48 flex-col items-center justify-center text-slate-500">
              <AlertCircle className="size-8 mb-2 opacity-50" />
              <p>Failed to load rule details.</p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Header Info */}
              <div>
                <div className="flex items-center gap-3 mb-1">
                  <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    {rule.name}
                  </h3>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${rule.severity === 'critical' || rule.severity === 'high'
                      ? 'border-red-200/80 bg-red-50 text-red-700 dark:border-red-800/40 dark:bg-red-950/40 dark:text-red-300'
                      : rule.severity === 'medium'
                        ? 'border-amber-200/80 bg-amber-50 text-amber-700 dark:border-amber-800/40 dark:bg-amber-950/40 dark:text-amber-300'
                        : 'border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-800/40 dark:bg-emerald-950/40 dark:text-emerald-300'
                      }`}
                  >
                    {rule.severity}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${rule.enabled
                      ? 'border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-800/40 dark:bg-emerald-950/40 dark:text-emerald-300'
                      : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/10 dark:text-slate-400'
                      }`}
                  >
                    {rule.enabled ? 'Active' : 'Inactive'}
                  </span>
                </div>
                {rule.description && (
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {rule.description}
                  </p>
                )}
              </div>

              {/* Grid Details */}
              <div className="grid grid-cols-2 gap-4 rounded-lg border border-slate-200 p-4 bg-slate-50/50 dark:border-white/10 dark:bg-white/[0.02]">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Event Type</p>
                  <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                    {rule.event_type}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Cooldown</p>
                  <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                    <Clock className="size-3.5 text-slate-400" />
                    {rule.cooldown_seconds} seconds
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Created</p>
                  <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                    {new Date(rule.created_at || '').toLocaleDateString()}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Version</p>
                  <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                    v{rule.version || 1}
                  </p>
                </div>
              </div>

              {/* Conditions */}
              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3 border-b pb-2 dark:border-white/10">
                  Conditions
                </h4>
                <div className="space-y-2">
                  {(rule.conditions?.all || rule.conditions?.any || []).map((cond, idx) => (
                    <div key={idx} className="flex items-center gap-3 text-sm p-2.5 rounded-md border border-slate-100 bg-white dark:border-white/5 dark:bg-white/5">
                      <span className="font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-white/10 px-2 py-0.5 rounded">
                        {formatField(cond.field)}
                      </span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-mono text-xs font-bold">
                        {cond.operator}
                      </span>
                      <span className="text-slate-900 dark:text-slate-100 font-medium">
                        {String(cond.value)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Actions & Recipients */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3 border-b pb-2 dark:border-white/10">
                    Actions
                  </h4>
                  <div className="space-y-2">
                    {rule.actions?.map((act, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-sm">
                        <CheckCircle2 className="size-4 text-emerald-500" />
                        <span className="font-medium text-slate-700 dark:text-slate-300">{act.type}</span>
                        {act.severity && (
                          <span className="text-xs text-slate-500">({act.severity})</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3 border-b pb-2 dark:border-white/10">
                    Recipients
                  </h4>
                  <div className="space-y-3">
                    {rule.recipients?.map((rec, idx) => (
                      <div key={idx} className="flex flex-col gap-1 text-sm border-l-2 border-emerald-500 pl-3">
                        <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                          <User className="size-3.5" />
                          <span className="font-medium truncate max-w-[200px]" title={usersMap.get(rec.user_id) || rec.user_id}>
                            {usersMap.get(rec.user_id) || rec.user_id}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-500">
                          <Bell className="size-3.5" />
                          <span>{rec.channels?.join(', ')}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

            </div>
          )}
        </div>
      </section>
    </div>,
    document.body
  );
};
