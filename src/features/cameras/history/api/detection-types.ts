/**
 * Historical detection events — REST contract for
 * GET /detection-events and /detection-events/{event_id}.
 */

type DetectionEventType = string;

interface EventBoundingBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface EventDetection {
  class_id: number;
  class_name: string;
  event_type?: string;
  event?: string;
  confidence: number;
  bbox: number[];
  name?: string | null;
  known?: boolean | null;
  authorized?: boolean | null;
  face_cluster_id?: string | null;
  object_identifier?: string | null;
  similarity?: number | null;
  model_name?: string;
  image_url?: string | null;
  plate_confirmed?: boolean | null;
  plate_status?: string | null;
}

export interface DetectionEventResult {
  detections: EventDetection[];
}

export interface DetectionEventObjectDto {
  object_id: string;
  object_type?: string;
  object_identifier?: string | null;
  confidence?: number | string | null;
  searchable_text?: string | null;
  attributes?: Record<string, unknown> | null;
}

export interface DetectionEventTelemetryDto {
  telemetry_id: string;
  class_name?: string;
  event_type?: string;
  objects?: DetectionEventObjectDto[];
}

export interface DetectionEventDto {
  event_id: string;
  frame_id?: number;
  camera_id?: string;
  camera_name?: string;
  model_id?: string;
  model_name?: string;
  company_device_id?: string;
  branch_name?: string | null;
  device_name?: string | null;
  media_url?: string | null;
  media_width?: number | null;
  media_height?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  event_type?: string;
  occurred_at?: string;
  received_at?: string;
  created_at?: string;
  result?: DetectionEventResult;
  telemetry?: DetectionEventTelemetryDto[];
  // Fields returned by the normalized /detection-events/search endpoint.
  message_id?: string;
  job_id?: string;
  site_id?: string;
  slave_id?: string;
  camera_status?: string;
  telemetry_id?: string;
  camera_model_assign_id?: string;
  class_id?: number | null;
  class_name?: string;
  zone_id?: string | null;
  zone_name?: string | null;
  tracking_id?: string | null;
  count?: number | null;
  object_id?: string;
  object_type?: string;
  object_identifier?: string | null;
  confidence?: number | string | null;
  bbox?: number[] | null;
  searchable_text?: string | null;
  attributes?: Record<string, unknown> | null;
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
  zone_id?: string;
  class_name?: string;
  model_id?: string;
  company_device_id?: string;
  event_type?: DetectionEventType | '';
  min_confidence?: number;
  created_from?: string;
  created_to?: string;
  page?: number;
  page_size?: number;
  sort_by?: 'created_at' | 'event_type' | 'camera_name' | 'model_name';
  sort_order?: 'asc' | 'desc';
}

/** One row of GET /detection-events/{event_id}/media. */
export interface DetectionEventMediaDto {
  event_media_id?: string;
  event_id?: string;
  detection_object_id?: string | null;
  media_type?: string;
  storage_path?: string;
  presigned_url?: string | null;
  thumbnail_path?: string | null;
}

export interface NumberPlateCorrectionDto {
  object_id: string;
  object_identifier: string;
  searchable_text: string;
  attributes: Record<string, unknown>;
}
