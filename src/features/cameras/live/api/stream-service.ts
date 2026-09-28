/**
 * Stream Service — WebRTC / RTSP MediaMTX Gateway client for sub-200ms camera streaming.
 *
 * Supports:
 * - MediaMTX (Primary, native WebRTC over WHEP / HLS)
 * - MJPEG HTTP frame streams
 * - Synthetic simulated fallback stream
 */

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
/*  Environment & Default Discovery                                    */
/* ------------------------------------------------------------------ */

const inBrowser = typeof window !== 'undefined';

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

export function resolveStreamEndpoints(
  rtspUrl?: string | null,
  gatewayUrl?: string,
  cameraId = 'cam_01',
  options: {
    enableAudio?: boolean;
    qualityProfile?: StreamQualityProfile;
  } = {},
): ResolvedStreamEndpoints {
  const qualityProfile = options.qualityProfile || 'hd';
  const enableAudio = Boolean(options.enableAudio);
  const cacheKey = `${rtspUrl || ''}::${gatewayUrl || ''}::${cameraId}::${qualityProfile}::${enableAudio}`;

  const cached = endpointsCache.get(cacheKey);
  if (cached) return cached;

  const gateways = getGatewayUrls();
  // Use the provided gatewayUrl or the one from environment, no fallbacks
  const baseGateway = (gatewayUrl || gateways.mediaMtxUrl).replace(/\/+$/, '');
  const baseStreamName = extractStreamNameFromRtsp(rtspUrl, cameraId);
  const streamName = deriveSubStreamName(baseStreamName, qualityProfile);

  const mediaMtxHttp = inBrowser
    ? `${window.location.origin}/mediamtx`
    : gatewayUrl || gateways.mediaMtxUrl;

  const whepUrl = `${mediaMtxHttp}/${encodeURIComponent(streamName)}/whep`;
  const hlsUrl = `${mediaMtxHttp.replace(/:8889$/, ':8888')}/${encodeURIComponent(streamName)}/index.m3u8`;

  const endpoints: StreamEndpoints = {
    webrtcWhepUrl: whepUrl,
    mediaMtxWhepUrl: whepUrl,
    hlsUrl,
    rtspDirectUrl: rtspUrl || `rtsp://127.0.0.1:8554/${streamName}`,
  };

  // isCustomGateway flag is kept for compatibility but not used for fallbacks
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
/*  WebRTC Connection Implementations                                 */
/* ------------------------------------------------------------------ */

const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

/**
 * Fast fetch helper with strict timeout protection to prevent hanging requests.
 */
async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 1500,
): Promise<Response> {
  const controller = new AbortController();
  // Pass explicit error so we can distinguish timeouts from intentional component unmount aborts
  const timeoutId = setTimeout(
    () => controller.abort(new Error('WHEP request timed out')),
    timeoutMs,
  );

  // If external signal is aborted, abort our controller with the exact reason
  if (options.signal) {
    const externalSignal = options.signal;
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener('abort', () =>
        controller.abort(externalSignal.reason),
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

/**
 * Token-bucket concurrency semaphore to prevent HTTP connection storms
 * when 50-100 cameras mount simultaneously. Caps in-flight WHEP
 * negotiation POST requests to MAX_CONCURRENT, queuing the rest FIFO.
 */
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
    // Keep activeWhepNegotiations at the same level; transfer the slot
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
    signal.addEventListener('abort', onAbort);
  }

  try {
    (window as typeof window & {
      __ATMO_PC__?: RTCPeerConnection;
    }).__ATMO_PC__ = pc;

  pc.oniceconnectionstatechange = () => {
    console.log(
      '[stream] ICE connection state:',
      pc.iceConnectionState,
    );
  };

  pc.onconnectionstatechange = () => {
    console.log(
      '[stream] WebRTC connection state:',
      pc.connectionState,
    );
  };

  pc.onicegatheringstatechange = () => {
    console.log(
      '[stream] ICE gathering state:',
      pc.iceGatheringState,
    );
  };

  pc.onsignalingstatechange = () => {
    console.log(
      '[stream] signaling state:',
      pc.signalingState,
    );
  };

  pc.addTransceiver('video', { direction: 'recvonly' });
  if (enableAudio) {
    pc.addTransceiver('audio', { direction: 'recvonly' });
  }

  const stream = new MediaStream();

  pc.ontrack = (event) => {
    console.log('[stream] 🎥 TRACK RECEIVED', {
      kind: event.track.kind,
      readyState: event.track.readyState,
      muted: event.track.muted,
      enabled: event.track.enabled,
      streamCount: event.streams.length,
    });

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

  // Fast ICE gathering — host candidates are available immediately on LAN.
  // Wait only 50ms (down from 400ms) to collect host candidates, then
  // dispatch the SDP offer immediately. MediaMTX WHEP handles trickle ICE
  // and host-only candidates perfectly on local/LAN networks.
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

  // Acquire a concurrency slot before making the WHEP POST request.
  // This prevents HTTP connection storms when 100 cameras mount at once.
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
      1500,
    );

    if (!response.ok) {
      const errorText = await response
        .text()
        .catch(() => response.statusText);
      throw new Error(
        `WHEP Gateway returned HTTP ${response.status}: ${errorText || 'Gateway unreachable'}`,
      );
    }

    const answerSdp = await response.text();
    if (!answerSdp || !answerSdp.includes('v=0')) {
      throw new Error('Gateway returned invalid SDP response.');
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
    serverUrl,
    preferredProtocol = 'webrtc',
    enableAudio = false,
    qualityProfile = 'hd',
    iceServers = DEFAULT_ICE_SERVERS,
    signal,
    engine = 'mediamtx',
    onStatusChange,
    onProtocolChange,
    onMediaStreamChange,
  } = config;

  let currentStatus: StreamStatus = 'idle';
  let currentProtocol: StreamProtocol | 'simulated' = 'simulated';
  let peerConnection: RTCPeerConnection | null = null;
  let mediaStream: MediaStream | null = null;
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

    // Notify React immediately so the <video> element receives
    // the newly-created MediaStream through its srcObject.
    onMediaStreamChange?.(stream);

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
      connectWithProtocol(preferredProtocol).catch(() => { });
    },
  };

  async function connectWithProtocol(
    protocolToTry: StreamProtocol,
  ): Promise<void> {
    cleanup();

    const resolved = resolveStreamEndpoints(rtspUrl, serverUrl, cameraId, {
      enableAudio,
      qualityProfile,
    });

    // If no RTSP URL, set error status
    if (!rtspUrl || !rtspUrl.trim()) {
      setProtocol('simulated');
      setStatus('error', 'No RTSP URL configured');
      return;
    }

    setStatus('connecting');

    if (protocolToTry === 'webrtc') {
      setProtocol('webrtc');

      const tryGo2rtc = async () => {
        const go2rtcWhepUrl = inBrowser
          ? `${window.location.origin}/go2rtc/api/webrtc?src=${encodeURIComponent(resolved.streamName)}`
          : `${resolved.gatewayBaseUrl}/api/webrtc?src=${encodeURIComponent(resolved.streamName)}`;

        console.debug('[stream] Connecting via go2rtc →', go2rtcWhepUrl);
        const whepResult = await connectViaWhep(
          go2rtcWhepUrl,
          iceServers,
          abortController.signal,
          enableAudio,
        );
        bindPeerConnection(whepResult.pc, whepResult.stream);
        console.debug(
          `[stream] ✅ Connected via go2rtc (${resolved.streamName})`,
        );
        setStatus('live');
      };

      if (engine === 'go2rtc') {
        try {
          await tryGo2rtc();
          return;
        } catch (e1) {
          if (
            e1 instanceof Error &&
            (e1.name === 'AbortError' ||
              e1.message.includes('aborted without reason'))
          ) {
            console.debug('[stream] go2rtc connection aborted.');
            return;
          }
          console.debug(
            '[stream] go2rtc failed, falling back to MediaMTX...',
            e1,
          );
        }
      }

      // Stage 1: Try resolved streamName (e.g. sub-stream if SD, base stream if HD) via proxy
      const primaryWhepUrl = inBrowser
        ? `${window.location.origin}/mediamtx/${encodeURIComponent(resolved.streamName)}/whep`
        : `${resolved.gatewayBaseUrl}/${encodeURIComponent(resolved.streamName)}/whep`;

      console.debug('[stream] Connecting via MediaMTX WHEP →', primaryWhepUrl);

      try {
        const whepResult = await connectViaWhep(
          primaryWhepUrl,
          iceServers,
          abortController.signal,
          enableAudio,
        );
        bindPeerConnection(whepResult.pc, whepResult.stream);
        console.debug(
          `[stream] ✅ Connected via MediaMTX WHEP (${resolved.streamName})`,
        );
        setStatus('live');
        return;
      } catch (e1) {
        if (
          e1 instanceof Error &&
          (e1.name === 'AbortError' ||
            e1.message.includes('aborted without reason'))
        ) {
          console.debug(
            '[stream] MediaMTX connection aborted by user/unmount.',
          );
          return;
        }
        console.debug(
          '[stream] Primary WHEP failed, checking fallback cascade...',
          e1,
        );

        // Stage 1.5: Fallback to baseStreamName if sub-stream failed
        if (resolved.streamName !== resolved.baseStreamName) {
          const fallbackBaseWhepUrl = inBrowser
            ? `${window.location.origin}/mediamtx/${encodeURIComponent(resolved.baseStreamName)}/whep`
            : `${resolved.gatewayBaseUrl}/${encodeURIComponent(resolved.baseStreamName)}/whep`;

          try {
            console.debug(
              '[stream] Trying base stream fallback WHEP →',
              fallbackBaseWhepUrl,
            );
            const baseResult = await connectViaWhep(
              fallbackBaseWhepUrl,
              iceServers,
              abortController.signal,
              enableAudio,
            );
            bindPeerConnection(baseResult.pc, baseResult.stream);
            console.debug(
              `[stream] ✅ Connected via MediaMTX base stream WHEP (${resolved.baseStreamName})`,
            );
            setStatus('live');
            return;
          } catch (e1_5) {
            console.debug('[stream] Base stream fallback WHEP failed...', e1_5);
          }
        }

        // Stage 2: Direct gateway candidate (only for explicit remote non-local gateway)
        if (
          inBrowser &&
          resolved.gatewayBaseUrl &&
          !resolved.gatewayBaseUrl.includes(window.location.host) &&
          !resolved.gatewayBaseUrl.includes('localhost') &&
          !resolved.gatewayBaseUrl.includes('127.0.0.1')
        ) {
          const directWhepUrl = `${resolved.gatewayBaseUrl}/${encodeURIComponent(resolved.streamName)}/whep`;
          try {
            console.debug(
              '[stream] Trying direct gateway candidate WHEP →',
              directWhepUrl,
            );
            const directResult = await connectViaWhep(
              directWhepUrl,
              iceServers,
              abortController.signal,
              enableAudio,
            );
            bindPeerConnection(directResult.pc, directResult.stream);
            console.debug(
              `[stream] ✅ Connected via direct MediaMTX Gateway (${directWhepUrl})`,
            );
            setStatus('live');
            return;
          } catch (e2) {
            console.debug('[stream] Direct gateway candidate failed...', e2);
          }
        }

        // Stage 3: Error state - fallback to go2rtc if mediamtx was primary
        if (engine !== 'go2rtc') {
          console.debug('[stream] MediaMTX failed, falling back to go2rtc...');
          try {
            await tryGo2rtc();
            return;
          } catch (e3) {
            if (
              e3 instanceof Error &&
              (e3.name === 'AbortError' || e3.message.includes('aborted'))
            )
              return;
            console.error('[stream] Both MediaMTX and go2rtc failed.', e1, e3);
            setStatus(
              'error',
              `Failed to connect to stream: ${e1 instanceof Error ? e1.message : 'Unknown error'}`,
            );
            return;
          }
        } else {
          console.error('[stream] Both go2rtc and MediaMTX failed.', e1);
          setStatus(
            'error',
            `Failed to connect to stream: ${e1 instanceof Error ? e1.message : 'Unknown error'}`,
          );
          return;
        }
      }
    }

    if (protocolToTry === 'mjpeg') {
      setProtocol('mjpeg');
      connection.mjpegUrl = resolved.endpoints.mjpegUrl ?? null;
      if (connection.mjpegUrl) {
        setStatus('live');
      } else {
        setStatus('error', 'MJPEG URL not available');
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

    // Default to simulated for unknown protocols
    setProtocol('simulated');
    setStatus('error', `Unsupported protocol: ${protocolToTry}`);
  }

  // Connect automatically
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
