import { z } from 'zod';

export const alertRuleConditionSchema = z.object({
  field: z.string().min(1, 'Field is required'),
  operator: z.enum(['==', '!=', '>', '<', '>=', '<=', 'contains', 'in']),
  value: z.string().min(1, 'Value is required'),
});

export const alertRuleActionSchema = z.object({
  type: z.string().min(1, 'Action type is required'),
  severity: z.enum(['low', 'medium', 'high', 'critical']),
});

export const alertRuleRecipientSchema = z.object({
  user_id: z.string().min(1, 'User is required'),
  channels: z.array(z.enum(['EMAIL', 'SMS', 'PUSH', 'WEBHOOK'])).min(1, 'At least one channel is required'),
});

export const createAlertRuleSchema = z.object({
  name: z.string().min(1, 'Rule name is required'),
  description: z.string().optional(),
  branch_id: z.string().min(1, 'Branch is required'),
  event_type: z.string().min(1, 'Event type is required'),
  rule_type: z.enum(['EVENT']),
  severity: z.enum(['low', 'medium', 'high', 'critical']),
  cooldown_seconds: z.coerce.number().min(0, 'Cooldown must be at least 0'),
  enabled: z.boolean(),
  conditions: z.object({
    all: z.array(alertRuleConditionSchema).optional().default([]),
    any: z.array(alertRuleConditionSchema).optional().default([]),
  }).refine(data => {
    return (data.all && data.all.length > 0) || (data.any && data.any.length > 0);
  }, { message: "At least one condition must be specified" }),
  actions: z.array(alertRuleActionSchema).min(1, 'At least one action is required'),
  recipients: z.array(alertRuleRecipientSchema).min(1, 'At least one recipient is required'),
});

export type CreateAlertRuleInput = z.infer<typeof createAlertRuleSchema>;
