export type PersonTimeRange = 'today' | '24h' | '7d' | 'weekly' | 'custom';
export type FootfallInterval = 'hour' | 'day' | 'week';
export type OccupancyStatus = 'free' | 'filling' | 'full' | 'unknown';
export type DensityLevel = 'low' | 'medium' | 'high' | 'unknown';
export type ZoneType = 'building' | 'floor' | 'area' | 'room';

export interface PersonCameraFilterItem {
  camera_id: string;
  camera_name: string;
  zone_id?: string | null;
  camera_status?: string | null;
}

export interface PersonZoneFilterItem {
  zone_id: string;
  name: string;
  parent_id?: string | null;
  branch_id: string;
  zone_type?: string;
  max_capacity?: number | null;
}

export interface PersonAnalyticsFiltersResponse {
  is_person_model_configured: boolean;
  setup_prompt?: string | null;
  cameras?: PersonCameraFilterItem[];
  zones?: PersonZoneFilterItem[];
}

export interface ZoneLiveOccupancyDTO {
  zone_id: string;
  zone_name: string;
  parent_id?: string | null;
  branch_id: string;
  zone_type?: string;
  current_occupancy: number;
  max_capacity?: number | null;
  utilization_pct?: number | null;
  status?: OccupancyStatus;
  filling_threshold_pct?: number;
  full_threshold_pct?: number;
  camera_count?: number;
}

export interface CameraLiveOccupancyDTO {
  camera_id: string;
  camera_name: string;
  zone_id?: string | null;
  current_count: number;
  last_frame_at?: string | null;
  is_stale?: boolean;
}

export interface LiveOccupancyResponse {
  total_occupancy: number;
  total_capacity?: number | null;
  overall_utilization_pct?: number | null;
  overall_status?: OccupancyStatus;
  zones?: ZoneLiveOccupancyDTO[];
  cameras?: CameraLiveOccupancyDTO[];
  evaluated_at: string;
}

export interface FootfallTimeseriesPoint {
  bucket_start: string;
  avg_occupancy: number;
  peak_count: number;
  min_count: number;
  unique_track_count: number;
  sample_count: number;
}

export interface FootfallTimeseriesResponse {
  time_range: PersonTimeRange;
  interval: FootfallInterval;
  from_time: string;
  to_time: string;
  total_unique_tracks: number;
  peak_occupancy: number;
  avg_occupancy: number;
  points?: FootfallTimeseriesPoint[];
}

export interface CameraHeatmapCell {
  col: number;
  row: number;
  count: number;
  intensity: number;
}

export interface CameraHeatmapResponse {
  camera_id: string;
  camera_name: string;
  time_range: PersonTimeRange;
  from_time: string;
  to_time: string;
  grid_cols: number;
  grid_rows: number;
  total_hits: number;
  max_cell_hits: number;
  snapshot_url?: string | null;
  cells?: CameraHeatmapCell[];
}

export interface ZoneDensityItem {
  zone_id: string;
  zone_name: string;
  parent_id?: string | null;
  zone_type?: string;
  avg_occupancy: number;
  peak_occupancy: number;
  max_capacity?: number | null;
  utilization_pct?: number | null;
  density_level?: DensityLevel;
  status?: OccupancyStatus;
}

export interface ZoneDensityResponse {
  time_range: PersonTimeRange;
  from_time: string;
  to_time: string;
  zones?: ZoneDensityItem[];
}

export interface ZoneOccupancyConfigDTO {
  zone_id: string;
  company_id: string;
  zone_type: ZoneType;
  is_restricted: boolean;
  max_capacity: number | null;
  filling_threshold_pct: number;
  full_threshold_pct: number;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface ZoneOccupancyConfigUpsert {
  zone_type: ZoneType;
  is_restricted: boolean;
  max_capacity: number | null;
  filling_threshold_pct: number;
  full_threshold_pct: number;
}

export interface PersonAnalyticsScopeParams {
  timeRange: PersonTimeRange;
  fromTime?: string;
  toTime?: string;
  zoneId?: string;
  cameraId?: string;
  interval?: FootfallInterval | '';
}
