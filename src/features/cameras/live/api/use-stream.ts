/**
 * useStream Hook — React integration for camera streaming service.
 *
 * Integrates with WebRTCStreamPool for viewport-aware decoder lease management
 * and resolves playback against the camera's assigned MediaServerDTO.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { streamPool, type StreamPriority } from './stream-pool';
import {
  createStreamConnection,
  getDefaultGatewayUrl,
  resolveStreamEndpoints,
} from './stream-service';
import type {
  ResolvedStreamEndpoints,
  StreamConnection,
  StreamProtocol,
  StreamQualityProfile,
  StreamStatus,
  UseStreamOptions,
} from './stream-types';

/** The active rendering tier for a camera tile */
export type StreamTier = 'webrtc-live' | 'preview-standby' | 'idle';

const IDLE_CONNECTION: StreamConnection = {
  id: 'idle',
  protocol: 'simulated',
  status: 'idle',
  mediaStream: null,
  mjpegUrl: null,
  directUrl: null,
  error: null,
  disconnect: () => {},
  switchProtocol: async () => {},
  reconnect: () => {},
};

export function useStream(options: UseStreamOptions) {
  const {
    cameraId,
    rtspUrl,
    mediaServer,
    isMediaServerLoading = false,
    serverUrl = getDefaultGatewayUrl(),
    preferredProtocol = 'webrtc',
    enableAudio: initialEnableAudio = false,
    qualityProfile: initialQualityProfile = 'hd',
    autoConnect = true,
    pauseOffscreen = true,
    cameraStatus,
    cameraErrorMessage,
    engine,
  } = options;

  const rawUrl = rtspUrl && rtspUrl.trim() ? rtspUrl.trim() : null;

  // Local state for dynamic quality & audio toggling
  const [enableAudio, setEnableAudio] = useState(initialEnableAudio);
  const [qualityProfile, setQualityProfile] = useState<StreamQualityProfile>(
    initialQualityProfile,
  );

  // Resolve endpoints
  const endpoints = useMemo<ResolvedStreamEndpoints>(
    () =>
      resolveStreamEndpoints(rawUrl, serverUrl, cameraId, {
        enableAudio,
        qualityProfile,
        mediaServer,
      }),
    [rawUrl, serverUrl, cameraId, enableAudio, qualityProfile, mediaServer],
  );

  // State
  const [connection, setConnection] =
    useState<StreamConnection>(IDLE_CONNECTION);
  const [status, setStatus] = useState<StreamStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [protocol, setProtocol] = useState<StreamProtocol | 'simulated'>(
    'simulated',
  );
  const [isVisible, setIsVisible] = useState(!pauseOffscreen);
  const [reconnectKey, setReconnectKey] = useState(0);
  const [tier, setTier] = useState<StreamTier>('idle');

  const containerRef = useRef<HTMLDivElement>(
    null,
  ) as React.RefObject<HTMLDivElement>;
  const connectionRef = useRef<StreamConnection | null>(null);
  const hasLeaseRef = useRef(false);

  // IntersectionObserver for visibility detection
  useEffect(() => {
    if (!pauseOffscreen) return;
    const target = containerRef.current;
    if (!target || typeof IntersectionObserver === 'undefined') return;

    try {
      const rect = target.getBoundingClientRect();
      const viewportH =
        window.innerHeight || document.documentElement.clientHeight;
      const isInitiallyVisible = rect.top < viewportH + 80 && rect.bottom > -80;
      setIsVisible(isInitiallyVisible);
    } catch {
      // In SSR or testing environments, default to true
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(entry?.isIntersecting ?? true);
      },
      { threshold: 0.05 },
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [pauseOffscreen]);

  const streamPriority: StreamPriority = useMemo(() => {
    if (qualityProfile === 'hd') return 'high';
    return 'medium';
  }, [qualityProfile]);

  // Stream pool lease management — acquire/release based on visibility when mediaServer is assigned
  useEffect(() => {
    if (!autoConnect || isMediaServerLoading || !mediaServer) {
      if (hasLeaseRef.current) {
        streamPool.releaseLease(cameraId);
        hasLeaseRef.current = false;
      }
      setTier('idle');
      return;
    }

    if (isVisible) {
      const granted = streamPool.requestLease(cameraId, streamPriority, () => {
        if (connectionRef.current) {
          connectionRef.current.disconnect();
          connectionRef.current = null;
        }
        setConnection(IDLE_CONNECTION);
        setStatus('idle');
        setTier('preview-standby');
        hasLeaseRef.current = false;
      });

      if (granted) {
        hasLeaseRef.current = true;
        setTier('webrtc-live');
      } else {
        hasLeaseRef.current = false;
        setTier('preview-standby');
      }
    } else {
      if (hasLeaseRef.current) {
        streamPool.releaseLease(cameraId);
        hasLeaseRef.current = false;
      }
      setTier('preview-standby');
    }

    return () => {
      if (hasLeaseRef.current) {
        streamPool.releaseLease(cameraId);
        hasLeaseRef.current = false;
      }
    };
  }, [
    cameraId,
    isVisible,
    autoConnect,
    mediaServer,
    isMediaServerLoading,
    streamPriority,
  ]);

  // Main connection lifecycle
  useEffect(() => {
    if (!autoConnect) return;

    if (isMediaServerLoading) {
      setStatus('connecting');
      setError(null);
      return;
    }

    if (!mediaServer) {
      if (connectionRef.current) {
        connectionRef.current.disconnect();
        connectionRef.current = null;
        setConnection(IDLE_CONNECTION);
      }
      setProtocol('simulated');
      setStatus('no_media_server');
      setError('No media server assigned to this camera');
      return;
    }

    if (tier !== 'webrtc-live') {
      if (connectionRef.current) {
        connectionRef.current.disconnect();
        connectionRef.current = null;
        setConnection(IDLE_CONNECTION);
      }
      return;
    }

    if (cameraStatus === 'Error' && !rawUrl && !mediaServer) {
      setStatus('error');
      setError(cameraErrorMessage || 'Camera is currently offline');
      return;
    }

    const abortController = new AbortController();

    const conn = createStreamConnection({
      serverUrl,
      mediaServer,
      cameraId,
      rtspUrl: rawUrl,
      preferredProtocol,
      enableAudio,
      qualityProfile,
      engine: engine ?? mediaServer.type,
      signal: abortController.signal,
      onStatusChange: (newStatus, newError) => {
        setStatus(newStatus);
        setError(newError ?? null);
      },
      onProtocolChange: (newProtocol) => {
        setProtocol(newProtocol);
      },
      onMediaStreamChange: (stream) => {
        setConnection((current) => ({
          ...current,
          mediaStream: stream,
        }));
      },
    });

    connectionRef.current = conn;
    setConnection(conn);
    setProtocol(conn.protocol);
    setStatus(conn.status);
    setError(conn.error);

    return () => {
      abortController.abort();
      conn.disconnect();
      connectionRef.current = null;
    };
  }, [
    cameraId,
    rawUrl,
    mediaServer,
    isMediaServerLoading,
    serverUrl,
    preferredProtocol,
    enableAudio,
    qualityProfile,
    autoConnect,
    cameraStatus,
    cameraErrorMessage,
    engine,
    reconnectKey,
    tier,
  ]);

  const switchProtocol = useCallback(async (newProtocol: StreamProtocol) => {
    if (connectionRef.current) {
      await connectionRef.current.switchProtocol(newProtocol);
    }
  }, []);

  const reconnect = useCallback(() => {
    setReconnectKey((k) => k + 1);
  }, []);

  return {
    connection,
    endpoints,
    protocol,
    status,
    error,
    tier,
    switchProtocol,
    reconnect,
    containerRef,
    isVisible,
    enableAudio,
    setEnableAudio,
    qualityProfile,
    setQualityProfile,
  };
}
