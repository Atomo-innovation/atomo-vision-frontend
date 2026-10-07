import { Plus } from 'lucide-react';
import React, { useState } from 'react';

import { Button } from '@/components/ui/button';
import { useNotifications } from '@/components/ui/notifications';
import { useAlertRules, useDeleteAlertRule, useEnableAlertRule, useDisableAlertRule } from '../api/manage-alert-rules';
import { AlertRulesTable } from './alert-rules-table';
import { AddAlertRuleDialog } from './add-alert-rule-dialog';
import { ViewAlertRuleDialog } from './view-alert-rule-dialog';
import { DeleteAlertRuleDialog } from './delete-alert-rule-dialog';
import { AlertRule } from '../types';

export const AlertRulesPage: React.FC = () => {
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState<string | undefined>(undefined);
  const [viewingRuleId, setViewingRuleId] = useState<string | undefined>(undefined);
  const [deletingRule, setDeletingRule] = useState<AlertRule | undefined>(undefined);
  const { data, isLoading, isError, refetch } = useAlertRules();

  const { addNotification } = useNotifications();
  const deleteAlertRule = useDeleteAlertRule();
  const enableAlertRule = useEnableAlertRule();
  const disableAlertRule = useDisableAlertRule();

  const handleView = (rule: AlertRule) => {
    setViewingRuleId(rule.alert_rule_id);
  };

  const handleEdit = (rule: AlertRule) => {
    setEditingRuleId(rule.alert_rule_id);
    setIsAddDialogOpen(true);
  };

  const handleDelete = (rule: AlertRule) => {
    setDeletingRule(rule);
  };

  const handleToggleStatus = (rule: AlertRule) => {
    if (rule.enabled) {
      disableAlertRule.mutate(rule.alert_rule_id, {
        onSuccess: () => {
          addNotification({ type: 'success', title: 'Rule Disabled', message: 'Alert rule disabled successfully.' });
        },
        onError: () => {
          addNotification({ type: 'error', title: 'Disable Failed', message: 'Failed to disable alert rule.' });
        }
      });
    } else {
      enableAlertRule.mutate(rule.alert_rule_id, {
        onSuccess: () => {
          addNotification({ type: 'success', title: 'Rule Enabled', message: 'Alert rule enabled successfully.' });
        },
        onError: () => {
          addNotification({ type: 'error', title: 'Enable Failed', message: 'Failed to enable alert rule.' });
        }
      });
    }
  };

  return (
    <div className="flex h-full flex-col p-4 sm:p-6 lg:p-8">
      <header className="mb-6 flex shrink-0 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Watchlists and Rules
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Configure automated actions and notifications based on detected events.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            icon={<Plus className="size-4" />}
            onClick={() => {
              setEditingRuleId(undefined);
              setIsAddDialogOpen(true);
            }}
          >
            Create Watchlists
          </Button>
        </div>
      </header>

      <div className="min-h-0 flex-1">
        {isLoading ? (
          <div className="flex h-64 items-center justify-center">
            <div className="size-8 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200/85 bg-white py-16 shadow-[0_1px_3px_0_rgba(0,0,0,0.03)] dark:border-white/10 dark:bg-[#182030]">
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-4">
              Unable to load alert rules.
            </p>
            <Button variant="outline" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        ) : (
          <AlertRulesTable
            rules={data?.items || []}
            onView={handleView}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onToggleStatus={handleToggleStatus}
          />
        )}
      </div>

      <AddAlertRuleDialog
        open={isAddDialogOpen}
        onClose={() => {
          setIsAddDialogOpen(false);
          setEditingRuleId(undefined);
        }}
        ruleId={editingRuleId}
      />

      <ViewAlertRuleDialog
        open={!!viewingRuleId}
        onClose={() => setViewingRuleId(undefined)}
        ruleId={viewingRuleId}
        onEdit={handleEdit}
        onDelete={handleDelete}
        onToggleStatus={handleToggleStatus}
      />

      <DeleteAlertRuleDialog
        open={!!deletingRule}
        onClose={() => setDeletingRule(undefined)}
        rule={deletingRule}
      />
    </div>
  );
};
