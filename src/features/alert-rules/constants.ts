export const RULE_TYPES = ['EVENT'] as const;
export const SEVERITIES = ['low', 'medium', 'high'] as const;
export const OPERATORS = ['==', '!=', '>', '<', '>=', '<=', 'IN', 'NOT_IN', 'EXISTS'] as const;
export const NOTIFICATION_CHANNELS = ['EMAIL', 'IN_APP'] as const;

export const EVENT_TYPES = [
  'person_count_detected',
  'face_recognized',
  'fire_detected',
  'smoke_detected',
  'number_plate_detected'
] as const;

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
  'Face',
  'Fire',
  'Smoke',
  'Vehicle Identify',
] as const;

export const EVENT_TYPE_MAPPING: Record<string, { event_type: string, event_category: string }> = {
  'Person': { event_type: 'person_count_detected', event_category: 'person' },
  'Face': { event_type: 'face_recognized', event_category: 'face' },
  'Fire': { event_type: 'fire_detected', event_category: 'fire' },
  'Smoke': { event_type: 'smoke_detected', event_category: 'smoke' },
  'Vehicle Identify': { event_type: 'number_plate_detected', event_category: 'plate' },
};
