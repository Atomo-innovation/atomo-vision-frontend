import { Trash2 } from 'lucide-react';
import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import { useDeleteAlertRule } from '../api/manage-alert-rules';
import { useNotifications } from '@/components/ui/notifications';
import { AlertRule } from '../types';

type DeleteAlertRuleDialogProps = {
  open: boolean;
  onClose: () => void;
  rule?: AlertRule;
};

export const DeleteAlertRuleDialog: React.FC<DeleteAlertRuleDialogProps> = ({ open, onClose, rule }) => {
  const { addNotification } = useNotifications();
  const deleteAlertRule = useDeleteAlertRule();

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open || !rule) return null;

  const handleDelete = () => {
    deleteAlertRule.mutate(rule.alert_rule_id, {
      onSuccess: () => {
        addNotification({ type: 'success', title: 'Rule Deleted', message: 'Alert rule deleted successfully.' });
        onClose();
      },
      onError: () => {
        addNotification({ type: 'error', title: 'Delete Failed', message: 'Failed to delete alert rule.' });
      }
    });
  };

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
      <button type="button" className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={onClose} />
      <section className="relative z-10 w-full max-w-sm overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-white/10 dark:bg-[#182030]">
        <div className="p-5 pt-6">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/30">
            <Trash2 className="size-6 text-red-600 dark:text-red-400" />
          </div>
          <h2 className="text-center text-lg font-semibold text-slate-900 dark:text-slate-100">Delete Alert Rule?</h2>
          <p className="mt-2 text-center text-sm text-slate-500 dark:text-slate-400">
            Are you sure you want to delete <span className="font-semibold text-slate-700 dark:text-slate-300">{rule.name}</span>? This action cannot be undone.
          </p>
        </div>
        <div className="flex justify-end gap-3 border-t border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-[#111724]">
          <Button type="button" variant="outline" onClick={onClose} disabled={deleteAlertRule.isPending}>Cancel</Button>
          <Button 
            type="button" 
            onClick={handleDelete} 
            disabled={deleteAlertRule.isPending} 
            className="border-transparent bg-red-600 text-white hover:bg-red-700 dark:bg-red-600 dark:hover:bg-red-700"
          >
            {deleteAlertRule.isPending ? 'Deleting...' : 'Delete'}
          </Button>
        </div>
      </section>
    </div>,
    document.body
  );
};
