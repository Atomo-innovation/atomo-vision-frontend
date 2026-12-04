export type {
  MediaServerCreate,
  MediaServerDTO,
  MediaServerType,
  MediaServerUpdate,
} from '@/types/api';

import type { MediaServerType } from '@/types/api';

export const MEDIA_SERVER_TYPE_LABELS: Record<MediaServerType, string> = {
  mediamtx: 'MediaMTX',
  go2rtc: 'go2rtc',
};

export const MEDIA_SERVER_PORT_DEFAULTS: Record<
  MediaServerType,
  {
    rtsp_port: number | null;
    http_port: number | null;
    webrtc_port: number | null;
    hints: {
      rtsp: string;
      http: string;
      webrtc: string;
    };
  }
> = {
  mediamtx: {
    rtsp_port: 8554,
    http_port: 9997,
    webrtc_port: 8889,
    hints: {
      rtsp: 'Default: 8554 (RTSP ingest/output)',
      http: 'Default: 9997 (MediaMTX Control API)',
      webrtc: 'Default: 8889 (MediaMTX WHEP playback)',
    },
  },
  go2rtc: {
    rtsp_port: 8554,
    http_port: 1984,
    webrtc_port: null,
    hints: {
      rtsp: 'Default: 8554 (RTSP output)',
      http: 'Default: 1984 (go2rtc HTTP & WebRTC API)',
      webrtc: 'Optional (go2rtc uses HTTP port 1984 for WebRTC)',
    },
  },
};
