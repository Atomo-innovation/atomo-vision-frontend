import { X, Plus, Trash2 } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';

import { Button } from '@/components/ui/button';
import { useCurrentDevice } from '@/features/device/api/get-current-device';
import { useCreateAlertRule, useUpdateAlertRule, useAlertRule } from '../api/manage-alert-rules';
import { useNotifications } from '@/components/ui/notifications';
import { SEVERITIES, NOTIFICATION_CHANNELS, MODEL_NAME_VALUES, EVENT_TYPE_MAPPING } from '../constants';
import { AlertRuleCondition, AlertRuleAction, AlertRuleRecipient, RuleType, Severity, Operator, NotificationChannel } from '../types';
import { useCamerasForAssignment } from '@/features/devices/detail/api/camera-assignments';
import { useCompanyUsers } from '@/features/users/api/manage-users';

type AddAlertRuleDialogProps = {
  open: boolean;
  onClose: () => void;
  ruleId?: string;
};

const RULE_FIELD_CONFIG: Record<string, { label: string, type: string, operators: Operator[] }> = {
  camera_id: { label: "Camera", type: "camera", operators: ["=="] },
  event_type: { label: "Incidence Type", type: "event_type", operators: ["=="] },
  confidence: { label: "Confidence", type: "percentage", operators: ["==", ">=", ">", "<=", "<"] },
  zone_id: { label: "Zone", type: "zone", operators: ["=="] },
};

export const AddAlertRuleDialog: React.FC<AddAlertRuleDialogProps> = ({ open, onClose, ruleId }) => {
  const { addNotification } = useNotifications();
  const createAlertRule = useCreateAlertRule();
  const updateAlertRule = useUpdateAlertRule();
  const { data: rule, isLoading, isError } = useAlertRule(ruleId || '');
  const { data: currentDevice } = useCurrentDevice();
  const { data: cameras } = useCamerasForAssignment();
  const { data: eventTypesData, isLoading: isLoadingEventTypes } = useQuery({
    queryKey: ["alert-event-types"],
    queryFn: () => api.get("/alert-rules/event-types"),
    staleTime: 5 * 60 * 1000,
  });
  const eventTypes = Array.isArray(eventTypesData)
    ? eventTypesData
    : Array.isArray((eventTypesData as any)?.items)
      ? (eventTypesData as any).items
      : [];
  const { data: usersData } = useCompanyUsers(currentDevice?.companyId || '');
  const users = Array.isArray(usersData) ? usersData : [];

  const { data: zonesData } = useQuery({
    queryKey: ['zones', currentDevice?.branchId],
    queryFn: () => api.get(`/zones?branch_id=${currentDevice?.branchId}`).catch(() => []),
    enabled: !!currentDevice?.branchId,
  });

  const fetchedZones = (zonesData as any)?.items || (Array.isArray(zonesData) ? zonesData : []);
  // Provide static fallback zones if the API returns empty (for testing)
  const zones = fetchedZones.length > 0 ? fetchedZones : [
    { zone_id: 'zone-1', name: 'Main Entrance Zone' },
    { zone_id: 'zone-2', name: 'Loading Dock Zone' },
    { zone_id: 'zone-3', name: 'Lobby Area' }
  ];

  const isEditing = Boolean(ruleId);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [modelType, setModelType] = useState<string>(MODEL_NAME_VALUES[0]);
  const [severity, setSeverity] = useState<Severity>('medium');
  const [cooldown, setCooldown] = useState('300');
  const [enabled, setEnabled] = useState(true);

  // Conditions are kept in UI state, transformed on submit
  const [conditions, setConditions] = useState<{ field: string, operator: Operator, value: any }[]>([]);
  const [actions, setActions] = useState<AlertRuleAction[]>([{ type: 'CREATE_ALERT', severity: 'medium' }]);
  const [recipients, setRecipients] = useState<AlertRuleRecipient[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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

  useEffect(() => {
    if (open) {
      setErrorMsg(null);
      if (isEditing && rule) {
        setName(rule.name);
        setDescription(rule.description || '');
        setSeverity(rule.severity);
        setCooldown(String(rule.cooldown_seconds));
        setEnabled(rule.enabled);

        // Try to reverse-map event_type to modelType
        const foundModel = Object.entries(EVENT_TYPE_MAPPING).find(([_, v]) => v.event_type === rule.event_type);
        if (foundModel) setModelType(foundModel[0]);

        const loadedConditions = (rule.conditions?.all || rule.conditions?.any || []).map(c => {
          if (c.field === 'confidence' && !isNaN(Number(c.value))) {
            return { ...c, value: Math.round(Number(c.value) * 100) };
          }
          return c;
        });
        setConditions(loadedConditions as any);
        setActions((rule.actions || []).map(action => ({ ...action, type: 'CREATE_ALERT' as const })));
        setRecipients(rule.recipients || []);
      } else if (!isEditing) {
        setName('');
        setDescription('');
        setModelType(MODEL_NAME_VALUES[0]);
        setSeverity('medium');
        setCooldown('300');
        setEnabled(true);
        setConditions([{ field: 'event_type', operator: '==', value: '' }]);
        setActions([{ type: 'CREATE_ALERT', severity: 'medium' }]);
        setRecipients([{ user_id: currentDevice?.userId || '', channels: ['EMAIL'] }]);
      }
    }
  }, [open, isEditing, rule, currentDevice?.userId]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name || !currentDevice?.branchId || conditions.length === 0 || actions.length === 0 || recipients.length === 0) {
      addNotification({ type: 'error', title: 'Validation Error', message: 'Please fill out all required fields.' });
      return;
    }

    // Only submit recipients that are present in the current company-user list.
    // Existing rules can contain recipients that have since been deactivated or removed.
    const activeUsers = users.filter(
      (user: any) => String(user.status || '').toLowerCase() === 'active' && !user.is_deleted
    );
    const availableUserIds = new Set(
      activeUsers.map((user: any) => user.user_id || user.id).filter(Boolean)
    );
    let validRecipients = recipients.filter(recipient =>
      availableUserIds.has(recipient.user_id)
    );

    // If the old rule points to a stale user and there is exactly one active
    // company user, safely migrate the recipient to that sole active user.
    if (validRecipients.length === 0 && activeUsers.length === 1) {
      const soleActiveUserId = activeUsers[0].user_id || activeUsers[0].id;
      if (soleActiveUserId) {
        validRecipients = [{
          user_id: String(soleActiveUserId),
          channels: recipients[0]?.channels?.length ? recipients[0].channels : ['EMAIL'],
        }];
      }
    }

    if (validRecipients.length === 0) {
      setErrorMsg(
        activeUsers.length === 0
          ? 'No active users are available in this company. Activate or add a user before saving.'
          : 'The saved recipient is inactive or unavailable. Select an active user in Recipients before saving.'
      );
      return;
    }

    const mapping = EVENT_TYPE_MAPPING[modelType] || { event_type: 'unknown', event_category: 'unknown' };
    const selectedEventType = conditions.find(c => c.field === 'event_type')?.value;
    if (conditions.some(c => c.field === 'event_type') && !selectedEventType) {
      setErrorMsg('Please select an incidence type.');
      return;
    }

    const transformedConditions = conditions.map(c => {
      let val: any = c.value;
      if (c.field === 'confidence') {
        val = Number(val) / 100;
      }
      return { field: c.field, operator: c.operator, value: val };
    });

    // Add implicit event category condition if not already present
    // Removed because the backend already knows the event type from the root payload
    // and throws 'Unsupported rule field' for 'event_category' or 'event_type'.

    const payload = {
      name,
      description,
      branch_id: currentDevice.branchId,
      event_type: selectedEventType || mapping.event_type,
      rule_type: 'EVENT' as const,
      severity,
      cooldown_seconds: Number(cooldown),
      conditions: { all: transformedConditions },
      actions: actions.map(action => ({ ...action, type: 'CREATE_ALERT' as const })),
      recipients: validRecipients,
      enabled,
    };

    if (isEditing && ruleId) {
      const { enabled: _enabled, ...updatePayload } = payload;
      updateAlertRule.mutate({ id: ruleId, data: updatePayload }, {
        onSuccess: () => {
          addNotification({ type: 'success', title: 'Success', message: 'Alert rule updated.' });
          onClose();
        },
        onError: (err: any) => setErrorMsg(err?.response?.data?.message || err?.message || 'Failed to update alert rule.')
      });
    } else {
      createAlertRule.mutate({ ...payload }, {
        onSuccess: () => {
          addNotification({ type: 'success', title: 'Success', message: 'Alert rule created.' });
          onClose();
        },
        onError: (err: any) => setErrorMsg(err?.response?.data?.message || err?.message || 'Failed to create alert rule.')
      });
    }
  };

  const isSubmitting = createAlertRule.isPending || updateAlertRule.isPending;

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <button type="button" className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={onClose} />
      <section className="relative z-10 flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-white/10 dark:bg-[#182030]">
        <header className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-white/10">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{isEditing ? 'Edit Alert Rule' : 'Create Alert Rule'}</h2>
          <button type="button" onClick={onClose} className="rounded-md p-2 hover:bg-slate-100 dark:hover:bg-white/10"><X className="size-4" /></button>
        </header>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-col">
          <div className="flex-1 space-y-6 overflow-y-auto p-5">
            {/* Rule Basics */}
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 space-y-1.5">
                <label className="text-sm font-medium">Watchlists Name *</label>
                <input value={name} onChange={e => setName(e.target.value)} required className="h-10 w-full rounded-md border px-3 text-sm dark:bg-[#0c121e]" />
              </div>
              <div className="col-span-2 space-y-1.5">
                <label className="text-sm font-medium">Description</label>
                <input value={description} onChange={e => setDescription(e.target.value)} className="h-10 w-full rounded-md border px-3 text-sm dark:bg-[#0c121e]" />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Event / Model Type *</label>
                <select value={modelType} onChange={e => setModelType(e.target.value)} required className="h-10 w-full rounded-md border px-3 text-sm dark:bg-[#0c121e]">
                  {MODEL_NAME_VALUES.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
            </div>

            {/* Conditions Builder */}
            <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-white/10">
              <div className="flex justify-between items-center">
                <h3 className="text-sm font-medium">Conditions</h3>
                <Button type="button" variant="outline" size="sm" onClick={() => setConditions([...conditions, { field: 'event_type', operator: '==', value: '' }])}><Plus className="size-4 mr-2" /> Add Condition</Button>
              </div>
              {conditions.map((cond, idx) => {
                const config = RULE_FIELD_CONFIG[cond.field] || { type: 'text', operators: ['=='] };
                return (
                  <div key={idx} className="flex gap-2 items-center">
                    <select value={cond.field} onChange={e => {
                      const nc = [...conditions]; nc[idx].field = e.target.value;
                      nc[idx].operator = RULE_FIELD_CONFIG[e.target.value]?.operators[0] || '==';
                      nc[idx].value = ''; setConditions(nc);
                    }} className="h-10 w-1/3 rounded-md border px-3 text-sm dark:bg-[#0c121e]">
                      {Object.entries(RULE_FIELD_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                    </select>

                    <select value={cond.operator} onChange={e => {
                      const nc = [...conditions]; nc[idx].operator = e.target.value as Operator; setConditions(nc);
                    }} className="h-10 w-24 rounded-md border px-3 text-sm dark:bg-[#0c121e]">
                      {config.operators.map(op => <option key={op} value={op}>{op}</option>)}
                    </select>

                    {config.type === 'event_type' ? (
                      <select value={cond.value} onChange={e => {
                        const nc = [...conditions]; nc[idx].value = e.target.value; setConditions(nc);
                      }} required className="h-10 flex-1 rounded-md border px-3 text-sm dark:bg-[#0c121e]" disabled={isLoadingEventTypes || eventTypes.length === 0}>
                        <option value="" disabled>{isLoadingEventTypes ? "Loading incidence types..." : eventTypes.length === 0 ? "No incidence types available" : "Select Incidence Type"}</option>
                        {eventTypes.map((item: any) => {
                          const value = typeof item === "string" ? item : item.value || item.event_type;
                          const label = typeof item === "string" ? item : item.label || item.name || value;
                          return value ? <option key={value} value={value}>{label}</option> : null;
                        })}
                      </select>
                    ) : config.type === 'camera' ? (
                      <select value={cond.value} onChange={e => {
                        const nc = [...conditions]; nc[idx].value = e.target.value; setConditions(nc);
                      }} required className="h-10 flex-1 rounded-md border px-3 text-sm dark:bg-[#0c121e]">
                        <option value="" disabled>Select Camera</option>
                        {cameras?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    ) : config.type === 'zone' ? (
                      <select value={cond.value} onChange={e => {
                        const nc = [...conditions]; nc[idx].value = e.target.value; setConditions(nc);
                      }} required className="h-10 flex-1 rounded-md border px-3 text-sm dark:bg-[#0c121e]">
                        <option value="" disabled>Select Zone</option>
                        {zones?.map((z: any) => <option key={z.zone_id || z.id} value={z.zone_id || z.id}>{z.name}</option>)}
                      </select>
                    ) : config.type === 'percentage' ? (
                      <div className="flex items-center flex-1 h-10 rounded-md border dark:bg-[#0c121e] px-3">
                        <input type="number" min="0" max="100" value={cond.value} onChange={e => {
                          const nc = [...conditions]; nc[idx].value = e.target.value; setConditions(nc);
                        }} required className="flex-1 bg-transparent outline-none text-sm" placeholder="e.g. 90" />
                        <span className="text-sm text-slate-500">%</span>
                      </div>
                    ) : (
                      <input value={cond.value} onChange={e => {
                        const nc = [...conditions]; nc[idx].value = e.target.value; setConditions(nc);
                      }} placeholder="Value" required className="h-10 flex-1 rounded-md border px-3 text-sm dark:bg-[#0c121e]" />
                    )}

                    <button type="button" onClick={() => setConditions(conditions.filter((_, i) => i !== idx))} className="text-red-500 hover:bg-red-50 p-2 rounded-md"><Trash2 className="size-4" /></button>
                  </div>
                );
              })}
            </div>

            {/* Actions & Recipients */}
            <div className="grid grid-cols-2 gap-6 pt-4 border-t border-slate-200 dark:border-white/10">
              <div className="space-y-3">
                <div className="flex items-center h-9">
                  <h3 className="text-sm font-medium">Actions</h3>
                </div>
                {actions.map((act, idx) => (
                  <div key={idx} className="flex gap-2">
                    <input value={act.type} readOnly className="h-10 flex-1 rounded-md border px-3 text-sm bg-slate-50 dark:bg-slate-800 text-slate-500 cursor-not-allowed" />
                    <select value={act.severity} onChange={e => {
                      const na = [...actions]; na[idx].severity = e.target.value as Severity; setActions(na);
                    }} className="h-10 w-28 rounded-md border px-3 text-sm dark:bg-[#0c121e]">
                      {SEVERITIES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                ))}
              </div>
              <div className="space-y-3">
                <div className="flex justify-between items-center h-9">
                  <h3 className="text-sm font-medium">Recipients</h3>
                  <Button type="button" variant="outline" size="sm" onClick={() => setRecipients([...recipients, { user_id: '', channels: ['EMAIL'] }])}><Plus className="size-4 mr-1" /> Add</Button>
                </div>
                {recipients.map((rec, idx) => (
                  <div key={idx} className="flex gap-2 items-center">
                    <select value={rec.user_id} onChange={e => {
                      const nr = [...recipients]; nr[idx].user_id = e.target.value; setRecipients(nr);
                    }} required className="h-10 flex-1 rounded-md border px-3 text-sm dark:bg-[#0c121e]">
                      <option value="" disabled>Select User</option>
                      {users?.map((u: any) => <option key={u.user_id || u.id} value={u.user_id || u.id}>{u.name || u.email}</option>)}
                    </select>
                    <select value={rec.channels[0]} onChange={e => {
                      const nr = [...recipients]; nr[idx].channels = [e.target.value as NotificationChannel]; setRecipients(nr);
                    }} required className="h-10 w-28 rounded-md border px-3 text-sm dark:bg-[#0c121e]">
                      {NOTIFICATION_CHANNELS.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <button type="button" onClick={() => setRecipients(recipients.filter((_, i) => i !== idx))} className="text-red-500 hover:bg-red-50 flex h-10 w-10 items-center justify-center rounded-md"><Trash2 className="size-4" /></button>
                  </div>
                ))}
              </div>
            </div>

            {/* Rule Settings */}
            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-200 dark:border-white/10">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Severity</label>
                <select value={severity} onChange={e => setSeverity(e.target.value as Severity)} className="h-10 w-full rounded-md border px-3 text-sm dark:bg-[#0c121e]">
                  {SEVERITIES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Cooldown (s)</label>
                <input type="number" min="0" value={cooldown} onChange={e => setCooldown(e.target.value)} required className="h-10 w-full rounded-md border px-3 text-sm dark:bg-[#0c121e]" />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Status</label>
                <select value={enabled ? 'true' : 'false'} onChange={e => setEnabled(e.target.value === 'true')} className="h-10 w-full rounded-md border px-3 text-sm dark:bg-[#0c121e]">
                  <option value="true">Enabled</option>
                  <option value="false">Disabled</option>
                </select>
              </div>
            </div>

          </div>
          {errorMsg && <div className="px-5 py-3 text-sm text-red-600 bg-red-50 border-t border-red-100 dark:bg-red-900/30 dark:border-red-900/50">{errorMsg}</div>}
          <div className="flex justify-end gap-3 border-t border-slate-200 p-5 dark:border-white/10">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Saving...' : (isEditing ? 'Save Changes' : 'Create Rule')}</Button>
          </div>
        </form>
      </section>
    </div>,
    document.body
  );
};
