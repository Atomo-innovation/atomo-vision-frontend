export const RULE_TYPES = ['EVENT'] as const;
export const SEVERITIES = ['low', 'medium', 'high', 'critical'] as const;
export const OPERATORS = ['==', '!=', '>', '<', '>=', '<=', 'contains', 'in'] as const;
export const NOTIFICATION_CHANNELS = ['EMAIL', 'SMS', 'PUSH', 'WEBHOOK'] as const;
export const EVENT_TYPES = ['MOTION', 'PERSON', 'VEHICLE', 'FACE', 'LPR'] as const;
