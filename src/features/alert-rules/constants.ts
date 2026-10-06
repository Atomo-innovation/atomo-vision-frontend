export const RULE_TYPES = ['EVENT'] as const;
export const SEVERITIES = ['low', 'medium', 'high', 'critical'] as const;
export const OPERATORS = ['==', '!=', '>', '<', '>=', '<=', 'contains', 'in'] as const;
export const NOTIFICATION_CHANNELS = ['EMAIL', 'SMS', 'PUSH', 'WEBHOOK'] as const;
export const EVENT_TYPES = ['MOTION', 'PERSON', 'VEHICLE', 'FACE', 'LPR'] as const;

export const RULE_FIELDS = [
  'confidence',
  'zone_id',
  'camera_id',
  'model_id',
  'event_type',
  'event_category',
  'tracking_id',
] as const;

export const MODEL_NAME_VALUES = [
  'Person',
  'Fire',
  'Face detection + recognition',
  'Safety',
  'Number Plate',
] as const;
