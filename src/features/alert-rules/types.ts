export type RuleType = 'EVENT';
export type Severity = 'low' | 'medium' | 'high' | 'critical';
export type Operator = '==' | '!=' | '>' | '<' | '>=' | '<=' | 'contains' | 'in';
export type NotificationChannel = 'EMAIL' | 'SMS' | 'PUSH' | 'WEBHOOK';

export interface AlertRuleCondition {
  field: string;
  operator: Operator;
  value: string;
}

export interface AlertRuleConditions {
  all?: AlertRuleCondition[];
  any?: AlertRuleCondition[];
}

export type AlertRuleActionType = 'CREATE_ALERT';

export interface AlertRuleAction {
  type: AlertRuleActionType;
  severity: Severity;
}

export interface AlertRuleRecipient {
  user_id: string;
  channels: NotificationChannel[];
}

export interface AlertRule {
  alert_rule_id: string;
  name: string;
  description?: string;
  branch_id: string;
  event_type: string;
  rule_type: RuleType;
  conditions: AlertRuleConditions;
  actions: AlertRuleAction[];
  recipients: AlertRuleRecipient[];
  severity: Severity;
  cooldown_seconds: number;
  enabled: boolean;
  created_at?: string;
  updated_at?: string;
  version?: number;
}

export interface CreateAlertRuleRequest {
  name: string;
  description?: string;
  branch_id: string;
  event_type: string;
  rule_type: RuleType;
  conditions: AlertRuleConditions;
  actions: AlertRuleAction[];
  recipients: AlertRuleRecipient[];
  severity: Severity;
  cooldown_seconds: number;
  enabled: boolean;
}

export type UpdateAlertRuleRequest = Omit<CreateAlertRuleRequest, 'enabled'>;

export interface AlertRuleListResponse {
  items: AlertRule[];
  page: number;
  page_size: number;
  total: number;
}

export interface AlertRuleFilters {
  page?: number;
  page_size?: number;
  enabled?: boolean;
  event_type?: string;
}
