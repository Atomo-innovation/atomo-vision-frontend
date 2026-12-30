/**
 * Maximum number of preview videos allowed to decode concurrently in the grid.
 * Keeping this capped prevents hardware decoder exhaustion on low-power devices.
 */
export const MAX_ACTIVE_GRID_VIDEOS = 6;

export const EMPTY_CAPTIONS_URL = `${import.meta.env.BASE_URL}demos/empty.vtt`;

export const DEFAULT_DEMO_CATEGORIES = [
  'security',
  'safety',
  'fire',
  'person',
  'face',
  'traffic',
  'vehicle',
  'anpr',
] as const;

export const ALLOWED_VIDEO_EXTENSIONS = [
  '.mp4',
  '.mov',
  '.mkv',
  '.webm',
] as const;

export const MAX_VIDEO_UPLOAD_BYTES = 500 * 1024 * 1024;
