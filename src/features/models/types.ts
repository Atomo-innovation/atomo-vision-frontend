export const MODEL_NAMES = [
  'Person',
  'Fire',
  'Face detection + recognition',
  'Safety',
] as const;

export type ModelName = (typeof MODEL_NAMES)[number];

export interface DetectionModel {
  model_id: string;
  model_name: ModelName;
  confidence_threshold: number;
  uploaded_by: string | null;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateDetectionModelDTO {
  model_name: ModelName;
  confidence_threshold: number;
}

export interface UpdateDetectionModelDTO {
  model_name?: ModelName;
  confidence_threshold?: number;
}
