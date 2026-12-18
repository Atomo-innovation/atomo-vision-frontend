export const MODEL_NAMES = [
  'Person',
  'Fire',
  'Face detection + recognition',
  'Safety',
  'Vehicle',
  'Smoke',
] as const;

export type ModelName = string;

export const MODEL_TYPE_PRESETS = [
  'person',
  'face',
  'fire',
  'smoke',
  'safety',
  'vehicle',
  'detection',
] as const;

export interface DetectionModel {
  model_id: string;
  model_name: string;
  model_type?: string | null;
  model_file?: string | null;
  confidence_threshold: number;
  uploaded_by: string | null;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateDetectionModelDTO {
  model_name: string;
  confidence_threshold: number;
  model_type?: string | null;
  model_file?: string | null;
}

export interface UpdateDetectionModelDTO {
  model_name?: string | null;
  confidence_threshold?: number | null;
  model_type?: string | null;
  model_file?: string | null;
}
