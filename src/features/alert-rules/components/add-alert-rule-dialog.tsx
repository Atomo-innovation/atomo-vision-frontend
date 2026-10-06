import { X, Plus, Trash2 } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { Button } from '@/components/ui/button';
import { useCurrentDevice } from '@/features/device/api/get-current-device';
import { useCreateAlertRule, useUpdateAlertRule, useAlertRule } from '../api/manage-alert-rules';
import { useNotifications } from '@/components/ui/notifications';
import { EVENT_TYPES, RULE_TYPES, SEVERITIES, OPERATORS, NOTIFICATION_CHANNELS, RULE_FIELDS, MODEL_NAME_VALUES } from '../constants';
import { AlertRuleCondition, AlertRuleAction, AlertRuleRecipient, RuleType, Severity, Operator, NotificationChannel } from '../types';

type AddAlertRuleDialogProps = {
  open: boolean;
  onClose: () => void;
  ruleId?: string; // If provided, acts as an edit dialog
};

export const AddAlertRuleDialog: React.FC<AddAlertRuleDialogProps> = ({
  open,
  onClose,
  ruleId,
}) => {
  const { addNotification } = useNotifications();
  const createAlertRule = useCreateAlertRule();
  const updateAlertRule = useUpdateAlertRule();

  const { data: rule, isLoading, isError } = useAlertRule(ruleId || '');

  const isEditing = Boolean(ruleId);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [branchId, setBranchId] = useState(''); // Normally we'd select this or use current branch
  const [eventType, setEventType] = useState<string>(EVENT_TYPES[0]);
  const [severity, setSeverity] = useState<Severity>('medium');
  const [cooldown, setCooldown] = useState('60');

  const [conditions, setConditions] = useState<AlertRuleCondition[]>([
    { field: 'confidence', operator: '>=', value: '0.8' }
  ]);
  const [actions, setActions] = useState<AlertRuleAction[]>([
    { type: 'CREATE_ALERT', severity: 'medium' }
  ]);
  const { data: currentDevice } = useCurrentDevice();
  const [recipients, setRecipients] = useState<AlertRuleRecipient[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
      setErrorMsg(null);
      if (isEditing && rule) {
        setName(rule.name);
        setDescription(rule.description || '');
        setBranchId(rule.branch_id);
        setEventType(rule.event_type);
        setSeverity(rule.severity);
        setCooldown(String(rule.cooldown_seconds));
        setConditions(rule.conditions?.all || rule.conditions?.any || []);
        setActions(rule.actions || []);
        setRecipients(rule.recipients || []);
      } else if (!isEditing) {
        setName('');
        setDescription('');
        setBranchId(currentDevice?.branchId || '');
        setEventType(EVENT_TYPES[0]);
        setSeverity('medium');
        setCooldown('60');
        setConditions([{ field: 'confidence', operator: '>=', value: '0.8' }]);
        setActions([{ type: 'CREATE_ALERT', severity: 'medium' }]);
        setRecipients([{ user_id: currentDevice?.userId || '', channels: ['EMAIL'] }]);
      }
    }
  }, [open, isEditing, rule, currentDevice?.branchId, currentDevice?.userId]);

  // Auto-update condition field based on event type
  useEffect(() => {
    if (!isEditing && conditions.length === 1) {
      const newConditions = [...conditions];
      if (eventType === 'VEHICLE' || eventType === 'LPR') {
        newConditions[0].field = 'number_plate';
      } else if (eventType === 'PERSON' || eventType === 'FACE') {
        newConditions[0].field = 'face';
      } else {
        newConditions[0].field = 'confidence';
      }
      setConditions(newConditions);
    }
  }, [eventType, isEditing]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!name || !branchId || !eventType || conditions.length === 0 || actions.length === 0 || recipients.length === 0) {
      addNotification({
        type: 'error',
        title: 'Validation Error',
        message: 'Please fill out all required fields and ensure at least one condition, action, and recipient exist.',
      });
      return;
    }

    const payload = {
      name,
      description,
      branch_id: branchId,
      event_type: eventType,
      rule_type: 'EVENT' as RuleType,
      severity,
      cooldown_seconds: Number(cooldown),
      conditions: { all: conditions },
      actions,
      recipients,
    };

    if (isEditing && ruleId) {
      updateAlertRule.mutate(
        { id: ruleId, data: payload },
        {
          onSuccess: () => {
            addNotification({
              type: 'success',
              title: 'Rule Updated',
              message: 'Alert rule updated successfully.',
            });
            onClose();
          },
          onError: (err: any) => {
            setErrorMsg(err?.response?.data?.message || err?.message || 'Failed to update alert rule.');
          }
        }
      );
    } else {
      createAlertRule.mutate(
        { ...payload, enabled: true },
        {
          onSuccess: () => {
            addNotification({
              type: 'success',
              title: 'Rule Created',
              message: 'Alert rule created successfully.',
            });
            onClose();
          },
          onError: (err: any) => {
            setErrorMsg(err?.response?.data?.message || err?.message || 'Failed to create alert rule.');
          }
        }
      );
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close add alert rule dialog"
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-rule-title"
        className="relative z-10 flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-white/10 dark:bg-[#182030]"
      >
        <header className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-white/10 sm:px-6">
          <div className="min-w-0 flex-1">
            <h2
              id="add-rule-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              {isEditing ? 'Edit Alert Rule' : 'Create Alert Rule'}
            </h2>
          </div>
          <button
            type="button"
            title="Close"
            onClick={onClose}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10"
          >
            <X className="size-4" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-col">
          {isEditing && isLoading ? (
            <div className="flex flex-1 items-center justify-center p-8">
              <div className="size-8 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
            </div>
          ) : isEditing && isError ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <p className="text-red-500 dark:text-red-400 mb-2">Alert Rule not found.</p>
              <Button type="button" variant="outline" onClick={onClose}>
                Back to Rules
              </Button>
            </div>
          ) : (
            <>
              <div className="flex-1 space-y-6 overflow-y-auto p-5 sm:px-6">

                {/* Basic Info */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5 col-span-2">
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      Rule Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Unknown Person Detected"
                      required
                      className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-100"
                    />
                  </div>



                  <div className="col-span-2 space-y-1.5">
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      Description
                    </label>
                    <input
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Optional description"
                      className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-100"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      Event Type <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={eventType}
                      onChange={(e) => setEventType(e.target.value)}
                      required
                      className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-100"
                    >
                      {EVENT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      Severity <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={severity}
                      onChange={(e) => setSeverity(e.target.value as Severity)}
                      required
                      className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-100"
                    >
                      {SEVERITIES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      Cooldown (seconds)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={cooldown}
                      onChange={(e) => setCooldown(e.target.value)}
                      required
                      className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-100"
                    />
                  </div>
                </div>

                {/* Conditions */}
                <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-white/10">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">Conditions (ALL must match)</h3>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      icon={<Plus className="size-4" />}
                      onClick={() => setConditions([...conditions, { field: '', operator: '==', value: '' }])}
                    >
                      Add Condition
                    </Button>
                  </div>

                  {conditions.map((cond, idx) => (
                    <div key={idx} className="flex gap-2 items-center">
                      <select
                        value={cond.field}
                        onChange={(e) => {
                          const newC = [...conditions];
                          newC[idx].field = e.target.value;
                          // Reset value when field changes to avoid invalid combinations
                          newC[idx].value = '';
                          setConditions(newC);
                        }}
                        required
                        className="h-10 flex-1 rounded-md border border-slate-200 bg-white px-3 text-sm outline-none dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-100"
                      >
                        <option value="" disabled>Select field...</option>
                        {RULE_FIELDS.map(f => <option key={f} value={f}>{f}</option>)}
                      </select>
                      <select
                        value={cond.operator}
                        onChange={(e) => {
                          const newC = [...conditions];
                          newC[idx].operator = e.target.value as Operator;
                          setConditions(newC);
                        }}
                        required
                        className="h-10 w-32 rounded-md border border-slate-200 bg-white px-3 text-sm outline-none dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-100"
                      >
                        {OPERATORS.map(o => <option key={o} value={o}>{o}</option>)}
                      </select>
                      {cond.field === 'model_id' ? (
                        <select
                          value={cond.value}
                          onChange={(e) => {
                            const newC = [...conditions];
                            newC[idx].value = e.target.value;
                            setConditions(newC);
                          }}
                          required
                          className="h-10 flex-1 rounded-md border border-slate-200 bg-white px-3 text-sm outline-none dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-100"
                        >
                          <option value="" disabled>Select model...</option>
                          {MODEL_NAME_VALUES.map(m => <option key={m} value={m}>{m}</option>)}
                        </select>
                      ) : cond.field === 'event_type' ? (
                        <select
                          value={cond.value}
                          onChange={(e) => {
                            const newC = [...conditions];
                            newC[idx].value = e.target.value;
                            setConditions(newC);
                          }}
                          required
                          className="h-10 flex-1 rounded-md border border-slate-200 bg-white px-3 text-sm outline-none dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-100"
                        >
                          <option value="" disabled>Select event type...</option>
                          {EVENT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                      ) : (
                        <input
                          value={cond.value}
                          onChange={(e) => {
                            const newC = [...conditions];
                            newC[idx].value = e.target.value;
                            setConditions(newC);
                          }}
                          placeholder="Value"
                          required
                          className="h-10 flex-1 rounded-md border border-slate-200 bg-white px-3 text-sm outline-none dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-100"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setConditions(conditions.filter((_, i) => i !== idx));
                        }}
                        className="text-red-500 hover:bg-red-50 p-2 rounded-md transition-colors"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Actions */}
                <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-white/10">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">Actions</h3>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      icon={<Plus className="size-4" />}
                      onClick={() => setActions([...actions, { type: 'CREATE_ALERT', severity: 'medium' }])}
                    >
                      Add Action
                    </Button>
                  </div>

                  {actions.map((act, idx) => (
                    <div key={idx} className="flex gap-2 items-center">
                      <input
                        value={act.type}
                        onChange={(e) => {
                          const newA = [...actions];
                          newA[idx].type = e.target.value;
                          setActions(newA);
                        }}
                        placeholder="Action Type"
                        required
                        className="h-10 flex-1 rounded-md border border-slate-200 bg-white px-3 text-sm outline-none dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-100"
                      />
                      <select
                        value={act.severity}
                        onChange={(e) => {
                          const newA = [...actions];
                          newA[idx].severity = e.target.value as Severity;
                          setActions(newA);
                        }}
                        required
                        className="h-10 w-32 rounded-md border border-slate-200 bg-white px-3 text-sm outline-none dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-100"
                      >
                        {SEVERITIES.map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          setActions(actions.filter((_, i) => i !== idx));
                        }}
                        className="text-red-500 hover:bg-red-50 p-2 rounded-md transition-colors"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  ))}
                </div>
                {/* Recipients */}
                <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-white/10">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-medium text-slate-900 dark:text-slate-100">Recipients</h3>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      icon={<Plus className="size-4" />}
                      onClick={() => setRecipients([...recipients, { user_id: currentDevice?.userId || '', channels: ['EMAIL'] }])}
                    >
                      Add Recipient
                    </Button>
                  </div>

                  {recipients.map((rec, idx) => (
                    <div key={idx} className="flex gap-2 items-center">
                      <input
                        value={rec.user_id}
                        onChange={(e) => {
                          const newR = [...recipients];
                          newR[idx].user_id = e.target.value;
                          setRecipients(newR);
                        }}
                        placeholder="User UUID"
                        required
                        className="h-10 flex-1 rounded-md border border-slate-200 bg-white px-3 text-sm outline-none dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-100"
                      />
                      <select
                        value={rec.channels[0]}
                        onChange={(e) => {
                          const newR = [...recipients];
                          newR[idx].channels = [e.target.value as NotificationChannel];
                          setRecipients(newR);
                        }}
                        required
                        className="h-10 w-32 rounded-md border border-slate-200 bg-white px-3 text-sm outline-none dark:border-white/10 dark:bg-[#0c121e] dark:text-slate-100"
                      >
                        {NOTIFICATION_CHANNELS.map(c => <option key={c} value={c}>{c === 'SMS' ? 'PHONE (SMS)' : c}</option>)}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          setRecipients(recipients.filter((_, i) => i !== idx));
                        }}
                        className="text-red-500 hover:bg-red-50 p-2 rounded-md transition-colors"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  ))}
                </div>

              </div>
            </>
          )}

          {errorMsg && (
            <div className="px-5 sm:px-6 pb-4">
              <div className="rounded-md bg-red-50 p-3 dark:bg-red-900/20 border border-red-200 dark:border-red-900/50">
                <p className="text-sm font-medium text-red-600 dark:text-red-400">{errorMsg}</p>
              </div>
            </div>
          )}

          <footer className="flex shrink-0 items-center justify-end gap-3 border-t border-slate-200 bg-slate-50/50 p-4 dark:border-white/10 dark:bg-white/[0.02]">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={createAlertRule.isPending || updateAlertRule.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={createAlertRule.isPending || updateAlertRule.isPending}
              disabled={isEditing && (isLoading || isError)}
            >
              {isEditing ? 'Save Changes' : 'Create Rule'}
            </Button>
          </footer>
        </form>
      </section>
    </div>,
    document.body,
  );
};
