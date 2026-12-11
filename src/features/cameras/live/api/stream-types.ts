/**
 * Types for the real-time camera streaming subsystem.
 *
 * Architecture:
 * RTSP Camera -> Registered Media Server (MediaMTX / go2rtc) -> WebRTC -> Browser HTML5 Video Player
 */

import type { MediaServerDTO } from '@/types/api';

export type StreamProtocol = 'webrtc' | 'mjpeg' | 'http';

export type StreamEngine = 'mediamtx' | 'go2rtc';

export type StreamStatus =
  | 'idle'
  | 'connecting'
  | 'live'
  | 'stalled'
  | 'disconnected'
  | 'error'
  | 'no_media_server'
  | 'rtsp_bridge_notice';

export type StreamQualityProfile = 'hd' | 'sd';

export type StreamEndpoints = {
  webrtcWhepUrl: string;
  mediaMtxWhepUrl?: string;
  webrtcWsUrl?: string;
  mjpegUrl?: string;
  hlsUrl: string;
  rtspDirectUrl: string;
};

export type StreamServiceConfig = {
  serverUrl?: string;
  mediaServer?: MediaServerDTO | null;
  cameraId: string;
  rtspUrl?: string | null;
  preferredProtocol?: StreamProtocol;
  enableAudio?: boolean;
  qualityProfile?: StreamQualityProfile;
  lowLatency?: boolean;
  iceServers?: RTCIceServer[];
  signal?: AbortSignal;
  engine?: StreamEngine;
  onStatusChange?: (status: StreamStatus, error?: string) => void;
  onProtocolChange?: (protocol: StreamProtocol | 'simulated') => void;
  onMediaStreamChange?: (stream: MediaStream | null) => void;
};

export type ResolvedStreamEndpoints = {
  streamName: string;
  baseStreamName: string;
  gatewayBaseUrl: string;
  isCustomGateway: boolean;
  endpoints: StreamEndpoints;
  qualityProfile: StreamQualityProfile;
  enableAudio: boolean;
  isSimulated: boolean;
  simulatedReason?: string;
};

export type StreamConnection = {
  id: string;
  protocol: StreamProtocol | 'simulated';
  status: StreamStatus;
  mediaStream: MediaStream | null;
  mjpegUrl: string | null;
  directUrl: string | null;
  error: string | null;
  disconnect: () => void;
  switchProtocol: (protocol: StreamProtocol) => Promise<void>;
  reconnect: () => void;
};

export type UseStreamOptions = {
  cameraId: string;
  rtspUrl?: string | null;
  mediaServer?: MediaServerDTO | null;
  isMediaServerLoading?: boolean;
  serverUrl?: string;
  preferredProtocol?: StreamProtocol;
  enableAudio?: boolean;
  qualityProfile?: StreamQualityProfile;
  autoConnect?: boolean;
  pauseOffscreen?: boolean;
  cameraStatus?: string;
  cameraErrorMessage?: string;
  engine?: StreamEngine;
};
