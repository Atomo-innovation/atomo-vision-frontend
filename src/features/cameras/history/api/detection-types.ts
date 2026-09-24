/**
 * Historical detection events — REST contract for
 * GET /api/v1/detection-events and /api/v1/detection-events/{event_id}.
 */

export type DetectionEventType = string;

export interface EventDetection {
  class_id?: number;
  class_name: string;
  event_type?: string;
  event?: string;
  confidence: number;
  bbox: number[];
  name?: string | null;
  known?: boolean | null;
  authorized?: boolean | null;
  face_cluster_id?: string | null;
  similarity?: number | null;
  model_name?: string;
  image_url?: string | null;
}

export interface DetectionEventResult {
  detections: EventDetection[];
}

export interface DetectionEventDto {
  event_id: string;
  frame_id?: number;
  camera_id?: string;
  camera_name?: string;
  model_id?: string;
  model_name?: string;
  company_device_id?: string;
  event_type?: string;
  occurred_at?: string;
  received_at?: string;
  created_at?: string;
  result?: DetectionEventResult;
  [key: string]: unknown;
}

export interface DetectionEventListDto {
  items: DetectionEventDto[];
  page: number;
  page_size: number;
  total: number;
}

export interface DetectionEventFilters {
  search?: string;
  camera_id?: string;
  model_id?: string;
  company_device_id?: string;
  event_type?: DetectionEventType | '';
  created_from?: string;
  created_to?: string;
  page?: number;
  page_size?: number;
  sort_by?: 'created_at' | 'event_type' | 'camera_name' | 'model_name';
  sort_order?: 'asc' | 'desc';
}
