/**
 * Stream Service — Dynamic WebRTC client wired to registered Media Servers.
 *
 * Supports:
 * - MediaMTX (`<http(s)://host>:<webrtc_port || http_port || 8889>/<camera_id>/whep`)
 * - go2rtc (`<http(s)://host>:<http_port || 1984>/api/webrtc?src=<camera_id>`)
 */

import type { MediaServerDTO } from '@/types/api';

import type {
  ResolvedStreamEndpoints,
  StreamConnection,
  StreamEndpoints,
  StreamProtocol,
  StreamQualityProfile,
  StreamServiceConfig,
  StreamStatus,
} from './stream-types';

/* ------------------------------------------------------------------ */
/*  Environment & Media Server URL Builders                            */
/* ------------------------------------------------------------------ */

export function getGatewayUrls() {
  const envMediaMtx =
    typeof import.meta !== 'undefined' && import.meta.env
      ? (import.meta.env.VITE_APP_MEDIAMTX_URL as string | undefined) ||
        (import.meta.env.VITE_MEDIAMTX_URL as string | undefined) ||
        (import.meta.env.VITE_APP_STREAM_SERVER_URL as string | undefined) ||
        (import.meta.env.VITE_STREAM_SERVER_URL as string | undefined)
      : undefined;

  const resolvedMediaMtx = (
    envMediaMtx?.trim() || getDefaultGatewayUrl()
  ).replace(/\/+$/, '');

  return {
    mediaMtxUrl: resolvedMediaMtx,
  };
}

export function getDefaultGatewayUrl(): string {
  const envUrl =
    typeof import.meta !== 'undefined' && import.meta.env
      ? (import.meta.env.VITE_APP_MEDIAMTX_URL as string | undefined) ||
        (import.meta.env.VITE_MEDIAMTX_URL as string | undefined) ||
        (import.meta.env.VITE_APP_STREAM_SERVER_URL as string | undefined) ||
        (import.meta.env.VITE_STREAM_SERVER_URL as string | undefined)
      : undefined;

  if (envUrl && envUrl.trim()) {
    return envUrl.trim().replace(/\/+$/, '');
  }

  return 'http://localhost:8889';
}

/**
 * Normalize a media server host (with or without protocol/port) and combine with port.
 */
export function buildMediaServerBaseUrl(
  host: string,
  port?: number | null,
): string {
  const trimmed = host.trim().replace(/\/+$/, '');
  const withScheme = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `http://${trimmed}`;

  try {
    const parsed = new URL(withScheme);
    const protocol = parsed.protocol || 'http:';
    const hostname = parsed.hostname;
    const effectivePort = port ?? (parsed.port ? Number(parsed.port) : null);
    return effectivePort
      ? `${protocol}//${hostname}:${effectivePort}`
      : `${protocol}//${hostname}`;
  } catch {
    return port ? `${withScheme}:${port}` : withScheme;
  }
}

/* ------------------------------------------------------------------ */
/*  Stream Name & URL Resolution (Memoized O(1) Cache)                 */
/* ------------------------------------------------------------------ */

const streamNameCache = new Map<string, string>();
const endpointsCache = new Map<string, ResolvedStreamEndpoints>();

export function extractStreamNameFromRtsp(
  rtspUrl?: string | null,
  fallbackId = 'cam_01',
): string {
  if (!rtspUrl || !rtspUrl.trim()) {
    return fallbackId.replace(/[^a-zA-Z0-9_-]/g, '_');
  }

  const cacheKey = `${rtspUrl}::${fallbackId}`;
  const cached = streamNameCache.get(cacheKey);
  if (cached) return cached;

  const trimmed = rtspUrl.trim();
  let result = fallbackId.replace(/[^a-zA-Z0-9_-]/g, '_');

  try {
    const parsed = new URL(trimmed);
    const pathname = parsed.pathname.replace(/^\/+/, '').replace(/\/+$/, '');
    if (pathname) {
      const sanitized = pathname.replace(/[^a-zA-Z0-9_-]/g, '_');
      if (sanitized) result = sanitized;
    }
  } catch {
    const match = trimmed.match(/^rtsp:\/\/[^/]+\/([^?#]+)/i);
    if (match && match[1]) {
      const sanitized = match[1]
        .replace(/^\/+/, '')
        .replace(/[^a-zA-Z0-9_-]/g, '_');
      if (sanitized) result = sanitized;
    }
  }

  if (streamNameCache.size > 200) streamNameCache.clear();
  streamNameCache.set(cacheKey, result);
  return result;
}

export function deriveSubStreamName(
  baseStreamName: string,
  qualityProfile: StreamQualityProfile = 'hd',
): string {
  if (qualityProfile === 'sd' && baseStreamName === 'stream1') {
    return 'stream2';
  }
  return baseStreamName;
}

export function resolveMediaServerStreamEndpoints(
  cameraId: string,
  mediaServer: MediaServerDTO,
  options: {
    enableAudio?: boolean;
    qualityProfile?: StreamQualityProfile;
    rtspUrl?: string | null;
  } = {},
): ResolvedStreamEndpoints {
  const qualityProfile = options.qualityProfile || 'hd';
  const enableAudio = Boolean(options.enableAudio);
  const encodedCameraId = encodeURIComponent(cameraId);

  let hostname = mediaServer.host.trim();
  try {
    const parsed = new URL(
      /^https?:\/\//i.test(hostname) ? hostname : `http://${hostname}`,
    );
    hostname = parsed.hostname;
  } catch {
    hostname = hostname
      .replace(/^https?:\/\//i, '')
      .split('/')[0]
      .split(':')[0];
  }

  const rtspPort = mediaServer.rtsp_port || 8554;
  const rtspDirectUrl =
    options.rtspUrl?.trim() ||
    `rtsp://${hostname}:${rtspPort}/${encodedCameraId}`;

  if (mediaServer.type === 'go2rtc') {
    const httpPort = mediaServer.http_port || 1984;
    const baseUrl = buildMediaServerBaseUrl(mediaServer.host, httpPort);
    const webrtcUrl = `${baseUrl}/api/webrtc?src=${encodedCameraId}`;
    const hlsUrl = `${baseUrl}/api/stream.m3u8?src=${encodedCameraId}`;
    const mjpegUrl = `${baseUrl}/api/stream.mjpeg?src=${encodedCameraId}`;

    return {
      streamName: cameraId,
      baseStreamName: cameraId,
      gatewayBaseUrl: baseUrl,
      isCustomGateway: true,
      endpoints: {
        webrtcWhepUrl: webrtcUrl,
        mediaMtxWhepUrl: undefined,
        hlsUrl,
        mjpegUrl,
        rtspDirectUrl,
      },
      qualityProfile,
      enableAudio,
      isSimulated: false,
    };
  }

  // Default: mediamtx
  const webrtcPort = mediaServer.webrtc_port || mediaServer.http_port || 8889;
  const whepBaseUrl = buildMediaServerBaseUrl(mediaServer.host, webrtcPort);
  const whepUrl = `${whepBaseUrl}/${encodedCameraId}/whep`;
  const hlsBaseUrl = buildMediaServerBaseUrl(mediaServer.host, 8888);
  const hlsUrl = `${hlsBaseUrl}/${encodedCameraId}/index.m3u8`;

  return {
    streamName: cameraId,
    baseStreamName: cameraId,
    gatewayBaseUrl: whepBaseUrl,
    isCustomGateway: true,
    endpoints: {
      webrtcWhepUrl: whepUrl,
      mediaMtxWhepUrl: whepUrl,
      hlsUrl,
      rtspDirectUrl,
    },
    qualityProfile,
    enableAudio,
    isSimulated: false,
  };
}

export function resolveStreamEndpoints(
  rtspUrl?: string | null,
  gatewayUrl?: string,
  cameraId = 'cam_01',
  options: {
    enableAudio?: boolean;
    qualityProfile?: StreamQualityProfile;
    mediaServer?: MediaServerDTO | null;
  } = {},
): ResolvedStreamEndpoints {
  if (options.mediaServer) {
    return resolveMediaServerStreamEndpoints(cameraId, options.mediaServer, {
      enableAudio: options.enableAudio,
      qualityProfile: options.qualityProfile,
      rtspUrl,
    });
  }

  const qualityProfile = options.qualityProfile || 'hd';
  const enableAudio = Boolean(options.enableAudio);
  const cacheKey = `${rtspUrl || ''}::${gatewayUrl || ''}::${cameraId}::${qualityProfile}::${enableAudio}`;

  const cached = endpointsCache.get(cacheKey);
  if (cached) return cached;

  const gateways = getGatewayUrls();
  const baseGateway = (gatewayUrl || gateways.mediaMtxUrl).replace(/\/+$/, '');
  const baseStreamName = extractStreamNameFromRtsp(rtspUrl, cameraId);
  const streamName = deriveSubStreamName(baseStreamName, qualityProfile);

  const whepUrl = `${baseGateway}/${encodeURIComponent(streamName)}/whep`;
  const hlsUrl = `${baseGateway.replace(/:8889$/, ':8888')}/${encodeURIComponent(streamName)}/index.m3u8`;

  const endpoints: StreamEndpoints = {
    webrtcWhepUrl: whepUrl,
    mediaMtxWhepUrl: whepUrl,
    hlsUrl,
    rtspDirectUrl: rtspUrl || `rtsp://127.0.0.1:8554/${streamName}`,
  };

  const isCustomGateway = Boolean(
    gatewayUrl && gatewayUrl !== getDefaultGatewayUrl(),
  );

  const result: ResolvedStreamEndpoints = {
    streamName,
    baseStreamName,
    gatewayBaseUrl: baseGateway,
    isCustomGateway,
    endpoints,
    qualityProfile,
    enableAudio,
    isSimulated: !rtspUrl && !gatewayUrl,
    simulatedReason: !rtspUrl ? 'No RTSP URL configured' : undefined,
  };

  if (endpointsCache.size > 200) endpointsCache.clear();
  endpointsCache.set(cacheKey, result);
  return result;
}

/* ------------------------------------------------------------------ */
/*  WebRTC Connection Implementations                                  */
/* ------------------------------------------------------------------ */

const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 5000,
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(new Error('WHEP request timed out')),
    timeoutMs,
  );

  if (options.signal) {
    const externalSignal = options.signal;
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener(
        'abort',
        () => controller.abort(externalSignal.reason),
        { once: true },
      );
    }
  }

  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    return res;
  } catch (err) {
    clearTimeout(timeoutId);
    throw err;
  }
}

/* ------------------------------------------------------------------ */
/*  WHEP Negotiation Queue — Concurrency Throttle for 100+ Cameras     */
/* ------------------------------------------------------------------ */

const MAX_CONCURRENT_WHEP = 6;
let activeWhepNegotiations = 0;
const whepQueue: Array<() => void> = [];

function acquireWhepSlot(): Promise<void> {
  if (activeWhepNegotiations < MAX_CONCURRENT_WHEP) {
    activeWhepNegotiations++;
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    whepQueue.push(resolve);
  });
}

function releaseWhepSlot(): void {
  const next = whepQueue.shift();
  if (next) {
    next();
  } else {
    activeWhepNegotiations--;
  }
}

async function connectViaWhep(
  whepUrl: string,
  iceServers: RTCIceServer[] = DEFAULT_ICE_SERVERS,
  signal?: AbortSignal,
  enableAudio = false,
): Promise<{ pc: RTCPeerConnection; stream: MediaStream }> {
  if (typeof RTCPeerConnection === 'undefined') {
    throw new Error(
      'WebRTC (RTCPeerConnection) is not supported in this browser.',
    );
  }

  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  const pc = new RTCPeerConnection({
    iceServers,
    bundlePolicy: 'max-bundle',
  });

  const onAbort = () => {
    try {
      pc.close();
    } catch {
      // Ignore
    }
  };
  if (signal) {
    signal.addEventListener('abort', onAbort, { once: true });
  }

  try {
    (
      window as typeof window & {
        __ATMO_PC__?: RTCPeerConnection;
      }
    ).__ATMO_PC__ = pc;

    // Prefer H.264 when the browser exposes it. It is the most widely
    // hardware-decoded codec across Chrome installations and avoids choosing
    // a less compatible codec when the media server offers multiple codecs.
    // Keep the browser's complete codec list so negotiation still falls back
    // to VP8/VP9/AV1 when H.264 is not available from the source.
    const videoTransceiver = pc.addTransceiver('video', {
      direction: 'recvonly',
    });
    try {
      const videoCodecs = RTCRtpReceiver.getCapabilities?.('video')?.codecs;
      if (videoCodecs?.length && videoTransceiver.setCodecPreferences) {
        const h264Codecs = videoCodecs.filter((codec) =>
          codec.mimeType.toLowerCase() === 'video/h264',
        );
        const otherCodecs = videoCodecs.filter(
          (codec) => codec.mimeType.toLowerCase() !== 'video/h264',
        );
        if (h264Codecs.length) {
          videoTransceiver.setCodecPreferences([...h264Codecs, ...otherCodecs]);
        }
      }
    } catch (codecPreferenceError) {
      // Codec preference APIs are not available in every supported browser.
      // The browser's normal WebRTC negotiation remains the fallback.
      console.debug('[stream] Using browser-default video codec order', codecPreferenceError);
    }

    if (enableAudio) {
      pc.addTransceiver('audio', { direction: 'recvonly' });
    }

    const stream = new MediaStream();

    pc.ontrack = (event) => {
      if (event.streams && event.streams[0]) {
        event.streams[0].getTracks().forEach((track) => {
          if (!stream.getTracks().includes(track)) {
            stream.addTrack(track);
          }
        });
      } else if (event.track) {
        if (!stream.getTracks().includes(event.track)) {
          stream.addTrack(event.track);
        }
      }
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    // Wait briefly (up to 50ms) for host ICE candidates on LAN
    await new Promise<void>((resolve) => {
      if (pc.iceGatheringState === 'complete' || signal?.aborted) {
        resolve();
      } else {
        const checkState = () => {
          if (pc.iceGatheringState === 'complete') {
            pc.removeEventListener('icegatheringstatechange', checkState);
            resolve();
          }
        };
        pc.addEventListener('icegatheringstatechange', checkState);
        setTimeout(() => {
          pc.removeEventListener('icegatheringstatechange', checkState);
          resolve();
        }, 50);
      }
    });

    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    await acquireWhepSlot();

    try {
      const response = await fetchWithTimeout(
        whepUrl,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/sdp',
            Accept: 'application/sdp',
          },
          body: pc.localDescription?.sdp || offer.sdp,
          signal,
        },
        5000,
      );

      if (!response.ok) {
        const errorText = await response
          .text()
          .catch(() => response.statusText);
        throw new Error(
          `Media server returned HTTP ${response.status}: ${errorText || 'Stream unavailable'}`,
        );
      }

      const answerSdp = await response.text();
      if (!answerSdp || !answerSdp.includes('v=0')) {
        throw new Error('Media server returned an invalid SDP response.');
      }

      await pc.setRemoteDescription(
        new RTCSessionDescription({
          type: 'answer',
          sdp: answerSdp,
        }),
      );

      return { pc, stream };
    } finally {
      releaseWhepSlot();
    }
  } catch (err) {
    try {
      pc.close();
    } catch {
      // Ignore close error on teardown
    }
    throw err;
  } finally {
    if (signal) {
      signal.removeEventListener('abort', onAbort);
    }
  }
}

/* ------------------------------------------------------------------ */
/*  Main Connection Manager Function                                   */
/* ------------------------------------------------------------------ */

export function createStreamConnection(
  config: StreamServiceConfig,
): StreamConnection {
  const {
    cameraId,
    rtspUrl,
    mediaServer,
    preferredProtocol = 'webrtc',
    enableAudio = false,
    qualityProfile = 'hd',
    iceServers = DEFAULT_ICE_SERVERS,
    signal,
    onStatusChange,
    onProtocolChange,
    onMediaStreamChange,
  } = config;

  let currentStatus: StreamStatus = 'idle';
  let currentProtocol: StreamProtocol | 'simulated' = 'simulated';
  let peerConnection: RTCPeerConnection | null = null;
  let mediaStream: MediaStream | null = null;
  let statsInterval: ReturnType<typeof setInterval> | null = null;
  const abortController = new AbortController();
  const connId = `conn_${cameraId}_${Date.now()}`;

  if (signal) {
    if (signal.aborted) {
      abortController.abort();
    } else {
      signal.addEventListener('abort', () => abortController.abort(), {
        once: true,
      });
    }
  }

  const setStatus = (status: StreamStatus, error?: string) => {
    currentStatus = status;
    connection.status = status;
    connection.error = error || null;
    onStatusChange?.(status, error);
  };

  const setProtocol = (protocol: StreamProtocol | 'simulated') => {
    currentProtocol = protocol;
    connection.protocol = protocol;
    onProtocolChange?.(protocol);
  };

  const cleanup = () => {
    if (statsInterval) {
      clearInterval(statsInterval);
      statsInterval = null;
    }
    if (peerConnection) {
      peerConnection.ontrack = null;
      peerConnection.onicecandidate = null;
      peerConnection.onconnectionstatechange = null;
      peerConnection.close();
      peerConnection = null;
    }
    if (mediaStream) {
      mediaStream.getTracks().forEach((t) => t.stop());
      mediaStream = null;
      connection.mediaStream = null;
      onMediaStreamChange?.(null);
    }
    connection.mjpegUrl = null;
    connection.directUrl = null;
    setStatus('disconnected');
  };

  const disconnect = () => {
    abortController.abort();
    cleanup();
  };

  const bindPeerConnection = (pc: RTCPeerConnection, stream: MediaStream) => {
    peerConnection = pc;
    mediaStream = stream;
    connection.mediaStream = stream;

    onMediaStreamChange?.(stream);

    // A peer connection can be "connected" while the browser receives no
    // usable video frames. Log inbound RTP and the negotiated codec per
    // camera so black tiles can be diagnosed on the affected browser.
    if (statsInterval) clearInterval(statsInterval);
    const logVideoStats = async () => {
      const activePeer = peerConnection;
      if (!activePeer || activePeer.connectionState === 'closed') return;
      try {
        const report = await activePeer.getStats();
        const codecs = new Map<string, string>();
        report.forEach((entry) => {
          if (entry.type === 'codec') {
            const codec = entry as RTCCodecStats;
            codecs.set(codec.id, codec.mimeType);
          }
        });
        const inboundVideo = Array.from(report.values())
          .filter(
            (entry) =>
              entry.type === 'inbound-rtp' &&
              (entry as RTCInboundRtpStreamStats).kind === 'video',
          )
          .map((entry) => {
            const stat = entry as RTCInboundRtpStreamStats;
            return {
              codec: stat.codecId ? codecs.get(stat.codecId) : undefined,
              ssrc: stat.ssrc,
              packetsReceived: stat.packetsReceived,
              packetsLost: stat.packetsLost,
              bytesReceived: stat.bytesReceived,
              framesReceived: stat.framesReceived,
              framesDecoded: stat.framesDecoded,
              framesDropped: stat.framesDropped,
              frameWidth: stat.frameWidth,
              frameHeight: stat.frameHeight,
              framesPerSecond: stat.framesPerSecond,
              freezeCount: stat.freezeCount,
            };
          });
        console.debug('[stream] WebRTC inbound video stats', {
          cameraId,
          cameraName: mediaServer?.name,
          connectionState: activePeer.connectionState,
          iceConnectionState: activePeer.iceConnectionState,
          signalingState: activePeer.signalingState,
          inboundVideo,
        });
      } catch (error) {
        console.debug('[stream] Unable to read WebRTC stats', {
          cameraId,
          error,
        });
      }
    };
    void logVideoStats();
    statsInterval = setInterval(() => void logVideoStats(), 5000);

    peerConnection.onconnectionstatechange = () => {
      if (!peerConnection) return;
      const state = peerConnection.connectionState;
      if (state === 'connected') {
        setStatus('live');
      } else if (state === 'disconnected') {
        setStatus('stalled');
      } else if (state === 'failed') {
        setStatus('error', 'WebRTC connection failed');
      } else if (state === 'closed') {
        setStatus('disconnected');
      }
    };
  };

  const connection: StreamConnection = {
    id: connId,
    protocol: currentProtocol,
    status: currentStatus,
    mediaStream: null,
    mjpegUrl: null,
    directUrl: null,
    error: null,
    disconnect,
    switchProtocol: async (proto: StreamProtocol) => {
      await connectWithProtocol(proto);
    },
    reconnect: () => {
      connectWithProtocol(preferredProtocol).catch(() => {});
    },
  };

  async function connectWithProtocol(
    protocolToTry: StreamProtocol,
  ): Promise<void> {
    cleanup();

    if (!mediaServer) {
      setProtocol('simulated');
      setStatus('no_media_server', 'No media server assigned to this camera');
      return;
    }

    const resolved = resolveMediaServerStreamEndpoints(cameraId, mediaServer, {
      enableAudio,
      qualityProfile,
      rtspUrl,
    });

    setStatus('connecting');

    if (protocolToTry === 'webrtc') {
      setProtocol('webrtc');
      const playbackUrl = resolved.endpoints.webrtcWhepUrl;

      console.debug(
        `[stream] Connecting via ${mediaServer.type} (${mediaServer.name}) →`,
        playbackUrl,
      );

      try {
        const whepResult = await connectViaWhep(
          playbackUrl,
          iceServers,
          abortController.signal,
          enableAudio,
        );
        bindPeerConnection(whepResult.pc, whepResult.stream);
        console.debug(
          `[stream] Connected via ${mediaServer.type} for camera ${cameraId}`,
        );
        setStatus('live');
        return;
      } catch (err) {
        if (
          err instanceof Error &&
          (err.name === 'AbortError' ||
            err.message.includes('aborted without reason'))
        ) {
          return;
        }
        setStatus(
          'error',
          err instanceof Error
            ? err.message
            : `Failed to connect to ${mediaServer.name}`,
        );
        return;
      }
    }

    if (protocolToTry === 'mjpeg') {
      setProtocol('mjpeg');
      connection.mjpegUrl = resolved.endpoints.mjpegUrl ?? null;
      if (connection.mjpegUrl) {
        setStatus('live');
      } else {
        setStatus(
          'error',
          `MJPEG stream is not supported on ${mediaServer.type}`,
        );
      }
      return;
    }

    if (protocolToTry === 'http') {
      setProtocol('http');
      connection.directUrl = resolved.endpoints.hlsUrl;
      if (connection.directUrl) {
        setStatus('live');
      } else {
        setStatus('error', 'HLS URL not available');
      }
      return;
    }

    setProtocol('simulated');
    setStatus('error', `Unsupported protocol: ${protocolToTry}`);
  }

  connectWithProtocol(preferredProtocol).catch((err) => {
    if (!abortController.signal.aborted && (!signal || !signal.aborted)) {
      setStatus(
        'error',
        err instanceof Error ? err.message : 'Streaming error',
      );
    }
  });

  return connection;
}
