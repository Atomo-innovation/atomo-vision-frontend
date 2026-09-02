/**
 * Historical detection events — REST contract for
 * GET /api/v1/detection-events and /api/v1/detection-events/{event_id}
 */

export type DetectionEventType =
  | 'Person'
  | 'Fire'
  | 'Face Detection + recognition'
  | 'Safety';

export interface EventBoundingBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface EventDetection {
  class_id: number;
  class_name: string;
  confidence: number;
  bbox: EventBoundingBox;
}

export interface DetectionEventDto {
  id: string | number;
  camera_id?: string;
  model_id?: string;
  company_device_id?: string;
  event_type?: string;
  acknowledged?: boolean;
  created_at?: string;
  /** Raw detection payload from the inference pipeline */
  result?: {
    frame?: {
      id?: number;
      timestamp?: number;
      width?: number;
      height?: number;
    };
    detections?: EventDetection[];
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface DetectionEventListDto {
  items: DetectionEventDto[];
  page: number;
  page_size: number;
  total: number;
}

export interface DetectionEventFilters {
  camera_id?: string;
  model_id?: string;
  company_device_id?: string;
  event_type?: DetectionEventType | '';
  acknowledged?: 'true' | 'false' | '';
  created_from?: string;
  created_to?: string;
  page?: number;
  page_size?: number;
  sort_by?: 'created_at' | 'confidence' | 'event_type';
  sort_order?: 'asc' | 'desc';
}
