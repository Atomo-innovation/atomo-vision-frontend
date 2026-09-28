/**
 * useStream Hook — React integration for camera streaming service.
 *
 * Integrates with WebRTCStreamPool for viewport-aware decoder lease management.
 * When a camera scrolls into view, it requests a hardware decoder lease.
 * When it scrolls out, the lease is released for other cameras to use.
 * This enables smooth 100+ camera UIs without GPU exhaustion.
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
  StreamEngine,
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
    serverUrl = getDefaultGatewayUrl(),
    preferredProtocol = 'webrtc',
    enableAudio: initialEnableAudio = false,
    qualityProfile: initialQualityProfile = 'hd',
    autoConnect = true,
    pauseOffscreen = true,
    cameraStatus,
    cameraErrorMessage,
    engine = (import.meta.env.VITE_STREAM_ENGINE ||
      import.meta.env.VITE_APP_STREAM_ENGINE ||
      'mediamtx') as StreamEngine,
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
      }),
    [rawUrl, serverUrl, cameraId, enableAudio, qualityProfile],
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

    // Immediate viewport bounding rect calculation to prevent surge requests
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

  // Determine the stream priority based on quality profile
  const streamPriority: StreamPriority = useMemo(() => {
    if (qualityProfile === 'hd') return 'high';
    return 'medium';
  }, [qualityProfile]);

  // Stream pool lease management — acquire/release based on visibility
  useEffect(() => {
    if (!autoConnect || !rawUrl) return;

    if (isVisible) {
      // Request a decoder lease from the pool
      const granted = streamPool.requestLease(cameraId, streamPriority, () => {
        // Eviction callback — pool is reclaiming this decoder for a
        // higher-priority camera. Disconnect our stream gracefully.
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
      // Scrolled off-screen — release the decoder lease
      if (hasLeaseRef.current) {
        streamPool.releaseLease(cameraId);
        hasLeaseRef.current = false;
      }
      setTier('preview-standby');
    }

    return () => {
      // Cleanup on unmount
      if (hasLeaseRef.current) {
        streamPool.releaseLease(cameraId);
        hasLeaseRef.current = false;
      }
    };
  }, [cameraId, isVisible, autoConnect, rawUrl, streamPriority]);

  // Main connection lifecycle — only connect when we have a decoder lease
  useEffect(() => {
    if (!autoConnect) return;

    // If we don't have a lease, don't attempt WebRTC connection
    if (tier !== 'webrtc-live') {
      // Disconnect any existing connection when lease is lost
      if (connectionRef.current) {
        connectionRef.current.disconnect();
        connectionRef.current = null;
        setConnection(IDLE_CONNECTION);
      }
      return;
    }

    if (cameraStatus === 'Error' && !rawUrl) {
      setStatus('error');
      setError(cameraErrorMessage || 'Camera is currently offline');
      return;
    }

    const abortController = new AbortController();

    const conn = createStreamConnection({
      serverUrl,
      cameraId,
      rtspUrl: rawUrl,
      preferredProtocol,
      enableAudio,
      qualityProfile,
      engine,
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
